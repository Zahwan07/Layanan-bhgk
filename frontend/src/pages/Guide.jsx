import { Link } from "react-router-dom";
import { PageHero } from "@/components/site/PageHero";
import { useSiteSettings } from "@/lib/siteSettings";
import { HARI_SENIN } from "@/lib/format";

const Block = ({ title, items }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
    <h2 className="text-lg font-bold text-[#213468]">{title}</h2>
    <ol className="mt-4 space-y-3 text-sm text-slate-700 list-decimal pl-5">
      {items.map((t) => <li key={t}>{t}</li>)}
    </ol>
  </div>
);

export default function Guide() {
  const { settings } = useSiteSettings();
  const days = (settings.service_days || []).map((d) => HARI_SENIN[d]).join(", ");
  return (
    <div data-testid="guide-page">
      <PageHero eyebrow="Panduan" title="Panduan Pengajuan Permohonan" desc="Langkah-langkah mengajukan Kunjungan Laboratorium dan Praktik Kerja Lapangan di BHGK." />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid gap-6">
        <Block title="Langkah umum" items={[
          "Pilih layanan Kunjungan Laboratorium atau Praktik Kerja Lapangan di Beranda.",
          "Isi formulir lima tahap. Kolom bertanda * wajib diisi. Draf tersimpan otomatis di browser Anda.",
          "Unggah dokumen pendukung bila tersedia (PDF, DOC, DOCX, JPG, JPEG, PNG).",
          "Periksa ringkasan dan pratinjau surat, centang pernyataan, lalu tekan Kirim Permohonan.",
          "Simpan nomor registrasi dan kode akses pelacakan yang ditampilkan di halaman sukses.",
          "Unduh surat permohonan (Word/PDF), lengkapi tanda tangan dan stempel instansi Anda bila diperlukan.",
          "Pantau status di menu Lacak Permohonan.",
        ]} />
        <Block title="Ketentuan jadwal" items={[
          `Hari layanan kunjungan: ${days || "-"}, pukul ${settings.service_start}–${settings.service_end} WIB.`,
          `Pengajuan dilakukan paling lambat ${settings.min_lead_days} hari sebelum tanggal kegiatan.`,
          "Tanggal selesai PKL tidak boleh lebih awal dari tanggal mulai.",
        ]} />
        <Block title="Tentang surat yang dihasilkan sistem" items={[
          "Surat yang dihasilkan adalah surat permohonan dari pemohon dan bertanda DRAF sampai ditandatangani pejabat berwenang di instansi Anda.",
          "Sistem tidak membuat nomor surat resmi, tanda tangan, maupun stempel.",
          "Surat ini berbeda dengan surat balasan atau persetujuan resmi dari BHGK.",
        ]} />
        <div className="flex flex-wrap gap-3">
          <Link to="/ajukan/kunjungan" className="rounded-md bg-[#213468] text-white px-5 py-3 text-sm font-semibold hover:bg-[#1a2a55]" data-testid="guide-cta-kunjungan">Ajukan Kunjungan</Link>
          <Link to="/ajukan/pkl" className="rounded-md bg-[#FCB617] text-[#1a1300] px-5 py-3 text-sm font-semibold hover:bg-[#ffc845]" data-testid="guide-cta-pkl">Ajukan PKL</Link>
        </div>
      </div>
    </div>
  );
}
