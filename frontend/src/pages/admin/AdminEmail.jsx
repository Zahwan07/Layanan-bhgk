import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Send, MailCheck, MailX, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { NotificationTable } from "@/pages/admin/AdminWhatsApp";
import { useAdminApi } from "@/lib/adminApi";
import { errorMessage } from "@/lib/api";

export default function AdminEmail() {
  const api = useAdminApi();
  const [to, setTo] = useState("");
  const { data } = useQuery({ queryKey: ["email-config"], queryFn: async () => (await api.get("/admin/email")).data });
  const test = async () => {
    try { const r = await api.post("/admin/email/test", { to }); toast.info(`Status uji coba: ${r.data.status}`); } catch (e) { toast.error(errorMessage(e)); }
  };
  if (!data) return <Loader2 className="h-6 w-6 animate-spin text-[#213468]" />;
  return (
    <div data-testid="admin-email">
      <AdminPageHeader title="Pengaturan Email" desc="Email notifikasi ke pemohon dan admin dikirim melalui server SMTP instansi. Isi template email di Pengaturan Website." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Status SMTP" testid="smtp-status-panel">
          <div className={`flex items-center gap-3 rounded-lg p-4 ${data.configured ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`} data-testid="smtp-status">
            {data.configured ? <MailCheck className="h-5 w-5" /> : <MailX className="h-5 w-5" />}
            <span className="text-sm font-semibold">{data.configured ? `Terkonfigurasi: ${data.host}:${data.port} (${data.sender})` : "Belum dikonfigurasi"}</span>
          </div>
          {!data.configured && <p className="mt-3 text-xs text-slate-500">Isi SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, dan SMTP_FROM di environment server. Selama belum aktif, email dicatat dengan status "Belum dikonfigurasi" dan dikirim ulang otomatis setelah SMTP aktif. Pelacakan memakai kode akses.</p>}
        </Panel>
        <Panel title="Kirim email uji coba" testid="smtp-test-panel">
          <div className="flex gap-2"><Input type="email" placeholder="email@contoh.go.id" value={to} onChange={(e) => setTo(e.target.value)} data-testid="smtp-test-input" /><Button onClick={test} className="bg-[#213468]" data-testid="smtp-test-button"><Send className="h-4 w-4 mr-1.5" />Kirim</Button></div>
        </Panel>
      </div>
      <Panel title="Riwayat email" className="mt-6"><NotificationTable channel="email" api={api} testid="email-history-table" /></Panel>
    </div>
  );
}
