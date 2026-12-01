import { STATUS } from "@/lib/format";

export const StatusBadge = ({ status, testid }) => (
  <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS[status]?.cls || ""}`} data-testid={testid}>
    {STATUS[status]?.label || status}
  </span>
);

const NOTIF_CLS = {
  Terkirim: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Gagal dikirim": "bg-red-50 text-red-800 border-red-200",
  "Belum dikonfigurasi": "bg-slate-100 text-slate-700 border-slate-300",
  Menunggu: "bg-amber-50 text-amber-800 border-amber-200",
};

export const NotifBadge = ({ status }) => (
  <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${NOTIF_CLS[status] || ""}`}>{status}</span>
);
