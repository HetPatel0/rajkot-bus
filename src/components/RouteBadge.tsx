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
      ? "h-5 px-1.5 text-[11px] min-w-[2.25rem] rounded-[4px]"
      : size === "lg"
      ? "h-7 px-2.5 text-[13px] min-w-[3.25rem] rounded-[5px]"
      : "h-[22px] px-1.5 text-[11.5px] min-w-[2.75rem] rounded-[4px]";

  return (
    <span
      className={`inline-flex items-center justify-center font-mono font-semibold tracking-[-0.02em] tabular-nums shrink-0 leading-none ${colorClasses} ${sizeClasses}`}
    >
      {short}
    </span>
  );
}
