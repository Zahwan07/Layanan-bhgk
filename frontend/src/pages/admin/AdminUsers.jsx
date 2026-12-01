import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { UserPlus, Trash2, KeyRound } from "lucide-react";
import { useClerk } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPageHeader, Panel } from "@/components/admin/AdminLayout";
import { useAdminApi } from "@/lib/adminApi";
import { errorMessage } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";

const ROLE_LABEL = { admin: "Administrator", member: "Tanpa akses" };

export default function AdminUsers() {
  const api = useAdminApi();
  const clerk = useClerk();
  const [email, setEmail] = useState("");
  const { data, refetch } = useQuery({ queryKey: ["admin-users"], queryFn: async () => (await api.get("/admin/users")).data });
  const act = async (fn, msg) => { try { await fn(); toast.success(msg); refetch(); } catch (e) { toast.error(errorMessage(e)); } };
  if (!data) return null;
  return (
    <div data-testid="admin-users">
      <AdminPageHeader title="Manajemen Admin" desc="Tambah administrator melalui email. Orang tersebut mendaftar dengan email itu di halaman Login Admin dan membuat sandinya sendiri.">
        <Button variant="outline" onClick={() => clerk.openUserProfile()} data-testid="change-password-button"><KeyRound className="h-4 w-4 mr-1.5" />Ganti sandi / profil saya</Button>
      </AdminPageHeader>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Akun terdaftar" testid="users-table">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500 border-b"><th className="py-2 pr-3">Email</th><th className="pr-3">Peran</th><th className="pr-3">Aktif</th><th>Terdaftar</th></tr></thead>
              <tbody>{data.users.map((u) => (
                <tr key={u.user_id} className="border-b border-slate-50" data-testid={`user-row-${u.email}`}>
                  <td className="py-2.5 pr-3">{u.email || u.user_id}{u.user_id === data.me && <span className="ml-1 text-[10px] text-slate-400">(Anda)</span>}</td>
                  <td className="pr-3 w-44">
                    <Select value={u.role} onValueChange={(v) => act(() => api.patch(`/admin/users/${u.user_id}/role`, { role: v }), "Peran diubah")}>
                      <SelectTrigger className="h-8" data-testid={`user-role-${u.email}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{data.roles.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r] || r}</SelectItem>)}</SelectContent>
                    </Select>
                  </td>
                  <td className="pr-3"><Switch checked={u.active} onCheckedChange={(v) => act(() => api.patch(`/admin/users/${u.user_id}/active`, { active: v }), v ? "Akun diaktifkan" : "Akun dinonaktifkan")} data-testid={`user-active-${u.email}`} /></td>
                  <td className="text-xs text-slate-500">{fmtDateTime(u.created_at)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Tambah admin baru" testid="add-admin-panel">
          <div className="flex gap-2">
            <Input type="email" placeholder="petugas@instansi.go.id" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="add-admin-email-input" />
            <Button className="bg-[#213468]" onClick={() => act(async () => { await api.post("/admin/admin-emails", { email }); setEmail(""); }, "Email admin ditambahkan")} data-testid="add-admin-button"><UserPlus className="h-4 w-4" /></Button>
          </div>
          <ul className="mt-4 space-y-1.5">{data.admin_emails.map((a) => (
            <li key={a.email} className="flex items-center justify-between text-sm"><span>{a.email}</span>
              <Button size="sm" variant="ghost" onClick={() => act(() => api.delete(`/admin/admin-emails/${encodeURIComponent(a.email)}`), "Undangan dihapus")} data-testid={`remove-admin-email-${a.email}`}><Trash2 className="h-4 w-4" /></Button></li>
          ))}</ul>
          <p className="mt-3 text-xs text-slate-500">Menghapus undangan tidak mencabut akses akun yang sudah terdaftar; ubah perannya atau nonaktifkan akun di tabel.</p>
        </Panel>
      </div>
    </div>
  );
}
