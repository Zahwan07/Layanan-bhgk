# Sistem Layanan Permohonan BHGK

The online application system of **Balai Hidrolika dan Geoteknik Keairan (BHGK)**, Kementerian Pekerjaan Umum. It handles two services:

- **Kunjungan Laboratorium (KL):** laboratory visits for schools, universities and institutions.
- **Praktik Kerja Lapangan (PKL):** internships for university students.

Applicants fill in a 5-step form. The system then:
- assigns a registration number (`BHGK-KL-2026-0001` / `BHGK-PKL-2026-0001`),
- generates the request letter as **Word (.docx)** and **PDF** from a DOCX template,
- notifies the WhatsApp Care Centre and sends emails.

Applicants track their application without an account. BHGK officers work in a protected admin dashboard.

---

## Contents
1. [Features](#1-features)
2. [Tech stack](#2-tech-stack)
3. [Project structure](#3-project-structure)
4. [Prerequisites](#4-prerequisites)
5. [Environment variables](#5-environment-variables)
6. [Running the app (step by step)](#6-running-the-app-step-by-step)
7. [First admin account](#7-first-admin-account)
8. [Activating email (SMTP)](#8-activating-email-smtp)
9. [Activating WhatsApp Care Centre (Cloud API)](#9-activating-whatsapp-care-centre-cloud-api)
10. [Letter templates (DOCX placeholders)](#10-letter-templates-docx-placeholders)
11. [How to use the app](#11-how-to-use-the-app)
12. [API overview](#12-api-overview)
13. [Database collections](#13-database-collections)
14. [Testing](#14-testing)
15. [Troubleshooting](#15-troubleshooting)
16. [Before going to production](#16-before-going-to-production)

---

## 1. Features

**Public site (Indonesian UI)**
- Pages: Beranda (two service cards), Panduan, Lacak Permohonan, Kontak, Pernyataan Privasi.
- Multi-step forms with:
  - a step indicator and required fields marked with `*`,
  - live validation of email, phone/WhatsApp, NIM, dates, times and service hours,
  - draft auto-save in the browser, plus a "Simpan Draf" button,
  - a review page and an agreement checkbox before submitting.
- Automatic fields:
  - the visit day is filled from the chosen date,
  - the PKL duration is calculated from the date range,
  - an end date earlier than the start date is rejected.
- Document upload: PDF, DOC, DOCX, JPG, JPEG or PNG, up to 5 MB per file by default. Admins decide which documents are required.
- **Pratinjau Surat:** an A4 preview with a **DRAF** watermark, plus Word and PDF downloads.
- Success page: registration number and a one-time **tracking access code**.
- Tracking:
  - verification uses the registration number, the email, and either an email OTP (when SMTP is configured) or the access code,
  - the six statuses are Dikirim, Dalam Pemeriksaan, Perlu Perbaikan, Disetujui, Ditolak and Selesai,
  - the full status history is shown,
  - when a revision is requested, the applicant can correct the data and documents.
- Spam protection: a honeypot field, per-IP rate limits, and server-side validation of every field and file (extension, size and file signature).

**Admin dashboard (`/admin`, login required)**
- **Dashboard:** summary counters and three charts (applications per month, PKL vs KL, applications per status).
- **Manajemen Permohonan:** search, filters (service, status, submission date range), sorting, and CSV/Excel export.
- **Application detail:**
  - all submitted data and attachments, with downloads,
  - the generated letter in Word and PDF,
  - status changes, including a rejection reason or a revision request per section,
  - internal notes,
  - data edits with a field-level change history,
  - deletion with a written reason.
- **Pengaturan Template Surat:**
  - upload DOCX templates and keep version history (older versions can be re-activated),
  - see which placeholders are connected and which are not,
  - map custom placeholders to form variables,
  - preview a template with sample data.
- **Integrasi WhatsApp Care Centre:**
  - destination number (default `000000000000`) and an on/off switch,
  - API connection status and a test message,
  - delivery history with a retry button.
- **Pengaturan Email:** SMTP status, test email, email history.
- **Pengaturan Website:**
  - name, logo, colours, address and contact details,
  - notification recipients, upload size limit and document requirements,
  - service days and hours, minimum lead days and quotas,
  - confirmation message and email templates.
- **Manajemen Admin:** add admins by email, change roles, deactivate accounts.
- **Riwayat Aktivitas & Notifikasi** and **Data & Cadangan** (JSON backup).

**Notifications**
- Email to the applicant: on submission (registration number and tracking instructions), on every status change, and on important data edits.
- Email to admins: new applications, uploaded documents, and revisions sent by applicants.
- WhatsApp to the Care Centre: on every new application. The message follows the format in the brief and includes a secure link that only signed-in admins can open.
- A failed or unconfigured email or WhatsApp **never** cancels a submission. The status is stored as `Belum dikonfigurasi` or `Gagal dikirim`, and the system retries automatically every 5 minutes, up to 5 attempts.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19 (Create React App + CRACO), Tailwind CSS, shadcn/ui, TanStack Query, Recharts, lucide-react |
| Admin login | Clerk (`@clerk/react`): email + password, session tokens verified by the backend |
| Backend | FastAPI (Python 3.11), Motor (async MongoDB driver) |
| Database | MongoDB |
| File storage | Emergent Object Storage (private; files are served only through authorised backend routes) |
| Letters | `docxtpl` fills the DOCX placeholders, `python-docx` builds the default templates, `reportlab` renders the PDF |
| Export | `openpyxl` (Excel), `csv` |
| Email | SMTP (`smtplib`) |
| WhatsApp | Meta WhatsApp Business Cloud API (Graph API) |

---

## 3. Project structure

```
/app
├── backend/
│   ├── server.py          # App entry: public routes (submit, tracking, draft letter), startup tasks, indexes
│   ├── admin_routes.py    # /api/me and every /api/admin/* route
│   ├── services.py        # Server-side validation rules, reg numbers, file handling, letter rendering
│   ├── letters.py         # Variables, default DOCX templates, fill + DOCX→PDF/preview renderer
│   ├── notify.py          # Email/WhatsApp queue, delivery, retry loop, message formats
│   ├── core.py            # DB client, settings defaults, roles/authorisation, object storage
│   ├── clerk_auth.py      # Clerk config endpoint, token verification, production proxy
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── public/images/     # Hero/login photos (stored locally)
│   ├── src/
│   │   ├── App.js         # Routes
│   │   ├── forms/config.js            # Form steps, fields and client-side validation
│   │   ├── pages/                     # Public pages (Landing, ApplyPage, TrackPage, ...)
│   │   ├── pages/admin/               # Admin pages
│   │   ├── components/                # site/, form/, letter/, track/, admin/, auth/, ui/ (shadcn)
│   │   └── lib/                       # api.js, adminApi.js, format.js, siteSettings.js
│   ├── package.json
│   └── .env
└── memory/
    ├── PRD.md
    └── test_credentials.md
```

---

## 4. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Python | 3.11+ | Backend |
| Node.js | 18+ (tested on 24) | Frontend |
| Yarn | 1.x | **Use yarn, not npm** |
| MongoDB | 5.0+ | Local install or MongoDB Atlas |
| Fonts | Liberation fonts | PDF rendering uses `/usr/share/fonts/truetype/liberation/LiberationSerif-*.ttf` |

Install the Liberation fonts on Debian/Ubuntu:

```bash
sudo apt-get install -y fonts-liberation
```

> **On the Emergent platform** everything above is already installed and running. The frontend (port 3000) and the backend (port 8001) are managed by `supervisor`, and both hot-reload. Skip to [section 7](#7-first-admin-account).

---

## 5. Environment variables

### `backend/.env`

| Variable | Required | Description |
|---|---|---|
| `MONGO_URL` | Yes | MongoDB connection string, e.g. `mongodb://localhost:27017` |
| `DB_NAME` | Yes | Database name, e.g. `bhgk_layanan` |
| `CORS_ORIGINS` | Yes | Allowed frontend origins, comma separated, e.g. `http://localhost:3000` |
| `CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key (`pk_test_...` / `pk_live_...`). Managed automatically on Emergent |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key (`sk_test_...` / `sk_live_...`). Managed automatically on Emergent |
| `ADMIN_EMAIL` | Yes | Email(s) that automatically become admin on first sign-in, comma separated. **Currently a placeholder: `admin.bhgk@example.com`** |
| `EMERGENT_LLM_KEY` | Yes, for uploads | Key for Emergent Object Storage, where uploaded documents and generated letters are stored |
| `SMTP_HOST` | For email | SMTP server, e.g. `mail.pu.go.id` |
| `SMTP_PORT` | For email | `587` (STARTTLS) or `465` (SSL) |
| `SMTP_USER` | For email | SMTP username (leave empty if the server needs no login) |
| `SMTP_PASSWORD` | For email | SMTP password |
| `SMTP_FROM` | For email | Sender address, e.g. `Layanan BHGK <layanan@bhgk.go.id>` |
| `WHATSAPP_TOKEN` | For WhatsApp | Permanent access token of a Meta System User |
| `WHATSAPP_PHONE_NUMBER_ID` | For WhatsApp | Phone Number ID of the WhatsApp Business sender number |
| `WHATSAPP_API_VERSION` | Optional | Graph API version, default `v21.0` |

Example `backend/.env` for local development:

```env
MONGO_URL="mongodb://localhost:27017"
DB_NAME="bhgk_layanan"
CORS_ORIGINS="http://localhost:3000"
CLERK_PUBLISHABLE_KEY=pk_test_xxxxxxxxxxxxxxxx
CLERK_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxx
ADMIN_EMAIL=petugas@bhgk.go.id
EMERGENT_LLM_KEY=sk-emergent-xxxxxxxx
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
WHATSAPP_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_API_VERSION=v21.0
```

> Do not add comments inside `.env` files. Empty SMTP or WhatsApp values are fine: those channels then show **"Belum dikonfigurasi"** and the app keeps working.

### `frontend/.env`

| Variable | Description |
|---|---|
| `REACT_APP_BACKEND_URL` | Base URL of the backend, **without** `/api`. Locally: `http://localhost:8001` |

```env
REACT_APP_BACKEND_URL=http://localhost:8001
```

**On Emergent:** change keys in **Manage → Secrets** (or ask the agent). Do not edit `.env` lines for keys by hand.

---

## 6. Running the app (step by step)

### A. On the Emergent platform

Services are already running. Use these commands when needed:

```bash
sudo supervisorctl status                   # check services
sudo supervisorctl restart backend          # after changing backend .env or installing packages
sudo supervisorctl restart frontend         # after changing frontend .env or installing packages
tail -n 100 /var/log/supervisor/backend.err.log   # backend errors
tail -n 100 /var/log/supervisor/frontend.out.log  # frontend build output
```

Open the preview URL. The public site is at `/` and the admin dashboard at `/admin`.

### B. Locally (your own computer or server)

**1. Start MongoDB**

```bash
# Docker (easiest)
docker run -d --name bhgk-mongo -p 27017:27017 mongo:7
# or use a local MongoDB service / MongoDB Atlas connection string
```

**2. Backend**

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# create backend/.env as shown in section 5
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

> `requirements.txt` includes `emergentintegrations`, which is served from a private index. If `pip` cannot find it, run `pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/`, or remove that line. The app itself does not import it.

Check that the backend is up:

```bash
curl http://localhost:8001/api/
# {"message":"Layanan Permohonan BHGK"}
curl http://localhost:8001/api/clerk/config
# {"enabled":true, ...}   (enabled=false means the Clerk keys are missing)
```

On first start the backend automatically:
- creates the MongoDB indexes,
- writes the default website settings (WhatsApp number `000000000000`, no required documents, Monday–Friday from 08:00 to 15:00, at least 3 days ahead),
- creates **version 1 of both default letter templates** (PKL and Kunjungan Laboratorium),
- starts the notification retry loop.

**3. Frontend** (in a second terminal)

```bash
cd frontend
yarn install
# create frontend/.env with REACT_APP_BACKEND_URL=http://localhost:8001
yarn start
```

Open <http://localhost:3000>.

**4. Production build of the frontend (optional)**

```bash
cd frontend
yarn build        # output in frontend/build — serve it with any static web server
```

Serve `build/` so that every unknown path falls back to `index.html` (SPA routing), and route `/api/*` to the backend on port 8001.

### C. Clerk keys when running outside Emergent

Admin login uses Clerk. On Emergent the keys are created and managed for you. To run elsewhere:
1. Create a free application at <https://dashboard.clerk.com> and enable **Email + Password**.
2. Copy the **Publishable key** and the **Secret key** into `backend/.env` (`CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`).
3. Restart the backend. The frontend reads the publishable key at runtime from `GET /api/clerk/config`, so no frontend rebuild is needed.

---

## 7. First admin account

The app has **no dummy admin password**. Admin access is granted by email:

1. Set `ADMIN_EMAIL` to the official BHGK email(s), comma separated.
   - On Emergent: **Manage → Secrets → `ADMIN_EMAIL`**.
   - Locally: edit `backend/.env`, then restart the backend.
2. On the website, click **Login Admin** (top-right of the header), then **Sign up**.
3. Register with that email, verify it with the emailed code, and choose a password.
4. You land on `/admin` with full admin rights.

Other points:
- Further admins can be added from **Manajemen Admin → Tambah admin baru**. Enter their email; they then sign up the same way.
- An account whose email is not on the admin list sees "Akun belum memiliki akses admin" and cannot use the dashboard.
- Admins can be deactivated, or have their role changed, in the same menu. At least one active admin always remains.
- To change a password or profile, use the user menu (top-right), or **Manajemen Admin → Ganti sandi / profil saya**.

> The admin role is decided when an account first signs in. If someone signed in **before** their email was on the list, add them again from Manajemen Admin: this upgrades their existing account.

---

## 8. Activating email (SMTP)

1. Ask the BHGK / PU IT team for the SMTP server details (host, port, username, password, sender address).
2. Fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`. On Emergent, use **Manage → Secrets** or ask the agent to open the secure key card.
3. Restart the backend.
4. Go to **Admin → Pengaturan Email**. The status should say "Terkonfigurasi". Use **Kirim email uji coba** to send yourself a test.
5. In **Pengaturan Website**, fill in **Email penerima notifikasi permohonan**. These addresses receive the emails about new applications, uploads and revisions.

When SMTP is active:
- applicants receive OTP codes on the tracking page (the access code keeps working too),
- the confirmation and status emails are sent,
- previously queued emails with the status "Belum dikonfigurasi" are retried automatically within about 5 minutes.

Email texts can be edited in **Pengaturan Website → Template notifikasi email**, using variables such as `{{nama}}`, `{{nomor_registrasi}}`, `{{status}}` and `{{link_lacak}}`.

---

## 9. Activating WhatsApp Care Centre (Cloud API)

1. Create or open a **Meta Business** account and a **WhatsApp Business Account** at <https://business.facebook.com>.
2. In **Meta for Developers** (<https://developers.facebook.com>), create an app of type **Business** and add the **WhatsApp** product.
3. Register the **sender** phone number and copy its **Phone Number ID**.
4. Create a **System User** with WhatsApp permissions and generate a **permanent access token**.
5. Set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` (via Manage → Secrets on Emergent), then restart the backend.
6. Go to **Admin → Integrasi WhatsApp Care Centre**:
   - replace `000000000000` with the official Care Centre number in international format without `+` (e.g. `6281234567890`),
   - check that **Status koneksi API** shows "Terhubung",
   - click **Kirim pesan uji coba**.

**Free text vs. approved template.** Meta only delivers free-text messages if the recipient has messaged the sender in the last 24 hours. For reliable automatic notifications:
1. Create a **message template** in WhatsApp Manager, with 5 body parameters in this order: registration number, service, applicant name, institution, secure link.
2. Wait for Meta to approve it.
3. Enter its name and language code (e.g. `id`) under **Nama template pesan Meta**.

While WhatsApp is not configured, every submission still succeeds. The history shows "Belum dikonfigurasi", and those messages are retried automatically after the token is set.

The WhatsApp message contains a link to `/admin/permohonan/<id>`. It only opens for signed-in admins, so no applicant data is exposed publicly.

---

## 10. Letter templates (DOCX placeholders)

- Two default templates (PKL and Kunjungan Laboratorium), built from the brief, are created automatically as version 1.
- To use the official BHGK wording or letterhead:
  1. Open **Pengaturan Template Surat** and download the active template.
  2. Edit it in Microsoft Word and keep the placeholders.
  3. Upload it again. The new version becomes active, and older versions can be re-activated.
- Write each placeholder in one piece and in one formatting style, e.g. `{{ nama_mahasiswa }}`. Jinja conditions such as `{% if jenis_kunjungan_2 %}...{% endif %}` are supported.

**PKL variables:** `nomor_surat`, `lampiran`, `nama_mahasiswa`, `nim`, `program_studi`, `fakultas`, `universitas`, `alamat_universitas`, `dosen_pembimbing`, `email_institusi`, `bidang_minat`, `topik_pkl`, `nomor_telepon`, `email_mahasiswa`, `tanggal_mulai`, `tanggal_selesai`, `durasi_pkl`, `keterangan`, `frasa_fakultas_universitas`, `nomor_registrasi`, `tanggal_pengajuan`

**Kunjungan Laboratorium variables:** `nomor_surat`, `lampiran`, `instansi`, `jenjang_pendidikan`, `fakultas`, `jurusan`, `alamat_instansi`, `kota`, `penanggung_jawab`, `jenis_kunjungan_1`, `jenis_kunjungan_2`, `laboratorium`, `tujuan_kunjungan`, `hari_tanggal`, `waktu`, `tempat`, `jumlah_peserta`, `jumlah_pendamping`, `keterangan`, `nama_narahubung`, `jabatan_narahubung`, `email_narahubung`, `telepon_narahubung`, `frasa_kunjungan`, `frasa_peserta`, `nomor_registrasi`, `tanggal_pengajuan`

**Phrase variables** (`frasa_*`) build the sentence for you and skip empty optional fields:
- `frasa_kunjungan` gives "kunjungan studi lapangan dan kunjungan edukasi", or only "kunjungan studi lapangan" when the second type is empty.
- `frasa_peserta` gives "Program Studi Teknik Sipil, Fakultas Teknik, Universitas X".

**Other letter rules:**
- An empty `nomor_surat` becomes "(diisi oleh instansi pemohon)". The system never invents an official letter number.
- The signature block is left blank for a wet signature and stamp. No names, signatures or stamps are generated.
- Every generated letter carries the DRAF note. It is clearly marked as the applicant's request letter, not a BHGK reply or approval.
- If a template uses a placeholder with a non-standard name, map it under **Pemetaan variabel kustom**. Unmapped placeholders are shown as "Belum terhubung" and render as empty text.
- Known limitation: images inside an uploaded template (logo or letterhead) appear in the **Word** download, but not yet in the **PDF** and on-screen preview.

---

## 11. How to use the app

**Applicant**
1. Open the home page and choose **Ajukan Kunjungan** or **Ajukan Praktik Kerja Lapangan**.
2. Fill in the 5 steps, using **Selanjutnya** and **Kembali** to move between them. The draft is saved automatically.
3. Upload documents if needed. Enter the letter number and attachment only if you already have them.
4. On **Konfirmasi**, check the summary, open **Pratinjau Surat**, tick the statement, and press **Kirim Permohonan**.
5. Save the **registration number** and **access code**, then download the letter in Word or PDF.
6. Track the application at **Lacak Permohonan** with the registration number, email, and OTP or access code. If the status is **Perlu Perbaikan**, correct the requested sections there and send them back.

**Admin**
1. Click **Login Admin** and sign in.
2. Use the **Dashboard** for the overview, and **Manajemen Permohonan** to search, filter and export.
3. On an application's detail page:
   - **Ubah status** to review, approve, reject (reason required) or request a revision (sections and note required),
   - add internal notes, edit data, and download the letter and documents.
4. Keep templates, WhatsApp, email, website settings and admins up to date from the sidebar.

---

## 12. API overview

All routes are prefixed with `/api`.

| Method & path | Access | Purpose |
|---|---|---|
| `GET /public/settings` | Public | Public site settings |
| `POST /letters/draft?format=json\|docx\|pdf` | Public (rate limited) | Letter preview from unsaved form data |
| `POST /applications/{kl\|pkl}` | Public (rate limited) | Submit (multipart: `payload` JSON, `files[]`, `doc_keys[]`) |
| `POST /track/request-otp` | Public | Send OTP (when SMTP is configured) |
| `POST /track/verify` | Public | Verify the OTP or access code and return a tracking token |
| `GET /track/me`, `GET /track/letter`, `POST /track/revise` | `X-Track-Token` header | The applicant's own application, letter, revision |
| `GET /me` | Signed in | Current user's role |
| `/admin/*` | Admin only | Stats, applications, letters, attachments, templates, settings, WhatsApp, email, notifications, users, activity, backup |

---

## 13. Database collections

`applications`, `visit_details`, `pkl_details`, `attachments`, `generated_documents`, `application_history`, `templates`, `notifications`, `activity_logs`, `users`, `admin_emails`, `settings`, `counters` (registration numbers per service per year), `track_tokens`, `otp_codes`, `rate_events`.

**Backup:**
- **Admin → Data & Cadangan → Unduh cadangan** downloads a JSON file with all records, settings and logs.
- For a full database backup, use `mongodump --uri "$MONGO_URL" --db "$DB_NAME"`.

---

## 14. Testing

```bash
cd backend
pytest -q            # backend API tests in backend/tests (needs the backend running and Clerk test users)
```

Test accounts and the sign-in method for automated UI tests are described in `memory/test_credentials.md`. Create test records with names starting with `TEST_`, and delete them afterwards.

---

## 15. Troubleshooting

| Symptom | Fix |
|---|---|
| Admin page says "Layanan login sedang tidak tersedia" | `CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` are missing. Check `GET /api/clerk/config` and restart the backend |
| Signed in but "Akun belum memiliki akses admin" | The email is not in `ADMIN_EMAIL` or the admin list. Add it in Manajemen Admin (another admin) or in `ADMIN_EMAIL` |
| Upload fails with "Penyimpanan dokumen gagal" / 5xx | `EMERGENT_LLM_KEY` is missing or invalid. Check the backend log |
| PDF download fails | Install `fonts-liberation`, and check that `/usr/share/fonts/truetype/liberation/` exists |
| Email stays "Belum dikonfigurasi" | `SMTP_HOST` and `SMTP_FROM` must both be set. Restart the backend afterwards |
| Email "Gagal dikirim" | Check the error text in the email history (wrong port, TLS, or credentials). Port 465 uses SSL, any other port uses STARTTLS |
| WhatsApp "Gagal dikirim (HTTP 401/190)" | The token expired or is wrong. Use a permanent System User token |
| WhatsApp "HTTP 400 ... re-engagement" | Outside the 24-hour window. Configure an approved message template (section 9) |
| "Terlalu banyak permintaan" (429) | Per-IP limits: 10 submissions per hour, 10 OTP requests per hour. Wait, or clear the `rate_events` collection in development |
| Date rejected on the form | Visits must be on a service day and at least the minimum number of days ahead (Pengaturan Website → Jadwal layanan) |
| Frontend calls the wrong backend | Check `REACT_APP_BACKEND_URL` (no trailing `/api`), then restart `yarn start` |

---

## 16. Before going to production

- [ ] Replace the placeholder `ADMIN_EMAIL` (`admin.bhgk@example.com`) with the official BHGK email.
- [ ] Fill in the real address, phone, email, website and logo in **Pengaturan Website** (they currently show `[...]` placeholders).
- [ ] Set the official WhatsApp Care Centre number (it currently shows `000000000000`), and configure the Cloud API token and an approved template.
- [ ] Configure SMTP and send a test email.
- [ ] Decide which documents are **required** for each service.
- [ ] Upload and preview the official BHGK DOCX templates, if they differ from the defaults.
- [ ] Use HTTPS (automatic on Emergent deployments).

