import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FieldGrid } from "@/components/form/FieldGrid";
import { DocumentUploader } from "@/components/form/DocumentUploader";
import { FORMS, LETTER_FIELDS, validateStep } from "@/forms/config";
import { useSiteSettings } from "@/lib/siteSettings";
import { api, errorMessage, fieldErrors } from "@/lib/api";

export const RevisionForm = ({ app, token, onDone }) => {
  const { settings } = useSiteSettings();
  const form = FORMS[app.type];
  const sections = app.revision?.sections || [];
  const [data, setData] = useState(app.data || {});
  const [errors, setErrors] = useState({});
  const [files, setFiles] = useState({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const steps = form.steps.filter((s) => sections.includes(s.id));
  const lenient = { ...settings, min_lead_days: -36500, service_days: [0, 1, 2, 3, 4, 5, 6], service_start: "00:00", service_end: "23:59" };

  const onChange = (k, v) => { setData((d) => ({ ...d, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };

  const submit = async () => {
    const errs = steps.reduce((acc, s) => ({ ...acc, ...validateStep(s, data, lenient, app.type) }), {});
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error("Periksa kembali kolom yang ditandai.");
    const fd = new FormData();
    fd.append("payload", JSON.stringify({ data, note }));
    Object.entries(files).forEach(([k, f]) => { fd.append("files", f); fd.append("doc_keys", k); });
    setBusy(true);
    try {
      await api.post("/track/revise", fd, { headers: { "X-Track-Token": token } });
      toast.success("Perbaikan berhasil dikirim.");
      onDone();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8" data-testid="revision-form">
      {steps.map((s) => (
        <div key={s.id}>
          <h3 className="font-semibold text-[#213468] mb-4">{s.title}</h3>
          <FieldGrid fields={s.fields} data={data} errors={errors} onChange={onChange} settings={settings} />
        </div>
      ))}
      {sections.includes("dokumen") && (
        <div>
          <h3 className="font-semibold text-[#213468] mb-4">Dokumen Pendukung</h3>
          <DocumentUploader requirements={settings.doc_requirements?.[app.type] || []} files={files} setFiles={setFiles} errors={errors} setErrors={setErrors} maxMb={settings.max_upload_mb} />
          <div className="mt-5"><FieldGrid fields={LETTER_FIELDS} data={data} errors={errors} onChange={onChange} settings={settings} /></div>
        </div>
      )}
      <div className="space-y-2">
        <p className="text-sm font-medium">Catatan untuk petugas (opsional)</p>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} data-testid="revision-note-input" />
      </div>
      <Button onClick={submit} disabled={busy} className="bg-[#213468] hover:bg-[#1a2a55]" data-testid="revision-submit-button">
        {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}Kirim Perbaikan
      </Button>
    </div>
  );
};
