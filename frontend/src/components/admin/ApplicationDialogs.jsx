import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FieldGrid } from "@/components/form/FieldGrid";
import { allFields } from "@/forms/config";
import { useSiteSettings } from "@/lib/siteSettings";
import { errorMessage, fieldErrors } from "@/lib/api";
import { STATUS } from "@/lib/format";

export const StatusDialog = ({ open, onOpenChange, app, sections, api, onSaved }) => {
  const [status, setStatus] = useState(app.status);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [secs, setSecs] = useState([]);
  const [revNote, setRevNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api.post(`/admin/applications/${app.id}/status`, { status, note, reason, revision_sections: secs, revision_note: revNote });
      toast.success("Status diperbarui. Notifikasi email ke pemohon dicatat di riwayat notifikasi.");
      onOpenChange(false);
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="status-dialog">
        <DialogHeader><DialogTitle>Ubah status permohonan</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Status baru</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger data-testid="status-select"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k} data-testid={`status-option-${k}`}>{v.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {status === "ditolak" && (
            <div className="space-y-1.5"><Label>Alasan penolakan <span className="text-red-600">*</span></Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} data-testid="status-reason-input" /></div>
          )}
          {status === "perbaikan" && (
            <div className="space-y-3">
              <Label>Bagian yang harus diperbaiki <span className="text-red-600">*</span></Label>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(sections).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2 text-sm rounded-md border border-slate-200 px-3 py-2">
                    <Checkbox checked={secs.includes(k)} onCheckedChange={(v) => setSecs((s) => (v ? [...s, k] : s.filter((x) => x !== k)))} data-testid={`revision-section-${k}`} />{l}
                  </label>
                ))}
              </div>
              <Label>Keterangan perbaikan <span className="text-red-600">*</span></Label>
              <Textarea value={revNote} onChange={(e) => setRevNote(e.target.value)} data-testid="status-revision-note" />
            </div>
          )}
          {!["ditolak", "perbaikan"].includes(status) && (
            <div className="space-y-1.5"><Label>Catatan untuk pemohon (opsional)</Label><Textarea value={note} onChange={(e) => setNote(e.target.value)} data-testid="status-note-input" /></div>
          )}
        </div>
        <DialogFooter><Button onClick={save} disabled={busy} className="bg-[#213468]" data-testid="status-save-button">{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const EditDataDialog = ({ open, onOpenChange, app, data: initial, api, onSaved }) => {
  const { settings } = useSiteSettings();
  const [data, setData] = useState(initial);
  const [errors, setErrors] = useState({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const fields = allFields(app.type).filter((f) => f.type !== "duration").map((f) => (f.name === "tempat" ? { ...f, type: "text" } : f));
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.patch(`/admin/applications/${app.id}/data`, { data, reason });
      toast.success(r.data.changes.length ? `${r.data.changes.length} perubahan disimpan dan dicatat.` : "Tidak ada perubahan.");
      onOpenChange(false);
      onSaved();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="edit-data-dialog">
        <DialogHeader><DialogTitle>Edit data permohonan</DialogTitle></DialogHeader>
        <FieldGrid fields={fields} data={data} errors={errors} settings={settings} onChange={(k, v) => setData((d) => ({ ...d, [k]: v }))} />
        <div className="space-y-1.5"><Label>Alasan perubahan</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} data-testid="edit-reason-input" /></div>
        <DialogFooter><Button onClick={save} disabled={busy} className="bg-[#213468]" data-testid="edit-save-button">{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Simpan perubahan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
