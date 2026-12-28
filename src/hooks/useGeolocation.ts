"use client";

import { useCallback, useState } from "react";
import {
  haversineMeters,
  type GeoStatus,
  type TransitDataset,
  type UserLocation,
} from "@/lib/transit";

export function useGeolocation(dataset: TransitDataset | null) {
  const [userPos, setUserPos] = useState<UserLocation | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>({ kind: "none" });
  const [locating, setLocating] = useState(false);
  const [locateTick, setLocateTick] = useState(0);

  const requestLocation = useCallback(
    (opts?: { flyTo?: boolean }) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setGeoStatus({ kind: "unsupported" });
        return;
      }
      setLocating(true);
      setGeoStatus({ kind: "checking" });
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: UserLocation = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setUserPos(next);
          setLocating(false);
          if (opts?.flyTo) {
            setLocateTick((n) => n + 1);
          }
          if (dataset) {
            let nearest = Infinity;
            for (const s of dataset.stops) {
              const d = haversineMeters(next.lat, next.lon, s.lat, s.lon);
              if (d < nearest) nearest = d;
            }
            setGeoStatus(
              nearest > 25000
                ? { kind: "sorted-far", meters: nearest }
                : { kind: "sorted-near" }
            );
          } else {
            setGeoStatus({ kind: "sorted-near" });
          }
        },
        () => {
          setLocating(false);
          setGeoStatus({ kind: "denied" });
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    },
    [dataset]
  );

  return { userPos, geoStatus, locating, locateTick, requestLocation };
}
