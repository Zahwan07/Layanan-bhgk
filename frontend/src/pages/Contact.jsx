import { MapPin, Phone, Mail, Clock, Globe } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { useSiteSettings } from "@/lib/siteSettings";

export default function Contact() {
  const { settings } = useSiteSettings();
  const rows = [
    { icon: MapPin, label: "Alamat", value: settings.address, id: "address" },
    { icon: Phone, label: "Telepon", value: settings.phone, id: "phone" },
    { icon: Mail, label: "Email", value: settings.contact_email, id: "email" },
    { icon: Globe, label: "Situs web", value: settings.website, id: "website" },
    { icon: Clock, label: "Jam layanan", value: settings.office_hours, id: "hours" },
  ];
  return (
    <div data-testid="contact-page">
      <PageHero eyebrow="Kontak" title={settings.instansi_name} desc={settings.parent_name} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 grid gap-4 sm:grid-cols-2">
        {rows.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-6 flex gap-4" data-testid={`contact-${r.id}`}>
            <span className="h-11 w-11 shrink-0 rounded-lg bg-[#e8ecf4] text-[#213468] flex items-center justify-center"><r.icon className="h-5 w-5" /></span>
            <div>
              <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold">{r.label}</p>
              <p className="mt-1 text-sm text-slate-800 whitespace-pre-line">{r.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
