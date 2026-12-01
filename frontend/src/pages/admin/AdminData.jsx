import { Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { useAdminApi } from "@/lib/adminApi";

export default function AdminData() {
  const api = useAdminApi();
  return (
    <div data-testid="admin-data">
      <AdminPageHeader title="Data & Cadangan" desc="Unduh cadangan data permohonan dan kelola penghapusan sesuai kebijakan instansi." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Cadangan data">
          <p className="text-sm text-slate-600">Cadangan berformat JSON berisi permohonan, detail PKL dan kunjungan, daftar lampiran, riwayat, template (metadata), notifikasi, log aktivitas, dan pengaturan. File unggahan tetap tersimpan di penyimpanan privat.</p>
          <Button className="mt-4 bg-[#213468]" onClick={() => api.download("/admin/backup", "cadangan_bhgk.json")} data-testid="backup-download-button"><Download className="h-4 w-4 mr-1.5" />Unduh cadangan</Button>
        </Panel>
        <Panel title="Penghapusan data">
          <p className="text-sm text-slate-600 flex gap-2"><ShieldCheck className="h-5 w-5 text-[#213468] shrink-0" />Penghapusan permohonan dilakukan dari halaman detail permohonan dengan menuliskan alasan. Setiap penghapusan dicatat pada Riwayat Aktivitas.</p>
          <p className="mt-3 text-sm text-slate-600">Gunakan ekspor CSV/Excel di Manajemen Permohonan untuk arsip berkala.</p>
        </Panel>
      </div>
    </div>
  );
}
