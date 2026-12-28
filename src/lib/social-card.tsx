export type SocialCardVariant =
  | "dark-minimal"
  | "light-editorial"
  | "map-split"
  | "bilingual-ticket"
  | "map-split-ring";

/**
 * Active OpenGraph / Twitter card design variant.
 * Switch between:
 *  - "map-split-ring"   (Option 3D: Metro-Style Schematic — active default)
 *  - "dark-minimal"     (Option 1: Obsidian Signal — dark brand core)
 *  - "light-editorial"  (Option 2: Daylight Departure Board — light mode + live board)
 *  - "map-split"        (Option 3: Corridor Map Split — dark panel + vector map)
 *  - "bilingual-ticket" (Option 4: Commuter Pass — teal-capped transit pass card)
 */
export const ACTIVE_SOCIAL_CARD: SocialCardVariant = "map-split-ring";

export const SOCIAL_CARD_SIZE = {
  width: 1200,
  height: 630,
};

export const SOCIAL_CARD_ALT =
  "Rajkot Bus — Offline-ready route planner, departure boards, and vector map for RMTS & BRTS buses.";

const BRTS = "#0d9488";
const BRTS_BRIGHT = "#2dd4bf";
const RMTS = "#2563eb";
const RMTS_LIGHT = "#1d4ed8";
const RMTS_BRIGHT = "#60a5fa";

function BrandMarkSvg({
  size = 52,
  bg = "#111110",
  ring = true,
}: {
  size?: number;
  bg?: string;
  ring?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.24),
        backgroundColor: bg,
        border: ring ? "1.5px solid rgba(255,255,255,0.16)" : "none",
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6.5 15.75C9.5 15.75 9.75 8.25 13.25 8.25H17.5"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="6.5" cy="15.75" r="2" fill="#ffffff" />
        <circle cx="17.5" cy="8.25" r="2" fill={BRTS} />
      </svg>
    </div>
  );
}

/** Option 1 — Swiss Minimal Dark (Obsidian Signal) */
function DarkMinimalCard() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#0b0e0d",
        backgroundImage:
          "radial-gradient(circle at 1px 1px, #1e2d2a 1.4px, transparent 0)",
        backgroundSize: "30px 30px",
        padding: "56px 64px",
        position: "relative",
        color: "#ffffff",
        overflow: "hidden",
      }}
    >
      {/* Oversized transit curve motif on the right */}
      <svg
        width="680"
        height="630"
        viewBox="0 0 680 630"
        fill="none"
        style={{
          position: "absolute",
          right: 0,
          top: 0,
        }}
      >
        <defs>
          <radialGradient id="tealGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={BRTS} stopOpacity="0.34" />
            <stop offset="100%" stopColor={BRTS} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="515" cy="215" r="210" fill="url(#tealGlow)" />
        {/* Secondary RMTS ghost curve */}
        <path
          d="M110 530 C280 530, 310 340, 470 340 L680 340"
          stroke={RMTS}
          strokeWidth="6"
          strokeOpacity="0.45"
          strokeLinecap="round"
        />
        <circle cx="295" cy="442" r="9" fill="#0b0e0d" stroke={RMTS_BRIGHT} strokeWidth="4" />
        {/* Primary BRTS BrandMark S-curve */}
        <path
          d="M160 455 C310 455, 325 215, 485 215 L620 215"
          stroke="#ffffff"
          strokeWidth="22"
          strokeLinecap="round"
        />
        <circle cx="160" cy="455" r="20" fill="#ffffff" />
        <circle cx="515" cy="215" r="32" fill={BRTS} fillOpacity="0.28" />
        <circle cx="515" cy="215" r="18" fill={BRTS} />
      </svg>

      {/* Top row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <BrandMarkSvg size={54} bg="#111110" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: "#ffffff",
              }}
            >
              Rajkot Bus
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#7f9490",
              }}
            >
              RMTS &amp; BRTS Transit Guide
            </span>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            backgroundColor: "#161d1c",
            border: "1px solid #243330",
            borderRadius: 999,
            padding: "8px 18px",
            fontSize: 15,
            fontWeight: 600,
            color: BRTS_BRIGHT,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: BRTS_BRIGHT,
              display: "flex",
            }}
          />
          Offline-Ready PWA
        </div>
      </div>

      {/* Hero text block */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          maxWidth: 660,
          gap: 18,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", gap: 10 }}>
          <span
            style={{
              backgroundColor: "#0f2926",
              border: "1px solid #1a4d46",
              color: BRTS_BRIGHT,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: "0.06em",
              padding: "5px 12px",
              borderRadius: 6,
            }}
          >
            BRTS
          </span>
          <span
            style={{
              backgroundColor: "#131e38",
              border: "1px solid #1e3a8a",
              color: RMTS_BRIGHT,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: "0.06em",
              padding: "5px 12px",
              borderRadius: 6,
            }}
          >
            RMTS
          </span>
        </div>

        <div
          style={{
            fontSize: 78,
            fontWeight: 700,
            lineHeight: 1.0,
            letterSpacing: "-0.04em",
            color: "#ffffff",
            display: "flex",
          }}
        >
          Rajkot Bus
        </div>

        <div
          style={{
            fontSize: 27,
            lineHeight: 1.38,
            color: "#b4c5c2",
            fontWeight: 400,
            display: "flex",
          }}
        >
          Fast route planner, departure boards, and vector map for every city bus in Rajkot.
        </div>
      </div>

      {/* Bottom stats hairline */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid #1f2b29",
          paddingTop: 22,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 44 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span style={{ fontSize: 30, fontWeight: 700, color: "#ffffff" }}>150</span>
            <span style={{ fontSize: 16, color: "#7f9490" }}>routes</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span style={{ fontSize: 30, fontWeight: 700, color: "#ffffff" }}>760</span>
            <span style={{ fontSize: 16, color: "#7f9490" }}>stops</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span style={{ fontSize: 30, fontWeight: 700, color: "#ffffff" }}>3,140</span>
            <span style={{ fontSize: 16, color: "#7f9490" }}>daily trips</span>
          </div>
        </div>
        <div style={{ fontSize: 16, color: "#7f9490", fontWeight: 500 }}>
          English &amp; Gujarati · Free &amp; Open Source
        </div>
      </div>
    </div>
  );
}

/** Option 2 — Daylight Departure Board (Light Editorial) */
function LightEditorialCard() {
  const rows = [
    { badge: "BRTS", bg: BRTS, dest: "Gondal Chokdi", meta: "via Trikon Baug", eta: "4 min" },
    { badge: "R-12", bg: RMTS_LIGHT, dest: "Raiya Circle", meta: "RMTS Express", eta: "8 min" },
    { badge: "R-35", bg: RMTS_LIGHT, dest: "Madhapar", meta: "via Astron Chowk", eta: "14 min" },
  ];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        backgroundColor: "#f1f6f5",
        padding: 40,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          borderRadius: 24,
          border: "1.5px solid #d4e2df",
          padding: "48px 56px",
          boxShadow: "0 20px 50px -20px rgba(17,17,16,0.12)",
        }}
      >
        {/* Left editorial column */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
            width: "52%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <BrandMarkSvg size={48} bg="#111110" ring={false} />
            <span
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "#0f766e",
                backgroundColor: "#e0f2ef",
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              Rajkot · RMTS &amp; BRTS
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                fontSize: 70,
                fontWeight: 700,
                lineHeight: 1.02,
                letterSpacing: "-0.04em",
                color: "#111110",
                display: "flex",
              }}
            >
              Rajkot Bus
            </div>
            <div
              style={{
                fontSize: 23,
                lineHeight: 1.4,
                color: "#4b5b58",
                display: "flex",
              }}
            >
              Plan trips, check next departures, and explore 150 city bus routes offline.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 24,
              fontSize: 16,
              fontWeight: 600,
              color: "#2c3534",
            }}
          >
            <span>150 Routes</span>
            <span style={{ color: "#b8ccc8" }}>•</span>
            <span>760 Stops</span>
            <span style={{ color: "#b8ccc8" }}>•</span>
            <span>Vector Map</span>
          </div>
        </div>

        {/* Right departure board card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "43%",
            backgroundColor: "#f6f9f8",
            border: "1.5px solid #d4e2df",
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 22px",
              backgroundColor: "#111110",
              color: "#ffffff",
            }}
          >
            <span style={{ fontSize: 15, fontWeight: 600 }}>Trikon Baug</span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: BRTS_BRIGHT,
                letterSpacing: "0.06em",
              }}
            >
              DEPARTURES
            </span>
          </div>
          {rows.map((r, i) => (
            <div
              key={r.badge}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "18px 22px",
                backgroundColor: "#ffffff",
                borderTop: i === 0 ? "none" : "1px solid #e3ecea",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span
                  style={{
                    backgroundColor: r.bg,
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 700,
                    padding: "6px 10px",
                    borderRadius: 6,
                    minWidth: 58,
                    textAlign: "center",
                  }}
                >
                  {r.badge}
                </span>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 18, fontWeight: 600, color: "#111110" }}>
                    {r.dest}
                  </span>
                  <span style={{ fontSize: 13, color: "#5e6f6c" }}>{r.meta}</span>
                </div>
              </div>
              <span
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: i === 0 ? "#0f766e" : "#2c3534",
                }}
              >
                {r.eta}
              </span>
            </div>
          ))}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 22px",
              backgroundColor: "#e7f0ee",
              fontSize: 13,
              color: "#4b5b58",
              fontWeight: 500,
            }}
          >
            <span>Works offline · No login</span>
            <span style={{ color: "#0f766e", fontWeight: 600 }}>EN / GU</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Option 3 — Corridor Map Split (Vector Transit Map) */
function MapSplitCard() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "row",
      }}
    >
      {/* Left dark panel */}
      <div
        style={{
          width: "46%",
          height: "100%",
          backgroundColor: "#111110",
          color: "#ffffff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 48px",
        }}
      >
        <BrandMarkSvg size={54} bg="#1b2221" />

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: "0.1em",
              color: BRTS_BRIGHT,
              textTransform: "uppercase",
            }}
          >
            City Transit Guide
          </div>
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: "-0.04em",
              display: "flex",
            }}
          >
            Rajkot Bus
          </div>
          <div
            style={{
              fontSize: 21,
              lineHeight: 1.45,
              color: "#a8b8b5",
              display: "flex",
            }}
          >
            Interactive vector map, 1- &amp; 2-transfer trip planner, and offline schedules.
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                width: 28,
                height: 6,
                borderRadius: 99,
                backgroundColor: BRTS,
                display: "flex",
              }}
            />
            <span style={{ fontSize: 15, color: "#d2dedc", fontWeight: 500 }}>
              BRTS Corridor · 2 routes
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                width: 28,
                height: 6,
                borderRadius: 99,
                backgroundColor: RMTS,
                display: "flex",
              }}
            />
            <span style={{ fontSize: 15, color: "#d2dedc", fontWeight: 500 }}>
              RMTS Network · 148 routes
            </span>
          </div>
        </div>
      </div>

      {/* Right stylized vector map panel */}
      <div
        style={{
          width: "54%",
          height: "100%",
          backgroundColor: "#e7f0ee",
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #bfd3cf 1.6px, transparent 0)",
          backgroundSize: "24px 24px",
          position: "relative",
          display: "flex",
          overflow: "hidden",
        }}
      >
        <svg
          width="648"
          height="630"
          viewBox="0 0 648 630"
          fill="none"
          style={{ position: "absolute", inset: 0 }}
        >
          {/* Grid roads */}
          <path d="M0 180 L648 180" stroke="#d0dfdc" strokeWidth="2" />
          <path d="M0 360 L648 360" stroke="#d0dfdc" strokeWidth="2" />
          <path d="M210 0 L210 630" stroke="#d0dfdc" strokeWidth="2" />
          <path d="M440 0 L440 630" stroke="#d0dfdc" strokeWidth="2" />
          {/* RMTS blue arteries */}
          <path
            d="M40 520 C170 430, 220 340, 324 315 C420 290, 490 210, 610 110"
            stroke={RMTS}
            strokeWidth="8"
            strokeLinecap="round"
            strokeOpacity="0.88"
          />
          <path
            d="M90 130 C210 210, 260 280, 324 315 C390 360, 470 430, 580 540"
            stroke={RMTS}
            strokeWidth="6"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
          {/* BRTS teal ring/corridor */}
          <path
            d="M150 560 C165 400, 175 210, 320 120 C465 30, 515 240, 480 410 C455 520, 320 555, 190 545"
            stroke={BRTS}
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Major stops */}
          <circle cx="320" cy="120" r="11" fill="#ffffff" stroke={BRTS} strokeWidth="5" />
          <circle cx="170" cy="315" r="11" fill="#ffffff" stroke={BRTS} strokeWidth="5" />
          <circle cx="324" cy="315" r="15" fill="#111110" stroke="#ffffff" strokeWidth="5" />
          <circle cx="480" cy="410" r="11" fill="#ffffff" stroke={BRTS} strokeWidth="5" />
          <circle cx="520" cy="180" r="9" fill="#ffffff" stroke={RMTS} strokeWidth="4" />
        </svg>

        {/* Floating stop labels */}
        <div
          style={{
            position: "absolute",
            left: 245,
            top: 66,
            backgroundColor: "#ffffff",
            border: "1.5px solid #c3d6d2",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Madhapar Circle
        </div>
        <div
          style={{
            position: "absolute",
            left: 348,
            top: 294,
            backgroundColor: "#111110",
            color: "#ffffff",
            borderRadius: 8,
            padding: "7px 14px",
            fontSize: 15,
            fontWeight: 700,
            boxShadow: "0 6px 16px rgba(0,0,0,0.18)",
            display: "flex",
          }}
        >
          Trikon Baug Hub
        </div>
        <div
          style={{
            position: "absolute",
            left: 44,
            top: 294,
            backgroundColor: "#ffffff",
            border: "1.5px solid #c3d6d2",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Raiya Circle
        </div>
        <div
          style={{
            position: "absolute",
            left: 406,
            top: 432,
            backgroundColor: "#ffffff",
            border: "1.5px solid #c3d6d2",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Gondal Chokdi
        </div>
      </div>
    </div>
  );
}

/** Option 4 — Commuter Pass (Transit Ticket Card) */
function BilingualTicketCard() {
  const stats = [
    { label: "Routes", value: "150" },
    { label: "Stops", value: "760" },
    { label: "Daily Trips", value: "3,140" },
    { label: "Languages", value: "EN / GU" },
  ];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#dce9e6",
        backgroundImage:
          "radial-gradient(circle at 1px 1px, #bfd3cf 1.4px, transparent 0)",
        backgroundSize: "24px 24px",
        padding: 46,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#ffffff",
          borderRadius: 26,
          overflow: "hidden",
          border: "1.5px solid #b8ccc8",
          boxShadow: "0 24px 60px -24px rgba(11,14,13,0.22)",
          position: "relative",
        }}
      >
        {/* Top teal rail */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: BRTS,
            color: "#ffffff",
            padding: "20px 44px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <BrandMarkSvg size={42} bg="#111110" ring={false} />
            <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: "0.04em" }}>
              RAJKOT CITY TRANSIT PASS
            </span>
          </div>
          <span
            style={{
              backgroundColor: "rgba(17,17,16,0.25)",
              padding: "6px 14px",
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.05em",
            }}
          >
            RMTS · BRTS
          </span>
        </div>

        {/* Main ticket body */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            justifyContent: "space-between",
            padding: "38px 44px 30px 44px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                fontSize: 72,
                fontWeight: 700,
                letterSpacing: "-0.04em",
                color: "#111110",
                lineHeight: 1.0,
                display: "flex",
              }}
            >
              Rajkot Bus
            </div>
            <div style={{ fontSize: 24, color: "#4b5b58", display: "flex" }}>
              Minimal, offline-ready route planner, stop boards, and live bus map.
            </div>
          </div>

          {/* Perforated divider */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "2px dashed #c8d8d4",
              paddingTop: 26,
            }}
          >
            {stats.map((s) => (
              <div key={s.label} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#5e6f6c",
                  }}
                >
                  {s.label}
                </span>
                <span
                  style={{
                    fontSize: 38,
                    fontWeight: 700,
                    color: "#111110",
                    letterSpacing: "-0.03em",
                  }}
                >
                  {s.value}
                </span>
              </div>
            ))}
          </div>

          {/* Route line footer */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#f1f6f5",
              borderRadius: 12,
              padding: "14px 22px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: "#111110",
                  display: "flex",
                }}
              />
              <span style={{ fontSize: 16, fontWeight: 700, color: "#111110" }}>
                Any Stop
              </span>
              <span
                style={{
                  width: 90,
                  height: 3,
                  backgroundColor: BRTS,
                  borderRadius: 99,
                  display: "flex",
                }}
              />
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: BRTS,
                  display: "flex",
                }}
              />
              <span style={{ fontSize: 16, fontWeight: 700, color: "#111110" }}>
                Anywhere in Rajkot
              </span>
            </div>
            <span style={{ fontSize: 15, fontWeight: 600, color: "#0f766e" }}>
              Free · Offline PWA
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Option 3D — Metro-Style Schematic (Simplest to Read in 1 Second) */
function MapSplitRingCard() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "row",
      }}
    >
      {/* Left dark panel */}
      <div
        style={{
          width: "45%",
          height: "100%",
          backgroundColor: "#111110",
          color: "#ffffff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 50px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <BrandMarkSvg size={50} bg="#1b2221" />
          <span
            style={{
              fontSize: 16,
              fontWeight: 600,
              color: "#a8b8b5",
            }}
          >
            Rajkot City Bus Guide
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.03,
              letterSpacing: "-0.04em",
              display: "flex",
            }}
          >
            Rajkot Bus
          </div>
          <div
            style={{
              fontSize: 22,
              lineHeight: 1.42,
              color: "#b4c5c2",
              display: "flex",
            }}
          >
            Simple route planner for everyday Rajkot commuters.
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <span
            style={{
              backgroundColor: "#0f2926",
              border: "1px solid #1a4d46",
              color: BRTS_BRIGHT,
              fontSize: 15,
              fontWeight: 700,
              padding: "8px 14px",
              borderRadius: 8,
            }}
          >
            150 Routes
          </span>
          <span
            style={{
              backgroundColor: "#131e38",
              border: "1px solid #1e3a8a",
              color: RMTS_BRIGHT,
              fontSize: 15,
              fontWeight: 700,
              padding: "8px 14px",
              borderRadius: 8,
            }}
          >
            760 Stops
          </span>
          <span
            style={{
              backgroundColor: "#1c2423",
              border: "1px solid #2c3a38",
              color: "#e8f3f1",
              fontSize: 15,
              fontWeight: 700,
              padding: "8px 14px",
              borderRadius: 8,
            }}
          >
            EN / GU
          </span>
        </div>
      </div>

      {/* Right Metro-style ring schematic */}
      <div
        style={{
          width: "55%",
          height: "100%",
          backgroundColor: "#f1f6f5",
          position: "relative",
          display: "flex",
          overflow: "hidden",
        }}
      >
        <svg
          width="660"
          height="630"
          viewBox="0 0 660 630"
          fill="none"
          style={{ position: "absolute", left: 0, top: 0 }}
        >
          {/* Octilinear RMTS cross lines */}
          <path
            d="M90 315 L570 315"
            stroke={RMTS_LIGHT}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M330 80 L330 550"
            stroke={RMTS_LIGHT}
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Iconic 150 ft Ring Road BRTS Circle */}
          <circle
            cx="330"
            cy="315"
            r="185"
            stroke={BRTS}
            strokeWidth="18"
            fill="none"
          />
          {/* Station dots on ring */}
          <circle cx="330" cy="130" r="12" fill="#ffffff" stroke={BRTS} strokeWidth="6" />
          <circle cx="515" cy="315" r="12" fill="#ffffff" stroke={BRTS} strokeWidth="6" />
          <circle cx="330" cy="500" r="12" fill="#ffffff" stroke={BRTS} strokeWidth="6" />
          <circle cx="145" cy="315" r="12" fill="#ffffff" stroke={BRTS} strokeWidth="6" />
          {/* Center Trikon Baug interchange */}
          <circle cx="330" cy="315" r="19" fill="#111110" stroke="#ffffff" strokeWidth="6" />
        </svg>

        <div
          style={{
            position: "absolute",
            left: 248,
            top: 56,
            backgroundColor: "#ffffff",
            border: "1.5px solid #bfd3cf",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Madhapar Chokdi
        </div>
        <div
          style={{
            position: "absolute",
            left: 258,
            top: 536,
            backgroundColor: "#ffffff",
            border: "1.5px solid #bfd3cf",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Gondal Chokdi
        </div>
        <div
          style={{
            position: "absolute",
            left: 24,
            top: 294,
            backgroundColor: "#ffffff",
            border: "1.5px solid #bfd3cf",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Raiya Rd
        </div>
        <div
          style={{
            position: "absolute",
            left: 542,
            top: 294,
            backgroundColor: "#ffffff",
            border: "1.5px solid #bfd3cf",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#111110",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            display: "flex",
          }}
        >
          Bus Port
        </div>
        <div
          style={{
            position: "absolute",
            left: 356,
            top: 334,
            backgroundColor: BRTS,
            border: "1.5px solid #0f766e",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 15,
            fontWeight: 700,
            color: "#ffffff",
            boxShadow: "0 6px 14px rgba(13,148,136,0.28)",
            display: "flex",
          }}
        >
          Trikon Baug
        </div>
      </div>
    </div>
  );
}

export function renderSocialCard(variant: SocialCardVariant = ACTIVE_SOCIAL_CARD) {
  switch (variant) {
    case "map-split-ring":
      return <MapSplitRingCard />;
    case "light-editorial":
      return <LightEditorialCard />;
    case "map-split":
      return <MapSplitCard />;
    case "bilingual-ticket":
      return <BilingualTicketCard />;
    case "dark-minimal":
    default:
      return <DarkMinimalCard />;
  }
}
