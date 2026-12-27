import { apiFetch } from "@/lib/api";
import { SERVICE_URLS } from "@/lib/config";
import type {
  DataIngestionJob,
  FaostatSyncRequest,
  ImportCsvSummary,
  NasaSyncRequest,
} from "@/types/api";

const BASE = SERVICE_URLS.dataFeature;

export const dataFeatureApi = {
  importCsv(token: string, file?: File | null) {
    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      return apiFetch<ImportCsvSummary>(
        `${BASE}/api/data/import-csv`,
        {
          method: "POST",
          body: formData,
        },
        token
      );
    }
    return apiFetch<ImportCsvSummary>(
      `${BASE}/api/data/import-csv`,
      { method: "POST" },
      token
    );
  },

  syncNasaPower(payload: NasaSyncRequest, token: string) {
    return apiFetch<DataIngestionJob>(
      `${BASE}/api/data/sync/nasa-power`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  syncFaostat(payload: FaostatSyncRequest, token: string) {
    return apiFetch<DataIngestionJob>(
      `${BASE}/api/data/sync/faostat`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  listJobs(token: string) {
    return apiFetch<DataIngestionJob[]>(`${BASE}/api/data/jobs`, {}, token);
  },
};
