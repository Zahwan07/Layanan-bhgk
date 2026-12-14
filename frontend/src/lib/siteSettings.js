import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const FALLBACK_SETTINGS = {
  instansi_name: "Balai Hidrolika dan Geoteknik Keairan",
  instansi_short: "BHGK",
  parent_name: "Kementerian Pekerjaan Umum",
  logo: "/images/logo.webp",
  max_upload_mb: 5,
  doc_requirements: { kl: [], pkl: [] },
  service_days: [0, 1, 2, 3, 4],
  service_start: "08:00",
  service_end: "15:00",
  min_lead_days: 3,
  default_place: "Balai Hidrolika dan Geoteknik Keairan",
};

export function useSiteSettings() {
  const q = useQuery({
    queryKey: ["public-settings"],
    queryFn: async () => (await api.get("/public/settings")).data,
  });
  return { settings: q.data || FALLBACK_SETTINGS, loaded: !!q.data };
}
