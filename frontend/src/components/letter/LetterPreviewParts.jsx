import { useEffect, useState } from "react";
import { Download, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LetterPaper } from "@/components/letter/LetterPaper";
import { api, blobError, errorMessage, filenameFrom, saveBlob } from "@/lib/api";

export const LetterActions = ({ onDownload, onBack, backLabel = "Kembali" }) => {
  const [busy, setBusy] = useState("");
  const run = async (fmt) => {
    setBusy(fmt);
    try {
      await onDownload(fmt);
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      {onBack && <Button variant="outline" onClick={onBack} data-testid="letter-back-button"><ArrowLeft className="h-4 w-4 mr-1.5" />{backLabel}</Button>}
      <Button onClick={() => run("docx")} disabled={!!busy} className="bg-[#213468] hover:bg-[#1a2a55]" data-testid="letter-download-docx">
        {busy === "docx" ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Download className="h-4 w-4 mr-1.5" />}Unduh Word
      </Button>
      <Button onClick={() => run("pdf")} disabled={!!busy} className="bg-[#FCB617] text-[#1a1300] hover:bg-[#ffc845]" data-testid="letter-download-pdf">
        {busy === "pdf" ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Download className="h-4 w-4 mr-1.5" />}Unduh PDF
      </Button>
    </div>
  );
};

export const DraftPreviewDialog = ({ open, onOpenChange, type, data }) => {
  const [doc, setDoc] = useState(null);
  useEffect(() => {
    if (!open) return;
    setDoc(null);
    api.post("/letters/draft", { type, data }).then((r) => setDoc(r.data)).catch((e) => toast.error(errorMessage(e)));
  }, [open, type, data]);

  const download = async (fmt) => {
    try {
      const res = await api.post(`/letters/draft?format=${fmt}`, { type, data }, { responseType: "blob" });
      saveBlob(res.data, filenameFrom(res, `Surat_Permohonan_DRAF.${fmt}`));
    } catch (e) {
      toast.error(await blobError(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto" data-testid="draft-preview-dialog">
        <DialogHeader>
          <DialogTitle>Pratinjau Surat</DialogTitle>
          <DialogDescription>Periksa surat permohonan yang terisi otomatis. Tekan Kembali untuk memperbaiki formulir.</DialogDescription>
        </DialogHeader>
        <LetterActions onDownload={download} onBack={() => onOpenChange(false)} backLabel="Kembali ke formulir" />
        <div className="bg-slate-100 rounded-lg p-3 sm:p-6">
          {doc ? <LetterPaper doc={doc} /> : <div className="h-64 flex items-center justify-center text-slate-500"><Loader2 className="h-5 w-5 animate-spin mr-2" />Menyiapkan surat...</div>}
        </div>
      </DialogContent>
    </Dialog>
  );
};
