import { Link, Navigate } from "react-router-dom";
import { CheckCircle2, Copy, FileText, Search, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { STATUS, fmtDateTime } from "@/lib/format";

const Row = ({ label, value, testid }) => (
  <div className="grid sm:grid-cols-[200px_1fr] gap-1 py-3 border-b border-slate-100 last:border-0 text-sm">
    <dt className="text-slate-500">{label}</dt>
    <dd className="font-medium text-slate-900" data-testid={testid}>{value}</dd>
  </div>
);

export default function SuccessPage() {
  const raw = sessionStorage.getItem("bhgk-last-submission");
  if (!raw) return <Navigate to="/" replace />;
  const s = JSON.parse(raw);
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast.success("Disalin"));
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16" data-testid="success-page">
      <div className="text-center fade-up">
        <CheckCircle2 className="h-14 w-14 mx-auto text-emerald-600" />
        <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold text-[#213468] tracking-tight" data-testid="success-title">Permohonan berhasil dikirim</h1>
        <p className="mt-3 text-slate-600 max-w-xl mx-auto text-sm sm:text-base" data-testid="success-message">{s.confirmation_message}</p>
      </div>
      <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="rounded-lg bg-[#213468] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-white/60">Nomor registrasi</p>
            <p className="text-2xl font-extrabold tracking-wide text-[#FCB617]" data-testid="success-reg-no">{s.reg_no}</p>
            <p className="text-[11px] text-white/60 mt-1">Nomor registrasi internal BHGK, bukan nomor surat resmi.</p>
          </div>
          <button onClick={() => copy(s.reg_no)} className="inline-flex items-center gap-1.5 text-sm rounded-md bg-white/10 px-3 py-2 hover:bg-white/20" data-testid="copy-reg-no"><Copy className="h-4 w-4" />Salin</button>
        </div>
        <dl className="mt-6">
          <Row label="Jenis layanan" value={s.type_label} testid="success-type" />
          <Row label="Nama pemohon" value={s.applicant_name} testid="success-name" />
          <Row label="Tanggal pengajuan" value={fmtDateTime(s.created_at)} testid="success-date" />
          <Row label="Status" value={<span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>} testid="success-status" />
        </dl>
        <div className="mt-6 rounded-lg border-2 border-dashed border-[#FCB617] bg-[#fef3d6] p-5" data-testid="access-code-box">
          <p className="flex items-center gap-2 font-semibold text-[#7a5300]"><KeyRound className="h-4 w-4" />Kode akses pelacakan</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="font-mono text-2xl font-bold tracking-[0.3em] text-[#1a1300]" data-testid="access-code">{s.access_code}</span>
            <button onClick={() => copy(s.access_code)} className="text-[#7a5300] hover:text-[#1a1300]" data-testid="copy-access-code"><Copy className="h-4 w-4" /></button>
          </div>
          <p className="mt-2 text-xs text-[#7a5300]">Kode ini hanya ditampilkan sekali. Simpan baik-baik bersama nomor registrasi dan email {s.applicant_email} untuk melacak permohonan.</p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/pratinjau-surat" className="inline-flex items-center gap-2 rounded-md bg-[#213468] text-white px-5 py-3 text-sm font-semibold hover:bg-[#1a2a55]" data-testid="success-preview-letter"><FileText className="h-4 w-4" />Pratinjau & Unduh Surat</Link>
          <Link to="/lacak" className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50" data-testid="success-track-link"><Search className="h-4 w-4" />Lacak Permohonan</Link>
        </div>
      </div>
    </div>
  );
}
