import type { StockStatus } from "@/lib/format";

interface StatusBadgeProps {
  status: StockStatus;
}

const STYLES: Record<StockStatus, { bg: string; text: string; label: string }> = {
  AMAN: {
    bg: "#E3F1E8",
    text: "#1E5E3A",
    label: "Aman",
  },
  MENIPIS: {
    bg: "#FBEFD5",
    text: "#7A4B00",
    label: "Menipis",
  },
  HABIS: {
    bg: "#FBE3E0",
    text: "#8A1F17",
    label: "Habis",
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const cfg = STYLES[status];
  return (
    <span
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
      className="inline-block rounded-[4px] px-2.5 py-1 text-xs font-semibold tracking-normal whitespace-nowrap"
    >
      {cfg.label}
    </span>
  );
}
