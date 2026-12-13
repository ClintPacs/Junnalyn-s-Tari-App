import type { OrderStatus, PaymentStatus } from "@/types/store";

export function formatManilaDateTime(isoString: string): string {
  if (!isoString) {
    return "-";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function getOrderStatusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case "new":
      return "border border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] text-[#78350F]";
    case "confirmed":
      return "border border-[#1E40AF] bg-[#DBEAFE] text-[#1E3A8A]";
    case "crafting":
      return "border border-[#92400E] bg-[var(--color-gold)] text-[#FFFFFF]";
    case "ready_for_pickup":
    case "shipped":
      return "border border-[#1C1917] bg-[#1C1917] text-[#FFFFFF]";
    case "completed":
      return "border border-[#15803D] bg-[#15803D] text-[#FFFFFF]";
    case "cancelled":
      return "border border-[#DC2626] bg-[#DC2626] text-[#FFFFFF]";
    default:
      return "border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)]";
  }
}

export function getPaymentStatusBadgeClasses(status: PaymentStatus): string {
  switch (status) {
    case "paid":
      return "bg-[var(--color-success)] text-[var(--color-on-success)]";
    case "deposit_verified":
      return "border border-[#15803D] bg-[#DCFCE7] text-[#14532D]";
    case "pending_qr_verification":
      return "bg-[var(--color-warning)] text-[var(--color-on-warning)]";
    case "reupload_requested":
      return "bg-[var(--color-destructive)] text-[var(--color-on-destructive)]";
    case "unpaid":
    default:
      return "bg-[var(--color-secondary)] text-[var(--color-on-secondary)]";
  }
}
