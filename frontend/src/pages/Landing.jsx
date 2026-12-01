import { Link } from "react-router-dom";
import { ArrowRight, FlaskConical, GraduationCap, FileCheck2, Search, ClipboardList, FileText } from "lucide-react";

const ServiceCard = ({ to, icon: Icon, eyebrow, title, desc, cta, testid, delay }) => (
  <Link to={to} data-testid={testid} style={{ animationDelay: delay }}
    className="fade-up group relative flex flex-col rounded-xl bg-white border border-slate-200 p-7 sm:p-9 overflow-hidden transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-20px_rgba(33,52,104,0.35)] hover:border-[#213468]/40">
    <span className="absolute left-0 top-0 h-full w-1.5 bg-[#FCB617]" />
    <div className="flex items-start justify-between">
      <span className="h-14 w-14 rounded-lg bg-[#e8ecf4] text-[#213468] flex items-center justify-center transition-colors group-hover:bg-[#213468] group-hover:text-[#FCB617]">
        <Icon className="h-7 w-7" />
      </span>
      <span className="text-xs font-semibold tracking-[0.16em] uppercase text-slate-400">{eyebrow}</span>
    </div>
    <h3 className="mt-6 text-xl sm:text-2xl font-bold text-[#213468] tracking-tight">{title}</h3>
    <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed flex-1">{desc}</p>
    <span className="mt-7 inline-flex items-center gap-2 self-start rounded-md bg-[#213468] px-5 py-3 text-sm font-semibold text-white transition-colors group-hover:bg-[#FCB617] group-hover:text-[#1a1300]">
      {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
    </span>
  </Link>
);

const STEPS = [
  { icon: ClipboardList, title: "Pilih layanan & isi formulir", desc: "Lima tahap singkat, draf tersimpan otomatis." },
  { icon: FileText, title: "Surat terbentuk otomatis", desc: "Pratinjau dan unduh surat permohonan Word/PDF." },
  { icon: FileCheck2, title: "Diperiksa petugas BHGK", desc: "Notifikasi dikirim ketika status berubah." },
  { icon: Search, title: "Lacak kapan saja", desc: "Cukup nomor registrasi, email, dan kode verifikasi." },
];

export default function Landing() {
  return (
    <div data-testid="landing-page">
      <section className="relative bg-[#213468] text-white overflow-hidden">
        <img src="/images/hero1.jpg" alt="Aliran air pada struktur bangunan hidrolika" className="absolute inset-0 h-full w-full object-cover opacity-30 lg:left-1/2 lg:w-1/2 lg:opacity-100" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#213468] via-[#213468]/95 to-[#213468]/40 lg:via-[#213468] lg:to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FCB617]/50 bg-[#FCB617]/10 px-3 py-1 text-xs font-semibold text-[#FCB617] tracking-wide">
              Layanan Digital BHGK
            </span>
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]" data-testid="hero-title">
              Selamat Datang di Layanan Permohonan BHGK
            </h1>
            <p className="mt-6 text-base sm:text-lg text-white/80 leading-relaxed max-w-xl" data-testid="hero-description">
              Ajukan permohonan Praktik Kerja Lapangan atau Kunjungan Laboratorium secara online dengan mudah, cepat, dan terintegrasi.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#layanan" className="inline-flex items-center gap-2 rounded-md bg-[#FCB617] px-6 py-3 text-sm font-bold text-[#1a1300] hover:bg-[#ffc845] transition-colors" data-testid="hero-cta-layanan">
                Pilih Layanan <ArrowRight className="h-4 w-4" />
              </a>
              <Link to="/lacak" className="inline-flex items-center gap-2 rounded-md border border-white/30 px-6 py-3 text-sm font-semibold hover:bg-white/10 transition-colors" data-testid="hero-cta-lacak">
                Lacak Permohonan
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="layanan" className="relative bhgk-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-xl">
            <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#b37f00]">Layanan Utama</p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-[#213468] tracking-tight">Pilih jenis permohonan Anda</h2>
          </div>
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <ServiceCard to="/ajukan/kunjungan" icon={FlaskConical} eyebrow="Layanan 01" title="Kunjungan Laboratorium" cta="Ajukan Kunjungan" testid="service-card-kunjungan" delay="0.05s"
              desc="Layanan permohonan kunjungan laboratorium bagi sekolah, perguruan tinggi, maupun instansi yang ingin mengenal fasilitas, teknologi, peralatan, dan kegiatan pengujian di BHGK." />
            <ServiceCard to="/ajukan/pkl" icon={GraduationCap} eyebrow="Layanan 02" title="Praktik Kerja Lapangan (PKL)" cta="Ajukan Praktik Kerja Lapangan" testid="service-card-pkl" delay="0.15s"
              desc="Layanan permohonan Praktik Kerja Lapangan bagi mahasiswa yang ingin memperoleh pengalaman dan pembelajaran langsung di lingkungan BHGK." />
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="text-2xl font-bold text-[#213468] tracking-tight">Alur permohonan</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-xl border border-slate-200 bg-white p-6" data-testid={`flow-step-${i + 1}`}>
              <div className="flex items-center gap-3">
                <span className="text-3xl font-extrabold text-[#FCB617] tabular-nums">0{i + 1}</span>
                <s.icon className="h-5 w-5 text-[#213468]" />
              </div>
              <p className="mt-4 font-semibold text-slate-900">{s.title}</p>
              <p className="mt-1 text-sm text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
