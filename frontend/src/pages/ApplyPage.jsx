import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Navigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Save, Send, Loader2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FORMS, LETTER_FIELDS, validateStep } from "@/forms/config";
import { FieldGrid } from "@/components/form/FieldGrid";
import { DocumentUploader } from "@/components/form/DocumentUploader";
import { Stepper } from "@/components/form/Stepper";
import { ReviewSummary } from "@/components/form/ReviewSummary";
import { DraftPreviewDialog } from "@/components/letter/LetterPreviewParts";
import { useSiteSettings } from "@/lib/siteSettings";
import { api, errorMessage, fieldErrors } from "@/lib/api";

const ROUTE_TYPE = { kunjungan: "kl", pkl: "pkl" };

function loadDraft(type) {
  try {
    return JSON.parse(localStorage.getItem(`bhgk-draft-${type}`) || "{}");
  } catch {
    return {};
  }
}

export default function ApplyPage() {
  const { service } = useParams();
  const type = ROUTE_TYPE[service];
  if (!type) return <Navigate to="/" replace />;
  return <Wizard key={type} type={type} />;
}

function Wizard({ type }) {
  const form = FORMS[type];
  const { settings } = useSiteSettings();
  const navigate = useNavigate();
  const [data, setData] = useState(() => loadDraft(type).data || {});
  const [step, setStep] = useState(() => Math.min(loadDraft(type).step || 0, 3));
  const [errors, setErrors] = useState({});
  const [files, setFiles] = useState({});
  const [agree, setAgree] = useState(false);
  const [honey, setHoney] = useState("");
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState(false);
  const labels = [...form.steps.map((s) => s.title), "Dokumen Pendukung", "Konfirmasi"];
  const docReqs = settings.doc_requirements?.[type] || [];
  const previewData = useMemo(() => ({ ...data, tempat: data.tempat || settings.default_place }), [data, settings.default_place]);

  useEffect(() => {
    localStorage.setItem(`bhgk-draft-${type}`, JSON.stringify({ data, step, savedAt: Date.now() }));
  }, [data, step, type]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const onChange = (name, value) => {
    setData((d) => {
      const next = { ...d, [name]: value };
      if (name === "program_studi_pt" && !d.program_studi) next.program_studi = value;
      return next;
    });
    setErrors((e) => ({ ...e, [name]: "" }));
  };

  const validateCurrent = () => {
    let errs = {};
    if (step < form.steps.length) errs = validateStep(form.steps[step], data, settings, type);
    if (step === form.steps.length) {
      docReqs.filter((r) => r.required && !files[r.key]).forEach((r) => { errs[`doc_${r.key}`] = `${r.label} wajib diunggah`; });
    }
    setErrors(errs);
    if (Object.keys(errs).length) toast.error("Periksa kembali kolom yang ditandai.");
    return !Object.keys(errs).length;
  };

  const next = () => validateCurrent() && setStep((s) => s + 1);

  const saveDraft = () => {
    localStorage.setItem(`bhgk-draft-${type}`, JSON.stringify({ data, step, savedAt: Date.now() }));
    toast.success("Draf tersimpan di browser ini. File unggahan perlu dipilih ulang bila halaman dimuat ulang.");
  };

  const submit = async () => {
    if (!agree) return toast.error("Centang pernyataan persetujuan terlebih dahulu.");
    for (let i = 0; i < form.steps.length; i += 1) {
      const errs = validateStep(form.steps[i], data, settings, type);
      if (Object.keys(errs).length) {
        setErrors(errs);
        setStep(i);
        return toast.error("Masih ada data yang belum valid.");
      }
    }
    const fd = new FormData();
    fd.append("payload", JSON.stringify({ data, agree, website: honey }));
    Object.entries(files).forEach(([k, f]) => { fd.append("files", f); fd.append("doc_keys", k); });
    setSending(true);
    try {
      const res = await api.post(`/applications/${type}`, fd);
      localStorage.removeItem(`bhgk-draft-${type}`);
      sessionStorage.setItem("bhgk-last-submission", JSON.stringify(res.data));
      sessionStorage.setItem("bhgk-track-token", res.data.track_token);
      navigate("/permohonan/berhasil");
    } catch (e) {
      const fe = fieldErrors(e);
      if (Object.keys(fe).length) {
        setErrors(fe);
        const idx = form.steps.findIndex((s) => s.fields.some((f) => fe[f.name]));
        if (idx >= 0) setStep(idx);
      }
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <div data-testid={`apply-page-${type}`}>
      <section className="bg-[#213468] text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#FCB617]">Formulir Permohonan</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight" data-testid="form-title">{form.title}</h1>
          <p className="mt-2 text-white/75 text-sm sm:text-base max-w-2xl">{form.description}</p>
        </div>
      </section>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 -mt-5">
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-3"><Stepper steps={labels} current={step} onJump={setStep} /></div>
        <div className="mt-6 rounded-xl bg-white border border-slate-200 p-5 sm:p-8 fade-up" key={step}>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Bagian {step + 1} dari {labels.length}</p>
          <h2 className="mt-1 text-xl font-bold text-[#213468]" data-testid="step-title">{labels[step]}</h2>
          {step < form.steps.length && <p className="mt-1 text-sm text-slate-500">{form.steps[step].description}</p>}
          <div className="mt-6">
            {step < form.steps.length && <FieldGrid fields={form.steps[step].fields} data={data} errors={errors} onChange={onChange} settings={settings} />}
            {step === form.steps.length && (
              <div className="space-y-8">
                <DocumentUploader requirements={docReqs} files={files} setFiles={setFiles} errors={errors} setErrors={setErrors} maxMb={settings.max_upload_mb} />
                <div>
                  <h3 className="font-semibold text-[#213468] mb-3 text-sm">Data surat (opsional)</h3>
                  <FieldGrid fields={LETTER_FIELDS} data={data} errors={errors} onChange={onChange} settings={settings} />
                </div>
              </div>
            )}
            {step === labels.length - 1 && (
              <div className="space-y-5">
                <ReviewSummary form={form} data={data} files={files} settings={settings} onEdit={setStep} />
                <Button variant="outline" onClick={() => setPreview(true)} className="w-full sm:w-auto border-[#213468]/30 text-[#213468]" data-testid="open-letter-preview">
                  <Eye className="h-4 w-4 mr-2" /> Pratinjau Surat
                </Button>
                <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer" data-testid="agreement-label">
                  <Checkbox checked={agree} onCheckedChange={(v) => setAgree(!!v)} className="mt-0.5" data-testid="agreement-checkbox" />
                  <span className="text-sm text-slate-700">
                    Saya menyatakan bahwa informasi yang saya berikan adalah benar dan menyetujui data ini diproses oleh BHGK sesuai <a href="/privasi" target="_blank" rel="noreferrer" className="text-[#213468] underline">Pernyataan Privasi</a>.
                  </span>
                </label>
                <input type="text" value={honey} onChange={(e) => setHoney(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
              </div>
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)} data-testid="form-back-button"><ArrowLeft className="h-4 w-4 mr-1.5" />Kembali</Button>
            <Button variant="ghost" onClick={saveDraft} data-testid="form-save-draft-button"><Save className="h-4 w-4 mr-1.5" />Simpan Draf</Button>
          </div>
          {step < labels.length - 1 ? (
            <Button onClick={next} className="bg-[#213468] hover:bg-[#1a2a55] px-6" data-testid="form-next-button">Selanjutnya<ArrowRight className="h-4 w-4 ml-1.5" /></Button>
          ) : (
            <Button onClick={submit} disabled={sending} className="bg-[#FCB617] text-[#1a1300] hover:bg-[#ffc845] px-6 font-bold" data-testid="form-submit-button">
              {sending ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}Kirim Permohonan
            </Button>
          )}
        </div>
      </div>
      <DraftPreviewDialog open={preview} onOpenChange={setPreview} type={type} data={previewData} />
    </div>
  );
}
