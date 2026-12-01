import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, ShieldCheck, FileText, AlertTriangle, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHero } from "@/components/site/PageHero";
import { RevisionForm } from "@/components/track/RevisionForm";
import { api, errorMessage } from "@/lib/api";
import { STATUS, fmtDate, fmtDateTime } from "@/lib/format";

const FLOW = ["dikirim", "diperiksa", "disetujui", "selesai"];

const StatusTrack = ({ status }) => {
  const idx = FLOW.indexOf(status);
  return (
    <div className="grid grid-cols-4 gap-2" data-testid="status-track">
      {FLOW.map((s, i) => (
        <div key={s}>
          <div className={`h-1.5 rounded-full ${i <= idx ? "bg-[#213468]" : "bg-slate-200"}`} />
          <p className={`mt-2 text-[11px] sm:text-xs font-medium ${i <= idx ? "text-[#213468]" : "text-slate-400"}`}>{STATUS[s].label}</p>
        </div>
      ))}
    </div>
  );
};

const LookupForm = ({ onVerified }) => {
  const [reg, setReg] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [phase, setPhase] = useState("lookup");
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  const requestOtp = async (e) => {
    e.preventDefault();
    if (!reg.trim() || !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(email.trim())) return toast.error("Isi nomor registrasi dan email yang valid.");
    setBusy(true);
    try {
      const r = await api.post("/track/request-otp", { reg_no: reg, email });
      setInfo(r.data);
      setPhase("code");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post("/track/verify", { reg_no: reg, email, code });
      sessionStorage.setItem("bhgk-track-token", r.data.token);
      onVerified(r.data.token);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto rounded-xl border border-slate-200 bg-white p-6 sm:p-8" data-testid="track-lookup">
      {phase === "lookup" ? (
        <form onSubmit={requestOtp} className="space-y-5">
          <div className="space-y-1.5"><Label htmlFor="reg">Nomor registrasi <span className="text-red-600">*</span></Label>
            <Input id="reg" value={reg} onChange={(e) => setReg(e.target.value.toUpperCase())} placeholder="BHGK-PKL-2026-0001" data-testid="track-reg-input" /></div>
          <div className="space-y-1.5"><Label htmlFor="em">Email yang digunakan saat pendaftaran <span className="text-red-600">*</span></Label>
            <Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="track-email-input" /></div>
          <Button type="submit" disabled={busy} className="w-full bg-[#213468] hover:bg-[#1a2a55]" data-testid="track-request-otp-button">
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Lanjutkan Verifikasi
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-5">
          <div className={`rounded-lg p-4 text-sm ${info?.email_configured ? "bg-sky-50 text-sky-900" : "bg-[#fef3d6] text-[#7a5300]"}`} data-testid="track-otp-info">{info?.message}</div>
          <div className="space-y-1.5"><Label htmlFor="code">{info?.email_configured ? "Kode OTP dari email atau kode akses" : "Kode akses pelacakan"} <span className="text-red-600">*</span></Label>
            <Input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono tracking-[0.3em] text-lg" maxLength={12} data-testid="track-code-input" /></div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setPhase("lookup")} data-testid="track-back-button">Kembali</Button>
            <Button type="submit" disabled={busy || !code} className="flex-1 bg-[#213468] hover:bg-[#1a2a55]" data-testid="track-verify-button">
              {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-2" />}Verifikasi
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

const StatusView = ({ app, token, reload, onExit }) => (
  <div className="max-w-3xl mx-auto space-y-6" data-testid="track-status-view">
    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">{app.type_label}</p>
          <p className="mt-1 text-2xl font-extrabold text-[#213468]" data-testid="track-reg-no">{app.reg_no}</p>
          <p className="text-sm text-slate-600 mt-1">{app.applicant_name} · {app.institution}</p>
          <p className="text-xs text-slate-500 mt-1">Diajukan {fmtDateTime(app.created_at)} · Pelaksanaan {fmtDate(app.activity_date)}{app.activity_end !== app.activity_date ? ` – ${fmtDate(app.activity_end)}` : ""}</p>
        </div>
        <span className={`self-start rounded-full border px-3 py-1 text-sm font-semibold ${STATUS[app.status].cls}`} data-testid="track-status-badge">{STATUS[app.status].label}</span>
      </div>
      <div className="mt-6">{app.status === "ditolak" || app.status === "perbaikan" ? null : <StatusTrack status={app.status} />}</div>
      {app.status === "ditolak" && <p className="mt-4 rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800" data-testid="track-rejection">Alasan: {app.rejection_reason}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/pratinjau-surat" className="inline-flex items-center gap-2 rounded-md bg-[#213468] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#1a2a55]" data-testid="track-preview-letter"><FileText className="h-4 w-4" />Pratinjau & Unduh Surat</Link>
        <Button variant="outline" onClick={onExit} data-testid="track-exit-button"><LogOut className="h-4 w-4 mr-1.5" />Selesai</Button>
      </div>
    </div>
    {app.status === "perbaikan" && (
      <div className="rounded-xl border-2 border-orange-300 bg-white p-6 sm:p-8" data-testid="track-revision-panel">
        <p className="flex items-center gap-2 font-bold text-orange-800"><AlertTriangle className="h-5 w-5" />Permohonan perlu diperbaiki</p>
        <p className="mt-2 text-sm text-slate-700">Bagian: <b>{(app.revision?.section_labels || []).join(", ")}</b></p>
        <p className="mt-1 text-sm text-slate-700 whitespace-pre-line" data-testid="track-revision-note">{app.revision?.note}</p>
        <div className="mt-6"><RevisionForm app={app} token={token} onDone={reload} /></div>
      </div>
    )}
    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <h2 className="font-bold text-[#213468]">Riwayat permohonan</h2>
      <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-5" data-testid="track-history">
        {app.history.map((h, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-[#FCB617] ring-4 ring-white" />
            <p className="text-sm font-semibold text-slate-900">{h.action}</p>
            {h.note && <p className="text-sm text-slate-600 whitespace-pre-line">{h.note}</p>}
            <p className="text-xs text-slate-400">{fmtDateTime(h.created_at)}</p>
          </li>
        ))}
      </ol>
    </div>
  </div>
);

export default function TrackPage() {
  const [token, setToken] = useState(() => sessionStorage.getItem("bhgk-track-token"));
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(!!token);

  const load = useCallback(async (t) => {
    setLoading(true);
    try {
      setApp((await api.get("/track/me", { headers: { "X-Track-Token": t } })).data);
    } catch {
      sessionStorage.removeItem("bhgk-track-token");
      setToken(null);
      setApp(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) load(token);
  }, [token, load]);

  const exit = () => { sessionStorage.removeItem("bhgk-track-token"); setToken(null); setApp(null); };

  return (
    <div data-testid="track-page">
      <PageHero eyebrow="Lacak" title="Lacak Permohonan" desc="Masukkan nomor registrasi dan email pendaftaran, lalu verifikasi dengan kode OTP atau kode akses pelacakan." />
      <div className="px-4 sm:px-6 py-12">
        {loading ? <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[#213468]" /></div>
          : app ? <StatusView app={app} token={token} reload={() => load(token)} onExit={exit} />
          : <LookupForm onVerified={setToken} />}
      </div>
    </div>
  );
}
