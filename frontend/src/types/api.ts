export type Role = "AGRICULTEUR" | "AGRONOME" | "DATA_SCIENTIST" | "ADMIN";

export type IrrigationMode = "PLUVIAL" | "GOUTTE_A_GOUTTE" | "GRAVITAIRE";

export type PlausibilityStatus = "OK" | "AVERTISSEMENT" | "ANOMALIE";

export type ValidationStatus = "EN_ATTENTE" | "VALIDEE" | "REJETEE";

export type JobStatus = "EN_COURS" | "TERMINE" | "ECHEC";

export type SourceType = "CSV" | "NASA_POWER" | "FAOSTAT";

export type ForecastStatus = "EN_ATTENTE" | "TERMINE" | "ECHEC";

export interface GeoJsonPolygon {
  type: string;
  coordinates: number[][][];
}

export interface LoginResponse {
  token: string;
  role: Role;
  parcelIds: string[];
}

export interface RegisterUserRequest {
  username: string;
  password: string;
  email: string;
  role: Role;
  parcelIds?: string[];
}

export interface UserResponse {
  id: string;
  username: string;
  email: string;
  role: Role;
}

export interface Farm {
  id: string;
  name: string;
  region: string;
  ownerId: string | null;
  createdAt: string;
}

export interface CreateFarmRequest {
  name: string;
  region: string;
  ownerId?: string;
}

export interface ParcelItem {
  id: string;
  farmId: string;
  name: string;
  variety: string;
  irrigationMode: IrrigationMode;
  treeCount: number;
  areaHa: number;
  geoJsonPolygon: GeoJsonPolygon;
  centroidLat: number;
  centroidLon: number;
  updatedAt?: string;
}

export interface CreateParcelRequest {
  farmId: string;
  name: string;
  variety: string;
  irrigationMode: IrrigationMode;
  treeCount: number;
  areaHa: number;
  geoJsonPolygon: GeoJsonPolygon;
}

export interface UpdateParcelRequest {
  name?: string;
  variety?: string;
  irrigationMode?: IrrigationMode;
  treeCount?: number;
  areaHa?: number;
  geoJsonPolygon?: GeoJsonPolygon;
}

export interface HarvestItem {
  id: string;
  parcelId: string;
  campaignYear: number;
  harvestDate: string;
  quantityKg: number;
  yieldKgHa: number;
  plausibilityStatus: PlausibilityStatus;
  validationStatus: ValidationStatus;
  validatedBy?: string | null;
  validatedAt?: string | null;
  comment: string | null;
  createdAt?: string;
}

export interface DeclareHarvestRequest {
  parcelId: string;
  campaignYear: number;
  harvestDate: string;
  quantityKg: number;
}

export interface ValidateHarvestRequest {
  approved: boolean;
  comment?: string;
}

export interface ImportCsvSummary {
  jobId: string;
  sourceFile: string;
  rawRowsCount: number;
  alignedCampaignsCount: number;
  validCampaignsCount: number;
  trainingRowsStored: number;
  note: string;
}

export interface DataIngestionJob {
  id: string;
  sourceType: SourceType;
  status: JobStatus;
  recordsCount: number;
  startedAt: string;
  finishedAt: string | null;
  errorMessage: string | null;
}

export interface NasaSyncRequest {
  parcelId: string;
  startDate: string;
  endDate: string;
}

export interface FaostatSyncRequest {
  countryCode: string;
  startYear: number;
  endYear: number;
}

export interface MlHealth {
  status: string;
  modelLoaded: boolean;
  modelVersion: string | null;
}

export interface MlMetrics {
  modelVersion: string;
  scope: string;
  disclaimer: string;
  limitations: string[];
  samplesCount: number;
  splitSizes: { train: number; calibration: number; test: number };
  splitYears: { train: string; calibration: string; test: string };
  mae: number;
  rmse: number;
  r2: number | null;
  baselineY1Mae: number;
  baselineY1Rmse: number;
  conformalQ90: number;
  actualCoverage90: number;
}

export interface ForecastItem {
  id: string;
  parcelId: string;
  campaignYear: number;
  forecastDate: string;
  horizonMonths: number;
  country: string;
  scope: string;
  disclaimer: string;
  status: ForecastStatus;
  predictedYieldKgHa: number | null;
  baselineY1KgHa: number | null;
  lowerBound90: number | null;
  upperBound90: number | null;
  shapValues: Record<string, number> | null;
  warnings: string[] | null;
  modelVersion: string | null;
  errorMessage: string | null;
  createdAt?: string;
  completedAt?: string | null;
}

export interface CreateForecastRequest {
  parcelId: string;
  campaignYear: number;
  horizonMonths: number;
  country: string;
}

export interface Scenario {
  id: string;
  scenarioType: "PRUDENT" | "MEDIAN" | "OPTIMISTE" | string;
  yieldKgHa: number;
  estimatedKg: number;
  estimatedWorkers: number;
  estimatedDays: number;
  logisticsNotes: string;
}

export interface PlanBundle {
  plan: {
    id: string;
    parcelId: string;
    campaignYear: number;
    forecastId?: string;
    areaHa: number;
    createdAt?: string;
  };
  scenarios: Scenario[];
}

export interface GeneratePlanRequest {
  parcelId: string;
  campaignYear: number;
  forecastId: string;
}

export interface NotificationItem {
  id: string;
  userId?: string | null;
  parcelId: string;
  eventType: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
