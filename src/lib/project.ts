export const PROJECT = {
  name: "Rajkot Bus",
  tagline: "Minimal, offline-ready route planner and schedule guide for Rajkot's RMTS & BRTS city buses.",
  repoUrl: "https://github.com/HetPatel0/rajkot-bus",
  repoLabel: "HetPatel0/rajkot-bus",
  author: "HetPatel0",
  authorUrl: "https://github.com/HetPatel0",
  license: "MIT",
  dataSourceName: "croyla/rrl-gtfs",
  dataSourceUrl: "https://github.com/croyla/rrl-gtfs",
  mobilityDbId: "mdb-3142",
  mobilityDbUrl: "https://mobilitydatabase.org/feeds/gtfs/mdb-3142",
  /** Optional explicit production URL; falls back to window.location.origin at runtime. */
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "",
} as const;
