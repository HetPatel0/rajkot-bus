import { NextResponse } from "next/server";
import { fetchRouteBuses } from "@/lib/chartr-server";
import {
  CANONICAL_LONG_NAME,
  MAX_LIVE_ROUTE_VARIANTS,
  getLongNamesForRouteShort,
} from "@/lib/live-transit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lnParam = searchParams.get("ln");
  const routeParam = searchParams.get("route");

  let longNames: string[] = [];

  if (lnParam) {
    longNames = lnParam
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .map((upper) => CANONICAL_LONG_NAME.get(upper))
      .filter((v): v is string => Boolean(v));
  } else if (routeParam) {
    longNames = getLongNamesForRouteShort(routeParam);
  }

  longNames = Array.from(new Set(longNames)).slice(0, MAX_LIVE_ROUTE_VARIANTS);

  if (longNames.length === 0) {
    return NextResponse.json(
      { ok: false, error: "invalid_or_unknown_route" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const data = await fetchRouteBuses(longNames);
  return NextResponse.json(data, { status: 200, headers: NO_STORE_HEADERS });
}
