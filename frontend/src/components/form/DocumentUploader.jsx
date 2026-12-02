import { useRef } from "react";
import { Upload, FileText, X } from "lucide-react";
import { fileSize } from "@/lib/format";

const EXT = ["pdf", "doc", "docx", "jpg", "jpeg", "png"];

export function checkFile(file, maxMb) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!EXT.includes(ext)) return "Format tidak didukung. Gunakan PDF, DOC, DOCX, JPG, JPEG, atau PNG.";
  if (file.size > maxMb * 1024 * 1024) return `Ukuran file melebihi ${maxMb} MB.`;
  return "";
}

const DocRow = ({ req, file, error, onPick, onRemove }) => {
  const ref = useRef(null);
  return (
    <div className={`rounded-lg border bg-white p-4 ${error ? "border-red-400" : "border-slate-200"}`} data-testid={`doc-row-${req.key}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-800">
            {req.label} {req.required ? <span className="text-red-600">*</span> : <span className="text-xs text-slate-400 font-normal">(opsional)</span>}
          </p>
          {file && (
            <p className="mt-1 text-xs text-[#213468] flex items-center gap-1.5 truncate" data-testid={`doc-file-${req.key}`}>
              <FileText className="h-3.5 w-3.5 shrink-0" /> {file.name} · {fileSize(file.size)}
            </p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          {file && (
            <button type="button" onClick={onRemove} className="text-xs px-3 py-2 rounded-md text-red-700 hover:bg-red-50" data-testid={`doc-remove-${req.key}`}>
              <X className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => ref.current?.click()} className="inline-flex items-center gap-1.5 text-sm px-3 py-2 rounded-md border border-[#213468]/30 text-[#213468] hover:bg-[#e8ecf4] transition-colors" data-testid={`doc-pick-${req.key}`}>
            <Upload className="h-4 w-4" /> {file ? "Ganti" : "Pilih file"}
          </button>
          <input ref={ref} type="file" className="hidden" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" data-testid={`doc-input-${req.key}`}
            onChange={(e) => { if (e.target.files?.[0]) onPick(e.target.files[0]); e.target.value = ""; }} />
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-red-600" data-testid={`doc-error-${req.key}`}>{error}</p>}
    </div>
  );
};

export const DocumentUploader = ({ requirements, files, setFiles, errors, setErrors, maxMb }) => (
  <div className="space-y-3">
    <div className="rounded-lg bg-[#fef3d6] border border-[#FCB617]/40 px-4 py-3 text-sm text-[#7a5300]" data-testid="upload-info">
      Format yang diperbolehkan: PDF, DOC, DOCX, JPG, JPEG, PNG. Ukuran maksimal {maxMb} MB per file.
    </div>
    {requirements.map((r) => (
      <DocRow key={r.key} req={r} file={files[r.key]} error={errors[`doc_${r.key}`]}
        onPick={(f) => {
          const err = checkFile(f, maxMb);
          setErrors((e) => ({ ...e, [`doc_${r.key}`]: err }));
          if (!err) setFiles((x) => ({ ...x, [r.key]: f }));
        }}
        onRemove={() => setFiles((x) => { const n = { ...x }; delete n[r.key]; return n; })} />
    ))}
  </div>
);
