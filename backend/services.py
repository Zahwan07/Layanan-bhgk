import asyncio
import re
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from bson import Binary
from fastapi import HTTPException, Request, UploadFile

import letters
from core import (db, new_id, now_iso, get_settings, put_object, logger, ALLOWED_EXT, MAGIC, EMAIL_RE, PHONE_RE,
                  NIM_RE, APP_NAME, STATUSES, TYPE_CODE, normalize_phone)

JENJANG = ["SD", "SMP", "SMA", "SMK", "Perguruan Tinggi", "Instansi/Lembaga", "Lainnya"]
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

# key, label, required, kind, maxlen
SPECS = {
    "kl": [
        ("instansi", "Nama instansi/sekolah/universitas", True, "text", 200),
        ("jenjang", "Jenjang pendidikan", True, "choice", 40),
        ("fakultas", "Fakultas", False, "text", 150),
        ("jurusan", "Jurusan/program studi", False, "text", 150),
        ("alamat", "Alamat lengkap instansi", True, "text", 400),
        ("kota", "Kota/Kabupaten", True, "text", 100),
        ("penanggung_jawab", "Nama penanggung jawab instansi", True, "text", 150),
        ("jenis_kunjungan_1", "Jenis/tujuan kunjungan pertama", True, "text", 150),
        ("jenis_kunjungan_2", "Jenis/tujuan kunjungan kedua", False, "text", 150),
        ("laboratorium", "Laboratorium/fasilitas yang dikunjungi", True, "text", 200),
        ("tujuan", "Tujuan kunjungan", True, "text", 1000),
        ("tanggal", "Tanggal kunjungan", True, "date", 10),
        ("waktu_mulai", "Waktu mulai", True, "time", 5),
        ("waktu_selesai", "Waktu selesai", True, "time", 5),
        ("jumlah_peserta", "Jumlah peserta", True, "int", 1000),
        ("jumlah_pendamping", "Jumlah pendamping", True, "int0", 200),
        ("keterangan", "Keterangan tambahan", False, "text", 2000),
        ("narahubung_nama", "Nama lengkap narahubung", True, "text", 150),
        ("narahubung_jabatan", "Jabatan narahubung", True, "text", 150),
        ("narahubung_email", "Email narahubung", True, "email", 150),
        ("narahubung_telepon", "Nomor telepon/WhatsApp narahubung", True, "phone", 20),
        ("nomor_surat", "Nomor surat", False, "text", 100),
        ("lampiran", "Lampiran", False, "text", 100),
        ("tempat", "Tempat kunjungan", False, "text", 200),
    ],
    "pkl": [
        ("universitas", "Nama universitas/perguruan tinggi", True, "text", 200),
        ("fakultas", "Fakultas", True, "text", 150),
        ("program_studi_pt", "Program studi", True, "text", 150),
        ("alamat", "Alamat perguruan tinggi", True, "text", 400),
        ("dosen_pembimbing", "Dosen pembimbing/penanggung jawab", False, "text", 150),
        ("email_institusi", "Email institusi/penanggung jawab", False, "email", 150),
        ("nama", "Nama lengkap mahasiswa", True, "text", 150),
        ("nim", "NIM", True, "nim", 20),
        ("program_studi", "Program studi mahasiswa", True, "text", 150),
        ("bidang_minat", "Bidang minat", True, "text", 150),
        ("topik", "Topik/judul kegiatan PKL", True, "text", 300),
        ("telepon", "Nomor telepon/WhatsApp", True, "phone", 20),
        ("email", "Email mahasiswa", True, "email", 150),
        ("tanggal_mulai", "Tanggal mulai PKL", True, "date", 10),
        ("tanggal_selesai", "Tanggal selesai PKL", True, "date", 10),
        ("keterangan", "Keterangan tambahan", False, "text", 2000),
        ("nomor_surat", "Nomor surat", False, "text", 100),
        ("lampiran", "Lampiran", False, "text", 100),
    ],
}
SECTIONS = {
    "kl": {"instansi": "Informasi Instansi", "kunjungan": "Informasi Kunjungan", "narahubung": "Informasi Narahubung",
           "dokumen": "Dokumen Pendukung"},
    "pkl": {"perguruan_tinggi": "Informasi Perguruan Tinggi", "mahasiswa": "Identitas Mahasiswa",
            "pelaksanaan": "Informasi Pelaksanaan PKL", "dokumen": "Dokumen Pendukung"},
}


def validate_data(app_type: str, raw: dict, settings: dict, check_schedule: bool = True) -> dict:
    out, errors = {}, {}
    for key, label, required, kind, maxlen in SPECS[app_type]:
        v = raw.get(key)
        v = "" if v is None else str(v).strip()
        if not v:
            if required:
                errors[key] = f"{label} wajib diisi"
            out[key] = ""
            continue
        if kind in ("text", "email", "nim") and len(v) > maxlen:
            errors[key] = f"{label} maksimal {maxlen} karakter"
        elif kind == "email" and not EMAIL_RE.match(v):
            errors[key] = "Format email tidak valid"
        elif kind == "phone":
            v = normalize_phone(v)
            if not PHONE_RE.match(v):
                errors[key] = "Nomor telepon tidak valid (contoh: 081234567890)"
        elif kind == "nim" and not NIM_RE.match(v):
            errors[key] = "NIM harus 5–20 karakter berisi angka/huruf"
        elif kind == "choice" and v not in JENJANG:
            errors[key] = f"{label} tidak valid"
        elif kind == "date":
            try:
                date.fromisoformat(v)
            except ValueError:
                errors[key] = "Tanggal tidak valid"
        elif kind == "time" and not TIME_RE.match(v):
            errors[key] = "Waktu tidak valid"
        elif kind in ("int", "int0"):
            if not v.isdigit() or int(v) < (1 if kind == "int" else 0) or int(v) > maxlen:
                errors[key] = f"{label} harus angka {1 if kind == 'int' else 0}–{maxlen}"
            else:
                v = int(v)
        out[key] = v
    today = datetime.now(ZoneInfo("Asia/Jakarta")).date()
    lead = timedelta(days=int(settings.get("min_lead_days") or 0))
    if app_type == "kl":
        if out.get("jenjang") == "Perguruan Tinggi":
            for k, lbl in (("fakultas", "Fakultas"), ("jurusan", "Jurusan/program studi")):
                if not out.get(k):
                    errors[k] = f"{lbl} wajib diisi untuk perguruan tinggi"
        if "tanggal" not in errors and out.get("tanggal") and check_schedule:
            d = date.fromisoformat(out["tanggal"])
            if d < today + lead:
                errors["tanggal"] = f"Tanggal kunjungan minimal {lead.days} hari dari hari ini"
            elif d.weekday() not in (settings.get("service_days") or []):
                errors["tanggal"] = "Tanggal tersebut di luar hari layanan BHGK"
        if out.get("waktu_mulai") and out.get("waktu_selesai") and "waktu_mulai" not in errors:
            if out["waktu_selesai"] <= out["waktu_mulai"]:
                errors["waktu_selesai"] = "Waktu selesai harus setelah waktu mulai"
            elif check_schedule and (out["waktu_mulai"] < settings["service_start"]
                                     or out["waktu_selesai"] > settings["service_end"]):
                errors["waktu_mulai"] = (f"Waktu kunjungan harus dalam jam layanan "
                                         f"{settings['service_start']}–{settings['service_end']}")
    else:
        if out.get("tanggal_mulai") and "tanggal_mulai" not in errors and check_schedule:
            if date.fromisoformat(out["tanggal_mulai"]) < today + lead:
                errors["tanggal_mulai"] = f"Tanggal mulai minimal {lead.days} hari dari hari ini"
        if out.get("tanggal_mulai") and out.get("tanggal_selesai") and not ({"tanggal_mulai", "tanggal_selesai"} & set(errors)):
            if out["tanggal_selesai"] < out["tanggal_mulai"]:
                errors["tanggal_selesai"] = "Tanggal selesai tidak boleh lebih awal dari tanggal mulai"
    if errors:
        raise HTTPException(status_code=400, detail={"message": "Periksa kembali data yang diisi", "fields": errors})
    return out


def summary_fields(app_type: str, data: dict) -> dict:
    if app_type == "kl":
        return {"applicant_name": data["narahubung_nama"], "applicant_email": data["narahubung_email"].lower(),
                "institution": data["instansi"], "activity_date": data["tanggal"], "activity_end": data["tanggal"]}
    return {"applicant_name": data["nama"], "applicant_email": data["email"].lower(),
            "institution": data["universitas"], "activity_date": data["tanggal_mulai"],
            "activity_end": data["tanggal_selesai"]}


def details_collection(app_type: str):
    return db.visit_details if app_type == "kl" else db.pkl_details


async def get_details(app: dict) -> dict:
    doc = await details_collection(app["type"]).find_one({"application_id": app["id"]}, {"_id": 0})
    return (doc or {}).get("data", {})


async def save_details(app: dict, data: dict):
    await details_collection(app["type"]).update_one({"application_id": app["id"]},
                                                     {"$set": {"data": data, "updated_at": now_iso()}}, upsert=True)


async def next_reg_no(app_type: str) -> str:
    year = datetime.now(timezone.utc).year
    key = f"{TYPE_CODE[app_type]}-{year}"
    doc = await db.counters.find_one_and_update({"id": key}, {"$inc": {"seq": 1}}, upsert=True, return_document=True)
    return f"BHGK-{TYPE_CODE[app_type]}-{year}-{doc['seq']:04d}"


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "")


def origin_of(request: Request) -> str:
    origin = request.headers.get("origin")
    if origin:
        return origin.rstrip("/")
    host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
    return f"https://{host.split(',')[0].strip()}"


async def rate_limit(key: str, limit: int, window_minutes: int = 60):
    since = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
    if await db.rate_events.count_documents({"key": key, "created_at": {"$gte": since}}) >= limit:
        raise HTTPException(status_code=429, detail="Terlalu banyak permintaan. Coba lagi nanti.")
    await db.rate_events.insert_one({"key": key, "created_at": datetime.now(timezone.utc)})


async def read_files(files: list[UploadFile], doc_keys: list[str], app_type: str, settings: dict) -> list[dict]:
    max_bytes = int(settings.get("max_upload_mb") or 5) * 1024 * 1024
    reqs = {r["key"]: r["label"] for r in settings["doc_requirements"][app_type]}
    if len(files) != len(doc_keys):
        raise HTTPException(status_code=400, detail="Data dokumen tidak lengkap")
    if len(files) > 15:
        raise HTTPException(status_code=400, detail="Maksimal 15 dokumen")
    out = []
    for f, key in zip(files, doc_keys):
        if key not in reqs:
            raise HTTPException(status_code=400, detail=f"Jenis dokumen tidak dikenal: {key}")
        name = (f.filename or "").strip()
        ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
        if ext not in ALLOWED_EXT:
            raise HTTPException(status_code=400, detail=f"Format {name} tidak didukung (PDF, DOC, DOCX, JPG, JPEG, PNG)")
        data = await f.read()
        if len(data) > max_bytes:
            raise HTTPException(status_code=400, detail=f"Ukuran {name} melebihi {settings['max_upload_mb']} MB")
        if not data or not any(data.startswith(m) for m in MAGIC[ext]):
            raise HTTPException(status_code=400, detail=f"Isi file {name} tidak sesuai dengan formatnya")
        out.append({"key": key, "label": reqs[key], "filename": name[:200], "ext": ext, "data": data})
    return out


async def store_files(app: dict, items: list[dict], source: str) -> list[dict]:
    saved = []
    for it in items:
        path = f"{APP_NAME}/applications/{app['id']}/{new_id()}.{it['ext']}"
        res = await asyncio.to_thread(put_object, path, it["data"], ALLOWED_EXT[it["ext"]])
        rec = {"id": new_id(), "application_id": app["id"], "doc_key": it["key"], "doc_label": it["label"],
               "filename": it["filename"], "content_type": ALLOWED_EXT[it["ext"]], "size": len(it["data"]),
               "storage_path": res["path"], "source": source, "is_deleted": False, "uploaded_at": now_iso()}
        await db.attachments.insert_one(rec)
        rec.pop("_id", None)
        saved.append(rec)
    return saved


# ---------- Templates & letters ----------
async def ensure_default_templates():
    for t in ("kl", "pkl"):
        if not await db.templates.find_one({"type": t}, {"_id": 0, "id": 1}):
            content = await asyncio.to_thread(letters.build_default_template, t)
            await db.templates.insert_one({"id": new_id(), "type": t, "version": 1,
                                           "label": "Template bawaan sistem", "filename": f"template_{t}_bawaan.docx",
                                           "content": Binary(content), "active": True, "created_by": "sistem",
                                           "created_at": now_iso()})


async def active_template(app_type: str) -> dict:
    tpl = await db.templates.find_one({"type": app_type, "active": True})
    if not tpl:
        await ensure_default_templates()
        tpl = await db.templates.find_one({"type": app_type, "active": True})
    return tpl


async def render_letter(app_type: str, data: dict, meta: dict, fmt: str, tpl: dict | None = None):
    tpl = tpl or await active_template(app_type)
    s = await get_settings()
    meta = {**meta, "default_place": s["default_place"]}
    ctx = letters.make_context(app_type, data, meta, s["template_mapping"].get(app_type, {}))

    def work():
        docx = letters.fill_docx(bytes(tpl["content"]), ctx)
        if fmt == "docx":
            return docx
        blocks = letters.docx_to_blocks(docx)
        return blocks if fmt == "json" else letters.blocks_to_pdf(blocks)
    try:
        return await asyncio.to_thread(work)
    except Exception as e:
        logger.error("letter render failed: %s", e)
        raise HTTPException(status_code=500, detail="Gagal membuat surat dari template. Periksa template surat.")


def letter_filename(app_type: str, reg_no: str, fmt: str) -> str:
    base = "Surat_Permohonan_PKL" if app_type == "pkl" else "Surat_Permohonan_Kunjungan_Lab"
    return f"{base}_{reg_no or 'DRAF'}.{fmt}"


async def store_generated(app: dict, data: dict):
    meta = {"reg_no": app["reg_no"], "created_at": app["created_at"]}
    tpl = await active_template(app["type"])
    for fmt, ctype in (("docx", ALLOWED_EXT["docx"]), ("pdf", "application/pdf")):
        try:
            content = await render_letter(app["type"], data, meta, fmt, tpl)
            path = f"{APP_NAME}/generated/{app['id']}/{new_id()}.{fmt}"
            res = await asyncio.to_thread(put_object, path, content, ctype)
            await db.generated_documents.insert_one({
                "id": new_id(), "application_id": app["id"], "format": fmt, "storage_path": res["path"],
                "filename": letter_filename(app["type"], app["reg_no"], fmt), "template_id": tpl["id"],
                "template_version": tpl["version"], "size": len(content), "created_at": now_iso()})
        except Exception as e:
            logger.error("store generated %s failed: %s", fmt, e)


def public_view(app: dict) -> dict:
    keys = ["id", "reg_no", "type", "status", "applicant_name", "institution", "activity_date", "activity_end",
            "created_at", "updated_at", "revision", "rejection_reason"]
    out = {k: app.get(k) for k in keys}
    out["status_label"] = STATUSES[app["status"]]
    return out
