import { apiFetch } from "@/lib/api";
import { SERVICE_URLS } from "@/lib/config";
import type {
  CreateForecastRequest,
  ForecastItem,
  GeneratePlanRequest,
  NotificationItem,
  PlanBundle,
} from "@/types/api";

const BASE = SERVICE_URLS.forecastPlanning;

export const forecastPlanningApi = {
  listForecasts(token: string, parcelId?: string) {
    const query = parcelId ? `?parcelId=${encodeURIComponent(parcelId)}` : "";
    return apiFetch<ForecastItem[]>(`${BASE}/api/yield-forecasts${query}`, {}, token);
  },

  getForecast(id: string, token: string) {
    return apiFetch<ForecastItem>(`${BASE}/api/yield-forecasts/${id}`, {}, token);
  },

  requestForecast(payload: CreateForecastRequest, token: string) {
    return apiFetch<ForecastItem>(
      `${BASE}/api/yield-forecasts`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  listPlans(campaignYear: number, token: string, parcelId?: string) {
    const query = parcelId ? `?parcelId=${encodeURIComponent(parcelId)}` : "";
    return apiFetch<PlanBundle[]>(`${BASE}/api/plans/${campaignYear}${query}`, {}, token);
  },

  generatePlan(payload: GeneratePlanRequest, token: string) {
    return apiFetch<PlanBundle>(
      `${BASE}/api/plans/generate`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  listNotifications(token: string) {
    return apiFetch<NotificationItem[]>(`${BASE}/api/notifications`, {}, token);
  },

  markNotificationRead(id: string, token: string) {
    return apiFetch<NotificationItem>(
      `${BASE}/api/notifications/${id}/read`,
      { method: "PATCH" },
      token
    );
  },
};
