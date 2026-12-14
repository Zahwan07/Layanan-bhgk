import os
import re
import uuid
import hashlib
import secrets
import logging
from datetime import datetime, timezone

import certifi
import requests
from fastapi import Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ReturnDocument

from clerk_auth import require_user

logger = logging.getLogger("bhgk")
_mongo_url = os.environ["MONGO_URL"]
_mongo_kwargs = {"tlsCAFile": certifi.where()} if _mongo_url.startswith("mongodb+srv://") else {}
client = AsyncIOMotorClient(_mongo_url, **_mongo_kwargs)
db = client[os.environ["DB_NAME"]]

STATUSES = {
    "dikirim": "Dikirim",
    "diperiksa": "Dalam Pemeriksaan",
    "perbaikan": "Perlu Perbaikan",
    "disetujui": "Disetujui",
    "ditolak": "Ditolak",
    "selesai": "Selesai",
}
TYPE_LABEL = {"kl": "Kunjungan Laboratorium", "pkl": "Praktik Kerja Lapangan"}
TYPE_CODE = {"kl": "KL", "pkl": "PKL"}

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
PHONE_RE = re.compile(r"^(\+62|62|0)8[0-9]{7,12}$")
NIM_RE = re.compile(r"^(?=.*\d)[A-Za-z0-9.\-/]{5,20}$")
ALLOWED_EXT = {
    "pdf": "application/pdf",
    "doc": "application/msword",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
}
MAGIC = {
    "pdf": [b"%PDF"],
    "doc": [b"\xd0\xcf\x11\xe0"],
    "docx": [b"PK\x03\x04"],
    "jpg": [b"\xff\xd8\xff"],
    "jpeg": [b"\xff\xd8\xff"],
    "png": [b"\x89PNG"],
}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def sha(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def random_code(n: int = 8) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(n))


def normalize_phone(v: str) -> str:
    return re.sub(r"[\s\-().]", "", v or "")


# ---------- Object storage (private) ----------
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "bhgk-layanan"
_storage_key = None


def init_storage(force: bool = False):
    global _storage_key
    if _storage_key and not force:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": os.environ.get("EMERGENT_LLM_KEY")}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    for attempt in range(2):
        resp = requests.put(f"{STORAGE_URL}/objects/{path}", data=data, timeout=120,
                            headers={"X-Storage-Key": init_storage(force=attempt > 0), "Content-Type": content_type})
        if resp.status_code == 404 and attempt == 0:
            continue
        resp.raise_for_status()
        return resp.json()


def get_object(path: str) -> bytes:
    for attempt in range(2):
        resp = requests.get(f"{STORAGE_URL}/objects/{path}", timeout=60,
                            headers={"X-Storage-Key": init_storage(force=attempt > 0)})
        if resp.status_code == 404 and attempt == 0:
            continue
        resp.raise_for_status()
        return resp.content


# ---------- Settings ----------
DEFAULT_SETTINGS = {
    "id": "site",
    "instansi_name": "Balai Hidrolika dan Geoteknik Keairan",
    "instansi_short": "BHGK",
    "parent_name": "Kementerian Pekerjaan Umum",
    "logo": "/images/logo.webp",
    "address": "[Alamat lengkap BHGK]",
    "phone": "[Nomor telepon kantor]",
    "contact_email": "[Email resmi BHGK]",
    "website": "[Situs web resmi]",
    "office_hours": "Senin – Jumat, 08.00 – 16.00 WIB",
    "primary_color": "#213468",
    "accent_color": "#FCB617",
    "notify_emails": [],
    "max_upload_mb": 5,
    "default_place": "Balai Hidrolika dan Geoteknik Keairan",
    "service_days": [0, 1, 2, 3, 4],
    "service_start": "08:00",
    "service_end": "15:00",
    "min_lead_days": 3,
    "quota_kl_per_day": 0,
    "quota_pkl_per_month": 0,
    "confirmation_message": "Terima kasih. Permohonan Anda telah kami terima dan akan diperiksa oleh petugas BHGK. Simpan nomor registrasi dan kode akses untuk melacak status permohonan.",
    "doc_requirements": {
        "kl": [
            {"key": "surat_pengantar", "label": "Surat pengantar resmi dari sekolah/universitas/instansi", "required": False},
            {"key": "proposal", "label": "Proposal atau gambaran kegiatan", "required": False},
            {"key": "daftar_peserta", "label": "Daftar nama peserta", "required": False},
            {"key": "lainnya", "label": "Dokumen pendukung lainnya", "required": False},
        ],
        "pkl": [
            {"key": "surat_pengantar", "label": "Surat pengantar resmi dari universitas", "required": False},
            {"key": "proposal", "label": "Proposal PKL", "required": False},
            {"key": "cv", "label": "Curriculum Vitae (CV)", "required": False},
            {"key": "ktm", "label": "Kartu Tanda Mahasiswa (opsional)", "required": False},
            {"key": "lainnya", "label": "Dokumen pendukung lainnya", "required": False},
        ],
    },
    "email_templates": {
        "submitted_subject": "Permohonan {{layanan}} diterima – {{nomor_registrasi}}",
        "submitted_body": "Yth. {{nama}},\n\nPermohonan {{layanan}} Anda telah berhasil dikirim ke {{instansi_bhgk}}.\n\nNomor registrasi: {{nomor_registrasi}}\nTanggal pengajuan: {{tanggal_pengajuan}}\nStatus: {{status}}\n\nCara melacak permohonan:\n1. Buka {{link_lacak}}\n2. Masukkan nomor registrasi dan email ini.\n3. Masukkan kode verifikasi yang dikirim ke email Anda, atau kode akses yang ditampilkan saat pengiriman.\n\nHormat kami,\nSistem Layanan Digital {{instansi_bhgk}}",
        "status_subject": "Status permohonan {{nomor_registrasi}}: {{status}}",
        "status_body": "Yth. {{nama}},\n\nStatus permohonan {{layanan}} Anda dengan nomor registrasi {{nomor_registrasi}} telah diperbarui menjadi: {{status}}.\n\n{{catatan}}\n\nLacak permohonan Anda di {{link_lacak}}.\n\nHormat kami,\nSistem Layanan Digital {{instansi_bhgk}}",
        "admin_subject": "[BHGK] {{peristiwa}} – {{nomor_registrasi}}",
        "admin_body": "{{peristiwa}}\n\nLayanan: {{layanan}}\nNomor registrasi: {{nomor_registrasi}}\nPemohon: {{nama}}\nInstansi: {{instansi}}\n\nBuka detail (khusus admin): {{link_admin}}",
        "otp_subject": "Kode verifikasi pelacakan {{nomor_registrasi}}",
        "otp_body": "Kode verifikasi Anda: {{kode}}\n\nKode berlaku 10 menit. Abaikan email ini jika Anda tidak meminta kode.",
    },
    "whatsapp": {"enabled": True, "to_number": "000000000000", "template_name": "", "template_lang": "id"},
    "template_mapping": {"kl": {}, "pkl": {}},
}


async def get_settings() -> dict:
    doc = await db.settings.find_one({"id": "site"}, {"_id": 0})
    if not doc:
        await db.settings.update_one({"id": "site"}, {"$setOnInsert": DEFAULT_SETTINGS}, upsert=True)
        doc = dict(DEFAULT_SETTINGS)
    merged = {**DEFAULT_SETTINGS, **doc}
    merged["email_templates"] = {**DEFAULT_SETTINGS["email_templates"], **(doc.get("email_templates") or {})}
    merged["whatsapp"] = {**DEFAULT_SETTINGS["whatsapp"], **(doc.get("whatsapp") or {})}
    return merged


def render_text(tpl: str, ctx: dict) -> str:
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", lambda m: str(ctx.get(m.group(1), "") or "-"), tpl or "")


# ---------- Activity / history ----------
async def log_activity(actor: str, action: str, target: str = "", detail: str = ""):
    await db.activity_logs.insert_one({"id": new_id(), "actor": actor, "action": action, "target": target,
                                       "detail": detail, "created_at": now_iso()})


async def add_history(app_id: str, action: str, actor: str, note: str = "", from_status=None, to_status=None,
                      changes=None, public: bool = True):
    await db.application_history.insert_one({
        "id": new_id(), "application_id": app_id, "action": action, "actor": actor, "note": note,
        "from_status": from_status, "to_status": to_status, "changes": changes or [], "public": public,
        "created_at": now_iso()})


# ---------- Roles (Clerk) ----------
ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _verified_emails(user_id: str) -> list:
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    return [e["email_address"].lower() for e in r.json()["email_addresses"]
            if (e.get("verification") or {}).get("status") == "verified"]


async def _admin_email_set() -> set:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    async for d in db.admin_emails.find({}, {"_id": 0, "email": 1}):
        admins.add(d["email"].lower())
    return admins


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        emails = _verified_emails(uid)
        role = "admin" if set(emails) & await _admin_email_set() else DEFAULT_ROLE
        await db.users.update_one({"user_id": uid, "role": {"$in": [None, ""]}}, {"$set": {"role": role}})
        member = await db.users.find_one_and_update(
            {"user_id": uid},
            {"$setOnInsert": {"user_id": uid, "role": role, "active": True, "created_at": now_iso()},
             "$set": {"email": emails[0] if emails else ""}},
            upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member["role"])}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles or member.get("active") is False:
            raise HTTPException(status_code=403, detail="Akses ditolak")
        return member
    return check


require_admin = require_role("admin")
