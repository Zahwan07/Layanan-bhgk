import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { LetterPaper } from "@/components/letter/LetterPaper";
import { LetterActions } from "@/components/letter/LetterPreviewParts";
import { api, blobError, errorMessage, filenameFrom, saveBlob } from "@/lib/api";

export default function LetterPreviewPage() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem("bhgk-track-token");
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(token ? "" : "Verifikasi diperlukan untuk melihat surat.");
  const headers = { "X-Track-Token": token };

  useEffect(() => {
    if (!token) return;
    api.get("/track/letter", { headers: { "X-Track-Token": token } }).then((r) => setDoc(r.data)).catch((e) => setError(errorMessage(e)));
  }, [token]);

  const download = async (fmt) => {
    try {
      const res = await api.get(`/track/letter?format=${fmt}`, { headers, responseType: "blob" });
      saveBlob(res.data, filenameFrom(res, `Surat_Permohonan.${fmt}`));
    } catch (e) {
      toast.error(await blobError(e));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10" data-testid="letter-preview-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#b37f00]">Dokumen</p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#213468] tracking-tight">Pratinjau Surat</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-xl">Surat permohonan dari pemohon, bertanda DRAF sampai ditandatangani pejabat berwenang di instansi Anda.</p>
        </div>
        {doc && <LetterActions onDownload={download} onBack={() => navigate(-1)} />}
      </div>
      <div className="mt-8 rounded-xl bg-slate-200/60 p-3 sm:p-8">
        {error ? (
          <div className="py-16 text-center text-slate-600" data-testid="letter-preview-error">
            <ShieldAlert className="h-8 w-8 mx-auto text-[#213468]" />
            <p className="mt-3">{error}</p>
            <button onClick={() => navigate("/lacak")} className="mt-4 text-sm font-semibold text-[#213468] underline" data-testid="letter-go-track">Verifikasi di halaman Lacak Permohonan</button>
          </div>
        ) : doc ? <LetterPaper doc={doc} /> : <div className="py-24 flex justify-center text-slate-500"><Loader2 className="h-5 w-5 animate-spin mr-2" />Menyiapkan surat...</div>}
      </div>
    </div>
  );
}
