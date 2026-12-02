import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Inbox, GraduationCap, FlaskConical, Sparkles, Search, CheckCircle2, XCircle, AlertTriangle, Loader2 } from "lucide-react";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminApi } from "@/lib/adminApi";
import { BULAN, STATUS, TYPE_LABEL, fmtDate } from "@/lib/format";

const Stat = ({ label, value, icon: Icon, accent, testid }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-5" data-testid={testid}>
    <div className="flex items-center justify-between">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <Icon className={`h-4 w-4 ${accent}`} />
    </div>
    <p className="mt-3 text-3xl font-bold text-slate-900 tabular-nums">{value}</p>
  </div>
);

const COLORS = ["#213468", "#FCB617"];
const STATUS_COLORS = { dikirim: "#0284c7", diperiksa: "#d97706", perbaikan: "#ea580c", disetujui: "#059669", ditolak: "#b91c1c", selesai: "#64748b" };

export default function AdminDashboard() {
  const api = useAdminApi();
  const { data } = useQuery({ queryKey: ["admin-stats"], queryFn: async () => (await api.get("/admin/stats")).data });
  if (!data) return <div className="py-24 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#213468]" /></div>;
  const s = data.by_status;
  const monthly = data.monthly.map((m) => ({ ...m, label: `${BULAN[Number(m.month.slice(5)) - 1].slice(0, 3)} ${m.month.slice(2, 4)}` }));
  const typeData = [{ name: TYPE_LABEL.pkl, value: data.by_type.pkl }, { name: TYPE_LABEL.kl, value: data.by_type.kl }];
  const statusData = Object.keys(STATUS).map((k) => ({ key: k, name: STATUS[k].label, value: s[k] }));
  return (
    <div data-testid="admin-dashboard">
      <AdminPageHeader title="Dashboard" desc="Ringkasan seluruh permohonan Kunjungan Laboratorium dan PKL." />
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Stat label="Total permohonan" value={data.total} icon={Inbox} accent="text-[#213468]" testid="stat-total" />
        <Stat label="Permohonan PKL" value={data.by_type.pkl} icon={GraduationCap} accent="text-[#213468]" testid="stat-pkl" />
        <Stat label="Kunjungan Laboratorium" value={data.by_type.kl} icon={FlaskConical} accent="text-[#213468]" testid="stat-kl" />
        <Stat label="Permohonan baru" value={s.dikirim} icon={Sparkles} accent="text-sky-600" testid="stat-baru" />
        <Stat label="Dalam pemeriksaan" value={s.diperiksa} icon={Search} accent="text-amber-600" testid="stat-diperiksa" />
        <Stat label="Disetujui" value={s.disetujui} icon={CheckCircle2} accent="text-emerald-600" testid="stat-disetujui" />
        <Stat label="Ditolak" value={s.ditolak} icon={XCircle} accent="text-red-600" testid="stat-ditolak" />
        <Stat label="Perlu perbaikan" value={s.perbaikan} icon={AlertTriangle} accent="text-orange-600" testid="stat-perbaikan" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Panel title="Permohonan per bulan" className="lg:col-span-2" testid="chart-monthly">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend />
                <Bar dataKey="pkl" name="PKL" stackId="a" fill="#213468" />
                <Bar dataKey="kl" name="Kunjungan Lab" stackId="a" fill="#FCB617" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="PKL vs Kunjungan Laboratorium" testid="chart-type">
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={typeData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {typeData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip /><Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Jumlah permohonan per status" className="lg:col-span-2" testid="chart-status">
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={statusData} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis type="category" dataKey="name" width={120} fontSize={12} /><Tooltip />
                <Bar dataKey="value" name="Jumlah" radius={[0, 4, 4, 0]}>{statusData.map((d) => <Cell key={d.key} fill={STATUS_COLORS[d.key]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Permohonan terbaru" testid="recent-applications" actions={<Link to="/admin/permohonan" className="text-xs font-semibold text-[#213468]" data-testid="recent-see-all">Lihat semua</Link>}>
          <ul className="divide-y divide-slate-100 -my-2">
            {data.recent.length === 0 && <li className="py-6 text-sm text-slate-500 text-center">Belum ada permohonan.</li>}
            {data.recent.map((a) => (
              <li key={a.id} className="py-2.5">
                <Link to={`/admin/permohonan/${a.id}`} className="block hover:bg-slate-50 rounded -mx-2 px-2 py-1" data-testid={`recent-${a.reg_no}`}>
                  <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-[#213468]">{a.reg_no}</span><StatusBadge status={a.status} /></div>
                  <p className="text-xs text-slate-500 truncate">{a.applicant_name} · {a.institution} · {fmtDate(a.created_at)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
