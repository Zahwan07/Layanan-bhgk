import { Pencil } from "lucide-react";
import { isVisible, LETTER_FIELDS } from "@/forms/config";
import { dayName, durationText, fmtDate } from "@/lib/format";

export function displayValue(f, data, settings) {
  const v = data[f.name];
  if (f.type === "readonly") return v || settings.default_place;
  if (f.type === "duration") return durationText(data.tanggal_mulai, data.tanggal_selesai);
  if (f.type === "date" && v) return `${f.showDay ? `${dayName(v)}, ` : ""}${fmtDate(v)}`;
  return v === undefined || v === null || v === "" ? "" : String(v);
}

const Section = ({ title, rows, onEdit, testid }) => (
  <div className="rounded-xl border border-slate-200 bg-white" data-testid={testid}>
    <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-slate-50/70 rounded-t-xl">
      <h3 className="font-semibold text-[#213468] text-sm">{title}</h3>
      {onEdit && (
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 text-xs font-semibold text-[#213468] hover:text-[#b37f00]" data-testid={`${testid}-edit`}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      )}
    </div>
    <dl className="divide-y divide-slate-100">
      {rows.map(([k, v]) => (
        <div key={k} className="grid sm:grid-cols-[220px_1fr] gap-1 px-5 py-2.5 text-sm">
          <dt className="text-slate-500">{k}</dt>
          <dd className="text-slate-900 break-words whitespace-pre-line">{v || <span className="text-slate-400">—</span>}</dd>
        </div>
      ))}
    </dl>
  </div>
);

export const ReviewSummary = ({ form, data, files, settings, onEdit }) => (
  <div className="space-y-4" data-testid="review-summary">
    {form.steps.map((s, i) => (
      <Section key={s.id} title={s.title} testid={`review-section-${s.id}`} onEdit={() => onEdit(i)}
        rows={s.fields.filter((f) => isVisible(f, data)).map((f) => [f.label, displayValue(f, data, settings)])} />
    ))}
    <Section title="Dokumen & Data Surat" testid="review-section-dokumen" onEdit={() => onEdit(form.steps.length)}
      rows={[
        ...LETTER_FIELDS.map((f) => [f.label, data[f.name] || (f.name === "nomor_surat" ? "(diisi oleh instansi pemohon)" : "")]),
        ...(settings.doc_requirements?.[form.type] || []).map((r) => [r.label, files[r.key]?.name || ""]),
      ]} />
  </div>
);
