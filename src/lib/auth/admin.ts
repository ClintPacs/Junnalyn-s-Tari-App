import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AdminAuthResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; status: 401 | 403; error: string };

export const DEFAULT_ADMIN_REDIRECT = "/admin/orders";

export function hasSupabaseAuthEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

/**
 * Verifies an already-retrieved Supabase Auth user against the configured owner email.
 * When allowedEmail is empty/unset, any authenticated Supabase user passes.
 */
export function verifyAdminUser(
  user: { id: string; email?: string | null } | null,
  allowedEmail?: string
): AdminAuthResult {
  if (!user || !user.id) {
    return {
      ok: false,
      status: 401,
      error: "Kailangan mag-login bilang Admin.",
    };
  }

  const normalizedAllowed = (allowedEmail ?? "").trim().toLowerCase();
  const cleanEmail = (user.email ?? "").trim();

  if (
    normalizedAllowed.length > 0 &&
    cleanEmail.toLowerCase() !== normalizedAllowed
  ) {
    return {
      ok: false,
      status: 403,
      error: "Walang pahintulot ang account na ito sa Admin.",
    };
  }

  return {
    ok: true,
    userId: user.id,
    email: cleanEmail,
  };
}

/**
 * Restricts post-login redirects to safe internal /admin/* routes (excluding /admin/login).
 */
export function sanitizeAdminNextPath(nextPath: unknown): string {
  if (typeof nextPath !== "string" || !nextPath) {
    return DEFAULT_ADMIN_REDIRECT;
  }

  const trimmed = nextPath.trim();
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith("/admin") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return DEFAULT_ADMIN_REDIRECT;
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return DEFAULT_ADMIN_REDIRECT;
    }

    const pathname = parsed.pathname;
    if (pathname !== "/admin" && !pathname.startsWith("/admin/")) {
      return DEFAULT_ADMIN_REDIRECT;
    }

    if (
      pathname === "/admin" ||
      pathname === "/admin/login" ||
      pathname.startsWith("/admin/login/")
    ) {
      return DEFAULT_ADMIN_REDIRECT;
    }

    return `${pathname}${parsed.search}`;
  } catch {
    return DEFAULT_ADMIN_REDIRECT;
  }
}

/**
 * Verifies the live authenticated Supabase user on the server via auth.getUser()
 * (never trusting unverified session cookies alone) and checks ADMIN_EMAIL.
 */
export async function requireAdminSession(): Promise<AdminAuthResult> {
  if (!hasSupabaseAuthEnv()) {
    return {
      ok: false,
      status: 401,
      error: "Hindi pa naka-configure ang Supabase Auth sa server.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.getUser();

    if (error) {
      return {
        ok: false,
        status: 401,
        error: "Kailangan mag-login bilang Admin.",
      };
    }

    return verifyAdminUser(data.user, process.env.ADMIN_EMAIL);
  } catch {
    return {
      ok: false,
      status: 401,
      error: "Kailangan mag-login bilang Admin.",
    };
  }
}
