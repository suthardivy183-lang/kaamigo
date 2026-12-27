"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import type { Booking, Technician } from "@/types/kaamigo";
import "@/styles/leaflet-core.css";

interface PartnerDarkMapProps {
  technician: Technician;
  activeBooking: Booking | null;
}

function buildCurvedPartnerRoute(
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
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const inv = 1 - t;
    points.push([
      inv * inv * fromLat + 2 * inv * t * curveLat + t * t * toLat,
      inv * inv * fromLng + 2 * inv * t * curveLng + t * t * toLng,
    ]);
  }
  return points;
}

function buildPartnerBeaconIcon({ status, avatar_initials }: Technician): L.DivIcon {
  const isOnline = status === "AVAILABLE";
  const isBusy = status === "BUSY";
  const dotBg = isOnline ? "#10B981" : isBusy ? "#F59E0B" : "#64748B";
  const ringBg = isOnline
    ? "rgba(16,185,129,0.38)"
    : isBusy
    ? "rgba(245,158,11,0.35)"
    : "rgba(100,116,139,0.25)";

  return L.divIcon({
    className: "kaamigo-partner-beacon",
    iconSize: [52, 52],
    iconAnchor: [26, 26],
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:52px;height:52px;">
        ${
          isOnline || isBusy
            ? `<span class="animate-pulse-ring" style="position:absolute;width:44px;height:44px;border-radius:9999px;background:${ringBg};"></span>`
            : ""
        }
        <span style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${dotBg};border:3px solid #FFFFFF;box-shadow:0 4px 16px rgba(0,0,0,0.55);color:#FFFFFF;font-size:10px;font-weight:900;letter-spacing:-0.02em;">
          ${avatar_initials.replace(/[^\p{L}\p{M}]/gu, "")}
        </span>
      </div>
    `,
  });
}

function buildCustomerDestinationIcon(
  customerName: string,
  distanceKm: number
): L.DivIcon {
  const firstName = customerName.split(" ")[0].replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return L.divIcon({
    className: "kaamigo-customer-dest-pin",
    iconSize: [148, 52],
    iconAnchor: [74, 38],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
        <div style="background:#FFFFFF;color:#09090B;font-size:11px;font-weight:800;padding:3px 10px;border-radius:9999px;box-shadow:0 6px 16px rgba(0,0,0,0.45);white-space:nowrap;">
          ${firstName} · ${distanceKm} km
        </div>
        <span style="margin-top:3px;width:14px;height:14px;border-radius:9999px;background:#BE1E36;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.55);"></span>
      </div>
    `,
  });
}

export default function PartnerDarkMap({
  technician,
  activeBooking,
}: PartnerDarkMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const dynamicLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize dark CartoDB map centered on Ramesh Patel's location in Adajan, Surat
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [technician.lat - 0.004, technician.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    dynamicLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      dynamicLayerRef.current = null;
    };
  }, [technician.lat, technician.lng]);

  // Update 3 km work radius ring, Ramesh beacon, and live customer destination route
  useEffect(() => {
    const layer = dynamicLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();

    const isOnline = technician.status === "AVAILABLE";
    const isBusy = technician.status === "BUSY";

    const circleColor = isOnline
      ? "#10B981"
      : isBusy
      ? "#F59E0B"
      : "#64748B";

    // Ramesh's 3 km active work radius
    L.circle([technician.lat, technician.lng], {
      radius: 3000,
      color: circleColor,
      weight: 1.5,
      opacity: isOnline ? 0.55 : 0.3,
      dashArray: "6 6",
      fillColor: circleColor,
      fillOpacity: isOnline ? 0.08 : 0.03,
      interactive: false,
    }).addTo(layer);

    // Ramesh Patel live beacon
    L.marker([technician.lat, technician.lng], {
      icon: buildPartnerBeaconIcon(technician),
      zIndexOffset: 700,
      interactive: false,
    }).addTo(layer);

    // If an incoming or active job exists, plot customer pin + glowing emerald dashed route
    if (activeBooking) {
      const routePoints = buildCurvedPartnerRoute(
        technician.lat,
        technician.lng,
        activeBooking.customer_lat,
        activeBooking.customer_lng
      );

      L.polyline(routePoints, {
        color: "#10B981",
        weight: 3.5,
        opacity: 0.9,
        dashArray: "7 7",
        lineCap: "round",
        interactive: false,
      }).addTo(layer);

      L.marker([activeBooking.customer_lat, activeBooking.customer_lng], {
        icon: buildCustomerDestinationIcon(
          activeBooking.customer_name,
          technician.distance_km
        ),
        zIndexOffset: 900,
        interactive: false,
      }).addTo(layer);

      // Keep route comfortably framed in upper half of map (above bottom duty sheet)
      map.fitBounds(
        L.latLngBounds([
          [technician.lat, technician.lng],
          [activeBooking.customer_lat, activeBooking.customer_lng],
        ]),
        {
          paddingTopLeft: [48, 84],
          paddingBottomRight: [48, 300],
          maxZoom: 15,
          animate: true,
        }
      );
    } else {
      // Slightly offset south so Ramesh's beacon + 3 km ring sit visibly above the bottom duty sheet
      map.setView([technician.lat - 0.008, technician.lng], 13, {
        animate: true,
      });
    }
  }, [activeBooking, technician]);

  return (
    <div className="kaamigo-map-dark relative isolate z-0 h-full w-full bg-[#0B0F19]">
      <div
        ref={containerRef}
        aria-label="Adajan active work zone dark map"
        className="h-full w-full"
      />
      {/* Subtle Top & Bottom Vignettes for Crisp Floating Pill Contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[410] h-24 bg-gradient-to-b from-[#090D16]/80 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[410] h-28 bg-gradient-to-t from-[#090D16]/85 to-transparent"
      />
    </div>
  );
}
