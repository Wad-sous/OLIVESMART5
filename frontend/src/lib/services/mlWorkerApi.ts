import { apiFetch } from "@/lib/api";
import { SERVICE_URLS } from "@/lib/config";
import type { MlHealth, MlMetrics } from "@/types/api";

const BASE = SERVICE_URLS.mlWorker;

export const mlWorkerApi = {
  getHealth() {
    return apiFetch<MlHealth>(`${BASE}/health`);
  },

  getMetrics(token: string) {
    return apiFetch<MlMetrics>(`${BASE}/ml/metrics`, {}, token);
  },

  trainModel(token: string) {
    return apiFetch<MlMetrics>(`${BASE}/ml/train`, { method: "POST" }, token);
  },
};
