"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ParcelItem } from "@/types/api";
import { irrigationLabel } from "@/lib/formatters";

export type { ParcelItem };

interface ParcelMapProps {
  parcels: ParcelItem[];
  selectedParcelId?: string | null;
  onSelectParcel?: (parcel: ParcelItem) => void;
  heightClass?: string;
}

export function ParcelMap({
  parcels,
  selectedParcelId,
  onSelectParcel,
  heightClass = "h-96",
}: ParcelMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([31.63, -7.98], 9);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = L.layerGroup().addTo(map);

    if (parcels.length > 0) {
      const bounds: [number, number][] = [];
      for (const p of parcels) {
        if (p.geoJsonPolygon?.coordinates?.[0]) {
          const latlngs = p.geoJsonPolygon.coordinates[0].map(
            (pt) => [pt[1], pt[0]] as [number, number]
          );
          const isSelected = p.id === selectedParcelId;
          const poly = L.polygon(latlngs, {
            color: isSelected ? "#064e3b" : "#047857",
            weight: isSelected ? 3 : 2,
            fillColor: isSelected ? "#059669" : "#10b981",
            fillOpacity: isSelected ? 0.45 : 0.25,
          }).addTo(layerGroup);

          poly.bindPopup(
            `<div style="font-size:12px;line-height:1.4">
              <strong>${p.name}</strong><br/>
              Variété : ${p.variety}<br/>
              Irrigation : ${irrigationLabel(p.irrigationMode)}<br/>
              Surface : ${p.areaHa} ha · ${p.treeCount} arbres
            </div>`
          );

          poly.on("click", () => {
            onSelectParcel?.(p);
          });

          if (isSelected) {
            poly.openPopup();
          }

          bounds.push(...latlngs);
        }
      }
      if (bounds.length > 0 && !selectedParcelId) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [28, 28], maxZoom: 15 });
      } else if (selectedParcelId) {
        const target = parcels.find((p) => p.id === selectedParcelId);
        if (target?.geoJsonPolygon?.coordinates?.[0]) {
          const latlngs = target.geoJsonPolygon.coordinates[0].map(
            (pt) => [pt[1], pt[0]] as [number, number]
          );
          map.fitBounds(L.latLngBounds(latlngs), { padding: [40, 40], maxZoom: 15 });
        }
      }
    }

    return () => {
      layerGroup.remove();
    };
  }, [parcels, selectedParcelId, onSelectParcel]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-lg border border-slate-200 z-0 bg-slate-100`}
    />
  );
}
