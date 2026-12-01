import { todayPlus } from "@/lib/format";

export const JENJANG = ["SD", "SMP", "SMA", "SMK", "Perguruan Tinggi", "Instansi/Lembaga", "Lainnya"];
const isPT = (d) => d.jenjang === "Perguruan Tinggi";
const showFak = (d) => ["Perguruan Tinggi", "Instansi/Lembaga", "Lainnya"].includes(d.jenjang);
const showJur = (d) => d.jenjang && !["SD", "SMP"].includes(d.jenjang);

export const LETTER_FIELDS = [
  { name: "nomor_surat", label: "Nomor surat instansi pemohon", type: "text", help: "Kosongkan bila belum ada. Surat akan bertanda \"(diisi oleh instansi pemohon)\". Sistem tidak membuat nomor surat resmi." },
  { name: "lampiran", label: "Lampiran", type: "text", placeholder: "Contoh: 1 (satu) berkas", help: "Kosongkan bila tidak ada lampiran." },
];

export const FORMS = {
  kl: {
    type: "kl",
    title: "Kunjungan Laboratorium",
    description: "Permohonan kunjungan ke laboratorium dan fasilitas pengujian BHGK bagi sekolah, perguruan tinggi, dan instansi.",
    steps: [
      {
        id: "instansi", title: "Informasi Instansi", description: "Identitas sekolah, perguruan tinggi, atau instansi pemohon.",
        fields: [
          { name: "instansi", label: "Nama instansi/sekolah/universitas", type: "text", required: true, col: "full" },
          { name: "jenjang", label: "Jenjang pendidikan", type: "select", options: JENJANG, required: true },
          { name: "kota", label: "Kota/Kabupaten", type: "text", required: true },
          { name: "fakultas", label: "Fakultas", type: "text", show: showFak, requiredIf: isPT, help: "Diisi bila berasal dari perguruan tinggi." },
          { name: "jurusan", label: "Jurusan/program studi", type: "text", show: showJur, requiredIf: isPT },
          { name: "alamat", label: "Alamat lengkap instansi", type: "textarea", required: true, col: "full" },
          { name: "penanggung_jawab", label: "Nama penanggung jawab instansi", type: "text", required: true, col: "full" },
        ],
      },
      {
        id: "kunjungan", title: "Informasi Kunjungan", description: "Rencana kegiatan kunjungan ke BHGK.",
        fields: [
          { name: "jenis_kunjungan_1", label: "Jenis/tujuan kunjungan pertama", type: "text", required: true, placeholder: "Contoh: studi lapangan" },
          { name: "jenis_kunjungan_2", label: "Jenis/tujuan kunjungan kedua", type: "text", placeholder: "Opsional, contoh: edukasi teknologi" },
          { name: "laboratorium", label: "Laboratorium/fasilitas yang ingin dikunjungi", type: "text", required: true, col: "full", placeholder: "Contoh: Laboratorium Hidrolika, uji model fisik" },
          { name: "tujuan", label: "Tujuan kunjungan", type: "textarea", required: true, col: "full" },
          { name: "tanggal", label: "Tanggal kunjungan", type: "date", required: true, showDay: true },
          { name: "tempat", label: "Tempat kunjungan", type: "readonly" },
          { name: "waktu_mulai", label: "Waktu mulai", type: "time", required: true },
          { name: "waktu_selesai", label: "Waktu selesai", type: "time", required: true },
          { name: "jumlah_peserta", label: "Jumlah peserta", type: "number", required: true, min: 1, max: 1000 },
          { name: "jumlah_pendamping", label: "Jumlah pendamping/guru/dosen", type: "number", required: true, min: 0, max: 200 },
          { name: "keterangan", label: "Keterangan tambahan", type: "textarea", col: "full" },
        ],
      },
      {
        id: "narahubung", title: "Informasi Narahubung", description: "Kontak yang dapat dihubungi petugas BHGK. Email ini dipakai untuk melacak permohonan.",
        fields: [
          { name: "narahubung_nama", label: "Nama lengkap narahubung", type: "text", required: true },
          { name: "narahubung_jabatan", label: "Jabatan/posisi narahubung", type: "text", required: true },
          { name: "narahubung_email", label: "Email narahubung", type: "email", required: true },
          { name: "narahubung_telepon", label: "Nomor telepon/WhatsApp narahubung", type: "tel", required: true, placeholder: "081234567890" },
        ],
      },
    ],
  },
  pkl: {
    type: "pkl",
    title: "Praktik Kerja Lapangan (PKL)",
    description: "Permohonan Praktik Kerja Lapangan bagi mahasiswa yang ingin belajar langsung di lingkungan BHGK.",
    steps: [
      {
        id: "perguruan_tinggi", title: "Informasi Perguruan Tinggi", description: "Identitas perguruan tinggi asal mahasiswa.",
        fields: [
          { name: "universitas", label: "Nama universitas/perguruan tinggi", type: "text", required: true, col: "full" },
          { name: "fakultas", label: "Fakultas", type: "text", required: true },
          { name: "program_studi_pt", label: "Program studi", type: "text", required: true },
          { name: "alamat", label: "Alamat perguruan tinggi", type: "textarea", required: true, col: "full" },
          { name: "dosen_pembimbing", label: "Nama dosen pembimbing/penanggung jawab", type: "text" },
          { name: "email_institusi", label: "Email institusi/penanggung jawab", type: "email" },
        ],
      },
      {
        id: "mahasiswa", title: "Identitas Mahasiswa", description: "Data mahasiswa yang mengajukan PKL. Email ini dipakai untuk melacak permohonan.",
        fields: [
          { name: "nama", label: "Nama lengkap mahasiswa", type: "text", required: true, col: "full" },
          { name: "nim", label: "Nomor Induk Mahasiswa (NIM)", type: "nim", required: true },
          { name: "program_studi", label: "Program studi", type: "text", required: true },
          { name: "bidang_minat", label: "Bidang minat", type: "text", required: true, placeholder: "Contoh: Hidrolika, Geoteknik" },
          { name: "telepon", label: "Nomor telepon/WhatsApp", type: "tel", required: true, placeholder: "081234567890" },
          { name: "topik", label: "Topik atau judul kegiatan PKL", type: "textarea", required: true, col: "full" },
          { name: "email", label: "Email mahasiswa", type: "email", required: true, col: "full" },
        ],
      },
      {
        id: "pelaksanaan", title: "Informasi Pelaksanaan PKL", description: "Rencana waktu pelaksanaan PKL.",
        fields: [
          { name: "tanggal_mulai", label: "Tanggal mulai PKL", type: "date", required: true },
          { name: "tanggal_selesai", label: "Tanggal selesai PKL", type: "date", required: true },
          { name: "durasi", label: "Durasi pelaksanaan PKL", type: "duration", col: "full" },
          { name: "keterangan", label: "Keterangan tambahan", type: "textarea", col: "full" },
        ],
      },
    ],
  },
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^(\+62|62|0)8[0-9]{7,12}$/;
const NIM_RE = /^(?=.*\d)[A-Za-z0-9.\-/]{5,20}$/;

export function isVisible(f, data) {
  return !f.show || f.show(data);
}

export function validateField(f, data, settings, type) {
  const raw = data[f.name];
  const v = raw === undefined || raw === null ? "" : String(raw).trim();
  const required = f.required || (f.requiredIf && f.requiredIf(data));
  if (["readonly", "duration"].includes(f.type) || !isVisible(f, data)) return "";
  if (!v) return required ? `${f.label} wajib diisi` : "";
  if (f.type === "email" && !EMAIL_RE.test(v)) return "Format email tidak valid";
  if (f.type === "tel" && !PHONE_RE.test(v.replace(/[\s\-().]/g, ""))) return "Nomor telepon tidak valid (contoh: 081234567890)";
  if (f.type === "nim" && !NIM_RE.test(v)) return "NIM harus 5–20 karakter berisi angka/huruf";
  if (f.type === "number") {
    const n = Number(v);
    if (!Number.isInteger(n) || n < f.min || n > f.max) return `Masukkan angka ${f.min}–${f.max}`;
  }
  const minDate = todayPlus(Number(settings.min_lead_days || 0));
  if (f.type === "date" && f.name !== "tanggal_selesai" && v < minDate) return `Tanggal minimal ${settings.min_lead_days} hari dari hari ini`;
  if (f.name === "tanggal" && type === "kl") {
    const [y, m, d] = v.split("-").map(Number);
    const wd = (new Date(y, m - 1, d).getDay() + 6) % 7;
    if (!(settings.service_days || []).includes(wd)) return "Tanggal tersebut di luar hari layanan BHGK";
  }
  if (f.name === "tanggal_selesai" && data.tanggal_mulai && v < data.tanggal_mulai) return "Tanggal selesai tidak boleh lebih awal dari tanggal mulai";
  if (f.name === "waktu_selesai" && data.waktu_mulai && v <= data.waktu_mulai) return "Waktu selesai harus setelah waktu mulai";
  if (f.name === "waktu_mulai" && type === "kl" && (v < settings.service_start || v > settings.service_end)) return `Jam layanan ${settings.service_start}–${settings.service_end}`;
  if (f.name === "waktu_selesai" && type === "kl" && v > settings.service_end) return `Jam layanan berakhir ${settings.service_end}`;
  return "";
}

export function validateStep(step, data, settings, type) {
  const errs = {};
  step.fields.forEach((f) => {
    const e = validateField(f, data, settings, type);
    if (e) errs[f.name] = e;
  });
  return errs;
}

export function allFields(type) {
  return [...FORMS[type].steps.flatMap((s) => s.fields), ...LETTER_FIELDS];
}
