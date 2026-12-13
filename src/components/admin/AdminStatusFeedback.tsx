import React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

export function AdminStatusFeedback({
  error,
  success,
}: {
  error: string | null;
  success: string | null;
}) {
  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-3.5 text-base font-semibold text-[#991B1B]"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
        <span>{error}</span>
      </div>
    );
  }

  if (success) {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--color-success)] bg-[#F0FDF4] p-3.5 text-base font-semibold text-[#14532D]"
      >
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
        <span>{success}</span>
      </div>
    );
  }

  return null;
}

export function AdminUnconfiguredBanner() {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-5 text-[#78350F]"
    >
      <Info
        className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-gold)]"
        aria-hidden={true}
      />
      <div className="space-y-1">
        <p className="text-lg font-bold">
          Hindi pa naka-setup ang Supabase Admin Connection
        </p>
        <p className="text-base leading-relaxed">
          Ilagay muna ang <code>NEXT_PUBLIC_SUPABASE_URL</code> at{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> sa iyong{" "}
          <code>.env.local</code> file bago mag-save ng pagbabago sa database.
        </p>
      </div>
    </div>
  );
}
