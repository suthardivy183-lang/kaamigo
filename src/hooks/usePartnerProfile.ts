"use client";

import { useSyncExternalStore } from "react";
import { useKaamigoStore } from "@/lib/store";

const KEY = "kaamigo_partner_profiles_v1";
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(KEY, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(KEY, listener);
  };
}
function getProfiles() {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

// Browser-only demo selection. This does not establish ownership.
export function usePartnerProfile() {
  const { applicants } = useKaamigoStore();
  const ids = useSyncExternalStore(subscribe, getProfiles, () => "").split(",");
  const profiles = applicants.filter((p) => ids.includes(p.id));
  const selected = profiles.find((p) => p.id === ids[0]);
  function select(id: string) {
    const others = getProfiles()
      .split(",")
      .filter((value) => value && value !== id);
    localStorage.setItem(KEY, [id, ...others].join(","));
    window.dispatchEvent(new Event(KEY));
  }
  return { profiles, selected, select };
}
