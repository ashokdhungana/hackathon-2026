"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { POKHARA_BOUNDS } from "@/lib/constants";
import { formatDate, formatShortId, getCategoryLabel, getStatusLabel } from "@/lib/format";
import type { WasteReport } from "@/lib/types";

interface LeafletMapProps {
  mode: "view" | "pick";
  reports?: WasteReport[];
  selectedLat?: number | null;
  selectedLng?: number | null;
  onSelectLocation?: (lat: number, lng: number) => void;
  heightClassName?: string;
  detailBasePath?: string;
}

function createPinIcon(color: string) {
  return L.divIcon({
    className: "safa-pokhara-pin",
    html: `<span style="display:block;width:16px;height:16px;border-radius:9999px;background:${color};border:2px solid #FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,0.35);"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -8],
  });
}

function getStatusColor(status: WasteReport["status"]): string {
  switch (status) {
    case "resolved":
      return "#276749";
    case "assigned":
    case "verified":
      return "#426B4B";
    case "pending":
      return "#946200";
    case "rejected":
      return "#B42318";
  }
}

export default function LeafletMap({
  mode,
  reports = [],
  selectedLat = null,
  selectedLng = null,
  onSelectLocation,
  heightClassName = "h-[420px]",
  detailBasePath = "/reports",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      selectedLat !== null && selectedLng !== null
        ? [selectedLat, selectedLng]
        : [POKHARA_BOUNDS.centerLat, POKHARA_BOUNDS.centerLng];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: POKHARA_BOUNDS.defaultZoom,
      minZoom: 11,
      maxZoom: 19,
      maxBounds: [
        [POKHARA_BOUNDS.minLat - 0.05, POKHARA_BOUNDS.minLng - 0.05],
        [POKHARA_BOUNDS.maxLat + 0.05, POKHARA_BOUNDS.maxLng + 0.05],
      ],
    });

    const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });

    tiles.on("tileerror", () => {
      setTileError(true);
    });

    tiles.addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    if (mode === "pick" && onSelectLocation) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        onSelectLocation(lat, lng);
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      pickerMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Update picker marker when selected coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== "pick") return;

    if (selectedLat !== null && selectedLng !== null) {
      if (!pickerMarkerRef.current) {
        pickerMarkerRef.current = L.marker([selectedLat, selectedLng], {
          icon: createPinIcon("#426B4B"),
          draggable: true,
        }).addTo(map);

        pickerMarkerRef.current.on("dragend", () => {
          const pos = pickerMarkerRef.current?.getLatLng();
          if (pos && onSelectLocation) {
            onSelectLocation(
              Number(pos.lat.toFixed(6)),
              Number(pos.lng.toFixed(6))
            );
          }
        });
      } else {
        pickerMarkerRef.current.setLatLng([selectedLat, selectedLng]);
      }
      map.panTo([selectedLat, selectedLng]);
    } else if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }
  }, [mode, selectedLat, selectedLng, onSelectLocation]);

  // Update report markers in view mode
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map || mode !== "view") return;

    layer.clearLayers();

    for (const report of reports) {
      const marker = L.marker([report.latitude, report.longitude], {
        icon: createPinIcon(getStatusColor(report.status)),
      });

      const popupContent = document.createElement("div");
      popupContent.style.minWidth = "200px";
      popupContent.innerHTML = `
        <div style="font-family:var(--font-sans);color:#202820;">
          <div style="font-size:11px;color:#667064;font-family:monospace;">#${formatShortId(
            report.id
          )}</div>
          <div style="font-weight:600;margin-top:2px;"></div>
          <div style="font-size:12px;color:#667064;margin-top:4px;"></div>
          <div style="font-size:12px;margin-top:4px;"></div>
          <a href="${detailBasePath}/${report.id}" style="display:inline-block;margin-top:6px;font-size:12px;color:#426B4B;text-decoration:underline;">View report details</a>
        </div>
      `;
      const children = popupContent.firstElementChild?.children;
      if (children) {
        children[1].textContent = report.title;
        children[2].textContent = `${getCategoryLabel(
          report.category
        )} · ${getStatusLabel(report.status)}`;
        children[3].textContent = `${report.location_description} (${formatDate(
          report.created_at
        )})`;
      }

      marker.bindPopup(popupContent);
      marker.addTo(layer);
    }

    if (reports.length > 0) {
      const bounds = L.latLngBounds(
        reports.map((r) => [r.latitude, r.longitude] as [number, number])
      );
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
    }
  }, [mode, reports, detailBasePath]);

  return (
    <div className="space-y-2">
      {tileError && (
        <div
          role="alert"
          className="rounded border border-warning/40 bg-surface px-3 py-2 text-xs text-warning"
        >
          Map tiles could not be loaded from OpenStreetMap. Coordinates and
          report data remain available.
        </div>
      )}
      <div
        ref={containerRef}
        className={`w-full rounded border border-border bg-page ${heightClassName}`}
        aria-label={
          mode === "pick"
            ? "Interactive Pokhara map for selecting waste location"
            : "Interactive Pokhara map showing reported waste locations"
        }
      />
      {mode === "view" && reports.length === 0 && (
        <p className="text-xs text-muted">
          No reports are currently plotted on the map.
          {" "}
          <Link href="/report" className="underline hover:text-accent">
            Submit a waste report
          </Link>{" "}
          to add a verified location.
        </p>
      )}
    </div>
  );
}
