# PRD — Sistem Layanan Permohonan BHGK (Kunjungan Laboratorium & PKL)

## Original problem statement
Pernyataan lengkap dari pengguna: "PROMPT PEMBUATAN WEBSITE OTOMATISASI PENDAFTARAN KUNJUNGAN LABORATORIUM DAN PRAKTIK KERJA LAPANGAN (PKL) BHGK". Website sistem otomatisasi pendaftaran dan pengelolaan permohonan Kunjungan Laboratorium dan PKL di Balai Hidrolika dan Geoteknik Keairan (Kementerian PU). Isinya: dua layanan utama, formulir bertahap seperti Google Forms, pembuatan surat otomatis DOCX/PDF dari template berplaceholder, Pratinjau Surat ber-DRAF, halaman sukses dengan nomor registrasi BHGK-KL/PKL-YYYY-NNNN, pelacakan dengan OTP, dashboard admin (statistik, grafik, manajemen, detail, template, WhatsApp Care Centre, pengaturan, akun admin, riwayat), notifikasi email dan WhatsApp (nomor default 000000000000), database terstruktur, keamanan dan privasi. Warna #213468 / #FCB617 / putih. Akun dummy admin.bhgk diganti dengan login terkelola (rencana disetujui).

## Architecture
- Frontend: React (CRA + Tailwind + shadcn), Plus Jakarta Sans, Clerk (@clerk/react) for admin login.
- Backend: FastAPI. Modules: core.py (db, settings, roles, storage), services.py (validation, letters, files), letters.py (docxtpl fill, DOCX→blocks→reportlab PDF/HTML preview), notify.py (SMTP + WhatsApp Cloud API queue, retry loop every 5 minutes), admin_routes.py, server.py (public routes).
- MongoDB collections: users, admin_emails, applications, visit_details, pkl_details, attachments, generated_documents, application_history, templates (DOCX binary + versions), notifications, activity_logs, settings, counters, track_tokens, otp_codes, rate_events.
- Private Emergent object storage for uploaded files and generated letters.
- Env: ADMIN_EMAIL (placeholder admin.bhgk@example.com), SMTP_*, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_API_VERSION.

## User personas
- Pemohon (sekolah, perguruan tinggi, instansi, mahasiswa), tanpa akun.
- Admin BHGK, login dengan email yang terdaftar sebagai admin.

## Core requirements (static)
Two services; 5-step forms with validation; auto letter DOCX+PDF; DRAF preview; registration number; tracking with verification; admin dashboard; template management; WhatsApp + email notifications that never block a submission; RBAC; private documents.

## Implemented (2026-12-01)
- Full public site: Beranda, Panduan, Kontak, Privasi, both wizards (draft autosave, honeypot, rate limit), success page with access code, Pratinjau Surat, Lacak (OTP when SMTP is set, otherwise access code) with revision flow.
- Letter engine with default templates per brief, smart phrases for empty optional fields, DRAF header and watermark, consistent DOCX/PDF output.
- Admin: dashboard with 3 charts, table (search, filter, sort, CSV/XLSX export), detail (status, rejection, revision by section, notes, edit with change log, downloads, delete with reason), templates (upload/version/activate/preview/placeholder status/mapping), WhatsApp page, Email page, website settings (identity, logo, colours, contacts, notify emails, upload limit, document requirements, schedule, quota, messages, email templates), admin management (roles, deactivate, invite by email), activity and notification history, JSON backup.
- Testing: iteration_1 found 61/62 backend tests passing and all UI flows working. Fixed afterwards: settings returning 500 instead of 400, mobile overflow, toast wording, delete cascade, Jakarta date.

## Prioritized backlog
- P0: replace ADMIN_EMAIL with the real BHGK email; enter SMTP and WhatsApp credentials; fill in the real address and contact details and the logo.
- P1: approved Meta message template; WhatsApp delivery status webhook; test the official BHGK DOCX template (images in templates are not drawn in the PDF/HTML preview yet).
- P2: availability calendar, BHGK official reply letter, periodic reports, satisfaction survey, template version cleanup.

## Next tasks
Set credentials, and then do a real end-to-end check of email and WhatsApp.
