import { apiFetch } from "@/lib/api";
import { SERVICE_URLS } from "@/lib/config";
import type {
  CreateFarmRequest,
  CreateParcelRequest,
  DeclareHarvestRequest,
  Farm,
  HarvestItem,
  LoginResponse,
  ParcelItem,
  RegisterUserRequest,
  UpdateParcelRequest,
  UserResponse,
  ValidateHarvestRequest,
} from "@/types/api";

const BASE = SERVICE_URLS.farmHarvest;

export const farmHarvestApi = {
  login(username: string, password: string) {
    return apiFetch<LoginResponse>(`${BASE}/api/auth/login`, {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  registerUser(payload: RegisterUserRequest, token: string) {
    return apiFetch<UserResponse>(
      `${BASE}/api/auth/register`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  listFarms(token: string) {
    return apiFetch<Farm[]>(`${BASE}/api/farms`, {}, token);
  },

  createFarm(payload: CreateFarmRequest, token: string) {
    return apiFetch<Farm>(
      `${BASE}/api/farms`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  listParcels(token: string) {
    return apiFetch<ParcelItem[]>(`${BASE}/api/parcels`, {}, token);
  },

  getParcel(id: string, token: string) {
    return apiFetch<ParcelItem>(`${BASE}/api/parcels/${id}`, {}, token);
  },

  createParcel(payload: CreateParcelRequest, token: string) {
    return apiFetch<ParcelItem>(
      `${BASE}/api/parcels`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  updateParcel(id: string, payload: UpdateParcelRequest, token: string) {
    return apiFetch<ParcelItem>(
      `${BASE}/api/parcels/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  listHarvests(token: string, parcelId?: string) {
    const query = parcelId ? `?parcelId=${encodeURIComponent(parcelId)}` : "";
    return apiFetch<HarvestItem[]>(`${BASE}/api/harvests${query}`, {}, token);
  },

  declareHarvest(payload: DeclareHarvestRequest, token: string) {
    return apiFetch<HarvestItem>(
      `${BASE}/api/harvests`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  validateHarvest(id: string, payload: ValidateHarvestRequest, token: string) {
    return apiFetch<HarvestItem>(
      `${BASE}/api/harvests/${id}/validate`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      token
    );
  },
};
