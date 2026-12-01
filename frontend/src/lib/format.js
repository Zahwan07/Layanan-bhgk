export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const HARI_SENIN = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export const TYPE_LABEL = { kl: "Kunjungan Laboratorium", pkl: "Praktik Kerja Lapangan" };

export const STATUS = {
  dikirim: { label: "Dikirim", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  diperiksa: { label: "Dalam Pemeriksaan", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  perbaikan: { label: "Perlu Perbaikan", cls: "bg-orange-50 text-orange-800 border-orange-200" },
  disetujui: { label: "Disetujui", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  ditolak: { label: "Ditolak", cls: "bg-red-50 text-red-800 border-red-200" },
  selesai: { label: "Selesai", cls: "bg-slate-100 text-slate-700 border-slate-300" },
};

function parseDate(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

export function fmtDate(s) {
  const d = parseDate(s);
  return d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : "-";
}

export function fmtDateTime(s) {
  const d = parseDate(s);
  if (!d) return "-";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${fmtDate(s)}, ${hh}.${mm}`;
}

export function dayName(s) {
  const d = parseDate(s);
  return d ? HARI[d.getDay()] : "";
}

export function durationText(start, end) {
  const a = parseDate(start);
  const b = parseDate(end);
  if (!a || !b || b < a) return "";
  const days = Math.round((b - a) / 86400000) + 1;
  const months = Math.floor(days / 30);
  const rest = days % 30;
  if (months) return `${days} hari (± ${months} bulan${rest ? ` ${rest} hari` : ""})`;
  if (days >= 7) return `${days} hari (± ${Math.floor(days / 7)} minggu${days % 7 ? ` ${days % 7} hari` : ""})`;
  return `${days} hari`;
}

export function todayPlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fileSize(n) {
  if (n > 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}
