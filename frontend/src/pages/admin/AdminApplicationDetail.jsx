import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Download, FileText, Pencil, RefreshCcw, Trash2, Eye, Loader2, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { StatusBadge, NotifBadge } from "@/components/admin/StatusBadge";
import { StatusDialog, EditDataDialog } from "@/components/admin/ApplicationDialogs";
import { LetterPaper } from "@/components/letter/LetterPaper";
import { FORMS, LETTER_FIELDS } from "@/forms/config";
import { useAdminApi } from "@/lib/adminApi";
import { errorMessage } from "@/lib/api";
import { TYPE_LABEL, fmtDateTime, fileSize } from "@/lib/format";
import { displayValue } from "@/components/form/ReviewSummary";
import { useSiteSettings } from "@/lib/siteSettings";

const DataSection = ({ title, fields, data, settings }) => (
  <Panel title={title}>
    <dl className="divide-y divide-slate-100 -my-2">
      {fields.map((f) => (
        <div key={f.name} className="grid sm:grid-cols-[200px_1fr] gap-1 py-2 text-sm">
          <dt className="text-slate-500">{f.label}</dt>
          <dd className="text-slate-900 break-words whitespace-pre-line" data-testid={`detail-${f.name}`}>{displayValue(f, data, settings) || "—"}</dd>
        </div>
      ))}
    </dl>
  </Panel>
);

const Notes = ({ app, api, refresh }) => {
  const [text, setText] = useState("");
  const add = async () => {
    try {
      await api.post(`/admin/applications/${app.id}/notes`, { text });
      setText("");
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <Panel title="Catatan internal" testid="internal-notes">
      <div className="space-y-3">
        {(app.internal_notes || []).map((n) => (
          <div key={n.id} className="rounded-md bg-[#fef3d6]/60 border border-[#FCB617]/30 p-3 text-sm"><p className="whitespace-pre-line">{n.text}</p><p className="mt-1 text-[11px] text-slate-500">{n.author} · {fmtDateTime(n.created_at)}</p></div>
        ))}
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Tulis catatan internal (tidak terlihat oleh pemohon)" rows={2} data-testid="note-input" />
        <Button size="sm" variant="outline" disabled={!text.trim()} onClick={add} data-testid="note-add-button"><StickyNote className="h-4 w-4 mr-1.5" />Tambah catatan</Button>
      </div>
    </Panel>
  );
};

const History = ({ items }) => (
  <Panel title="Riwayat perubahan" testid="admin-history">
    <ol className="space-y-4 border-l-2 border-slate-200 pl-5">
      {items.map((h) => (
        <li key={h.id} className="relative">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-[#213468] ring-4 ring-white" />
          <p className="text-sm font-semibold">{h.action}</p>
          {h.note && <p className="text-sm text-slate-600 whitespace-pre-line">{h.note}</p>}
          {h.changes?.length > 0 && (
            <ul className="mt-1 text-xs text-slate-600 space-y-0.5">{h.changes.map((c) => <li key={c.field}><b>{c.field}</b>: “{String(c.old)}” → “{String(c.new)}”</li>)}</ul>
          )}
          <p className="text-[11px] text-slate-400">{h.actor} · {fmtDateTime(h.created_at)}</p>
        </li>
      ))}
    </ol>
  </Panel>
);

export default function AdminApplicationDetail() {
  const { id } = useParams();
  const api = useAdminApi();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { settings } = useSiteSettings();
  const [statusOpen, setStatusOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [letter, setLetter] = useState(null);
  const { data, refetch, isError } = useQuery({ queryKey: ["admin-app", id], queryFn: async () => (await api.get(`/admin/applications/${id}`)).data });
  const refresh = () => { refetch(); qc.invalidateQueries({ queryKey: ["admin-apps"] }); qc.invalidateQueries({ queryKey: ["admin-stats"] }); };

  if (isError) return <p className="text-slate-600" data-testid="detail-not-found">Permohonan tidak ditemukan. <Link to="/admin/permohonan" className="underline">Kembali</Link></p>;
  if (!data) return <div className="py-24 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#213468]" /></div>;
  const app = data.application;
  const form = FORMS[app.type];
  const openLetter = async () => {
    setLetter("loading");
    try { setLetter((await api.get(`/admin/applications/${id}/letter`)).data); } catch (e) { toast.error(errorMessage(e)); setLetter(null); }
  };
  const remove = async () => {
    const reason = window.prompt("Tuliskan alasan penghapusan data permohonan ini (sesuai kebijakan instansi):");
    if (!reason) return;
    try { await api.post(`/admin/applications/${id}/delete`, { reason }); toast.success("Permohonan dihapus"); qc.invalidateQueries(); navigate("/admin/permohonan"); } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <div data-testid="admin-application-detail">
      <Link to="/admin/permohonan" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-[#213468] mb-3" data-testid="detail-back-link"><ArrowLeft className="h-4 w-4" />Daftar permohonan</Link>
      <AdminPageHeader title={app.reg_no} desc={`${TYPE_LABEL[app.type]} · diajukan ${fmtDateTime(app.created_at)}`}>
        <StatusBadge status={app.status} testid="detail-status-badge" />
        <Button onClick={() => setStatusOpen(true)} className="bg-[#213468] hover:bg-[#1a2a55]" data-testid="change-status-button"><RefreshCcw className="h-4 w-4 mr-1.5" />Ubah status</Button>
        <Button variant="outline" onClick={() => setEditOpen(true)} data-testid="edit-data-button"><Pencil className="h-4 w-4 mr-1.5" />Edit data</Button>
      </AdminPageHeader>
      {app.revision && app.status === "perbaikan" && <div className="mb-4 rounded-lg border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900" data-testid="detail-revision-box">Menunggu perbaikan: <b>{app.revision.section_labels.join(", ")}</b> — {app.revision.note}</div>}
      {app.status === "ditolak" && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">Alasan penolakan: {app.rejection_reason}</div>}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6 min-w-0">
          {form.steps.map((s) => <DataSection key={s.id} title={s.title} fields={s.fields} data={data.data} settings={settings} />)}
          <DataSection title="Data surat" fields={LETTER_FIELDS} data={data.data} settings={settings} />
          <History items={data.history} />
        </div>
        <div className="space-y-6 min-w-0">
          <Panel title="Surat hasil generate" testid="generated-letter-panel">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={openLetter} data-testid="detail-letter-preview"><Eye className="h-4 w-4 mr-1.5" />Pratinjau</Button>
              <Button size="sm" className="bg-[#213468]" onClick={() => api.download(`/admin/applications/${id}/letter?format=docx`, "surat.docx")} data-testid="detail-letter-docx"><Download className="h-4 w-4 mr-1.5" />Word</Button>
              <Button size="sm" className="bg-[#FCB617] text-[#1a1300] hover:bg-[#ffc845]" onClick={() => api.download(`/admin/applications/${id}/letter?format=pdf`, "surat.pdf")} data-testid="detail-letter-pdf"><Download className="h-4 w-4 mr-1.5" />PDF</Button>
            </div>
            {data.generated.length > 0 && <p className="mt-3 text-xs text-slate-500">Arsip saat pengiriman:</p>}
            <ul className="mt-1 space-y-1">{data.generated.map((g) => (
              <li key={g.id}><button className="text-xs text-[#213468] underline" onClick={() => api.download(`/admin/generated/${g.id}`, g.filename)} data-testid={`generated-${g.format}`}>{g.filename} (template v{g.template_version})</button></li>
            ))}</ul>
          </Panel>
          <Panel title="Dokumen pendukung" testid="attachments-panel" actions={<button className="text-xs font-semibold text-[#213468]" onClick={() => api.download(`/admin/applications/${id}/form-export`, "formulir.csv")} data-testid="download-form-button">Unduh formulir</button>}>
            {data.attachments.length === 0 ? <p className="text-sm text-slate-500">Tidak ada dokumen diunggah.</p> : (
              <ul className="space-y-2">{data.attachments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 p-2.5">
                  <div className="min-w-0"><p className="text-xs text-slate-500">{a.doc_label}</p><p className="text-sm truncate flex items-center gap-1"><FileText className="h-3.5 w-3.5 shrink-0" />{a.filename}</p><p className="text-[11px] text-slate-400">{fileSize(a.size)} · {a.source}</p></div>
                  <Button size="sm" variant="ghost" onClick={() => api.download(`/admin/attachments/${a.id}`, a.filename)} data-testid={`attachment-download-${a.id}`}><Download className="h-4 w-4" /></Button>
                </li>
              ))}</ul>
            )}
          </Panel>
          <Notes app={app} api={api} refresh={refresh} />
          <Panel title="Notifikasi terkait" testid="detail-notifications">
            <ul className="space-y-2">{data.notifications.map((n) => (
              <li key={n.id} className="flex items-center justify-between gap-2 text-xs"><span className="truncate">{n.channel === "whatsapp" ? "WhatsApp" : "Email"} · {n.event} → {n.to}</span><NotifBadge status={n.status} /></li>
            ))}{data.notifications.length === 0 && <li className="text-sm text-slate-500">Belum ada notifikasi.</li>}</ul>
          </Panel>
          <Button variant="ghost" className="text-red-700 hover:bg-red-50 w-full" onClick={remove} data-testid="delete-application-button"><Trash2 className="h-4 w-4 mr-1.5" />Hapus permohonan</Button>
        </div>
      </div>
      {statusOpen && <StatusDialog open={statusOpen} onOpenChange={setStatusOpen} app={app} sections={data.sections} api={api} onSaved={refresh} />}
      {editOpen && <EditDataDialog open={editOpen} onOpenChange={setEditOpen} app={app} data={data.data} api={api} onSaved={refresh} />}
      <Dialog open={!!letter} onOpenChange={(o) => !o && setLetter(null)}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto" data-testid="admin-letter-dialog">
          <DialogHeader><DialogTitle>Pratinjau Surat</DialogTitle></DialogHeader>
          <div className="bg-slate-100 rounded-lg p-3 sm:p-6">{letter === "loading" ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : letter && <LetterPaper doc={letter} />}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
