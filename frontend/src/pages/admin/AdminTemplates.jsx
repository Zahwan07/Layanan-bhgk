import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload, Download, Eye, CheckCircle2, CircleAlert, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { LetterPaper } from "@/components/letter/LetterPaper";
import { useAdminApi } from "@/lib/adminApi";
import { errorMessage } from "@/lib/api";
import { TYPE_LABEL, fmtDateTime } from "@/lib/format";

const UploadBox = ({ type, api, onDone }) => {
  const ref = useRef(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("label", label);
    setBusy(true);
    try {
      await api.post(`/admin/templates/${type}`, fd);
      toast.success("Template baru diunggah dan diaktifkan.");
      setLabel("");
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <Input placeholder="Keterangan versi (opsional)" value={label} onChange={(e) => setLabel(e.target.value)} data-testid="template-label-input" />
      <Button onClick={() => ref.current?.click()} disabled={busy} className="bg-[#213468] shrink-0" data-testid="template-upload-button">
        {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Upload className="h-4 w-4 mr-1.5" />}Unggah DOCX
      </Button>
      <input ref={ref} type="file" accept=".docx" className="hidden" data-testid="template-file-input" onChange={(e) => { if (e.target.files?.[0]) upload(e.target.files[0]); e.target.value = ""; }} />
    </div>
  );
};

const MappingEditor = ({ type, data, api, onDone }) => {
  const unconnected = data.placeholders.filter((p) => !(p.name in Object.fromEntries(data.variables.map((v) => [v.name, 1]))));
  const [map, setMap] = useState(data.mapping);
  if (!unconnected.length) return <p className="text-sm text-slate-500">Semua placeholder pada template aktif memakai nama variabel standar. Pemetaan tambahan tidak diperlukan.</p>;
  const save = async () => {
    try { await api.put(`/admin/templates/${type}/mapping`, { mapping: map }); toast.success("Pemetaan disimpan"); onDone(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div className="space-y-3">
      {unconnected.map((p) => (
        <div key={p.name} className="grid sm:grid-cols-[1fr_1fr] gap-2 items-center">
          <code className="text-xs bg-slate-100 rounded px-2 py-1.5">{`{{${p.name}}}`}</code>
          <Select value={map[p.name] || "none"} onValueChange={(v) => setMap((m) => { const n = { ...m }; if (v === "none") delete n[p.name]; else n[p.name] = v; return n; })}>
            <SelectTrigger data-testid={`mapping-select-${p.name}`}><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="none">— Belum dipetakan (kosong) —</SelectItem>{data.variables.map((v) => <SelectItem key={v.name} value={v.name}>{v.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      ))}
      <Button size="sm" onClick={save} className="bg-[#213468]" data-testid="mapping-save-button"><Save className="h-4 w-4 mr-1.5" />Simpan pemetaan</Button>
    </div>
  );
};

export default function AdminTemplates() {
  const api = useAdminApi();
  const [type, setType] = useState("pkl");
  const [preview, setPreview] = useState(null);
  const { data, refetch } = useQuery({ queryKey: ["admin-templates", type], queryFn: async () => (await api.get(`/admin/templates/${type}`)).data });
  const activate = async (id) => { try { await api.post(`/admin/templates/item/${id}/activate`); toast.success("Versi diaktifkan"); refetch(); } catch (e) { toast.error(errorMessage(e)); } };
  const showPreview = async (id) => { setPreview("loading"); try { setPreview((await api.get(`/admin/templates/item/${id}/preview`)).data); } catch (e) { toast.error(errorMessage(e)); setPreview(null); } };

  return (
    <div data-testid="admin-templates">
      <AdminPageHeader title="Pengaturan Template Surat" desc="Unggah template DOCX resmi dengan placeholder seperti {{nama_mahasiswa}}. Sistem mengisi placeholder secara otomatis dari data formulir." />
      <Tabs value={type} onValueChange={setType} className="mb-6">
        <TabsList><TabsTrigger value="pkl" data-testid="template-tab-pkl">{TYPE_LABEL.pkl}</TabsTrigger><TabsTrigger value="kl" data-testid="template-tab-kl">{TYPE_LABEL.kl}</TabsTrigger></TabsList>
      </Tabs>
      {!data ? <Loader2 className="h-6 w-6 animate-spin text-[#213468]" /> : (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <Panel title="Template aktif" testid="active-template-panel">
              <p className="text-sm"><b>Versi {data.active.version}</b> — {data.active.label}</p>
              <p className="text-xs text-slate-500 mt-1">{data.active.filename} · {fmtDateTime(data.active.created_at)}</p>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => showPreview(data.active.id)} data-testid="template-preview-button"><Eye className="h-4 w-4 mr-1.5" />Pratinjau</Button>
                <Button size="sm" variant="outline" onClick={() => api.download(`/admin/templates/item/${data.active.id}/download`, data.active.filename)} data-testid="template-download-button"><Download className="h-4 w-4 mr-1.5" />Unduh DOCX</Button>
              </div>
              <div className="mt-5"><UploadBox type={type} api={api} onDone={refetch} /></div>
              <p className="mt-2 text-xs text-slate-500">Tips: unduh template aktif sebagai contoh, ubah redaksi/kop di Word, lalu unggah kembali. Tulis placeholder utuh tanpa format berbeda di tengahnya.</p>
            </Panel>
            <Panel title="Riwayat versi" testid="template-versions">
              <ul className="divide-y divide-slate-100 -my-2">{data.versions.map((v) => (
                <li key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="text-sm font-medium">v{v.version} · {v.label} {v.active && <span className="ml-1 text-[11px] rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5">Aktif</span>}</p><p className="text-xs text-slate-500 truncate">{v.filename} · {v.created_by} · {fmtDateTime(v.created_at)}</p></div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="sm" variant="ghost" onClick={() => showPreview(v.id)} data-testid={`version-preview-${v.version}`}><Eye className="h-4 w-4" /></Button>
                    {!v.active && <Button size="sm" variant="outline" onClick={() => activate(v.id)} data-testid={`version-activate-${v.version}`}>Aktifkan</Button>}
                  </div>
                </li>
              ))}</ul>
            </Panel>
          </div>
          <div className="space-y-6">
            <Panel title="Placeholder pada template aktif" testid="template-placeholders">
              <ul className="space-y-1.5">{data.placeholders.map((p) => (
                <li key={p.name} className="flex items-center justify-between text-sm gap-2" data-testid={`placeholder-${p.name}`}>
                  <code className="text-xs bg-slate-100 rounded px-2 py-1">{`{{${p.name}}}`}</code>
                  {p.connected ? <span className="text-emerald-700 text-xs flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Terhubung{p.mapped_to ? ` → ${p.mapped_to}` : ""}</span> : <span className="text-red-700 text-xs flex items-center gap-1"><CircleAlert className="h-3.5 w-3.5" />Belum terhubung</span>}
                </li>
              ))}</ul>
            </Panel>
            <Panel title="Pemetaan variabel kustom" testid="template-mapping"><MappingEditor key={`${type}-${data.active.id}`} type={type} data={data} api={api} onDone={refetch} /></Panel>
            <Panel title="Daftar variabel yang tersedia" testid="template-variables">
              <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">{data.variables.map((v) => (
                <li key={v.name} className="text-xs flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${v.used ? "bg-emerald-500" : "bg-slate-300"}`} /><code>{`{{${v.name}}}`}</code><span className="text-slate-500 truncate">{v.label}</span></li>
              ))}</ul>
              <p className="mt-3 text-[11px] text-slate-500">Hijau = dipakai di template aktif. Variabel frasa otomatis menyesuaikan kalimat bila kolom opsional kosong.</p>
            </Panel>
          </div>
        </div>
      )}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto" data-testid="template-preview-dialog">
          <DialogHeader><DialogTitle>Pratinjau template dengan data contoh</DialogTitle></DialogHeader>
          <div className="bg-slate-100 rounded-lg p-3 sm:p-6">{preview === "loading" ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : preview && <LetterPaper doc={preview} />}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
