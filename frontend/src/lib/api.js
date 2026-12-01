import axios from "axios";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
export const api = axios.create({ baseURL: API });

export function errorMessage(e, fallback = "Terjadi kesalahan. Silakan coba lagi.") {
  const d = e?.response?.data?.detail;
  if (!d) return e?.message || fallback;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x.msg).join(", ");
  return d.message || fallback;
}

export function fieldErrors(e) {
  const d = e?.response?.data?.detail;
  return (d && typeof d === "object" && !Array.isArray(d) && d.fields) || {};
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function filenameFrom(res, fallback) {
  const cd = res.headers?.["content-disposition"] || "";
  const m = cd.match(/filename="?([^";]+)"?/);
  return m ? m[1] : fallback;
}

export async function blobError(e) {
  const data = e?.response?.data;
  if (data instanceof Blob) {
    try {
      const j = JSON.parse(await data.text());
      return typeof j.detail === "string" ? j.detail : j.detail?.message || "Gagal mengunduh";
    } catch {
      return "Gagal mengunduh";
    }
  }
  return errorMessage(e);
}
