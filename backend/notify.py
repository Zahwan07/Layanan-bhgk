import os
import ssl
import asyncio
import smtplib
from email.message import EmailMessage

import requests

from core import db, new_id, now_iso, logger, get_settings, render_text, TYPE_LABEL, STATUSES

NOT_CONFIGURED = "Belum dikonfigurasi"
SENT = "Terkirim"
FAILED = "Gagal dikirim"
PENDING = "Menunggu"
MAX_ATTEMPTS = 5


def smtp_configured() -> bool:
    return bool(os.environ.get("SMTP_HOST") and os.environ.get("SMTP_FROM"))


def wa_configured() -> bool:
    return bool(os.environ.get("WHATSAPP_TOKEN") and os.environ.get("WHATSAPP_PHONE_NUMBER_ID"))


def _send_email(to: str, subject: str, body: str):
    host = os.environ["SMTP_HOST"].strip().strip('"')
    sender = os.environ["SMTP_FROM"].strip().strip('"')
    user = os.environ.get("SMTP_USER", "").strip().strip('"')
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    port = int((os.environ.get("SMTP_PORT") or "587").strip().strip('"'))
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = sender, to, subject
    msg.set_content(body)
    ctx = ssl.create_default_context()
    if port == 465:
        server = smtplib.SMTP_SSL(host, port, timeout=20, context=ctx)
    else:
        server = smtplib.SMTP(host, port, timeout=20)
        server.ehlo()
        server.starttls(context=ctx)
        server.ehlo()
    with server:
        if user:
            server.login(user, password)
        server.send_message(msg)


def _graph_url(path: str) -> str:
    return f"https://graph.facebook.com/{os.environ.get('WHATSAPP_API_VERSION') or 'v21.0'}/{path}"


def _send_whatsapp(to: str, body: str, template: dict | None):
    if template and template.get("name"):
        payload = {"messaging_product": "whatsapp", "to": to, "type": "template",
                   "template": {"name": template["name"], "language": {"code": template.get("lang") or "id"},
                                "components": [{"type": "body", "parameters": [
                                    {"type": "text", "text": v} for v in template.get("params", [])]}]}}
    else:
        payload = {"messaging_product": "whatsapp", "recipient_type": "individual", "to": to, "type": "text",
                   "text": {"preview_url": False, "body": body[:4096]}}
    r = requests.post(_graph_url(f"{os.environ['WHATSAPP_PHONE_NUMBER_ID']}/messages"), json=payload, timeout=30,
                      headers={"Authorization": f"Bearer {os.environ['WHATSAPP_TOKEN']}"})
    if r.status_code >= 400:
        try:
            err = r.json().get("error", {}).get("message", "")
        except ValueError:
            err = ""
        raise RuntimeError(f"HTTP {r.status_code} {err}".strip())
    return (r.json().get("messages") or [{}])[0].get("id")


def wa_connection_status() -> dict:
    if not wa_configured():
        return {"configured": False, "ok": False, "message": NOT_CONFIGURED}
    try:
        r = requests.get(_graph_url(os.environ["WHATSAPP_PHONE_NUMBER_ID"]), timeout=15,
                         params={"fields": "display_phone_number,verified_name"},
                         headers={"Authorization": f"Bearer {os.environ['WHATSAPP_TOKEN']}"})
        if r.status_code == 200:
            j = r.json()
            return {"configured": True, "ok": True,
                    "message": f"Terhubung: {j.get('verified_name', '')} {j.get('display_phone_number', '')}".strip()}
        return {"configured": True, "ok": False, "message": f"Gagal terhubung (HTTP {r.status_code})"}
    except requests.RequestException as e:
        return {"configured": True, "ok": False, "message": f"Gagal terhubung: {type(e).__name__}"}


async def deliver(rec_id: str):
    rec = await db.notifications.find_one({"id": rec_id}, {"_id": 0})
    if not rec:
        return
    configured = smtp_configured() if rec["channel"] == "email" else wa_configured()
    if not configured:
        await db.notifications.update_one({"id": rec_id}, {"$set": {"status": NOT_CONFIGURED, "updated_at": now_iso()}})
        return
    try:
        if rec["channel"] == "email":
            await asyncio.to_thread(_send_email, rec["to"], rec["subject"], rec["body"])
            ext_id = None
        else:
            ext_id = await asyncio.to_thread(_send_whatsapp, rec["to"], rec["body"], rec.get("template"))
        await db.notifications.update_one({"id": rec_id}, {"$set": {"status": SENT, "error": "", "sent_at": now_iso(),
                                                                    "external_id": ext_id, "updated_at": now_iso()},
                                                           "$inc": {"attempts": 1}})
    except Exception as e:  # delivery failures must never break the caller
        logger.warning("notification %s failed: %s", rec_id, type(e).__name__)
        await db.notifications.update_one({"id": rec_id}, {"$set": {"status": FAILED, "error": str(e)[:300],
                                                                    "updated_at": now_iso()},
                                                           "$inc": {"attempts": 1}})


async def queue(channel: str, to: str, body: str, subject: str = "", event: str = "", app: dict | None = None,
                template: dict | None = None) -> str:
    rec = {"id": new_id(), "channel": channel, "to": to, "subject": subject, "body": body, "event": event,
           "template": template, "application_id": (app or {}).get("id"), "reg_no": (app or {}).get("reg_no"),
           "app_type": (app or {}).get("type"), "status": PENDING, "error": "", "attempts": 0,
           "created_at": now_iso(), "sent_at": None}
    await db.notifications.insert_one(rec)
    await deliver(rec["id"])
    return rec["id"]


async def retry_loop():
    while True:
        await asyncio.sleep(300)
        try:
            q = {"attempts": {"$lt": MAX_ATTEMPTS}, "status": {"$in": [FAILED, NOT_CONFIGURED, PENDING]}}
            async for rec in db.notifications.find(q, {"_id": 0, "id": 1, "channel": 1, "status": 1}).limit(50):
                ok = smtp_configured() if rec["channel"] == "email" else wa_configured()
                if ok:
                    await deliver(rec["id"])
        except Exception as e:
            logger.error("retry loop: %s", e)


# ---------- Message builders ----------
def _v(x) -> str:
    x = "" if x is None else str(x).strip()
    return x or "-"


def wa_message(app: dict, v: dict, link: str) -> str:
    head = (f"Nomor Registrasi: {app['reg_no']}\n\nTanggal Pengajuan: {v.get('tanggal_pengajuan')}\n\n")
    tail = ("Status: MENUNGGU PEMERIKSAAN ADMIN\n\n"
            "Silakan periksa dashboard administrator untuk melihat detail permohonan dan dokumen pendukung yang telah "
            f"dikirimkan.\n\nTautan aman (khusus admin yang login): {link}\n\n"
            "Pesan ini dikirim secara otomatis oleh Sistem Layanan Digital BHGK.")
    if app["type"] == "kl":
        return ("*NOTIFIKASI PERMOHONAN KUNJUNGAN LABORATORIUM*\n\nYth. Care Centre BHGK,\n\n"
                "Terdapat permohonan Kunjungan Laboratorium baru yang telah dikirimkan melalui website layanan BHGK.\n\n"
                "Berikut informasi permohonannya:\n\n" + head +
                f"*INFORMASI INSTANSI*\n- Nama Instansi: {_v(v['instansi'])}\n- Jenjang Pendidikan: "
                f"{_v(v['jenjang_pendidikan'])}\n- Fakultas: {_v(v['fakultas'])}\n- Jurusan/Program Studi: "
                f"{_v(v['jurusan'])}\n\n*INFORMASI KUNJUNGAN*\n- Tujuan Kunjungan: {_v(v['tujuan_kunjungan'])}\n"
                f"- Hari/Tanggal: {_v(v['hari_tanggal'])}\n- Waktu: {_v(v['waktu'])}\n- Jumlah Peserta: "
                f"{_v(v['jumlah_peserta'])}\n- Tempat: {_v(v['tempat'])}\n\n*INFORMASI NARAHUBUNG*\n- Nama: "
                f"{_v(v['nama_narahubung'])}\n- Email: {_v(v['email_narahubung'])}\n- Nomor Telepon: "
                f"{_v(v['telepon_narahubung'])}\n\n" + tail)
    return ("*NOTIFIKASI PERMOHONAN PRAKTIK KERJA LAPANGAN (PKL)*\n\nYth. Care Centre BHGK,\n\n"
            "Terdapat permohonan Praktik Kerja Lapangan (PKL) baru yang telah dikirimkan melalui website layanan BHGK."
            "\n\nBerikut informasi permohonannya:\n\n" + head +
            f"*INFORMASI PERGURUAN TINGGI*\n- Universitas: {_v(v['universitas'])}\n- Fakultas: {_v(v['fakultas'])}\n"
            f"- Program Studi: {_v(v['program_studi'])}\n\n*INFORMASI MAHASISWA*\n- Nama: {_v(v['nama_mahasiswa'])}\n"
            f"- NIM: {_v(v['nim'])}\n- Bidang Minat: {_v(v['bidang_minat'])}\n- Topik PKL: {_v(v['topik_pkl'])}\n"
            f"- Nomor Telepon: {_v(v['nomor_telepon'])}\n- Email: {_v(v['email_mahasiswa'])}\n\n"
            f"*INFORMASI PELAKSANAAN*\n- Tanggal Mulai: {_v(v['tanggal_mulai'])}\n- Tanggal Selesai: "
            f"{_v(v['tanggal_selesai'])}\n- Durasi: {_v(v['durasi_pkl'])}\n\n" + tail)


def base_ctx(app: dict, settings: dict, origin: str) -> dict:
    return {"nama": app.get("applicant_name"), "layanan": TYPE_LABEL[app["type"]], "nomor_registrasi": app["reg_no"],
            "tanggal_pengajuan": app.get("created_label", ""), "status": STATUSES[app["status"]],
            "instansi": app.get("institution"), "instansi_bhgk": settings["instansi_name"],
            "link_lacak": f"{origin}/lacak", "link_admin": f"{origin}/admin/permohonan/{app['id']}"}


async def notify_applicant(app: dict, kind: str, origin: str, catatan: str = ""):
    s = await get_settings()
    t = s["email_templates"]
    ctx = {**base_ctx(app, s, origin), "catatan": catatan}
    subj, body = (t["submitted_subject"], t["submitted_body"]) if kind == "submitted" else (t["status_subject"],
                                                                                             t["status_body"])
    await queue("email", app["applicant_email"], render_text(body, ctx), render_text(subj, ctx),
                event=f"pemohon:{kind}", app=app)


async def notify_admins(app: dict, peristiwa: str, origin: str):
    s = await get_settings()
    t = s["email_templates"]
    ctx = {**base_ctx(app, s, origin), "peristiwa": peristiwa}
    for email in s.get("notify_emails") or []:
        await queue("email", email, render_text(t["admin_body"], ctx), render_text(t["admin_subject"], ctx),
                    event=f"admin:{peristiwa}", app=app)


async def notify_whatsapp(app: dict, variables: dict, origin: str):
    s = await get_settings()
    wa = s["whatsapp"]
    if not wa.get("enabled"):
        return
    link = f"{origin}/admin/permohonan/{app['id']}"
    template = None
    if wa.get("template_name"):
        template = {"name": wa["template_name"], "lang": wa.get("template_lang"),
                    "params": [app["reg_no"], TYPE_LABEL[app["type"]], _v(app.get("applicant_name")),
                               _v(app.get("institution")), link]}
    await queue("whatsapp", wa["to_number"], wa_message(app, variables, link), event="care-centre:baru", app=app,
                template=template)
