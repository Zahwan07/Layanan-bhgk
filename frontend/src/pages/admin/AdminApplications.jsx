import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Download, Search, ArrowUpDown, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AdminPageHeader } from "@/components/admin/AdminLayout";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminApi } from "@/lib/adminApi";
import { STATUS, TYPE_LABEL, fmtDate } from "@/lib/format";

const COLS = [
  ["reg_no", "Nomor registrasi"], ["created_at", "Tanggal pengajuan"], ["type", "Jenis layanan"], ["applicant_name", "Nama pemohon"],
  ["institution", "Universitas/sekolah/instansi"], ["activity_date", "Tanggal pelaksanaan"], ["status", "Status"],
];

export default function AdminApplications() {
  const api = useAdminApi();
  const navigate = useNavigate();
  const [f, setF] = useState({ q: "", type: "all", status: "all", date_from: "", date_to: "", sort: "created_at", order: "desc", page: 1 });
  const params = new URLSearchParams(Object.entries({ ...f, type: f.type === "all" ? "" : f.type, status: f.status === "all" ? "" : f.status }).filter(([, v]) => v !== ""));
  const { data, isFetching } = useQuery({ queryKey: ["admin-apps", params.toString()], queryFn: async () => (await api.get(`/admin/applications?${params}`)).data, placeholderData: keepPreviousData });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v, page: k === "page" ? v : 1 }));
  const sortBy = (k) => setF((x) => ({ ...x, sort: k, order: x.sort === k && x.order === "desc" ? "asc" : "desc" }));
  const exportParams = new URLSearchParams(params); exportParams.delete("page");
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div data-testid="admin-applications">
      <AdminPageHeader title="Manajemen Permohonan" desc="Cari, saring, dan kelola seluruh permohonan yang masuk.">
        <Button variant="outline" onClick={() => api.download(`/admin/applications/export?format=csv&${exportParams}`, "permohonan.csv")} data-testid="export-csv-button"><Download className="h-4 w-4 mr-1.5" />CSV</Button>
        <Button className="bg-[#213468] hover:bg-[#1a2a55]" onClick={() => api.download(`/admin/applications/export?format=xlsx&${exportParams}`, "permohonan.xlsx")} data-testid="export-xlsx-button"><Download className="h-4 w-4 mr-1.5" />Excel</Button>
      </AdminPageHeader>
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_190px_190px_150px_150px]">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Cari nama pemohon, nomor registrasi, atau instansi" value={f.q} onChange={(e) => set("q", e.target.value)} data-testid="filter-search-input" />
        </div>
        <Select value={f.type} onValueChange={(v) => set("type", v)}>
          <SelectTrigger data-testid="filter-type-select"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Semua layanan</SelectItem>{Object.entries(TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={f.status} onValueChange={(v) => set("status", v)}>
          <SelectTrigger data-testid="filter-status-select"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Semua status</SelectItem>{Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
        </Select>
        <Input type="date" value={f.date_from} onChange={(e) => set("date_from", e.target.value)} title="Diajukan dari" data-testid="filter-date-from" />
        <Input type="date" value={f.date_to} onChange={(e) => set("date_to", e.target.value)} title="Diajukan sampai" data-testid="filter-date-to" />
      </div>
      <div className={`mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden ${isFetching ? "opacity-70" : ""}`}>
        <div className="overflow-x-auto">
          <Table data-testid="applications-table">
            <TableHeader className="bg-slate-50">
              <TableRow>
                {COLS.map(([k, l]) => (
                  <TableHead key={k} className="whitespace-nowrap">
                    <button onClick={() => sortBy(k)} className="inline-flex items-center gap-1 text-xs font-semibold hover:text-[#213468]" data-testid={`sort-${k}`}>{l}<ArrowUpDown className="h-3 w-3" /></button>
                  </TableHead>
                ))}
                <TableHead className="text-xs">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-12 text-slate-500" data-testid="applications-empty">Tidak ada permohonan yang cocok.</TableCell></TableRow>}
              {data?.items.map((a) => (
                <TableRow key={a.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/admin/permohonan/${a.id}`)} data-testid={`app-row-${a.reg_no}`}>
                  <TableCell className="font-semibold text-[#213468] whitespace-nowrap">{a.reg_no}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{fmtDate(a.created_at)}</TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{a.type === "pkl" ? "PKL" : "Kunjungan Lab"}</TableCell>
                  <TableCell className="text-sm">{a.applicant_name}</TableCell>
                  <TableCell className="text-sm max-w-[220px] truncate">{a.institution}</TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{fmtDate(a.activity_date)}</TableCell>
                  <TableCell><StatusBadge status={a.status} /></TableCell>
                  <TableCell><Link to={`/admin/permohonan/${a.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs font-semibold text-[#213468]" data-testid={`app-detail-${a.reg_no}`}><Eye className="h-3.5 w-3.5" />Detail</Link></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm">
          <span className="text-slate-500" data-testid="applications-total">{data?.total ?? 0} permohonan</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={f.page <= 1} onClick={() => set("page", f.page - 1)} data-testid="page-prev">Sebelumnya</Button>
            <span className="text-slate-600">{f.page} / {pages}</span>
            <Button size="sm" variant="outline" disabled={f.page >= pages} onClick={() => set("page", f.page + 1)} data-testid="page-next">Berikutnya</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
