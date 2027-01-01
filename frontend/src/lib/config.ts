const API_GATEWAY_URL =
  process.env.NEXT_PUBLIC_API_GATEWAY_URL || "http://localhost:8080";

export const SERVICE_URLS = {
  farmHarvest: process.env.NEXT_PUBLIC_FARM_HARVEST_URL || API_GATEWAY_URL,
  dataFeature: process.env.NEXT_PUBLIC_DATA_FEATURE_URL || API_GATEWAY_URL,
  forecastPlanning: process.env.NEXT_PUBLIC_FORECAST_PLANNING_URL || API_GATEWAY_URL,
  mlWorker: process.env.NEXT_PUBLIC_ML_WORKER_URL || API_GATEWAY_URL,
};
