"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Hammer,
  Layers,
  Wallet,
  X,
} from "lucide-react";

export const TOUR_STORAGE_KEY = "gg_store_tour_seen_v1";

export interface OnboardingTourProps {
  open?: boolean;
  onClose?: () => void;
  autoOpenOnFirstVisit?: boolean;
}

interface TourStep {
  title: string;
  description: string;
  tip: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: "Pumili ng Talim (Pre-Cut / Garol at Ready-Made Tari)",
    description:
      "Tingnan ang lahat ng available na rough garol, semi-finish garol, at tapos nang tari. Puwede mong gamitin ang mga filter para sa stage, klase ng bakal, ring setup, at May Stock Lang.",
    tip: "Pareho ang presyo bawat piraso kahit umorder ng 6, 12, o maramihan.",
    Icon: Layers,
  },
  {
    title: "Pagawa ng Custom Tari",
    description:
      "Kung gusto mong pumili ng sariling kurba, haba, bakal, ring, at finish, pumunta sa Pagawa ng Custom Tari. Puwede ka ring mag-upload ng sample photo o pumili ng Pa-quote muna para sa espesyal na request.",
    tip: "Makikita agad ang tinantyang araw ng paggawa at presyo habang pumipili.",
    Icon: Hammer,
  },
  {
    title: "Madaling Pag-order (COD, Pickup, o QR)",
    description:
      "Hindi na kailangang gumawa ng account o mag-login. Piliin lang ang Cash on Delivery (LBC / Padala), Cash on Pickup, o Bank / E-Wallet QR payment pagdating sa Checkout.",
    tip: "Puwede ang partial QR downpayment o buong bayad depende sa iyong order.",
    Icon: Wallet,
  },
  {
    title: "I-track ang Iyong Order",
    description:
      "Pagkatapos umorder, makakakuha ka ng Order Code (hal. GG-2612-0042). Gamitin ito at ang huling 4 na numero ng iyong mobile sa I-track ang Order para makita ang status, LBC tracking, at balanse.",
    tip: "May mga 1-tap Messenger at SMS button din kung kailangan mong magtanong sa seller.",
    Icon: ClipboardCheck,
  },
];

function markTourSeen(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function OnboardingTour({
  open,
  onClose,
  autoOpenOnFirstVisit = true,
}: OnboardingTourProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (open === true) {
      setStepIndex(0);
      setIsOpen(true);
      return;
    }
    if (open === false) {
      setIsOpen(false);
      return;
    }

    if (!autoOpenOnFirstVisit || typeof window === "undefined") {
      return;
    }
    try {
      const seen = window.localStorage.getItem(TOUR_STORAGE_KEY);
      if (seen !== "1") {
        setStepIndex(0);
        setIsOpen(true);
      }
    } catch {
      // Ignore storage access errors.
    }
  }, [open, autoOpenOnFirstVisit]);

  const handleClose = useCallback(() => {
    markTourSeen();
    setIsOpen(false);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) {
    return null;
  }

  const currentStep = TOUR_STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const StepIcon = currentStep.Icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-tour-title"
        className="w-full max-w-xl rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-lg bg-[var(--color-primary)] px-3 py-1 text-sm font-bold text-[var(--color-on-primary)]">
              Gabay sa Pag-order
            </span>
            <span className="text-base font-semibold text-[var(--color-muted-foreground)] tabular-nums">
              Hakbang {stepIndex + 1} ng {TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Isara ang gabay"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-semibold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
          >
            <X className="h-5 w-5" aria-hidden={true} />
            <span>Isara</span>
          </button>
        </div>

        <div className="px-5 pt-5 sm:px-6">
          <div className="grid grid-cols-4 gap-2" aria-hidden="true">
            {TOUR_STEPS.map((step, idx) => (
              <div
                key={step.title}
                className={`h-2.5 rounded-full transition-colors ${
                  idx <= stepIndex
                    ? "bg-[var(--color-accent)]"
                    : "bg-[#E7E5E4]"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="space-y-4 px-5 py-6 sm:px-6">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-accent)]">
              <StepIcon className="h-7 w-7" aria-hidden={true} />
            </div>
            <div>
              <h2
                id="onboarding-tour-title"
                className="text-xl font-bold leading-snug text-[var(--color-foreground)] sm:text-2xl"
              >
                {currentStep.title}
              </h2>
            </div>
          </div>

          <p className="text-[17px] leading-relaxed text-[var(--color-foreground)]">
            {currentStep.description}
          </p>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
            <p className="text-base font-semibold text-[var(--color-muted-foreground)]">
              Tip: {currentStep.tip}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
          >
            Laktawan
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              disabled={isFirstStep}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-semibold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden={true} />
              <span>Bumalik</span>
            </button>

            {isLastStep ? (
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)]"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden={true} />
                <span>Simulan na!</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((prev) =>
                    Math.min(TOUR_STEPS.length - 1, prev + 1)
                  )
                }
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
              >
                <span>Susunod</span>
                <ArrowRight className="h-5 w-5" aria-hidden={true} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
