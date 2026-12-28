"use client";

import { useCallback, useEffect, useState } from "react";
import { hydrateDataset, type TransitDataset } from "@/lib/transit";

export function useTransitDataset() {
  const [dataset, setDataset] = useState<TransitDataset | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const loadDataset = useCallback(() => {
    setErrorDetail(null);
    fetch("/transit-data.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        setDataset(hydrateDataset(raw));
      })
      .catch((err) =>
        setErrorDetail(err instanceof Error ? err.message : String(err))
      );
  }, []);

  useEffect(() => {
    loadDataset();
  }, [loadDataset]);

  return { dataset, errorDetail, retry: loadDataset };
}
