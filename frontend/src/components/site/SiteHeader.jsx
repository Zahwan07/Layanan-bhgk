import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X, LockKeyhole } from "lucide-react";
import { useSiteSettings } from "@/lib/siteSettings";

const NAV = [
  { to: "/", label: "Beranda", id: "beranda" },
  { to: "/panduan", label: "Panduan", id: "panduan" },
  { to: "/lacak", label: "Lacak Permohonan", id: "lacak" },
  { to: "/kontak", label: "Kontak", id: "kontak" },
];

export const BrandMark = ({ light = false }) => {
  const { settings } = useSiteSettings();
  return (
    <Link to="/" className="flex items-center gap-3 min-w-0" data-testid="brand-logo-link">
      {settings.logo ? (
        <img src={settings.logo} alt={`Logo ${settings.instansi_short}`} className="h-10 w-10 object-contain rounded" />
      ) : (
        <span className="h-10 w-10 shrink-0 rounded-md bg-[#213468] text-[#FCB617] font-extrabold text-xs flex items-center justify-center ring-2 ring-[#FCB617]/60">
          {settings.instansi_short}
        </span>
      )}
      <span className="min-w-0 leading-tight">
        <span className={`block text-[11px] uppercase tracking-[0.14em] ${light ? "text-white/70" : "text-slate-500"}`}>{settings.parent_name}</span>
        <span className={`block font-bold text-sm sm:text-[15px] truncate ${light ? "text-white" : "text-[#213468]"}`}>{settings.instansi_name}</span>
      </span>
    </Link>
  );
};

export const SiteHeader = () => {
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) =>
    `px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? "text-[#213468] bg-[#e8ecf4]" : "text-slate-600 hover:text-[#213468] hover:bg-slate-100"}`;
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200 no-print" data-testid="site-header">
      <div className="h-1 bg-[#FCB617]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <BrandMark />
        <nav className="hidden md:flex items-center gap-1" data-testid="main-nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end className={linkCls} data-testid={`nav-${n.id}`}>{n.label}</NavLink>
          ))}
          <Link to="/sign-in" className="ml-3 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#213468] transition-colors" data-testid="admin-login-link">
            <LockKeyhole className="h-3.5 w-3.5" /> Login Admin
          </Link>
        </nav>
        <button className="md:hidden p-2 rounded-md hover:bg-slate-100" onClick={() => setOpen(!open)} aria-label="Menu" data-testid="mobile-menu-toggle">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <nav className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1" data-testid="mobile-nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end className={linkCls} onClick={() => setOpen(false)} data-testid={`mobile-nav-${n.id}`}>{n.label}</NavLink>
          ))}
          <Link to="/sign-in" onClick={() => setOpen(false)} className="px-3 py-2 text-xs text-slate-400" data-testid="mobile-admin-login-link">Login Admin</Link>
        </nav>
      )}
    </header>
  );
};
