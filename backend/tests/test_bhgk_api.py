# BHGK backend regression: public submit/validation, letters, tracking, admin security & admin features
import io
import json
from datetime import date, timedelta

import pytest
import requests
from docx import Document

from backend.tests.conftest import BASE_URL

API = f"{BASE_URL}/api"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100


def next_weekday(min_days=3):
    d = date.today() + timedelta(days=min_days)
    while d.weekday() > 4:
        d += timedelta(days=1)
    return d


def kl_data(**over):
    d = {"instansi": "TEST_SMA Negeri 1", "jenjang": "SMA", "alamat": "Jl. Test 1", "kota": "Bandung",
         "penanggung_jawab": "TEST_Kepala", "jenis_kunjungan_1": "edukasi", "jenis_kunjungan_2": "",
         "laboratorium": "Lab Hidrolika", "tujuan": "Belajar", "tanggal": next_weekday().isoformat(),
         "waktu_mulai": "09:00", "waktu_selesai": "11:00", "jumlah_peserta": 20, "jumlah_pendamping": 2,
         "narahubung_nama": "TEST_Narahubung", "narahubung_jabatan": "Guru",
         "narahubung_email": "test_kl_api@example.com", "narahubung_telepon": "081234567890"}
    d.update(over)
    return d


def pkl_data(**over):
    s = date.today() + timedelta(days=10)
    d = {"universitas": "TEST_Universitas", "fakultas": "Teknik", "program_studi_pt": "Sipil", "alamat": "Jl. Kampus",
         "nama": "TEST_Mahasiswa", "nim": "1234567", "program_studi": "Teknik Sipil", "bidang_minat": "Hidrolika",
         "topik": "Topik PKL", "telepon": "081234567890", "email": "test_pkl_api@example.com",
         "tanggal_mulai": s.isoformat(), "tanggal_selesai": (s + timedelta(days=30)).isoformat()}
    d.update(over)
    return d


def submit(t, data, files=None, agree=True):
    files = files or []
    form = [("payload", (None, json.dumps({"agree": agree, "data": data})))]
    for key, (name, content) in files:
        form.append(("doc_keys", (None, key)))
        form.append(("files", (name, content)))
    return requests.post(f"{API}/applications/{t}", files=form, timeout=60)


def docx_text(b):
    doc = Document(io.BytesIO(b))
    parts = [p.text for p in doc.paragraphs]
    for t in doc.tables:
        for r in t.rows:
            parts += [c.text for c in r.cells]
    return "\n".join(parts)


@pytest.fixture(scope="module")
def kl_app(created_app_ids):
    r = submit("kl", kl_data(), files=[("proposal", ("TEST_p.png", PNG))])
    assert r.status_code == 200, r.text
    d = r.json()
    created_app_ids.append(d["id"])
    return d


@pytest.fixture(scope="module")
def pkl_app(created_app_ids):
    r = submit("pkl", pkl_data())
    assert r.status_code == 200, r.text
    d = r.json()
    created_app_ids.append(d["id"])
    return d


# ---- Public / validation ----
class TestPublic:
    def test_settings(self):
        r = requests.get(f"{API}/public/settings")
        assert r.status_code == 200 and "doc_requirements" in r.json()

    def test_kl_submit(self, kl_app):
        import re
        assert re.match(r"^BHGK-KL-\d{4}-\d{4}$", kl_app["reg_no"])
        assert kl_app["status"] == "dikirim" and len(kl_app["access_code"]) == 8

    def test_pkl_submit(self, pkl_app):
        assert pkl_app["reg_no"].startswith("BHGK-PKL-2026-")

    @pytest.mark.parametrize("over,field", [
        ({"tanggal": (date.today() + timedelta(days=1)).isoformat()}, "tanggal"),
        ({"waktu_selesai": "08:30"}, "waktu_selesai"),
        ({"waktu_mulai": "07:00"}, "waktu_mulai"),
        ({"narahubung_email": "bad"}, "narahubung_email"),
        ({"narahubung_telepon": "12"}, "narahubung_telepon"),
        ({"jenjang": "Perguruan Tinggi"}, "fakultas"),
        ({"instansi": ""}, "instansi"),
    ])
    def test_kl_validation(self, over, field):
        r = submit("kl", kl_data(**over))
        assert r.status_code == 400, r.text
        assert field in r.json()["detail"]["fields"]

    def test_kl_weekend(self):
        d = date.today() + timedelta(days=3)
        while d.weekday() != 5:
            d += timedelta(days=1)
        r = submit("kl", kl_data(tanggal=d.isoformat()))
        assert r.status_code == 400 and "tanggal" in r.json()["detail"]["fields"]

    def test_pkl_validation(self):
        r = submit("pkl", pkl_data(nim="1@", tanggal_selesai=date.today().isoformat()))
        assert r.status_code == 400
        f = r.json()["detail"]["fields"]
        assert "nim" in f

    def test_pkl_end_before_start(self):
        s = date.today() + timedelta(days=10)
        r = submit("pkl", pkl_data(tanggal_selesai=(s - timedelta(days=1)).isoformat()))
        assert r.status_code == 400 and "tanggal_selesai" in r.json()["detail"]["fields"]

    def test_no_agree(self):
        assert submit("kl", kl_data(), agree=False).status_code == 400

    def test_bad_file_ext(self):
        r = submit("kl", kl_data(), files=[("proposal", ("x.exe", b"MZ0000"))])
        assert r.status_code == 400

    def test_fake_png(self):
        r = submit("kl", kl_data(), files=[("proposal", ("x.png", b"notapng"))])
        assert r.status_code == 400

    def test_big_file(self):
        r = submit("kl", kl_data(), files=[("proposal", ("x.png", PNG + b"0" * (5 * 1024 * 1024 + 10)))])
        assert r.status_code == 400


# ---- Draft letter ----
class TestLetters:
    def test_draft_docx_no_placeholders(self):
        r = requests.post(f"{API}/letters/draft?format=docx", json={"type": "kl", "data": kl_data()})
        assert r.status_code == 200
        txt = docx_text(r.content)
        for bad in ("{{", "undefined", "None", "null"):
            assert bad not in txt, bad
        assert "dan kunjungan" not in txt
        assert "kunjungan edukasi" in txt
        assert "(diisi oleh instansi pemohon)" in txt

    def test_draft_two_kunjungan(self):
        r = requests.post(f"{API}/letters/draft?format=docx", json={"type": "kl", "data": kl_data(jenis_kunjungan_2="studi")})
        assert "kunjungan edukasi dan kunjungan studi" in docx_text(r.content)

    def test_draft_pdf(self):
        r = requests.post(f"{API}/letters/draft?format=pdf", json={"type": "pkl", "data": pkl_data()})
        assert r.status_code == 200 and r.content.startswith(b"%PDF")

    def test_pkl_letter_text(self):
        r = requests.post(f"{API}/letters/draft?format=docx", json={"type": "pkl", "data": pkl_data()})
        txt = docx_text(r.content)
        assert "TEST_Mahasiswa" in txt and "1234567" in txt and "Teknik" in txt
        assert "{{" not in txt and "None" not in txt


# ---- Tracking ----
class TestTracking:
    def test_track_me_no_token(self):
        assert requests.get(f"{API}/track/me").status_code == 401

    def test_request_otp(self, kl_app):
        r = requests.post(f"{API}/track/request-otp", json={"reg_no": kl_app["reg_no"], "email": "test_kl_api@example.com"})
        assert r.status_code == 200 and r.json()["email_configured"] is False

    def test_wrong_code(self, kl_app):
        r = requests.post(f"{API}/track/verify", json={"reg_no": kl_app["reg_no"], "email": "test_kl_api@example.com", "code": "WRONG123"})
        assert r.status_code == 401

    def test_wrong_email(self, kl_app):
        r = requests.post(f"{API}/track/verify", json={"reg_no": kl_app["reg_no"], "email": "test_budi@example.com", "code": kl_app["access_code"]})
        assert r.status_code == 401

    def test_verify_and_me(self, kl_app):
        r = requests.post(f"{API}/track/verify", json={"reg_no": kl_app["reg_no"].lower(), "email": "TEST_KL_API@example.com", "code": kl_app["access_code"]})
        assert r.status_code == 200
        me = requests.get(f"{API}/track/me", headers={"X-Track-Token": r.json()["token"]})
        assert me.status_code == 200
        d = me.json()
        assert d["reg_no"] == kl_app["reg_no"] and d["status"] == "dikirim" and len(d["history"]) >= 1
        assert len(d["attachments"]) == 1

    def test_track_letter_pdf(self, kl_app):
        tok = kl_app["track_token"]
        r = requests.get(f"{API}/track/letter?format=pdf", headers={"X-Track-Token": tok})
        assert r.status_code == 200 and r.content.startswith(b"%PDF")
        r = requests.get(f"{API}/track/letter?format=docx", headers={"X-Track-Token": tok})
        txt = docx_text(r.content)
        assert kl_app["reg_no"] in txt or "{{" not in txt
        assert "undefined" not in txt and "None" not in txt


# ---- Admin security ----
ADMIN_GETS = ["/admin/applications", "/admin/stats", "/admin/settings", "/admin/whatsapp", "/admin/users",
              "/admin/templates/kl", "/admin/notifications", "/admin/activity", "/admin/backup",
              "/admin/applications/export"]


class TestAdminSecurity:
    @pytest.mark.parametrize("path", ADMIN_GETS)
    def test_no_token(self, path):
        assert requests.get(f"{API}{path}").status_code == 401

    @pytest.mark.parametrize("path", ADMIN_GETS)
    def test_member(self, path, member_headers):
        assert requests.get(f"{API}{path}", headers=member_headers).status_code == 403

    def test_me_member(self, member_headers):
        r = requests.get(f"{API}/me", headers=member_headers)
        assert r.status_code == 200 and r.json()["role"] == "member"

    def test_attachment_no_token(self, kl_app, admin_headers):
        d = requests.get(f"{API}/admin/applications/{kl_app['id']}", headers=admin_headers).json()
        att = d["attachments"][0]["id"]
        assert requests.get(f"{API}/admin/attachments/{att}").status_code == 401
        assert requests.get(f"{API}/admin/attachments/{att}", headers=admin_headers).content.startswith(b"\x89PNG")


# ---- Admin features ----
class TestAdmin:
    def test_me_admin(self, admin_headers):
        assert requests.get(f"{API}/me", headers=admin_headers).json()["role"] == "admin"

    def test_stats(self, admin_headers):
        r = requests.get(f"{API}/admin/stats", headers=admin_headers)
        assert r.status_code == 200, r.text
        print(list(r.json().keys()))

    def test_list_search(self, admin_headers, kl_app):
        r = requests.get(f"{API}/admin/applications", params={"q": kl_app["reg_no"]}, headers=admin_headers)
        assert r.json()["total"] == 1
        r = requests.get(f"{API}/admin/applications", params={"type": "pkl", "q": "TEST_Mahasiswa"}, headers=admin_headers)
        assert all(i["type"] == "pkl" for i in r.json()["items"])

    def test_export(self, admin_headers):
        r = requests.get(f"{API}/admin/applications/export?format=csv", headers=admin_headers)
        assert r.status_code == 200 and "Nomor Registrasi" in r.content.decode("utf-8-sig")
        r = requests.get(f"{API}/admin/applications/export?format=xlsx", headers=admin_headers)
        assert r.status_code == 200 and r.content.startswith(b"PK")

    def test_status_flow(self, admin_headers, kl_app):
        u = f"{API}/admin/applications/{kl_app['id']}/status"
        assert requests.post(u, json={"status": "diperiksa"}, headers=admin_headers).json()["status"] == "diperiksa"
        assert requests.post(u, json={"status": "ditolak"}, headers=admin_headers).status_code == 400
        assert requests.post(u, json={"status": "perbaikan"}, headers=admin_headers).status_code == 400
        r = requests.post(u, json={"status": "perbaikan", "revision_sections": ["kunjungan"],
                                   "revision_note": "Ubah jumlah peserta"}, headers=admin_headers)
        assert r.status_code == 200 and r.json()["revision"]["sections"] == ["kunjungan"]

    def test_revision_by_applicant(self, kl_app):
        tok = kl_app["track_token"]
        me = requests.get(f"{API}/track/me", headers={"X-Track-Token": tok}).json()
        assert me["status"] == "perbaikan" and me["data"]["jumlah_peserta"] == 20
        r = requests.post(f"{API}/track/revise", headers={"X-Track-Token": tok},
                          files=[("payload", (None, json.dumps({"data": {"jumlah_peserta": 25}, "note": "ok"})))])
        assert r.status_code == 200 and r.json()["status"] == "dikirim"

    def test_note_and_edit(self, admin_headers, kl_app):
        r = requests.post(f"{API}/admin/applications/{kl_app['id']}/notes", json={"text": "TEST note"}, headers=admin_headers)
        assert r.status_code == 200
        r = requests.patch(f"{API}/admin/applications/{kl_app['id']}/data", json={"data": {"kota": "TEST_Kota"}, "reason": "t"}, headers=admin_headers)
        assert r.status_code == 200 and r.json()["changes"][0]["field"] == "kota"
        d = requests.get(f"{API}/admin/applications/{kl_app['id']}", headers=admin_headers).json()
        assert d["data"]["kota"] == "TEST_Kota" and d["data"]["jumlah_peserta"] == 25
        assert any(h.get("changes") for h in d["history"])
        assert d["application"]["internal_notes"][0]["text"] == "TEST note"
        assert len(d["generated"]) >= 2

    def test_reject(self, admin_headers, pkl_app):
        r = requests.post(f"{API}/admin/applications/{pkl_app['id']}/status", json={"status": "ditolak", "reason": "TEST alasan"}, headers=admin_headers)
        assert r.status_code == 200 and r.json()["rejection_reason"] == "TEST alasan"

    def test_admin_letter(self, admin_headers, kl_app):
        r = requests.get(f"{API}/admin/applications/{kl_app['id']}/letter?format=docx", headers=admin_headers)
        txt = docx_text(r.content)
        assert "TEST_Kota" in txt or "TEST_SMA" in txt
        r = requests.get(f"{API}/admin/applications/{kl_app['id']}/letter?format=pdf", headers=admin_headers)
        assert r.content.startswith(b"%PDF")

    def test_templates(self, admin_headers):
        r = requests.get(f"{API}/admin/templates/kl", headers=admin_headers)
        d = r.json()
        assert d["active"]["active"] and len(d["placeholders"]) > 0
        assert all(p["connected"] for p in d["placeholders"])
        pv = requests.get(f"{API}/admin/templates/item/{d['active']['id']}/preview", headers=admin_headers)
        assert pv.status_code == 200
        bad = requests.post(f"{API}/admin/templates/kl", files={"file": ("x.txt", b"hello")}, headers=admin_headers)
        assert bad.status_code == 400

    def test_whatsapp(self, admin_headers):
        r = requests.get(f"{API}/admin/whatsapp", headers=admin_headers).json()
        print("WA", r)
        assert r["to_number"] == "000000000000"
        t = requests.post(f"{API}/admin/whatsapp/test", headers=admin_headers)
        assert t.status_code == 200
        print("WA test", t.json().get("status"))
        rt = requests.post(f"{API}/admin/notifications/{t.json()['id']}/retry", headers=admin_headers)
        assert rt.status_code == 200
        bad = requests.put(f"{API}/admin/whatsapp", json={"enabled": True, "to_number": "abc"}, headers=admin_headers)
        assert bad.status_code == 400

    def test_users(self, admin_headers):
        r = requests.get(f"{API}/admin/users", headers=admin_headers)
        assert r.status_code == 200 and len(r.json()["users"]) >= 2

    def test_settings_bad_int(self, admin_headers):
        r = requests.put(f"{API}/admin/settings", json={"max_upload_mb": "abc"}, headers=admin_headers)
        assert r.status_code == 400, f"got {r.status_code}"
