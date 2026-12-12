"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORBIDDEN_ERROR_MESSAGE =
  "Walang pahintulot ang account na ito sa Admin. Gamitin ang tamang email ng may-ari.";

function mapSupabaseLoginError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "Mali ang email o password. Pakisubukan muli.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Hindi pa kumpirmado ang email ng Admin sa Supabase.";
  }
  if (normalized.includes("too many requests") || normalized.includes("rate")) {
    return "Masyadong maraming pagsubok. Maghintay sandali bago subukan muli.";
  }
  return "Hindi makapag-login ngayon. Pakisubukan muli.";
}

function resolveSafeClientRedirect(nextPath: string): string {
  const trimmed = nextPath.trim();
  if (
    trimmed.startsWith("/admin/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\") &&
    !trimmed.startsWith("/admin/login")
  ) {
    return trimmed;
  }
  return "/admin/orders";
}

export function AdminLoginForm({
  nextPath,
  initialError,
  errorSyncKey,
  supabaseConfigured,
}: {
  nextPath: string;
  initialError?: string | null;
  errorSyncKey?: string;
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(() =>
    initialError === "forbidden" ? FORBIDDEN_ERROR_MESSAGE : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialError === "forbidden") {
      setFormError(FORBIDDEN_ERROR_MESSAGE);
      setIsSubmitting(false);
    } else {
      setFormError((prev) => (prev === FORBIDDEN_ERROR_MESSAGE ? null : prev));
    }
  }, [initialError, errorSyncKey]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError(null);
    setPasswordError(null);
    setFormError(null);

    const trimmedEmail = email.trim();
    let hasInvalidField = false;

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError("Pakilagay ang wastong email address ng Admin.");
      hasInvalidField = true;
    }

    if (password.length === 0) {
      setPasswordError("Pakilagay ang iyong password.");
      hasInvalidField = true;
    }

    if (hasInvalidField) {
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setFormError(mapSupabaseLoginError(error.message));
        return;
      }

      const target = resolveSafeClientRedirect(nextPath);
      router.replace(target);
      router.refresh();
    } catch {
      setFormError(
        "Hindi pa handa ang Supabase Auth sa environment na ito. Suriin ang iyong .env.local settings."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-6">
      <section className="space-y-6 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-6 sm:p-8">
        <div className="flex items-start gap-4 border-b border-[var(--color-border)] pb-5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-primary)] text-[#FDE68A]"
            aria-hidden="true"
          >
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--color-foreground)]">
              Admin Login
            </h1>
            <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
              Pribadong pahina para sa may-ari ng Gaff &amp; Garol Store.
            </p>
          </div>
        </div>

        {!supabaseConfigured ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-[var(--color-warning)] bg-[#FFFBEB] p-4 text-[#78350F]"
          >
            <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
            <div className="space-y-1 text-base">
              <p className="font-bold">Hindi pa naka-setup ang Supabase Auth</p>
              <p className="text-sm leading-relaxed">
                Ilagay muna ang <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, at{" "}
                <code>ADMIN_EMAIL</code> sa iyong <code>.env.local</code> file
                bago mag-login bilang Admin.
              </p>
            </div>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-4 text-[#991B1B]"
          >
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden={true}
            />
            <p className="text-base font-semibold">{formError}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-base font-bold text-[var(--color-foreground)]"
            >
              Email ng Admin{" "}
              <span className="text-[var(--color-destructive)]">*</span>
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailError(null);
                setFormError(null);
              }}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "admin-email-error" : undefined}
              placeholder="owner@example.com"
              className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
            />
            {emailError ? (
              <p
                id="admin-email-error"
                role="alert"
                className="flex items-center gap-2 text-base font-semibold text-[var(--color-destructive)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{emailError}</span>
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-base font-bold text-[var(--color-foreground)]"
            >
              Password{" "}
              <span className="text-[var(--color-destructive)]">*</span>
            </label>
            <div className="flex items-center gap-3">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setPasswordError(null);
                  setFormError(null);
                }}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={
                  passwordError ? "admin-password-error" : undefined
                }
                placeholder="Ilagay ang iyong password"
                className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={
                  showPassword ? "Itago ang password" : "Ipakita ang password"
                }
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-sm font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-4 w-4" aria-hidden={true} />
                    <span>Itago</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" aria-hidden={true} />
                    <span>Ipakita</span>
                  </>
                )}
              </button>
            </div>
            {passwordError ? (
              <p
                id="admin-password-error"
                role="alert"
                className="flex items-center gap-2 text-base font-semibold text-[var(--color-destructive)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{passwordError}</span>
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-5 w-5 shrink-0" aria-hidden={true} />
            <span>
              {isSubmitting ? "Nagla-login..." : "Mag-login sa Admin"}
            </span>
          </button>
        </form>

        <div className="border-t border-[var(--color-border)] pt-4">
          <Link
            href="/"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden={true} />
            <span>Bumalik sa Tindahan</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
