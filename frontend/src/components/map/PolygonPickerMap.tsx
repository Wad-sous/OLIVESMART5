"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoJsonPolygon } from "@/types/api";
import { Button } from "@/components/ui/Button";

interface PolygonPickerMapProps {
  value: GeoJsonPolygon | null;
  onChange: (polygon: GeoJsonPolygon) => void;
}

function buildPolygon(points: [number, number][]): GeoJsonPolygon {
  const closed = [...points, points[0]];
  return {
    type: "Polygon",
    coordinates: [closed.map(([lat, lon]) => [Number(lon.toFixed(6)), Number(lat.toFixed(6))])],
  };
}

function extractPoints(poly: GeoJsonPolygon | null): [number, number][] {
  const ring = poly?.coordinates?.[0];
  if (!ring || ring.length < 3) return [];
  const last = ring[ring.length - 1];
  const first = ring[0];
  const open =
    last[0] === first[0] && last[1] === first[1] ? ring.slice(0, ring.length - 1) : ring;
  return open.map((pt) => [pt[1], pt[0]]);
}

export function PolygonPickerMap({ value, onChange }: PolygonPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [points, setPoints] = useState<[number, number][]>(() => extractPoints(value));

  useEffect(() => {
    setPoints(extractPoints(value));
  }, [value]);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!mapRef.current) {
      const initialCenter: [number, number] = points[0] ?? [31.625, -7.975];
      mapRef.current = L.map(containerRef.current).setView(initialCenter, 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;

    const handleClick = (e: L.LeafletMouseEvent) => {
      setPoints((prev) => {
        const next: [number, number][] = [...prev, [e.latlng.lat, e.latlng.lng]];
        if (next.length >= 3) {
          onChange(buildPolygon(next));
        }
        return next;
      });
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChange]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layer = L.layerGroup().addTo(map);

    points.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: "#047857",
        fillColor: "#10b981",
        fillOpacity: 1,
      })
        .bindTooltip(`S${idx + 1}`)
        .addTo(layer);
    });

    if (points.length >= 3) {
      L.polygon(points, {
        color: "#047857",
        fillColor: "#10b981",
        fillOpacity: 0.25,
      }).addTo(layer);
    } else if (points.length === 2) {
      L.polyline(points, { color: "#047857", dashArray: "4 4" }).addTo(layer);
    }

    return () => {
      layer.remove();
    };
  }, [points]);

  const applyPreset = () => {
    const preset: [number, number][] = [
      [31.62, -7.98],
      [31.62, -7.97],
      [31.63, -7.97],
      [31.63, -7.98],
    ];
    setPoints(preset);
    onChange(buildPolygon(preset));
    mapRef.current?.fitBounds(L.latLngBounds(preset), { padding: [24, 24] });
  };

  const reset = () => {
    setPoints([]);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          Cliquez sur la carte pour placer les sommets ({points.length} point
          {points.length > 1 ? "s" : ""}, min. 3).
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={applyPreset}>
            Carré démo (Marrakech)
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            Réinitialiser
          </Button>
        </div>
      </div>
      <div
        ref={containerRef}
        className="w-full h-56 rounded-md border border-slate-300 z-0 bg-slate-100"
      />
    </div>
  );
}
