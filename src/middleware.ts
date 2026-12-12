import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_ADMIN_REDIRECT,
  hasSupabaseAuthEnv,
  sanitizeAdminNextPath,
  verifyAdminUser,
} from "@/lib/auth/admin";

function isAdminLoginPath(pathname: string): boolean {
  return pathname === "/admin/login" || pathname.startsWith("/admin/login/");
}

function copyCookies(source: NextResponse, target: NextResponse): void {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
}

function buildLoginRedirectUrl(
  request: NextRequest,
  forbidden = false
): URL {
  const loginUrl = new URL("/admin/login", request.url);
  const intended = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const safeNext = sanitizeAdminNextPath(intended);

  if (safeNext !== DEFAULT_ADMIN_REDIRECT) {
    loginUrl.searchParams.set("next", safeNext);
  }

  if (forbidden) {
    loginUrl.searchParams.set("error", "forbidden");
  }

  return loginUrl;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const loginRoute = isAdminLoginPath(pathname);

  if (!hasSupabaseAuthEnv()) {
    if (loginRoute) {
      return NextResponse.next();
    }
    return NextResponse.redirect(buildLoginRedirectUrl(request));
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const buildNextResponse = () =>
    NextResponse.next({
      request: {
        headers: new Headers(request.headers),
      },
    });

  let response = buildNextResponse();

  try {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options: CookieOptions;
          }>
        ) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = buildNextResponse();
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const authCheck = verifyAdminUser(user, process.env.ADMIN_EMAIL);

    if (loginRoute) {
      if (authCheck.ok) {
        const target = sanitizeAdminNextPath(
          request.nextUrl.searchParams.get("next")
        );
        const redirectResponse = NextResponse.redirect(
          new URL(target, request.url)
        );
        copyCookies(response, redirectResponse);
        return redirectResponse;
      }
      return response;
    }

    if (!authCheck.ok) {
      const redirectResponse = NextResponse.redirect(
        buildLoginRedirectUrl(request, authCheck.status === 403)
      );
      copyCookies(response, redirectResponse);
      return redirectResponse;
    }

    return response;
  } catch {
    if (loginRoute) {
      return response;
    }
    return NextResponse.redirect(buildLoginRedirectUrl(request));
  }
}

export const config = {
  matcher: ["/admin/:path*"],
};
