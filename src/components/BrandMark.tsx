interface BrandMarkProps {
  size?: "sm" | "md";
}

export function BrandMark({ size = "sm" }: BrandMarkProps) {
  const dimClass =
    size === "md"
      ? "h-6 w-6 rounded-[6px]"
      : "h-[22px] w-[22px] rounded-[5px]";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`${dimClass} shrink-0 dark:ring-1 dark:ring-white/15`}
    >
      <rect width="24" height="24" rx={size === "md" ? 6 : 5} fill="#111110" />
      <path
        d="M6.5 15.75C9.5 15.75 9.75 8.25 13.25 8.25H17.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth={size === "md" ? "2" : "2.1"}
        strokeLinecap="round"
      />
      <circle cx="6.5" cy="15.75" r={size === "md" ? "1.9" : "2"} fill="#ffffff" />
      <circle cx="17.5" cy="8.25" r={size === "md" ? "1.9" : "2"} fill="#0d9488" />
    </svg>
  );
}
