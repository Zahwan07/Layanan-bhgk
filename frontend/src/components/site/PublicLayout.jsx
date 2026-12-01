import { Link, Outlet } from "react-router-dom";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { SiteHeader, BrandMark } from "@/components/site/SiteHeader";
import { useSiteSettings } from "@/lib/siteSettings";

const SiteFooter = () => {
  const { settings } = useSiteSettings();
  return (
    <footer className="bg-[#213468] text-white mt-20 no-print" data-testid="site-footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-3">
        <div className="space-y-3">
          <BrandMark light />
          <p className="text-sm text-white/70 max-w-xs">Sistem Layanan Digital permohonan Kunjungan Laboratorium dan Praktik Kerja Lapangan.</p>
        </div>
        <div className="space-y-2 text-sm text-white/80">
          <p className="font-semibold text-[#FCB617] text-xs uppercase tracking-widest mb-3">Kontak</p>
          <p className="flex gap-2"><MapPin className="h-4 w-4 mt-0.5 shrink-0" />{settings.address}</p>
          <p className="flex gap-2"><Phone className="h-4 w-4 mt-0.5 shrink-0" />{settings.phone}</p>
          <p className="flex gap-2"><Mail className="h-4 w-4 mt-0.5 shrink-0" />{settings.contact_email}</p>
          <p className="flex gap-2"><Clock className="h-4 w-4 mt-0.5 shrink-0" />{settings.office_hours}</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-[#FCB617] text-xs uppercase tracking-widest mb-3">Layanan</p>
          <Link className="block text-white/80 hover:text-white" to="/ajukan/kunjungan" data-testid="footer-link-kunjungan">Kunjungan Laboratorium</Link>
          <Link className="block text-white/80 hover:text-white" to="/ajukan/pkl" data-testid="footer-link-pkl">Praktik Kerja Lapangan</Link>
          <Link className="block text-white/80 hover:text-white" to="/lacak" data-testid="footer-link-lacak">Lacak Permohonan</Link>
          <Link className="block text-white/80 hover:text-white" to="/privasi" data-testid="footer-link-privasi">Pernyataan Privasi</Link>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {settings.instansi_name} · {settings.parent_name}
      </div>
    </footer>
  );
};

export default function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <SiteHeader />
      <main className="flex-1"><Outlet /></main>
      <SiteFooter />
    </div>
  );
}
