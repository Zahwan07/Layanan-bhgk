import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Send, Save, Wifi, WifiOff, RotateCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { NotifBadge } from "@/components/admin/StatusBadge";
import { useAdminApi } from "@/lib/adminApi";
import { errorMessage } from "@/lib/api";
import { TYPE_LABEL, fmtDateTime } from "@/lib/format";

export const NotificationTable = ({ channel, api, testid }) => {
  const { data, refetch } = useQuery({ queryKey: ["notifs", channel], queryFn: async () => (await api.get(`/admin/notifications?channel=${channel}`)).data });
  const retry = async (id) => { try { await api.post(`/admin/notifications/${id}/retry`); refetch(); toast.success("Dicoba kirim ulang"); } catch (e) { toast.error(errorMessage(e)); } };
  return (
    <div className="overflow-x-auto" data-testid={testid}>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-100"><th className="py-2 pr-3">Waktu</th><th className="pr-3">Jenis</th><th className="pr-3">Tujuan</th><th className="pr-3">Peristiwa</th><th className="pr-3">Status</th><th /></tr></thead>
        <tbody>
          {data?.items.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">Belum ada riwayat.</td></tr>}
          {data?.items.map((n) => (
            <tr key={n.id} className="border-b border-slate-50 align-top">
              <td className="py-2 pr-3 whitespace-nowrap text-xs">{fmtDateTime(n.created_at)}{n.sent_at && <div className="text-emerald-700">terkirim {fmtDateTime(n.sent_at)}</div>}</td>
              <td className="pr-3 text-xs">{n.app_type ? TYPE_LABEL[n.app_type] : "-"}<div className="text-slate-400">{n.reg_no}</div></td>
              <td className="pr-3 text-xs">{n.to}</td>
              <td className="pr-3 text-xs">{n.event}{n.error && <div className="text-red-600 max-w-[240px] truncate" title={n.error}>{n.error}</div>}</td>
              <td className="pr-3"><NotifBadge status={n.status} /><div className="text-[10px] text-slate-400">{n.attempts}x percobaan</div></td>
              <td>{n.status !== "Terkirim" && <Button size="sm" variant="ghost" onClick={() => retry(n.id)} data-testid={`notif-retry-${n.id}`}><RotateCw className="h-3.5 w-3.5" /></Button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const ConfigForm = ({ cfg, api, onSaved }) => {
  const [f, setF] = useState({ enabled: cfg.enabled, to_number: cfg.to_number, template_name: cfg.template_name, template_lang: cfg.template_lang });
  const save = async () => { try { await api.put("/admin/whatsapp", f); toast.success("Pengaturan WhatsApp disimpan"); onSaved(); } catch (e) { toast.error(errorMessage(e)); } };
  return (
    <div className="space-y-4">
      <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3"><span className="text-sm font-medium">Notifikasi WhatsApp aktif</span><Switch checked={f.enabled} onCheckedChange={(v) => setF({ ...f, enabled: v })} data-testid="wa-enabled-switch" /></label>
      <div className="space-y-1.5"><Label>Nomor WhatsApp tujuan (Care Centre)</Label><Input value={f.to_number} onChange={(e) => setF({ ...f, to_number: e.target.value.replace(/\D/g, "") })} data-testid="wa-number-input" /><p className="text-xs text-slate-500">Format internasional tanpa +, contoh 6281234567890. Default 000000000000 sampai diganti nomor resmi.</p></div>
      <div className="grid grid-cols-[1fr_100px] gap-2">
        <div className="space-y-1.5"><Label>Nama template pesan Meta (opsional)</Label><Input value={f.template_name} onChange={(e) => setF({ ...f, template_name: e.target.value })} data-testid="wa-template-input" /></div>
        <div className="space-y-1.5"><Label>Bahasa</Label><Input value={f.template_lang} onChange={(e) => setF({ ...f, template_lang: e.target.value })} data-testid="wa-lang-input" /></div>
      </div>
      <p className="text-xs text-slate-500">Isi nama template yang disetujui Meta bila pesan dikirim di luar jendela percakapan 24 jam. Parameter: nomor registrasi, layanan, nama, instansi, tautan.</p>
      <Button onClick={save} className="bg-[#213468]" data-testid="wa-save-button"><Save className="h-4 w-4 mr-1.5" />Simpan</Button>
    </div>
  );
};

export default function AdminWhatsApp() {
  const api = useAdminApi();
  const [busy, setBusy] = useState(false);
  const { data, refetch } = useQuery({ queryKey: ["wa-config"], queryFn: async () => (await api.get("/admin/whatsapp")).data });
  const test = async () => {
    setBusy(true);
    try { const r = await api.post("/admin/whatsapp/test"); toast.info(`Status uji coba: ${r.data.status}`); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  if (!data) return <Loader2 className="h-6 w-6 animate-spin text-[#213468]" />;
  const c = data.connection;
  return (
    <div data-testid="admin-whatsapp">
      <AdminPageHeader title="Integrasi WhatsApp Care Centre" desc="Notifikasi otomatis ke Care Centre BHGK setiap permohonan baru tersimpan, melalui WhatsApp Business Cloud API." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Panel title="Status koneksi API" testid="wa-connection-panel">
          <div className={`flex items-center gap-3 rounded-lg p-4 ${c.ok ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`} data-testid="wa-connection-status">
            {c.ok ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}<span className="text-sm font-semibold">{c.message}</span>
          </div>
          {!c.configured && <p className="mt-3 text-xs text-slate-500">Isi WHATSAPP_TOKEN dan WHATSAPP_PHONE_NUMBER_ID di environment server untuk mengaktifkan pengiriman. Permohonan tetap diterima walau WhatsApp belum dikonfigurasi.</p>}
          <Button variant="outline" className="mt-4" onClick={test} disabled={busy} data-testid="wa-test-button">{busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}Kirim pesan uji coba</Button>
        </Panel>
        <Panel title="Pengaturan" testid="wa-config-panel"><ConfigForm key={data.to_number + data.enabled} cfg={data} api={api} onSaved={refetch} /></Panel>
      </div>
      <Panel title="Riwayat notifikasi WhatsApp" className="mt-6"><NotificationTable channel="whatsapp" api={api} testid="wa-history-table" /></Panel>
    </div>
  );
}
