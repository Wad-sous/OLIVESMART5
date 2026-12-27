import { describe, expect, it } from "vitest";
import {
  buildParcelNameMap,
  computePlausibility,
  horizonLabel,
  irrigationLabel,
  roleLabel,
  statusBadgeVariant,
  statusLabel,
} from "../lib/formatters";
import type { ParcelItem } from "../types/api";

describe("formatters", () => {
  it("computePlausibility matches backend thresholds", () => {
    expect(computePlausibility(150)).toBe("ANOMALIE");
    expect(computePlausibility(16000)).toBe("ANOMALIE");
    expect(computePlausibility(300)).toBe("AVERTISSEMENT");
    expect(computePlausibility(12000)).toBe("AVERTISSEMENT");
    expect(computePlausibility(500)).toBe("OK");
    expect(computePlausibility(4200)).toBe("OK");
    expect(computePlausibility(10000)).toBe("OK");
  });

  it("buildParcelNameMap resolves parcel name with fallback", () => {
    const parcels: ParcelItem[] = [
      {
        id: "550e8400-e29b-41d4-a716-446655440101",
        farmId: "farm-1",
        name: "Parcelle Nord",
        variety: "Picholine",
        irrigationMode: "GOUTTE_A_GOUTTE",
        treeCount: 400,
        areaHa: 3.5,
        centroidLat: 31.6,
        centroidLon: -7.9,
        geoJsonPolygon: { type: "Polygon", coordinates: [] },
      },
    ];
    const getName = buildParcelNameMap(parcels);
    expect(getName("550e8400-e29b-41d4-a716-446655440101")).toBe("Parcelle Nord");
    expect(getName("12345678-aaaa-bbbb")).toBe("Parcelle 12345678");
  });

  it("maps labels and badge variants cleanly", () => {
    expect(statusBadgeVariant("VALIDEE")).toBe("success");
    expect(statusBadgeVariant("EN_ATTENTE")).toBe("warning");
    expect(statusBadgeVariant("ANOMALIE")).toBe("danger");
    expect(statusLabel("EN_ATTENTE")).toBe("En attente");
    expect(irrigationLabel("GOUTTE_A_GOUTTE")).toBe("Goutte-à-goutte");
    expect(roleLabel("DATA_SCIENTIST")).toBe("Data Scientist");
    expect(horizonLabel(6)).toBe("6 mois (1er mai)");
  });
});
