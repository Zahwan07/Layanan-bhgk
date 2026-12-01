import { useMemo } from "react";
import axios from "axios";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";
import { API, blobError, filenameFrom, saveBlob } from "@/lib/api";

export function useAdminApi() {
  const { getToken } = useAuth();
  return useMemo(() => {
    const inst = axios.create({ baseURL: API });
    inst.interceptors.request.use(async (c) => {
      c.headers.Authorization = `Bearer ${await getToken()}`;
      return c;
    });
    inst.download = async (url, fallback) => {
      try {
        const res = await inst.get(url, { responseType: "blob" });
        saveBlob(res.data, filenameFrom(res, fallback));
      } catch (e) {
        toast.error(await blobError(e));
      }
    };
    return inst;
  }, [getToken]);
}
