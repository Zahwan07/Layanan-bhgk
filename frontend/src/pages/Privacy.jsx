import { PageHero } from "@/components/site/PageHero";
import { useSiteSettings } from "@/lib/siteSettings";

export default function Privacy() {
  const { settings } = useSiteSettings();
  const items = [
    ["Data yang dikumpulkan", "Identitas instansi/perguruan tinggi, identitas pemohon atau mahasiswa (nama, NIM, email, nomor telepon), rencana kegiatan, serta dokumen pendukung yang Anda unggah."],
    ["Tujuan pemrosesan", `Data digunakan semata-mata untuk memeriksa, memproses, dan menindaklanjuti permohonan layanan di ${settings.instansi_name}, termasuk pembuatan surat permohonan otomatis dan pengiriman notifikasi status.`],
    ["Akses data", "Data hanya dapat diakses oleh petugas BHGK yang berwenang melalui login administrator. Pemohon hanya dapat melihat permohonannya sendiri setelah verifikasi nomor registrasi, email, dan kode."],
    ["Penyimpanan dokumen", "Dokumen disimpan pada penyimpanan privat dan tidak dapat diakses melalui tautan publik."],
    ["Pengelolaan dan penghapusan", "Data disimpan selama diperlukan sesuai kebijakan instansi. Permintaan perbaikan atau penghapusan data dapat diajukan melalui kontak resmi BHGK."],
    ["Persetujuan", "Dengan mengirimkan permohonan, Anda menyatakan data yang diberikan benar dan menyetujui pemrosesan data sebagaimana dijelaskan di halaman ini."],
  ];
  return (
    <div data-testid="privacy-page">
      <PageHero eyebrow="Privasi" title="Pernyataan Privasi & Persetujuan Pemrosesan Data" />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        {items.map(([t, d]) => (
          <section key={t} className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold text-[#213468]">{t}</h2>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{d}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
