import asyncio
import csv
import io
import json
import re
from datetime import datetime, timezone

from bson import Binary
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import Response
from openpyxl import Workbook
from pydantic import BaseModel

import backend.notify as notify
import notify
from core import (db, new_id, now_iso, get_settings, get_object, log_activity, add_history, current_member,
                  require_admin, effective_role, ROLES, RANK, IN_ENV, STATUSES, TYPE_LABEL, EMAIL_RE, DEFAULT_SETTINGS)
from services import (SPECS, SECTIONS, validate_data, summary_fields, get_details, save_details, render_letter,
                      letter_filename, active_template, origin_of)

admin_router = APIRouter(prefix="/api")
DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def download(content: bytes, filename: str, media_type: str) -> Response:
    safe = re.sub(r'[^\w.\- ]', "_", filename)
    return Response(content=content, media_type=media_type,
                    headers={"Content-Disposition": f'attachment; filename="{safe}"'})


def actor(member: dict) -> str:
    return member.get("email") or member["user_id"]


@admin_router.get("/me")
async def me(member: dict = Depends(current_member)):
    return {"user_id": member["user_id"], "email": member.get("email"), "role": member["role"],
            "active": member.get("active", True)}


# ---------- Applications ----------
def build_query(q: str = "", type: str = "", status: str = "", date_from: str = "", date_to: str = "") -> dict:
    query = {}
    if type in TYPE_LABEL:
        query["type"] = type
    if status in STATUSES:
        query["status"] = status
    if q:
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"applicant_name": rx}, {"reg_no": rx}, {"institution": rx}]
    rng = {}
    if date_from:
        rng["$gte"] = date_from
    if date_to:
        rng["$lte"] = date_to + "T23:59:59.999999+00:00"
    if rng:
        query["created_at"] = rng
    return query


SORTABLE = {"created_at", "reg_no", "applicant_name", "institution", "activity_date", "status", "type"}
LIST_FIELDS = {"_id": 0, "id": 1, "reg_no": 1, "type": 1, "status": 1, "applicant_name": 1, "applicant_email": 1,
               "institution": 1, "activity_date": 1, "activity_end": 1, "created_at": 1}


@admin_router.get("/admin/applications")
async def list_applications(q: str = "", type: str = "", status: str = "", date_from: str = "", date_to: str = "",
                            sort: str = "created_at", order: str = "desc", page: int = 1, page_size: int = 20,
                            _: dict = Depends(require_admin)):
    query = build_query(q, type, status, date_from, date_to)
    sort = sort if sort in SORTABLE else "created_at"
    page_size = max(1, min(page_size, 100))
    total = await db.applications.count_documents(query)
    items = await db.applications.find(query, LIST_FIELDS).sort(sort, -1 if order == "desc" else 1) \
        .skip((max(page, 1) - 1) * page_size).limit(page_size).to_list(page_size)
    return {"total": total, "items": items, "page": page, "page_size": page_size}


@admin_router.get("/admin/applications/export")
async def export_applications(format: str = "csv", q: str = "", type: str = "", status: str = "",
                              date_from: str = "", date_to: str = "", member: dict = Depends(require_admin)):
    apps = await db.applications.find(build_query(q, type, status, date_from, date_to), {"_id": 0}) \
        .sort("created_at", -1).to_list(10000)
    header = ["Nomor Registrasi", "Tanggal Pengajuan", "Jenis Layanan", "Nama Pemohon", "Email Pemohon",
              "Instansi/Universitas", "Tanggal Pelaksanaan", "Tanggal Selesai", "Status"]
    rows = [[a["reg_no"], a["created_at"][:10], TYPE_LABEL[a["type"]], a["applicant_name"], a["applicant_email"],
             a["institution"], a["activity_date"], a["activity_end"], STATUSES[a["status"]]] for a in apps]
    await log_activity(actor(member), "Ekspor data permohonan", detail=f"{len(rows)} baris, {format}")
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    if format == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Permohonan"
        ws.append(header)
        for r in rows:
            ws.append(r)
        buf = io.BytesIO()
        wb.save(buf)
        return download(buf.getvalue(), f"permohonan_bhgk_{stamp}.xlsx",
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(header)
    w.writerows(rows)
    return download(("\ufeff" + buf.getvalue()).encode(), f"permohonan_bhgk_{stamp}.csv", "text/csv")


@admin_router.get("/admin/stats")
async def stats(_: dict = Depends(require_admin)):
    by_status = {k: 0 for k in STATUSES}
    by_type = {"kl": 0, "pkl": 0}
    monthly = {}
    async for a in db.applications.find({}, {"_id": 0, "status": 1, "type": 1, "created_at": 1}):
        by_status[a["status"]] += 1
        by_type[a["type"]] += 1
        m = a["created_at"][:7]
        monthly.setdefault(m, {"month": m, "kl": 0, "pkl": 0})[a["type"]] += 1
    recent = await db.applications.find({}, LIST_FIELDS).sort("created_at", -1).limit(6).to_list(6)
    return {"total": sum(by_type.values()), "by_type": by_type, "by_status": by_status,
            "monthly": sorted(monthly.values(), key=lambda x: x["month"])[-12:], "recent": recent}


async def get_app_or_404(app_id: str) -> dict:
    app = await db.applications.find_one({"id": app_id}, {"_id": 0, "access_code_hash": 0, "ip": 0})
    if not app:
        raise HTTPException(status_code=404, detail="Permohonan tidak ditemukan")
    return app


@admin_router.get("/admin/applications/{app_id}")
async def application_detail(app_id: str, _: dict = Depends(require_admin)):
    app = await get_app_or_404(app_id)
    return {"application": app, "data": await get_details(app),
            "labels": {k: lbl for k, lbl, *_ in SPECS[app["type"]]},
            "sections": SECTIONS[app["type"]],
            "attachments": await db.attachments.find({"application_id": app_id, "is_deleted": False},
                                                     {"_id": 0, "storage_path": 0}).to_list(100),
            "generated": await db.generated_documents.find({"application_id": app_id}, {"_id": 0, "storage_path": 0})
            .sort("created_at", -1).to_list(50),
            "history": await db.application_history.find({"application_id": app_id}, {"_id": 0})
            .sort("created_at", 1).to_list(500),
            "notifications": await db.notifications.find({"application_id": app_id}, {"_id": 0, "body": 0})
            .sort("created_at", -1).to_list(100)}


class StatusIn(BaseModel):
    status: str
    note: str = ""
    reason: str = ""
    revision_sections: list[str] = []
    revision_note: str = ""


@admin_router.post("/admin/applications/{app_id}/status")
async def change_status(app_id: str, body: StatusIn, request: Request, member: dict = Depends(require_admin)):
    app = await get_app_or_404(app_id)
    if body.status not in STATUSES:
        raise HTTPException(status_code=400, detail="Status tidak valid")
    update = {"status": body.status, "updated_at": now_iso()}
    public_note = body.note.strip()[:1000]
    if body.status == "ditolak":
        if not body.reason.strip():
            raise HTTPException(status_code=400, detail="Alasan penolakan wajib diisi")
        update["rejection_reason"] = body.reason.strip()[:1000]
        public_note = f"Alasan penolakan: {update['rejection_reason']}"
    if body.status == "perbaikan":
        secs = [s for s in body.revision_sections if s in SECTIONS[app["type"]]]
        if not secs or not body.revision_note.strip():
            raise HTTPException(status_code=400, detail="Pilih bagian dan tulis keterangan perbaikan")
        update["revision"] = {"sections": secs, "section_labels": [SECTIONS[app["type"]][s] for s in secs],
                              "note": body.revision_note.strip()[:2000], "requested_at": now_iso()}
        public_note = (f"Bagian yang perlu diperbaiki: {', '.join(update['revision']['section_labels'])}. "
                       f"Keterangan: {update['revision']['note']}")
    await db.applications.update_one({"id": app_id}, {"$set": update})
    await add_history(app_id, f"Status diubah menjadi {STATUSES[body.status]}", actor(member), note=public_note,
                      from_status=app["status"], to_status=body.status)
    await log_activity(actor(member), "Ubah status", app["reg_no"], f"{app['status']} → {body.status}")
    app = await get_app_or_404(app_id)
    asyncio.create_task(notify.notify_applicant(app, "status", origin_of(request), public_note))
    return app


class NoteIn(BaseModel):
    text: str


@admin_router.post("/admin/applications/{app_id}/notes")
async def add_note(app_id: str, body: NoteIn, member: dict = Depends(require_admin)):
    app = await get_app_or_404(app_id)
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="Catatan kosong")
    note = {"id": new_id(), "text": body.text.strip()[:2000], "author": actor(member), "created_at": now_iso()}
    await db.applications.update_one({"id": app_id}, {"$push": {"internal_notes": note}})
    await add_history(app_id, "Catatan internal ditambahkan", actor(member), public=False)
    await log_activity(actor(member), "Tambah catatan internal", app["reg_no"])
    return note


class EditIn(BaseModel):
    data: dict
    reason: str = ""


@admin_router.patch("/admin/applications/{app_id}/data")
async def edit_data(app_id: str, body: EditIn, request: Request, member: dict = Depends(require_admin)):
    app = await get_app_or_404(app_id)
    old = await get_details(app)
    data = validate_data(app["type"], {**old, **body.data}, await get_settings(), check_schedule=False)
    changes = [{"field": k, "old": old.get(k, ""), "new": v} for k, v in data.items() if str(old.get(k, "")) != str(v)]
    if not changes:
        return {"changes": []}
    await save_details(app, data)
    await db.applications.update_one({"id": app_id}, {"$set": {**summary_fields(app["type"], data),
                                                               "updated_at": now_iso()}})
    await add_history(app_id, "Data permohonan diubah oleh admin", actor(member), note=body.reason[:500],
                      changes=changes)
    await log_activity(actor(member), "Edit data permohonan", app["reg_no"], ", ".join(c["field"] for c in changes))
    app = await get_app_or_404(app_id)
    asyncio.create_task(notify.notify_applicant(app, "status", origin_of(request),
                                                "Terdapat perubahan informasi penting pada permohonan Anda."))
    return {"changes": changes}


@admin_router.get("/admin/applications/{app_id}/letter")
async def admin_letter(app_id: str, format: str = "json", member: dict = Depends(require_admin)):
    if format not in ("json", "docx", "pdf"):
        raise HTTPException(status_code=400, detail="Format tidak valid")
    app = await get_app_or_404(app_id)
    result = await render_letter(app["type"], await get_details(app),
                                 {"reg_no": app["reg_no"], "created_at": app["created_at"]}, format)
    if format == "json":
        return result
    await log_activity(actor(member), f"Unduh surat {format.upper()}", app["reg_no"])
    return download(result, letter_filename(app["type"], app["reg_no"], format),
                    DOCX_TYPE if format == "docx" else "application/pdf")


@admin_router.get("/admin/attachments/{att_id}")
async def download_attachment(att_id: str, member: dict = Depends(require_admin)):
    att = await db.attachments.find_one({"id": att_id, "is_deleted": False}, {"_id": 0})
    if not att:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    content = await asyncio.to_thread(get_object, att["storage_path"])
    await log_activity(actor(member), "Unduh dokumen pendukung", att["application_id"], att["filename"])
    return download(content, att["filename"], att["content_type"])


@admin_router.get("/admin/generated/{doc_id}")
async def download_generated(doc_id: str, _: dict = Depends(require_admin)):
    doc = await db.generated_documents.find_one({"id": doc_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    content = await asyncio.to_thread(get_object, doc["storage_path"])
    return download(content, doc["filename"], DOCX_TYPE if doc["format"] == "docx" else "application/pdf")


@admin_router.get("/admin/applications/{app_id}/form-export")
async def form_export(app_id: str, _: dict = Depends(require_admin)):
    app = await get_app_or_404(app_id)
    data = await get_details(app)
    labels = {k: lbl for k, lbl, *_ in SPECS[app["type"]]}
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Kolom", "Isian"])
    w.writerows([["Nomor Registrasi", app["reg_no"]], ["Jenis Layanan", TYPE_LABEL[app["type"]]],
                 ["Status", STATUSES[app["status"]]], ["Tanggal Pengajuan", app["created_at"][:10]]])
    w.writerows([[labels[k], data.get(k, "")] for k in labels])
    return download(("\ufeff" + buf.getvalue()).encode(), f"formulir_{app['reg_no']}.csv", "text/csv")


class DeleteIn(BaseModel):
    reason: str


@admin_router.post("/admin/applications/{app_id}/delete")
async def delete_application(app_id: str, body: DeleteIn, member: dict = Depends(require_admin)):
    app = await get_app_or_404(app_id)
    if not body.reason.strip():
        raise HTTPException(status_code=400, detail="Alasan penghapusan wajib diisi")
    flt = {"application_id": app_id}
    await db.applications.delete_one({"id": app_id})
    await db[("visit_details" if app["type"] == "kl" else "pkl_details")].delete_one(flt)
    await db.attachments.update_many(flt, {"$set": {"is_deleted": True}})
    await db.application_history.delete_many(flt)
    await db.track_tokens.delete_many(flt)
    await db.generated_documents.delete_many(flt)
    await db.notifications.delete_many(flt)
    await log_activity(actor(member), "Hapus permohonan", app["reg_no"], body.reason.strip()[:500])
    return {"deleted": True}


# ---------- Templates ----------
def template_meta(t: dict) -> dict:
    return {k: t.get(k) for k in ("id", "type", "version", "label", "filename", "active", "created_by", "created_at")}


@admin_router.get("/admin/templates/{app_type}")
async def list_templates(app_type: str, _: dict = Depends(require_admin)):
    if app_type not in TYPE_LABEL:
        raise HTTPException(status_code=404)
    versions = await db.templates.find({"type": app_type}, {"_id": 0, "content": 0}).sort("version", -1).to_list(100)
    tpl = await active_template(app_type)
    used = await asyncio.to_thread(notify.template_variables, bytes(tpl["content"]))
    mapping = (await get_settings())["template_mapping"].get(app_type, {})
    known = notify.VARIABLES[app_type]
    variables = [{"name": k, "label": v, "used": k in used} for k, v in known.items()]
    placeholders = [{"name": p, "connected": p in known or mapping.get(p) in known, "mapped_to": mapping.get(p)}
                    for p in sorted(used)]
    return {"versions": [template_meta(v) for v in versions], "active": template_meta(tpl),
            "variables": variables, "placeholders": placeholders, "mapping": mapping}


@admin_router.post("/admin/templates/{app_type}")
async def upload_template(app_type: str, file: UploadFile = File(...), label: str = Form(""),
                          member: dict = Depends(require_admin)):
    if app_type not in TYPE_LABEL:
        raise HTTPException(status_code=404)
    content = await file.read()
    if not (file.filename or "").lower().endswith(".docx") or not content.startswith(b"PK"):
        raise HTTPException(status_code=400, detail="Template harus berupa file DOCX")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Ukuran template maksimal 10 MB")
    try:
        await asyncio.to_thread(notify.template_variables, content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Template tidak valid: {str(e)[:200]}")
    last = await db.templates.find_one({"type": app_type}, {"_id": 0, "version": 1}, sort=[("version", -1)])
    version = (last or {}).get("version", 0) + 1
    await db.templates.update_many({"type": app_type}, {"$set": {"active": False}})
    doc = {"id": new_id(), "type": app_type, "version": version, "label": label.strip()[:120] or f"Versi {version}",
           "filename": file.filename[:200], "content": Binary(content), "active": True,
           "created_by": actor(member), "created_at": now_iso()}
    await db.templates.insert_one(doc)
    await log_activity(actor(member), "Unggah template surat", TYPE_LABEL[app_type], f"versi {version}")
    return template_meta(doc)


@admin_router.post("/admin/templates/item/{tpl_id}/activate")
async def activate_template(tpl_id: str, member: dict = Depends(require_admin)):
    tpl = await db.templates.find_one({"id": tpl_id}, {"_id": 0, "content": 0})
    if not tpl:
        raise HTTPException(status_code=404)
    await db.templates.update_many({"type": tpl["type"]}, {"$set": {"active": False}})
    await db.templates.update_one({"id": tpl_id}, {"$set": {"active": True}})
    await log_activity(actor(member), "Aktifkan template surat", TYPE_LABEL[tpl["type"]], f"versi {tpl['version']}")
    return {"ok": True}


@admin_router.get("/admin/templates/item/{tpl_id}/download")
async def download_template(tpl_id: str, _: dict = Depends(require_admin)):
    tpl = await db.templates.find_one({"id": tpl_id})
    if not tpl:
        raise HTTPException(status_code=404)
    return download(bytes(tpl["content"]), tpl["filename"], DOCX_TYPE)


@admin_router.get("/admin/templates/item/{tpl_id}/preview")
async def preview_template(tpl_id: str, _: dict = Depends(require_admin)):
    tpl = await db.templates.find_one({"id": tpl_id})
    if not tpl:
        raise HTTPException(status_code=404)
    return await render_letter(tpl["type"], notify.SAMPLE[tpl["type"]],
                               {"reg_no": "BHGK-CONTOH-0000", "created_at": now_iso()}, "json", tpl)


class MappingIn(BaseModel):
    mapping: dict[str, str]


@admin_router.put("/admin/templates/{app_type}/mapping")
async def save_mapping(app_type: str, body: MappingIn, member: dict = Depends(require_admin)):
    if app_type not in TYPE_LABEL:
        raise HTTPException(status_code=404)
    known = notify.VARIABLES[app_type]
    clean = {k: v for k, v in body.mapping.items() if re.match(r"^\w{1,60}$", k) and v in known}
    await db.settings.update_one({"id": "site"}, {"$set": {f"template_mapping.{app_type}": clean}})
    await log_activity(actor(member), "Ubah pemetaan variabel template", TYPE_LABEL[app_type])
    return {"mapping": clean}


# ---------- Settings ----------
EDITABLE = ["instansi_name", "instansi_short", "parent_name", "logo", "address", "phone", "contact_email", "website",
            "office_hours", "primary_color", "accent_color", "notify_emails", "max_upload_mb", "default_place",
            "service_days", "service_start", "service_end", "min_lead_days", "quota_kl_per_day",
            "quota_pkl_per_month", "confirmation_message", "doc_requirements", "email_templates"]


@admin_router.get("/admin/settings")
async def admin_settings(_: dict = Depends(require_admin)):
    s = await get_settings()
    return {k: s[k] for k in EDITABLE}


@admin_router.put("/admin/settings")
async def update_settings(body: dict, member: dict = Depends(require_admin)):
    upd = {k: v for k, v in body.items() if k in EDITABLE}
    try:
        for k in ("max_upload_mb", "min_lead_days", "quota_kl_per_day", "quota_pkl_per_month"):
            if k in upd:
                upd[k] = int(upd[k] or 0)
        if "service_days" in upd:
            upd["service_days"] = [int(d) for d in upd["service_days"]]
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Isian angka pada pengaturan tidak valid")
    if "notify_emails" in upd:
        emails = [e.strip() for e in upd["notify_emails"] if isinstance(e, str) and e.strip()]
        if any(not EMAIL_RE.match(e) for e in emails):
            raise HTTPException(status_code=400, detail="Email penerima notifikasi tidak valid")
        upd["notify_emails"] = emails
    if "max_upload_mb" in upd and not (1 <= int(upd["max_upload_mb"]) <= 20):
        raise HTTPException(status_code=400, detail="Batas unggahan 1–20 MB")
    for k in ("primary_color", "accent_color"):
        if k in upd and not re.match(r"^#[0-9A-Fa-f]{6}$", str(upd[k])):
            raise HTTPException(status_code=400, detail="Format warna harus #RRGGBB")
    if "logo" in upd and len(upd["logo"] or "") > 700_000:
        raise HTTPException(status_code=400, detail="Logo maksimal sekitar 500 KB")
    if "doc_requirements" in upd:
        reqs = upd["doc_requirements"]
        for t in ("kl", "pkl"):
            items = reqs.get(t) or []
            reqs[t] = [{"key": re.sub(r"[^a-z0-9_]", "_", str(i.get("key") or i.get("label", "")).lower())[:40],
                        "label": str(i.get("label", ""))[:150], "required": bool(i.get("required"))}
                       for i in items if str(i.get("label", "")).strip()]
        upd["doc_requirements"] = {"kl": reqs["kl"], "pkl": reqs["pkl"]}
    if "email_templates" in upd:
        upd["email_templates"] = {k: str(v)[:5000] for k, v in upd["email_templates"].items()
                                  if k in DEFAULT_SETTINGS["email_templates"]}
    for k in ("service_start", "service_end"):
        if k in upd and not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", str(upd[k])):
            raise HTTPException(status_code=400, detail="Format jam layanan HH:MM")
    for k in ("min_lead_days", "quota_kl_per_day", "quota_pkl_per_month"):
        if k in upd:
            upd[k] = max(0, int(upd[k] or 0))
    if "service_days" in upd:
        upd["service_days"] = sorted({int(d) for d in upd["service_days"] if 0 <= int(d) <= 6})
    await db.settings.update_one({"id": "site"}, {"$set": upd})
    await log_activity(actor(member), "Ubah pengaturan website", detail=", ".join(upd.keys()))
    return await admin_settings(member)


# ---------- WhatsApp & Email ----------
@admin_router.get("/admin/whatsapp")
async def whatsapp_config(_: dict = Depends(require_admin)):
    s = await get_settings()
    return {**s["whatsapp"], "connection": await asyncio.to_thread(notify.wa_connection_status)}


class WaIn(BaseModel):
    enabled: bool
    to_number: str
    template_name: str = ""
    template_lang: str = "id"


@admin_router.put("/admin/whatsapp")
async def whatsapp_update(body: WaIn, member: dict = Depends(require_admin)):
    if not re.match(r"^\d{8,15}$", body.to_number.strip()):
        raise HTTPException(status_code=400, detail="Nomor WhatsApp harus 8–15 digit (format internasional, tanpa +)")
    await db.settings.update_one({"id": "site"}, {"$set": {"whatsapp": {
        "enabled": body.enabled, "to_number": body.to_number.strip(), "template_name": body.template_name.strip()[:100],
        "template_lang": body.template_lang.strip()[:10] or "id"}}})
    await log_activity(actor(member), "Ubah pengaturan WhatsApp Care Centre", detail=body.to_number.strip())
    return await whatsapp_config(member)


@admin_router.post("/admin/whatsapp/test")
async def whatsapp_test(member: dict = Depends(require_admin)):
    s = await get_settings()
    rid = await notify.queue("whatsapp", s["whatsapp"]["to_number"],
                             "Pesan uji coba dari Sistem Layanan Digital BHGK. Integrasi WhatsApp Care Centre berfungsi.",
                             event="uji-coba")
    await log_activity(actor(member), "Kirim uji coba WhatsApp")
    return await db.notifications.find_one({"id": rid}, {"_id": 0})


@admin_router.get("/admin/email")
async def email_config(_: dict = Depends(require_admin)):
    import os
    return {"configured": notify.smtp_configured(), "host": os.environ.get("SMTP_HOST", ""),
            "port": os.environ.get("SMTP_PORT", ""), "sender": os.environ.get("SMTP_FROM", "")}


class TestEmailIn(BaseModel):
    to: str


@admin_router.post("/admin/email/test")
async def email_test(body: TestEmailIn, member: dict = Depends(require_admin)):
    if not EMAIL_RE.match(body.to.strip()):
        raise HTTPException(status_code=400, detail="Email tidak valid")
    rid = await notify.queue("email", body.to.strip(), "Email uji coba dari Sistem Layanan Digital BHGK.",
                             "Uji coba email BHGK", event="uji-coba")
    await log_activity(actor(member), "Kirim uji coba email", detail=body.to.strip())
    return await db.notifications.find_one({"id": rid}, {"_id": 0})


@admin_router.get("/admin/notifications")
async def list_notifications(channel: str = "", status: str = "", page: int = 1, _: dict = Depends(require_admin)):
    q = {}
    if channel in ("email", "whatsapp"):
        q["channel"] = channel
    if status:
        q["status"] = status
    total = await db.notifications.count_documents(q)
    items = await db.notifications.find(q, {"_id": 0}).sort("created_at", -1).skip((max(page, 1) - 1) * 30) \
        .limit(30).to_list(30)
    return {"total": total, "items": items}


@admin_router.post("/admin/notifications/{rid}/retry")
async def retry_notification(rid: str, member: dict = Depends(require_admin)):
    if not await db.notifications.find_one({"id": rid}, {"_id": 0, "id": 1}):
        raise HTTPException(status_code=404)
    await notify.deliver(rid)
    await log_activity(actor(member), "Kirim ulang notifikasi", rid)
    return await db.notifications.find_one({"id": rid}, {"_id": 0})


@admin_router.get("/admin/activity")
async def activity(page: int = 1, _: dict = Depends(require_admin)):
    total = await db.activity_logs.count_documents({})
    items = await db.activity_logs.find({}, {"_id": 0}).sort("created_at", -1).skip((max(page, 1) - 1) * 30) \
        .limit(30).to_list(30)
    return {"total": total, "items": items}


@admin_router.get("/admin/backup")
async def backup(member: dict = Depends(require_admin)):
    out = {"generated_at": now_iso(), "note": "File unggahan disimpan di penyimpanan privat; cadangan ini memuat metadata."}
    for name, proj in (("applications", {"_id": 0, "access_code_hash": 0}), ("visit_details", {"_id": 0}),
                       ("pkl_details", {"_id": 0}), ("attachments", {"_id": 0}), ("generated_documents", {"_id": 0}),
                       ("application_history", {"_id": 0}), ("templates", {"_id": 0, "content": 0}),
                       ("notifications", {"_id": 0}), ("activity_logs", {"_id": 0}), ("settings", {"_id": 0})):
        out[name] = await db[name].find({}, proj).to_list(100000)
    await log_activity(actor(member), "Unduh cadangan data")
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M")
    return download(json.dumps(out, ensure_ascii=False, indent=1, default=str).encode(), f"cadangan_bhgk_{stamp}.json",
                    "application/json")


# ---------- Admin accounts ----------
@admin_router.get("/admin/users")
async def list_users(admin: dict = Depends(require_admin)):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
    invites = await db.admin_emails.find({}, {"_id": 0}).to_list(500)
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
            "users": [{**p, "role": effective_role(p.get("role")), "active": p.get("active", True)} for p in people],
            "admin_emails": invites, "me": admin["user_id"]}


class RoleIn(BaseModel):
    role: str


async def admin_count() -> int:
    return await db.users.count_documents({"role": "admin", "active": {"$ne": False}, **IN_ENV})


@admin_router.patch("/admin/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_admin)):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan")
    if effective_role(target.get("role")) == "admin" and body.role != "admin" and await admin_count() <= 1:
        raise HTTPException(status_code=409, detail="Minimal harus ada satu admin aktif")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    await log_activity(actor(admin), "Ubah peran pengguna", target.get("email", user_id), body.role)
    return {"user_id": user_id, "role": body.role}


class ActiveIn(BaseModel):
    active: bool


@admin_router.patch("/admin/users/{user_id}/active")
async def set_active(user_id: str, body: ActiveIn, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan")
    if not body.active and effective_role(target.get("role")) == "admin" and await admin_count() <= 1:
        raise HTTPException(status_code=409, detail="Minimal harus ada satu admin aktif")
    await db.users.update_one({"user_id": user_id}, {"$set": {"active": body.active}})
    await log_activity(actor(admin), "Aktifkan akun" if body.active else "Nonaktifkan akun",
                       target.get("email", user_id))
    return {"user_id": user_id, "active": body.active}


class InviteIn(BaseModel):
    email: str


@admin_router.post("/admin/admin-emails")
async def add_admin_email(body: InviteIn, admin: dict = Depends(require_admin)):
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Email tidak valid")
    await db.admin_emails.update_one({"email": email}, {"$setOnInsert": {"email": email, "added_by": actor(admin),
                                                                         "created_at": now_iso()}}, upsert=True)
    await db.users.update_many({"email": email, **IN_ENV}, {"$set": {"role": "admin", "active": True}})
    await log_activity(actor(admin), "Tambah email admin", email)
    return {"email": email}


@admin_router.delete("/admin/admin-emails/{email}")
async def remove_admin_email(email: str, admin: dict = Depends(require_admin)):
    await db.admin_emails.delete_one({"email": email.lower()})
    await log_activity(actor(admin), "Hapus email undangan admin", email.lower())
    return {"ok": True}
