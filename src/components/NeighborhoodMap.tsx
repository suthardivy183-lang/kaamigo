"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { LocateFixed, Minus, Plus } from "lucide-react";
import type { Point } from "@/lib/geo";
import type { Technician, Trade } from "@/types/kaamigo";
import "@/styles/leaflet-core.css";

export interface NeighborhoodMapProps {
  origin: Point;
  technicians: Technician[];
  selectedTrade: Trade;
  highlightedTechId: string | null;
  activeAssignedTechId?: string | null;
  onSelectTechnician: (techId: string) => void;
}

function getEtaMinutes(distanceKm: number): number {
  return Math.max(6, Math.round(distanceKm * 4 + 5));
}

function buildCurvedRoutePoints(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): L.LatLngExpression[] {
  const midLat = (fromLat + toLat) / 2;
  const midLng = (fromLng + toLng) / 2;
  const dLat = toLat - fromLat;
  const dLng = toLng - fromLng;

  const curveLat = midLat - dLng * 0.14;
  const curveLng = midLng + dLat * 0.14;

  const points: L.LatLngExpression[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const oneMinusT = 1 - t;
    const lat =
      oneMinusT * oneMinusT * fromLat +
      2 * oneMinusT * t * curveLat +
      t * t * toLat;
    const lng =
      oneMinusT * oneMinusT * fromLng +
      2 * oneMinusT * t * curveLng +
      t * t * toLng;
    points.push([lat, lng]);
  }
  return points;
}

function buildAdajanHomeIcon(): L.DivIcon {
  return L.divIcon({
    className: "kaamigo-uber-home-pin",
    iconSize: [140, 56],
    iconAnchor: [70, 40],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
        <div style="background:rgba(255,255,255,0.94);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#09090B;font-size:11px;font-weight:700;padding:3px 10px;border-radius:9999px;border:1px solid rgba(15,23,42,0.12);box-shadow:0 4px 14px rgba(15,23,42,0.16);white-space:nowrap;letter-spacing:-0.01em;">
          Service location
        </div>
        <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;margin-top:2px;">
          <span class="animate-pulse-ring" style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(37,99,235,0.32);"></span>
          <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#09090B;border:3px solid #FFFFFF;box-shadow:0 3px 8px rgba(9,9,11,0.34);"></span>
        </div>
      </div>
    `,
  });
}

function buildFloatingProPillIcon(
  tech: Technician,
  isHighlighted: boolean,
  isAssigned: boolean
): L.DivIcon {
  const etaMins = getEtaMinutes(tech.distance_km);
  const firstName = tech.name.split(" ")[0].replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

  if (tech.status === "AVAILABLE" || isAssigned) {
    const active = isHighlighted || isAssigned;
    const bg = active ? "rgba(9,9,11,0.94)" : "rgba(255,255,255,0.94)";
    const fg = active ? "#FFFFFF" : "#09090B";
    const subFg = active ? "#D4D4D8" : "#52525B";
    const border = active
      ? "1.5px solid rgba(255,255,255,0.22)"
      : "1px solid rgba(15,23,42,0.12)";
    const shadow = active
      ? "0 10px 26px rgba(9,9,11,0.30)"
      : "0 4px 14px rgba(15,23,42,0.14)";
    const labelText = isAssigned
      ? `${firstName} · ${etaMins} min`
      : active
      ? `${firstName} · ${tech.distance_km} km`
      : `${etaMins} min · ₹${tech.visiting_fee}`;
    const dotColor = isAssigned ? "#34D399" : "#059669";

    return L.divIcon({
      className: "kaamigo-uber-pro-pill",
      iconSize: [154, 36],
      iconAnchor: [77, 18],
      html: `
        <div style="display:flex;align-items:center;justify-content:center;cursor:pointer;">
          <div style="display:inline-flex;align-items:center;gap:6px;background:${bg};backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:${fg};border:${border};border-radius:9999px;padding:6px 11px;box-shadow:${shadow};white-space:nowrap;font-family:var(--font-inter),system-ui,sans-serif;transition:transform 160ms ease;transform:${active ? "scale(1.06)" : "scale(1)"};">
            <span style="width:8px;height:8px;border-radius:9999px;background:${dotColor};flex-shrink:0;"></span>
            <span style="font-size:11.5px;font-weight:700;letter-spacing:-0.01em;">${labelText}</span>
            ${
              active && !isAssigned
                ? `<span style="font-size:10.5px;font-weight:600;color:${subFg};">₹${tech.visiting_fee}</span>`
                : ""
            }
          </div>
        </div>
      `,
    });
  }

  if (tech.status === "BUSY") {
    return L.divIcon({
      className: "kaamigo-uber-pro-busy",
      iconSize: [110, 30],
      iconAnchor: [55, 15],
      html: `
        <div style="display:flex;align-items:center;justify-content:center;cursor:pointer;">
          <div style="display:inline-flex;align-items:center;gap:5px;background:#FFFBEB;color:#92400E;border:${
            isHighlighted ? "2px solid #D97706" : "1px solid #FDE68A"
          };border-radius:9999px;padding:4px 9px;box-shadow:0 3px 10px rgba(9,9,11,0.10);white-space:nowrap;font-size:10.5px;font-weight:600;">
            <span style="width:6px;height:6px;border-radius:9999px;background:#D97706;"></span>
            <span>Busy · ${firstName}</span>
          </div>
        </div>
      `,
    });
  }

  return L.divIcon({
    className: "kaamigo-uber-pro-expired",
    iconSize: [108, 28],
    iconAnchor: [54, 14],
    html: `
      <div style="display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0.55;">
        <div style="display:inline-flex;align-items:center;gap:4px;background:#F4F4F5;color:#52525B;border:1px dashed #A1A1AA;border-radius:9999px;padding:3px 8px;white-space:nowrap;font-size:10px;font-weight:600;">
          <span>${firstName} · Off</span>
        </div>
      </div>
    `,
  });
}

export default function NeighborhoodMap({
  origin: {lat, lng},
  technicians,
  selectedTrade,
  highlightedTechId,
  activeAssignedTechId = null,
  onSelectTechnician,
}: NeighborhoodMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const center: L.LatLngExpression = [lat, lng];

    const map = L.map(containerRef.current, {
      center,
      zoom: 14,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    // Subtle 3 km dashed service radius ring
    L.circle(center, {
      radius: 3000,
      color: "#BE1E36",
      weight: 1.5,
      opacity: 0.36,
      dashArray: "6 6",
      fillColor: "#BE1E36",
      fillOpacity: 0.03,
      interactive: false,
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    L.marker(center, {
      icon: buildAdajanHomeIcon(),
      zIndexOffset: 500,
      interactive: false,
    }).addTo(map);

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, [lat,lng]);

  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    const routeLayer = routeLayerRef.current;
    const map = mapRef.current;
    if (!markersLayer || !routeLayer || !map) return;

    markersLayer.clearLayers();
    routeLayer.clearLayers();

    const focusTechId = activeAssignedTechId ?? highlightedTechId;

    const displayedTechnicians = activeAssignedTechId
      ? technicians.filter((t) => t.id === activeAssignedTechId)
      : technicians.filter((t) => t.trade === selectedTrade);

    for (const tech of displayedTechnicians) {
      const isHighlighted = tech.id === highlightedTechId;
      const isAssigned = tech.id === activeAssignedTechId;

      const zOffset = isAssigned
        ? 1000
        : tech.status === "AVAILABLE"
        ? isHighlighted
          ? 900
          : 600
        : tech.status === "BUSY"
        ? 250
        : 60;

      const marker = L.marker([tech.lat, tech.lng], {
        icon: buildFloatingProPillIcon(tech, isHighlighted, isAssigned),
        zIndexOffset: zOffset,
      });

      marker.on("click", () => {
        if (!activeAssignedTechId && tech.status === "AVAILABLE" && tech.distance_km <= 3) onSelectTechnician(tech.id);
      });

      marker.addTo(markersLayer);
    }

    const routeTech = displayedTechnicians.find(
      (t) =>
        t.id === focusTechId &&
        (t.status === "AVAILABLE" || t.id === activeAssignedTechId)
    );

    if (routeTech) {
      const curvePoints = buildCurvedRoutePoints(
        routeTech.lat,
        routeTech.lng,
        lat,
        lng
      );

      L.polyline(curvePoints, {
        color: "#FFFFFF",
        weight: 6,
        opacity: 0.9,
        interactive: false,
      }).addTo(routeLayer);

      L.polyline(curvePoints, {
        color: "#09090B",
        weight: 3,
        opacity: 0.9,
        dashArray: "7 7",
        lineCap: "round",
        interactive: false,
      }).addTo(routeLayer);

      const bounds = L.latLngBounds([
        [routeTech.lat, routeTech.lng],
        [lat, lng],
      ]);
      const isDesktop =
        typeof window !== "undefined" && window.innerWidth >= 1024;
      const mobileBottomPad =
        typeof window !== "undefined"
          ? Math.round(window.innerHeight * 0.58) + 20
          : 360;

      map.fitBounds(bounds, {
        paddingTopLeft: isDesktop ? [456, 100] : [36, 92],
        paddingBottomRight: isDesktop ? [64, 72] : [36, mobileBottomPad],
        maxZoom: activeAssignedTechId ? 15 : 14,
        animate: true,
      });
    }
  }, [
    activeAssignedTechId,
    lat, lng,
    highlightedTechId,
    onSelectTechnician,
    selectedTrade,
    technicians,
  ]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const isDesktop =
      typeof window !== "undefined" && window.innerWidth >= 1024;
    if (isDesktop) {
      map.fitBounds(
        L.latLngBounds([
          [lat - 0.012, lng - 0.012],
          [lat + 0.012, lng + 0.012],
        ]),
        {
          paddingTopLeft: [456, 100],
          paddingBottomRight: [64, 72],
          maxZoom: 14,
          animate: true,
        }
      );
      return;
    }
    map.setView([lat, lng], 14, {
      animate: true,
    });
  };

  return (
    <div className="kaamigo-map-light relative isolate z-0 h-full w-full overflow-hidden bg-[#EAEFF4]">
      <div
        ref={containerRef}
        aria-label="Live Adajan, Surat technician map"
        className="h-full w-full"
      />

      {/* Apple-Glass Floating Map Controls */}
      <div className="absolute top-20 right-4 z-[450] flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRecenter}
          title="Recenter on Service location"
          aria-label="Recenter map"
          className="apple-glass-pill flex h-9 w-9 items-center justify-center rounded-2xl text-[#09090B] transition hover:bg-white"
        >
          <LocateFixed className="h-4 w-4" />
        </button>

        <div className="apple-glass-pill hidden flex-col overflow-hidden rounded-2xl sm:flex">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="flex h-8.5 w-9 items-center justify-center border-b border-black/[0.08] text-[#09090B] transition hover:bg-white"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="flex h-8.5 w-9 items-center justify-center text-[#09090B] transition hover:bg-white"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Subtle Apple-Glass Bottom-Right Legend */}
      <div className="apple-glass-pill pointer-events-none absolute right-4 bottom-12 z-[450] hidden items-center gap-3 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[#52525B] lg:flex">
        <span className="inline-flex items-center gap-1.5 text-[#09090B]">
          <span className="h-2 w-2 rounded-full bg-[#059669]" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-[#09090B]" />
          Route
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-3 rounded-xs border border-dashed border-[#BE1E36]/60 bg-[#BE1E36]/10" />
          3 km zone
        </span>
      </div>
    </div>
  );
}
