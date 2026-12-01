import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Save, Plus, Trash2, Loader2, ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { useAdminApi } from "@/lib/adminApi";
import { errorMessage } from "@/lib/api";
import { HARI_SENIN, TYPE_LABEL } from "@/lib/format";

const F = ({ label, children, help }) => (
  <div className="space-y-1.5"><Label className="text-sm">{label}</Label>{children}{help && <p className="text-xs text-slate-500">{help}</p>}</div>
);

const DocReqs = ({ type, items, onChange }) => (
  <div className="space-y-2" data-testid={`doc-reqs-${type}`}>
    <p className="text-sm font-semibold text-[#213468]">{TYPE_LABEL[type]}</p>
    {items.map((it, i) => (
      <div key={i} className="flex items-center gap-2">
        <Input value={it.label} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} data-testid={`doc-req-label-${type}-${i}`} />
        <label className="flex items-center gap-1.5 text-xs whitespace-nowrap"><Switch checked={it.required} onCheckedChange={(v) => onChange(items.map((x, j) => (j === i ? { ...x, required: v } : x)))} data-testid={`doc-req-required-${type}-${i}`} />Wajib</label>
        <Button size="sm" variant="ghost" onClick={() => onChange(items.filter((_, j) => j !== i))} data-testid={`doc-req-remove-${type}-${i}`}><Trash2 className="h-4 w-4" /></Button>
      </div>
    ))}
    <Button size="sm" variant="outline" onClick={() => onChange([...items, { key: `dok_${Date.now()}`, label: "", required: false }])} data-testid={`doc-req-add-${type}`}><Plus className="h-4 w-4 mr-1" />Tambah dokumen</Button>
  </div>
);

const EMAIL_TPL = [
  ["submitted_subject", "Subjek – permohonan diterima"], ["submitted_body", "Isi – permohonan diterima"],
  ["status_subject", "Subjek – perubahan status"], ["status_body", "Isi – perubahan status"],
  ["admin_subject", "Subjek – notifikasi admin"], ["admin_body", "Isi – notifikasi admin"],
  ["otp_subject", "Subjek – kode OTP"], ["otp_body", "Isi – kode OTP"],
];

export default function AdminSettings() {
  const api = useAdminApi();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-settings"], queryFn: async () => (await api.get("/admin/settings")).data });
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS({ ...data, notify_text: data.notify_emails.join(", ") }); }, [data]);
  if (!s) return <Loader2 className="h-6 w-6 animate-spin text-[#213468]" />;
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const onLogo = (file) => {
    if (file.size > 500 * 1024) return toast.error("Logo maksimal 500 KB");
    const r = new FileReader();
    r.onload = () => set("logo", r.result);
    r.readAsDataURL(file);
  };
  const save = async () => {
    setBusy(true);
    const { notify_text, ...rest } = s;
    try {
      await api.put("/admin/settings", { ...rest, notify_emails: notify_text.split(/[,\s]+/).filter(Boolean) });
      toast.success("Pengaturan disimpan");
      qc.invalidateQueries({ queryKey: ["public-settings"] });
      qc.invalidateQueries({ queryKey: ["admin-settings"] });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const inp = (k, props = {}) => <Input value={s[k] ?? ""} onChange={(e) => set(k, e.target.value)} data-testid={`setting-${k}`} {...props} />;

  return (
    <div data-testid="admin-settings">
      <AdminPageHeader title="Pengaturan Website" desc="Identitas instansi, kontak, notifikasi, persyaratan dokumen, jadwal, dan template email.">
        <Button onClick={save} disabled={busy} className="bg-[#213468]" data-testid="settings-save-button">{busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}Simpan pengaturan</Button>
      </AdminPageHeader>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Identitas instansi">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Nama instansi">{inp("instansi_name")}</F>
            <F label="Singkatan">{inp("instansi_short")}</F>
            <F label="Instansi induk">{inp("parent_name")}</F>
            <F label="Logo">
              <div className="flex items-center gap-2">
                {s.logo && <img src={s.logo} alt="Logo" className="h-9 w-9 object-contain border rounded" />}
                <label className="inline-flex items-center gap-1.5 text-sm px-3 py-2 rounded-md border cursor-pointer hover:bg-slate-50" data-testid="setting-logo-upload"><ImageUp className="h-4 w-4" />Unggah<input type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={(e) => e.target.files?.[0] && onLogo(e.target.files[0])} /></label>
                {s.logo && <Button size="sm" variant="ghost" onClick={() => set("logo", "")} data-testid="setting-logo-remove">Hapus</Button>}
              </div>
            </F>
            <F label="Warna utama"><div className="flex gap-2"><input type="color" value={s.primary_color} onChange={(e) => set("primary_color", e.target.value)} className="h-9 w-12 rounded border" data-testid="setting-primary-color" />{inp("primary_color")}</div></F>
            <F label="Warna aksen"><div className="flex gap-2"><input type="color" value={s.accent_color} onChange={(e) => set("accent_color", e.target.value)} className="h-9 w-12 rounded border" data-testid="setting-accent-color" />{inp("accent_color")}</div></F>
          </div>
        </Panel>
        <Panel title="Alamat & kontak">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><F label="Alamat"><Textarea value={s.address} onChange={(e) => set("address", e.target.value)} data-testid="setting-address" /></F></div>
            <F label="Telepon">{inp("phone")}</F>
            <F label="Email kontak">{inp("contact_email")}</F>
            <F label="Situs web">{inp("website")}</F>
            <F label="Jam kantor">{inp("office_hours")}</F>
          </div>
        </Panel>
        <Panel title="Notifikasi & unggahan">
          <div className="grid gap-4">
            <F label="Email penerima notifikasi permohonan" help="Pisahkan dengan koma.">{inp("notify_text")}</F>
            <F label="Batas ukuran unggahan (MB per file)">{inp("max_upload_mb", { type: "number", min: 1, max: 20 })}</F>
            <F label="Tempat kunjungan bawaan">{inp("default_place")}</F>
            <F label="Pesan konfirmasi setelah pengiriman"><Textarea value={s.confirmation_message} onChange={(e) => set("confirmation_message", e.target.value)} data-testid="setting-confirmation_message" /></F>
          </div>
        </Panel>
        <Panel title="Jadwal layanan & kuota">
          <div className="grid gap-4">
            <F label="Hari layanan kunjungan">
              <div className="flex flex-wrap gap-2">{HARI_SENIN.map((h, i) => (
                <label key={h} className="flex items-center gap-1.5 text-sm border rounded-md px-2.5 py-1.5"><Checkbox checked={s.service_days.includes(i)} onCheckedChange={(v) => set("service_days", v ? [...s.service_days, i] : s.service_days.filter((d) => d !== i))} data-testid={`setting-day-${i}`} />{h}</label>
              ))}</div>
            </F>
            <div className="grid grid-cols-3 gap-3">
              <F label="Jam mulai">{inp("service_start", { type: "time" })}</F>
              <F label="Jam selesai">{inp("service_end", { type: "time" })}</F>
              <F label="Minimal H-">{inp("min_lead_days", { type: "number", min: 0 })}</F>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <F label="Kuota kunjungan per hari" help="0 = tanpa kuota">{inp("quota_kl_per_day", { type: "number", min: 0 })}</F>
              <F label="Kuota PKL per bulan mulai" help="0 = tanpa kuota">{inp("quota_pkl_per_month", { type: "number", min: 0 })}</F>
            </div>
          </div>
        </Panel>
        <Panel title="Persyaratan dokumen" className="xl:col-span-2">
          <div className="grid gap-6 lg:grid-cols-2">
            {["kl", "pkl"].map((t) => <DocReqs key={t} type={t} items={s.doc_requirements[t]} onChange={(v) => set("doc_requirements", { ...s.doc_requirements, [t]: v })} />)}
          </div>
        </Panel>
        <Panel title="Template notifikasi email" className="xl:col-span-2">
          <p className="text-xs text-slate-500 mb-4">Variabel: {"{{nama}} {{layanan}} {{nomor_registrasi}} {{tanggal_pengajuan}} {{status}} {{catatan}} {{instansi}} {{instansi_bhgk}} {{link_lacak}} {{link_admin}} {{peristiwa}} {{kode}}"}</p>
          <div className="grid gap-4 lg:grid-cols-2">
            {EMAIL_TPL.map(([k, l]) => (
              <F key={k} label={l}>
                {k.endsWith("subject")
                  ? <Input value={s.email_templates[k]} onChange={(e) => set("email_templates", { ...s.email_templates, [k]: e.target.value })} data-testid={`email-tpl-${k}`} />
                  : <Textarea rows={6} value={s.email_templates[k]} onChange={(e) => set("email_templates", { ...s.email_templates, [k]: e.target.value })} data-testid={`email-tpl-${k}`} />}
              </F>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
