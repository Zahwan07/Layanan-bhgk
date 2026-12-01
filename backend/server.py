import asyncio
import json
import os
import secrets
import logging
from contextlib import suppress
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

from fastapi import FastAPI, APIRouter, BackgroundTasks, File, Form, Header, HTTPException, Request, UploadFile  # noqa: E402
from fastapi.responses import Response  # noqa: E402
from pydantic import BaseModel  # noqa: E402
from pymongo import ASCENDING, DESCENDING, IndexModel  # noqa: E402
from starlette.middleware.cors import CORSMiddleware  # noqa: E402

try:
    from backend.clerk_auth import clerk_router
except ModuleNotFoundError:
    from clerk_auth import clerk_router

import letters  # noqa: E402
import notify  # noqa: E402
from core import (db, client, new_id, now_iso, sha, random_code, get_settings, add_history, init_storage,  # noqa: E402
                  STATUSES, TYPE_LABEL, RETIRED_ROLES, logger)
from services import (validate_data, summary_fields, save_details, get_details, next_reg_no, client_ip,  # noqa: E402
                      origin_of, rate_limit, read_files, store_files, render_letter, letter_filename, store_generated,
                      ensure_default_templates, public_view)
from admin_routes import admin_router  # noqa: E402

INDEXES = {
    "applications": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                     IndexModel([("reg_no", ASCENDING)], name="reg_no", unique=True),
                     IndexModel([("created_at", DESCENDING)], name="created_desc"),
                     IndexModel([("type", ASCENDING), ("status", ASCENDING)], name="type_status")],
    "visit_details": [IndexModel([("application_id", ASCENDING)], name="app", unique=True)],
    "pkl_details": [IndexModel([("application_id", ASCENDING)], name="app", unique=True)],
    "attachments": [IndexModel([("application_id", ASCENDING)], name="app")],
    "generated_documents": [IndexModel([("application_id", ASCENDING)], name="app")],
    "application_history": [IndexModel([("application_id", ASCENDING), ("created_at", ASCENDING)], name="app_time")],
    "templates": [IndexModel([("type", ASCENDING), ("version", DESCENDING)], name="type_version")],
    "notifications": [IndexModel([("created_at", DESCENDING)], name="created_desc"),
                      IndexModel([("status", ASCENDING)], name="status")],
    "activity_logs": [IndexModel([("created_at", DESCENDING)], name="created_desc")],
    "track_tokens": [IndexModel([("token_hash", ASCENDING)], name="token"),
                     IndexModel([("expires_at", ASCENDING)], name="ttl", expireAfterSeconds=0)],
    "otp_codes": [IndexModel([("application_id", ASCENDING)], name="app"),
                  IndexModel([("expires_at", ASCENDING)], name="ttl", expireAfterSeconds=0)],
    "rate_events": [IndexModel([("key", ASCENDING), ("created_at", DESCENDING)], name="key_time"),
                    IndexModel([("created_at", ASCENDING)], name="ttl", expireAfterSeconds=7200)],
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI(title="Layanan Permohonan BHGK")
api_router = APIRouter(prefix="/api")

DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def file_response(content: bytes, filename: str, media_type: str) -> Response:
    return Response(content=content, media_type=media_type,
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


def letter_response(result, app_type: str, reg_no: str, fmt: str):
    if fmt == "json":
        return result
    return file_response(result, letter_filename(app_type, reg_no, fmt),
                         DOCX_TYPE if fmt == "docx" else "application/pdf")


@api_router.get("/")
async def root():
    return {"message": "Layanan Permohonan BHGK"}


@api_router.get("/public/settings")
async def public_settings():
    s = await get_settings()
    keys = ["instansi_name", "instansi_short", "parent_name", "logo", "address", "phone", "contact_email", "website",
            "office_hours", "primary_color", "accent_color", "max_upload_mb", "default_place", "service_days",
            "service_start", "service_end", "min_lead_days", "doc_requirements", "confirmation_message"]
    return {k: s[k] for k in keys}


class DraftIn(BaseModel):
    type: str
    data: dict


@api_router.post("/letters/draft")
async def draft_letter(body: DraftIn, request: Request, format: str = "json"):
    if body.type not in TYPE_LABEL or format not in ("json", "docx", "pdf"):
        raise HTTPException(status_code=400, detail="Permintaan tidak valid")
    await rate_limit(f"draft:{client_ip(request)}", 120)
    data = {k: (v if isinstance(v, (str, int, float)) else "") for k, v in body.data.items()}
    result = await render_letter(body.type, data, {"reg_no": "", "created_at": ""}, format)
    return letter_response(result, body.type, "", format)


async def check_quota(app_type: str, data: dict, settings: dict, exclude_id: str | None = None):
    active = {"$nin": ["ditolak"]}
    q = {"type": app_type, "status": active}
    if exclude_id:
        q["id"] = {"$ne": exclude_id}
    if app_type == "kl" and int(settings.get("quota_kl_per_day") or 0) > 0:
        n = await db.applications.count_documents({**q, "activity_date": data["tanggal"]})
        if n >= int(settings["quota_kl_per_day"]):
            raise HTTPException(status_code=400, detail={"message": "Kuota kunjungan pada tanggal tersebut sudah penuh",
                                                         "fields": {"tanggal": "Kuota tanggal ini penuh, pilih tanggal lain"}})
    if app_type == "pkl" and int(settings.get("quota_pkl_per_month") or 0) > 0:
        month = data["tanggal_mulai"][:7]
        n = await db.applications.count_documents({**q, "activity_date": {"$regex": f"^{month}"}})
        if n >= int(settings["quota_pkl_per_month"]):
            raise HTTPException(status_code=400, detail={"message": "Kuota PKL pada bulan tersebut sudah penuh",
                                                         "fields": {"tanggal_mulai": "Kuota bulan ini penuh"}})


async def after_submit(app: dict, data: dict, origin: str, has_files: bool):
    await store_generated(app, data)
    variables = letters.build_variables(app["type"], data, {"reg_no": app["reg_no"], "created_at": app["created_at"],
                                                            "default_place": (await get_settings())["default_place"]})
    await notify.notify_whatsapp(app, variables, origin)
    await notify.notify_applicant(app, "submitted", origin)
    await notify.notify_admins(app, f"Permohonan {TYPE_LABEL[app['type']]} baru", origin)
    if has_files:
        await notify.notify_admins(app, "Pemohon mengunggah dokumen", origin)


async def issue_track_token(app_id: str, hours: int) -> str:
    token = secrets.token_urlsafe(32)
    await db.track_tokens.insert_one({"token_hash": sha(token), "application_id": app_id,
                                      "expires_at": datetime.now(timezone.utc) + timedelta(hours=hours)})
    return token


@api_router.post("/applications/{app_type}")
async def submit_application(app_type: str, request: Request, background: BackgroundTasks,
                             payload: str = Form(...), files: List[UploadFile] = File(default=[]),
                             doc_keys: List[str] = Form(default=[])):
    if app_type not in TYPE_LABEL:
        raise HTTPException(status_code=404, detail="Layanan tidak ditemukan")
    try:
        body = json.loads(payload)
    except ValueError:
        raise HTTPException(status_code=400, detail="Data tidak valid")
    if body.get("website"):  # honeypot
        raise HTTPException(status_code=400, detail="Permohonan ditolak")
    if not body.get("agree"):
        raise HTTPException(status_code=400, detail="Anda harus menyetujui pernyataan kebenaran data")
    settings = await get_settings()
    data = validate_data(app_type, body.get("data") or {}, settings)
    if app_type == "kl" and not data.get("tempat"):
        data["tempat"] = settings["default_place"]
    items = await read_files(files, doc_keys, app_type, settings)
    provided = {i["key"] for i in items}
    missing = [r["label"] for r in settings["doc_requirements"][app_type] if r["required"] and r["key"] not in provided]
    if missing:
        raise HTTPException(status_code=400, detail=f"Dokumen wajib belum diunggah: {', '.join(missing)}")
    await check_quota(app_type, data, settings)
    await rate_limit(f"submit:{client_ip(request)}", 10)

    access_code = random_code(8)
    created = now_iso()
    app_doc = {"id": new_id(), "reg_no": await next_reg_no(app_type), "type": app_type, "status": "dikirim",
               **summary_fields(app_type, data), "created_at": created, "updated_at": created,
               "created_label": letters.fmt_date(created), "access_code_hash": sha(access_code),
               "revision": None, "rejection_reason": "", "ip": client_ip(request), "internal_notes": []}
    await db.applications.insert_one(app_doc)
    app_doc.pop("_id", None)
    await save_details(app_doc, data)
    try:
        await store_files(app_doc, items, "pengajuan")
    except Exception as e:
        logger.error("file storage failed for %s: %s", app_doc["reg_no"], e)
        await add_history(app_doc["id"], "Sebagian dokumen gagal disimpan", "sistem", public=False)
    await add_history(app_doc["id"], "Permohonan dikirim", "pemohon", to_status="dikirim")
    background.add_task(after_submit, app_doc, data, origin_of(request), bool(items))
    token = await issue_track_token(app_doc["id"], 24)
    return {**public_view(app_doc), "applicant_email": app_doc["applicant_email"], "access_code": access_code,
            "track_token": token, "confirmation_message": settings["confirmation_message"],
            "type_label": TYPE_LABEL[app_type]}


# ---------- Tracking ----------
class OtpIn(BaseModel):
    reg_no: str
    email: str


class VerifyIn(OtpIn):
    code: str


async def find_app_by(reg_no: str, email: str):
    app = await db.applications.find_one({"reg_no": reg_no.strip().upper()}, {"_id": 0})
    if not app or app["applicant_email"] != email.strip().lower():
        return None
    return app


@api_router.post("/track/request-otp")
async def request_otp(body: OtpIn, request: Request):
    await rate_limit(f"otp:{client_ip(request)}", 10)
    app = await find_app_by(body.reg_no, body.email)
    email_ok = notify.smtp_configured()
    if app and email_ok:
        code = f"{secrets.randbelow(1000000):06d}"
        await db.otp_codes.delete_many({"application_id": app["id"]})
        await db.otp_codes.insert_one({"application_id": app["id"], "code_hash": sha(code), "attempts": 0,
                                       "expires_at": datetime.now(timezone.utc) + timedelta(minutes=10)})
        s = await get_settings()
        t = s["email_templates"]
        ctx = {"kode": code, "nomor_registrasi": app["reg_no"]}
        from core import render_text
        await notify.queue("email", app["applicant_email"], render_text(t["otp_body"], ctx),
                           render_text(t["otp_subject"], ctx), event="pemohon:otp", app=app)
    return {"email_configured": email_ok,
            "message": ("Jika data cocok, kode verifikasi telah dikirim ke email Anda." if email_ok else
                        "Pengiriman email belum aktif. Gunakan kode akses pelacakan yang ditampilkan saat pengiriman.")}


@api_router.post("/track/verify")
async def verify_track(body: VerifyIn, request: Request):
    await rate_limit(f"verify:{client_ip(request)}", 20)
    app = await find_app_by(body.reg_no, body.email)
    code = body.code.strip().upper()
    ok = False
    if app:
        if app.get("access_code_hash") == sha(code):
            ok = True
        else:
            otp = await db.otp_codes.find_one({"application_id": app["id"]})
            if otp and otp["attempts"] < 5 and otp["expires_at"].replace(tzinfo=timezone.utc) > datetime.now(timezone.utc):
                if otp["code_hash"] == sha(code):
                    ok = True
                    await db.otp_codes.delete_many({"application_id": app["id"]})
                else:
                    await db.otp_codes.update_one({"_id": otp["_id"]}, {"$inc": {"attempts": 1}})
    if not ok:
        raise HTTPException(status_code=401, detail="Nomor registrasi, email, atau kode verifikasi tidak cocok")
    return {"token": await issue_track_token(app["id"], 2)}


async def app_from_token(token: str | None) -> dict:
    if not token:
        raise HTTPException(status_code=401, detail="Verifikasi diperlukan")
    rec = await db.track_tokens.find_one({"token_hash": sha(token)})
    if not rec or rec["expires_at"].replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Sesi pelacakan berakhir, silakan verifikasi ulang")
    app = await db.applications.find_one({"id": rec["application_id"]}, {"_id": 0})
    if not app:
        raise HTTPException(status_code=404, detail="Permohonan tidak ditemukan")
    return app


@api_router.get("/track/me")
async def track_me(x_track_token: str | None = Header(None)):
    app = await app_from_token(x_track_token)
    history = await db.application_history.find({"application_id": app["id"], "public": True},
                                                {"_id": 0, "action": 1, "to_status": 1, "note": 1,
                                                 "created_at": 1}).sort("created_at", 1).to_list(200)
    atts = await db.attachments.find({"application_id": app["id"], "is_deleted": False},
                                     {"_id": 0, "doc_label": 1, "filename": 1, "uploaded_at": 1}).to_list(100)
    return {**public_view(app), "type_label": TYPE_LABEL[app["type"]], "history": history, "attachments": atts,
            "data": await get_details(app) if app["status"] == "perbaikan" else None}


@api_router.get("/track/letter")
async def track_letter(format: str = "json", x_track_token: str | None = Header(None)):
    if format not in ("json", "docx", "pdf"):
        raise HTTPException(status_code=400, detail="Format tidak valid")
    app = await app_from_token(x_track_token)
    result = await render_letter(app["type"], await get_details(app),
                                 {"reg_no": app["reg_no"], "created_at": app["created_at"]}, format)
    return letter_response(result, app["type"], app["reg_no"], format)


@api_router.post("/track/revise")
async def track_revise(request: Request, background: BackgroundTasks, payload: str = Form(...),
                       files: List[UploadFile] = File(default=[]), doc_keys: List[str] = Form(default=[]),
                       x_track_token: str | None = Header(None)):
    app = await app_from_token(x_track_token)
    if app["status"] != "perbaikan":
        raise HTTPException(status_code=400, detail="Permohonan tidak dalam status Perlu Perbaikan")
    settings = await get_settings()
    try:
        body = json.loads(payload)
    except ValueError:
        raise HTTPException(status_code=400, detail="Data tidak valid")
    old = await get_details(app)
    data = validate_data(app["type"], {**old, **(body.get("data") or {})}, settings, check_schedule=False)
    if app["type"] == "kl":
        data["tempat"] = old.get("tempat") or settings["default_place"]
    items = await read_files(files, doc_keys, app["type"], settings)
    changes = [{"field": k, "old": old.get(k, ""), "new": v} for k, v in data.items() if str(old.get(k, "")) != str(v)]
    await save_details(app, data)
    if items:
        await store_files(app, items, "perbaikan")
    await db.applications.update_one({"id": app["id"]}, {"$set": {**summary_fields(app["type"], data),
                                                                  "status": "dikirim", "updated_at": now_iso()}})
    await add_history(app["id"], "Perbaikan dikirim pemohon", "pemohon", note=body.get("note", "")[:1000],
                      from_status="perbaikan", to_status="dikirim", changes=changes)
    app = await db.applications.find_one({"id": app["id"]}, {"_id": 0})
    origin = origin_of(request)

    async def notify_all():
        await notify.notify_admins(app, "Pemohon mengirimkan perbaikan data", origin)
        if items:
            await notify.notify_admins(app, "Pemohon mengunggah dokumen", origin)
    background.add_task(notify_all)
    return public_view(app)


app.include_router(api_router)
app.include_router(admin_router)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    app.state.retry_task = asyncio.create_task(notify.retry_loop())
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})
    await get_settings()
    await ensure_default_templates()
    try:
        await asyncio.to_thread(init_storage)
    except Exception as e:
        logger.error("Storage init failed: %s", e)


@app.on_event("shutdown")
async def shutdown_db_client():
    for t in (app.state.index_task, app.state.retry_task):
        t.cancel()
        with suppress(asyncio.CancelledError):
            await t
    client.close()
