# Sistem Layanan Permohonan Online BHGK — Kunjungan Laboratorium & PKL

Website resmi tempat sekolah, perguruan tinggi, dan instansi mengajukan Kunjungan Laboratorium atau Praktik Kerja Lapangan (PKL) di Balai Hidrolika dan Geoteknik Keairan melalui formulir bertahap.
Sistem membuat surat permohonan Word dan PDF secara otomatis, memberi nomor registrasi, memberi tahu Care Centre lewat WhatsApp, dan menyediakan dashboard bagi petugas BHGK.

## Untuk siapa
- **Pemohon:** sekolah, perguruan tinggi, instansi, dan mahasiswa. Mereka tidak perlu membuat akun.
- **Admin BHGK:** petugas yang memeriksa, memproses, dan memantau permohonan. Mereka masuk dengan login yang aman.

## Fitur inti dan pengalaman pengguna

**Halaman publik**
- Beranda berisi header (logo, nama instansi, menu Beranda, Panduan, Lacak Permohonan, dan Kontak), tombol Login Admin yang tidak mencolok, hero dengan visual laboratorium hidrolika, dan dua kartu layanan besar.
- Halaman Panduan, Kontak, serta Pernyataan Privasi dan Persetujuan Pemrosesan Data.

**Formulir bertahap (5 langkah) untuk tiap layanan**
- Kunjungan Laboratorium: Instansi, Kunjungan, Narahubung, Dokumen, lalu Konfirmasi.
- PKL: Perguruan Tinggi, Mahasiswa, Pelaksanaan, Dokumen, lalu Konfirmasi.
- Formulir dilengkapi indikator tahapan, tanda * untuk kolom wajib, validasi langsung (email, nomor telepon/WA, NIM, dan tanggal), serta tombol Kembali dan Selanjutnya.
- Draf tersimpan otomatis di browser. Tombol "Simpan Draf" juga tersedia, sehingga data tidak hilang saat halaman dimuat ulang.
- Hari kunjungan terisi otomatis dari tanggal. Durasi PKL dihitung otomatis. Tanggal selesai tidak boleh lebih awal dari tanggal mulai.
- Kolom Fakultas dan Jurusan menyesuaikan jenjang pendidikan yang dipilih.
- Tempat kunjungan terisi otomatis "Balai Hidrolika dan Geoteknik Keairan". Admin dapat mengubahnya.
- Pemohon dapat mengunggah dokumen PDF, DOC, DOCX, JPG, JPEG, atau PNG. Batas ukuran dan format yang diizinkan ditampilkan. Dokumen mana yang wajib diatur oleh admin. Pada awalnya tidak ada dokumen yang wajib.
- Langkah terakhir menampilkan ringkasan lengkap dengan tombol ubah per bagian, kotak persetujuan kebenaran data dan pemrosesan data, lalu tombol Kirim Permohonan.
- Ada perlindungan dari spam, yaitu kolom jebakan bot dan pembatasan jumlah kiriman.

**Pratinjau dan pembuatan surat otomatis**
- Halaman "Pratinjau Surat" menampilkan surat berukuran A4 yang sudah terisi dan bertanda air **DRAF**. Halaman ini memiliki tombol Kembali, Unduh Word, dan Unduh PDF.
- Struktur surat PKL dan surat Kunjungan Laboratorium mengikuti contoh dalam brief. Data formulir masuk ke bagian surat yang sesuai.
- Kolom opsional yang kosong tidak memunculkan "undefined", "null", atau tanda kurung kosong. Contohnya, jika Jenis Kunjungan Kedua kosong, kalimatnya otomatis disesuaikan.
- Nomor Surat dan Lampiran memiliki kolom sendiri. Jika kosong, sistem memberi tanda "(diisi oleh instansi pemohon)". Sistem tidak pernah membuat nomor surat resmi sendiri.
- Bagian tanda tangan dibiarkan kosong seluruhnya, untuk diisi tangan setelah dicetak. Sistem tidak membuat tanda tangan, stempel, atau nama pejabat.
- Surat diberi label jelas sebagai *surat permohonan dari pemohon*, bukan surat balasan atau persetujuan BHGK.

**Halaman sukses dan pelacakan**
- Setelah dikirim, pemohon melihat nomor registrasi unik (BHGK-KL-2026-0001 atau BHGK-PKL-2026-0001), jenis layanan, nama pemohon, tanggal pengajuan, status, dan tautan ke surat.
- Untuk melacak permohonan, pemohon memasukkan nomor registrasi dan email. Kode OTP dikirim ke email tersebut sebelum data ditampilkan.
- Selama server email belum dikonfigurasi, verifikasi memakai **kode akses pelacakan** pribadi. Kode ini ditampilkan sekali di halaman sukses dan harus disimpan oleh pemohon.
- Ada enam status: Dikirim, Dalam Pemeriksaan, Perlu Perbaikan, Disetujui, Ditolak, dan Selesai. Riwayat status juga ditampilkan.
- Jika statusnya "Perlu Perbaikan", pemohon melihat catatan bagian yang harus diperbaiki. Setelah lolos verifikasi, pemohon dapat memperbarui data atau dokumen dan mengirim ulang.

**Dashboard admin (khusus admin yang login)**
- **Ringkasan:** total permohonan, jumlah PKL, jumlah Kunjungan, serta jumlah berstatus baru, dalam pemeriksaan, disetujui, ditolak, dan perlu perbaikan. Ada tiga grafik: permohonan per bulan, perbandingan PKL dan Kunjungan, serta jumlah per status.
- **Manajemen Permohonan:** tabel dengan pencarian (nama atau nomor registrasi), filter (layanan, status, rentang tanggal pengajuan), pengurutan, serta ekspor ke Excel dan CSV.
- **Detail Permohonan:** menampilkan seluruh data dan dokumen (dapat dilihat dan diunduh), serta surat Word dan PDF. Admin dapat mengubah status, menulis catatan internal, mengisi alasan penolakan, meminta perbaikan per bagian, dan mengedit data. Setiap perubahan tercatat di riwayat.
- **Pengaturan Template Surat:**
  - Unggah template DOCX resmi untuk PKL dan Kunjungan, dengan placeholder seperti {{nama_mahasiswa}} dan {{jenis_kunjungan_1}}.
  - Lihat daftar variabel beserta penanda variabel mana yang sudah dan belum dipakai di template.
  - Atur pemetaan variabel, lihat pratinjau dengan data contoh, dan kelola riwayat versi template. Versi lama dapat diaktifkan kembali.
  - Template bawaan sesuai brief sudah tersedia sejak awal.
- **Integrasi WhatsApp Care Centre:** lihat dan ubah nomor tujuan (bawaan 000000000000), aktifkan atau nonaktifkan notifikasi, lihat status koneksi API, kirim pesan uji coba, dan lihat riwayat (waktu, jenis permohonan, status terkirim, gagal, atau menunggu). Tombol kirim ulang tersedia.
- **Pengaturan Website:**
  - Nama instansi, logo, alamat dan kontak, serta warna utama.
  - Email penerima notifikasi, batas ukuran unggahan, dan persyaratan dokumen per layanan.
  - Jadwal layanan (hari dan jam), kuota opsional, dan pesan konfirmasi.
  - Template email notifikasi.
- **Pengaturan Email (SMTP):** status koneksi dan pengiriman email uji coba.
- **Manajemen Admin:** daftar admin, tambah admin (lewat email), ubah peran, dan nonaktifkan akun.
- **Riwayat Aktivitas dan Notifikasi:** log tindakan admin serta semua email dan WhatsApp yang pernah dikirim.
- **Data:** unduh cadangan seluruh data, dan hapus permohonan sesuai kebijakan instansi. Penghapusan dicatat di log.

**Notifikasi otomatis**
- **Email ke pemohon:** saat permohonan terkirim (berisi nomor registrasi dan cara melacak), saat diperiksa, saat perlu perbaikan, saat disetujui atau ditolak, dan saat ada perubahan data penting.
- **Email ke admin:** saat ada permohonan baru, saat dokumen diunggah, dan saat pemohon mengirim perbaikan.
- **WhatsApp ke Care Centre:** dikirim setelah permohonan tersimpan dan nomor registrasi terbentuk. Isinya persis mengikuti format pesan dalam brief, ditambah tautan menuju halaman detail di dashboard. Tautan itu hanya bisa dibuka oleh admin yang sudah login.
- Kegagalan WhatsApp atau email tidak pernah membatalkan permohonan. Statusnya dicatat sebagai "Belum dikonfigurasi" atau "Gagal dikirim", lalu dicoba ulang otomatis.

**Keamanan dan privasi**
- Dashboard dan semua data pribadi hanya bisa diakses admin yang login. Pemohon hanya bisa melihat permohonannya sendiri setelah verifikasi.
- Dokumen tersimpan privat dan hanya dapat diunduh melalui akses yang sah. Tidak ada tautan publik.
- Jenis, ukuran, dan isi file divalidasi di server.
- Semua validasi juga dilakukan di server, bukan hanya di tampilan.
- Token WhatsApp dan kredensial email tersimpan aman di server dan tidak pernah dikirim ke tampilan.

## Alur pengguna
1. **Pemohon:** buka Beranda → pilih kartu layanan → isi 5 langkah formulir → periksa ringkasan → setujui pernyataan → Kirim → halaman sukses (nomor registrasi dan kode akses) → Pratinjau Surat → unduh Word atau PDF → lacak status kapan saja.
2. **Sistem saat Kirim:** validasi → simpan → buat nomor registrasi → buat surat Word dan PDF → kirim WhatsApp ke Care Centre → kirim email konfirmasi ke pemohon dan email ke admin.
3. **Admin:** Login → Dashboard → buka permohonan → periksa data dan dokumen → setujui, tolak, atau minta perbaikan → pemohon mendapat email → admin mengunduh dokumen dan melihat riwayat → mengelola template dan pengaturan.

## Nuansa UI/UX
- Modern, minimalis, dan berwibawa sebagai situs instansi pemerintah. Biru tua #213468 sebagai warna utama, kuning #FCB617 sebagai aksen, latar putih dan abu-abu muda.
- Tipografi sans-serif profesional yang mudah dibaca, dengan teks antarmuka berbahasa Indonesia.
- Formulir terasa ringan seperti Google Forms: satu bagian per layar dan pesan kesalahan yang jelas.
- Surat tampil seperti kertas A4 asli.
- Responsif di komputer, tablet, dan ponsel.

## Tahapan implementasi
1. **Tahap 1 — MVP (dibangun sekarang):**
   - Seluruh halaman publik, kedua formulir bertahap dengan unggah dokumen, pembuatan surat Word dan PDF dengan pratinjau DRAF, nomor registrasi, serta pelacakan dengan OTP dan kode akses.
   - Login admin, dashboard dengan grafik, manajemen dan detail permohonan (status, catatan, perbaikan, edit, riwayat), serta ekspor Excel dan CSV.
   - Pengaturan template DOCX dengan versi dan penanda variabel, pengaturan website, dan manajemen admin.
   - Menu WhatsApp Care Centre dan Email yang siap pakai (berstatus "Belum dikonfigurasi" sampai kredensial diisi), riwayat notifikasi dengan kirim ulang, log aktivitas, serta cadangan dan penghapusan data.
2. **Tahap 2:** mengaktifkan pengiriman nyata setelah kredensial tersedia.
   - WhatsApp Cloud API: token, Phone Number ID, template pesan yang disetujui Meta, dan status terkirim/terbaca dari Meta.
   - SMTP instansi.
   - Mengganti email admin placeholder dengan email petugas yang sebenarnya.
   - Logo resmi BHGK, uji template DOCX resmi dari BHGK, dan pengingat jadwal kunjungan.
3. **Tahap 3:**
   - Kalender ketersediaan dan kuota per hari.
   - Pembuatan surat balasan resmi BHGK, dengan nomor surat sesuai aturan penomoran yang disetujui.
   - Laporan berkala otomatis, serta survei kepuasan setelah kegiatan.

## Asumsi
- **Login admin memakai email dan sandi**, bukan username "admin.bhgk".
  - Kredensial dummy BHGK_Admin#2026 tidak dibuat. Admin pertama ditentukan lewat email placeholder yang dapat diganti, dan orang tersebut membuat sandinya sendiri saat pertama mendaftar.
  - Admin lain ditambahkan dari menu Manajemen Admin.
  - Penyimpanan sandi, sesi, reset sandi, dan ganti sandi dikelola oleh layanan login terkelola.
- Database bawaan platform dipakai sebagai pengganti Supabase/PostgreSQL. Semua koleksi yang diminta tetap tersedia.
- Dokumen disimpan di penyimpanan file privat bawaan platform.
- **Email memakai SMTP server instansi.** Kredensialnya diisi kemudian. Sampai saat itu email dicatat di riwayat dengan status "Belum dikonfigurasi", dan pelacakan memakai kode akses pelacakan.
- **WhatsApp memakai Cloud API resmi Meta.** Sampai token diisi, statusnya "Belum dikonfigurasi". Pesan berupa teks sesuai format brief beserta tautan aman. PDF tidak dilampirkan langsung pada MVP. Jika Meta mewajibkan template yang disetujui, admin bisa memasukkan nama template di pengaturan.
- Bagian tanda tangan surat dibiarkan kosong seluruhnya. Tidak ada kolom nama atau jabatan penandatangan di formulir.
- Pemohon tidak membuat akun. Akses ke permohonan mereka diverifikasi lewat nomor registrasi, email, dan OTP atau kode akses.
- Nomor registrasi diurutkan per layanan per tahun.
- Format tanggal di surat dalam Bahasa Indonesia, misalnya "Senin, 12 Januari 2026".
- Logo BHGK sementara berupa logo teks yang bisa diganti admin. Informasi kontak dan alamat berupa [placeholder] sampai diisi admin.
- Batas ukuran unggahan bawaan 5 MB per file, dan dapat diubah admin.
- Admin dapat mengedit data permohonan. Setiap perubahan dicatat beserta nilai lama dan nilai baru.
