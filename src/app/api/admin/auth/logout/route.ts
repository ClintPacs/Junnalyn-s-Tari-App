import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hasSupabaseAuthEnv } from "@/lib/auth/admin";

export async function POST(request: Request) {
  const redirectResponse = NextResponse.redirect(
    new URL("/admin/login", request.url),
    { status: 303 }
  );

  if (!hasSupabaseAuthEnv()) {
    return redirectResponse;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options: CookieOptions;
          }>
        ) {
          for (const { name, value, options } of cookiesToSet) {
            try {
              cookieStore.set(name, value, options);
            } catch {
              // Ignore if cookie store cannot be mutated directly in test contexts.
            }
            redirectResponse.cookies.set(name, value, options);
          }
        },
      },
    });

    await supabase.auth.signOut();
  } catch (error) {
    console.error("Admin signOut error:", error);
  }

  return redirectResponse;
}
