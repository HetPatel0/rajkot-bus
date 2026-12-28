import { NextResponse } from "next/server";
import { fetchStopArrivals } from "@/lib/chartr-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const stopId = (searchParams.get("stopId") ?? "").trim();

  if (!/^\d{1,7}$/.test(stopId)) {
    return NextResponse.json(
      { ok: false, error: "invalid_stop_id" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const latRaw = searchParams.get("lat");
  const lonRaw = searchParams.get("lon");
  const latNum = latRaw !== null ? Number(latRaw) : Number.NaN;
  const lonNum = lonRaw !== null ? Number(lonRaw) : Number.NaN;
  const lat = Number.isFinite(latNum) ? latNum : 22.303;
  const lon = Number.isFinite(lonNum) ? lonNum : 70.801;

  const data = await fetchStopArrivals(stopId, lat, lon);
  return NextResponse.json(data, { status: 200, headers: NO_STORE_HEADERS });
}
