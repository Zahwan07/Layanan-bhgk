import { useState } from "react";
import { NavLink, Navigate, Outlet } from "react-router-dom";
import { Show, UserButton, useClerk } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { LayoutDashboard, Inbox, FileCog, MessageCircle, Mail, Settings, Users, History, Database, Menu, Loader2, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/site/SiteHeader";
import { useAdminApi } from "@/lib/adminApi";

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true, id: "dashboard" },
  { to: "/admin/permohonan", label: "Manajemen Permohonan", icon: Inbox, id: "permohonan" },
  { to: "/admin/template", label: "Pengaturan Template Surat", icon: FileCog, id: "template" },
  { to: "/admin/whatsapp", label: "Integrasi WhatsApp Care Centre", icon: MessageCircle, id: "whatsapp" },
  { to: "/admin/email", label: "Pengaturan Email", icon: Mail, id: "email" },
  { to: "/admin/pengaturan", label: "Pengaturan Website", icon: Settings, id: "pengaturan" },
  { to: "/admin/akun", label: "Manajemen Admin", icon: Users, id: "akun" },
  { to: "/admin/riwayat", label: "Riwayat Aktivitas & Notifikasi", icon: History, id: "riwayat" },
  { to: "/admin/data", label: "Data & Cadangan", icon: Database, id: "data" },
];

const Sidebar = ({ onNavigate }) => (
  <nav className="flex flex-col gap-1 p-3" data-testid="admin-sidebar">
    {NAV.map((n) => (
      <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate} data-testid={`admin-nav-${n.id}`}
        className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${isActive ? "bg-white/10 text-white font-semibold border-l-[3px] border-[#FCB617]" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
        <n.icon className="h-4 w-4 shrink-0" /> <span className="truncate">{n.label}</span>
      </NavLink>
    ))}
  </nav>
);

const AdminGate = () => {
  const api = useAdminApi();
  const { signOut } = useClerk();
  const [open, setOpen] = useState(false);
  const me = useQuery({ queryKey: ["admin-me"], queryFn: async () => (await api.get("/me")).data, retry: 1 });
  if (me.isLoading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#213468]" /></div>;
  if (me.isError || me.data?.role !== "admin" || me.data?.active === false)
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50" data-testid="admin-no-access">
        <div className="max-w-md text-center rounded-xl border border-slate-200 bg-white p-8">
          <ShieldX className="h-10 w-10 mx-auto text-red-600" />
          <h1 className="mt-4 text-xl font-bold text-[#213468]">Akun belum memiliki akses admin</h1>
          <p className="mt-2 text-sm text-slate-600">Akun {me.data?.email} belum terdaftar sebagai administrator aktif BHGK. Hubungi admin untuk menambahkan email Anda.</p>
          <Button className="mt-6 bg-[#213468]" onClick={() => signOut({ redirectUrl: "/" })} data-testid="admin-no-access-logout">Keluar</Button>
        </div>
      </div>
    );
  return (
    <div className="min-h-screen flex bg-[#f8fafc]" data-testid="admin-layout">
      <aside className="hidden lg:flex w-72 shrink-0 flex-col bg-[#213468] sticky top-0 h-screen overflow-y-auto">
        <div className="p-4 border-b border-white/10"><BrandMark light /></div>
        <Sidebar />
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <aside className="absolute left-0 top-0 h-full w-72 bg-[#213468] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-white/10"><BrandMark light /></div>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex-1 min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30">
          <button className="lg:hidden p-2 -ml-2" onClick={() => setOpen(true)} data-testid="admin-mobile-menu"><Menu className="h-5 w-5" /></button>
          <p className="text-sm text-slate-500 hidden sm:block">Dashboard Administrator</p>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 hidden sm:inline" data-testid="admin-email">{me.data.email}</span>
            <UserButton />
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1400px]"><Outlet /></main>
      </div>
    </div>
  );
};

export default function AdminLayout() {
  return (
    <>
      <Show when="signed-in"><AdminGate /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}

export const AdminPageHeader = ({ title, desc, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-bold text-[#213468] tracking-tight" data-testid="admin-page-title">{title}</h1>
      {desc && <p className="mt-1 text-sm text-slate-500 max-w-2xl">{desc}</p>}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
);

export const Panel = ({ title, children, className = "", actions, testid }) => (
  <section className={`rounded-xl border border-slate-200 bg-white ${className}`} data-testid={testid}>
    {title && (
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
        <h2 className="font-semibold text-slate-900 text-sm">{title}</h2>
        {actions}
      </div>
    )}
    <div className="p-5">{children}</div>
  </section>
);
