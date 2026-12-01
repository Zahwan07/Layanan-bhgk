import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { NotificationTable } from "@/pages/admin/AdminWhatsApp";
import { useAdminApi } from "@/lib/adminApi";
import { fmtDateTime } from "@/lib/format";

const ActivityLog = ({ api }) => {
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ["activity", page], queryFn: async () => (await api.get(`/admin/activity?page=${page}`)).data });
  return (
    <div data-testid="activity-log">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b"><th className="py-2 pr-3">Waktu</th><th className="pr-3">Admin</th><th className="pr-3">Aktivitas</th><th>Detail</th></tr></thead>
        <tbody>{data?.items.map((a) => (
          <tr key={a.id} className="border-b border-slate-50"><td className="py-2 pr-3 text-xs whitespace-nowrap">{fmtDateTime(a.created_at)}</td><td className="pr-3 text-xs">{a.actor}</td><td className="pr-3">{a.action}</td><td className="text-xs text-slate-500">{[a.target, a.detail].filter(Boolean).join(" · ")}</td></tr>
        ))}</tbody>
      </table>
      {data?.items.length === 0 && <p className="py-8 text-center text-slate-500 text-sm">Belum ada aktivitas.</p>}
      <div className="mt-3 flex gap-2 justify-end">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)} data-testid="activity-prev">Sebelumnya</Button>
        <Button size="sm" variant="outline" disabled={!data || page * 30 >= data.total} onClick={() => setPage(page + 1)} data-testid="activity-next">Berikutnya</Button>
      </div>
    </div>
  );
};

export default function AdminActivity() {
  const api = useAdminApi();
  return (
    <div data-testid="admin-activity">
      <AdminPageHeader title="Riwayat Aktivitas & Notifikasi" desc="Catatan tindakan administrator serta seluruh email dan WhatsApp yang dikirim sistem." />
      <Panel>
        <Tabs defaultValue="activity">
          <TabsList><TabsTrigger value="activity" data-testid="tab-activity">Aktivitas admin</TabsTrigger><TabsTrigger value="email" data-testid="tab-email">Email</TabsTrigger><TabsTrigger value="wa" data-testid="tab-wa">WhatsApp</TabsTrigger></TabsList>
          <TabsContent value="activity" className="mt-4"><ActivityLog api={api} /></TabsContent>
          <TabsContent value="email" className="mt-4"><NotificationTable channel="email" api={api} testid="activity-email-table" /></TabsContent>
          <TabsContent value="wa" className="mt-4"><NotificationTable channel="whatsapp" api={api} testid="activity-wa-table" /></TabsContent>
        </Tabs>
      </Panel>
    </div>
  );
}
