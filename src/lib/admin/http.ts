import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

/**
 * Invokes Next.js revalidatePath safely so direct unit tests running outside
 * a live Next.js request context do not throw static-generation store errors.
 */
export function safeRevalidatePath(
  path: string,
  type?: "layout" | "page"
): void {
  try {
    revalidatePath(path, type);
  } catch {
    // Ignore when executed in isolated unit tests outside Next runtime
  }
}

export function missingAdminEnvResponse() {
  return NextResponse.json(
    { error: "Hindi pa naka-configure ang Supabase service role sa server." },
    { status: 503 }
  );
}
