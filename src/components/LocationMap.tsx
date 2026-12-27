"use client";
import {useServiceRules} from "@/lib/store";
import { useEffect, useRef } from "react";
import L from "leaflet";
import type { Point } from "@/lib/geo";
import { ADAJAN_CENTER } from "@/data/seed";
import "@/styles/leaflet-core.css";

export default function LocationMap({
  point,
  onPick,
}: {
  point: Point;
  onPick: (p: Point) => void;
}) {
  const rules=useServiceRules();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  const { lat, lng } = point;
  useEffect(() => {
    if (!box.current) return;
    const instance = L.map(box.current, { scrollWheelZoom: false }).setView(ADAJAN_CENTER, 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(instance);
    L.circle(ADAJAN_CENTER, {
      radius: rules.areaKm*1000,
      color: "#be1e36",
      weight: 2,
      fillOpacity: 0.035,
      interactive: false,
    }).addTo(instance);
    marker.current = L.circleMarker(ADAJAN_CENTER, {
      radius: 9,
      weight: 3,
      color: "white",
      fillColor: "#be1e36",
      fillOpacity: 1,
      interactive: false,
    }).addTo(instance);
    instance.on("click", (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }));
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(box.current);
    map.current = instance;
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, [onPick,rules.areaKm]);
  useEffect(() => {
    marker.current?.setLatLng([lat, lng]);
    map.current?.panTo([lat, lng], { animate: false });
  }, [lat, lng, rules.areaKm]);
  return (
    <div
      ref={box}
      aria-label="Tap to place your pin"
      className="relative isolate h-48 rounded-2xl bg-stone-100 sm:h-56"
    />
  );
}
