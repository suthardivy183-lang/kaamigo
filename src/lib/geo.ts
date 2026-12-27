import { ADAJAN_CENTER } from "@/data/seed";
import type { Booking, Technician } from "@/types/kaamigo";

export interface Point {
  lat: number;
  lng: number;
}
export interface Place extends Point {
  address: string;
}

export const radiusKm = 3;
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function inZone(p: Point, areaKm=radiusKm) {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lng) <= 180 &&
    distance(p, ADAJAN_CENTER) <= areaKm
  );
}

export function jobPoint(b: Pick<Booking, "customer_lat" | "customer_lng">) {
  return { lat: b.customer_lat, lng: b.customer_lng };
}

export function withDistance(t: Technician, origin: Point) {
  const km = distance(t, origin);
  return { ...t, distance_km: Math.ceil(km * 100) / 100 };
}

export function locate(): Promise<GeolocationCoordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation)
      return reject(new Error("GPS is unavailable. Use the map instead."));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? "Location permission denied. Choose a pin instead."
              : "Couldn’t get a GPS fix. Try again or choose a pin.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}
