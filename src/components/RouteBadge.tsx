"use client";

interface RouteBadgeProps {
  short: string;
  type: "BRTS" | "RMTS";
  size?: "sm" | "md" | "lg";
}

export function RouteBadge({ short, type, size = "md" }: RouteBadgeProps) {
  const isBrts = type === "BRTS";
  const colorClasses = isBrts
    ? "bg-brts text-white"
    : "bg-rmts text-white";

  const sizeClasses =
    size === "sm"
      ? "px-1.5 py-0.5 text-[11px] min-w-[2.25rem] rounded-md"
      : size === "lg"
      ? "px-2.5 py-1 text-sm min-w-[3rem] rounded-lg"
      : "px-2 py-0.5 text-xs min-w-[2.75rem] rounded-md";

  return (
    <span
      className={`inline-flex items-center justify-center font-semibold tracking-tight tabular-nums shrink-0 leading-snug ${colorClasses} ${sizeClasses}`}
    >
      {short}
    </span>
  );
}
