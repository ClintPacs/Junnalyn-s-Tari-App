import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  hasSupabaseAuthEnv,
  requireAdminSession,
  sanitizeAdminNextPath,
} from "@/lib/auth/admin";
import { AdminLoginForm } from "./AdminLoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Login",
};

function pickFirstParam(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string | string[];
    error?: string | string[];
  }>;
}) {
  const resolvedParams = await searchParams;
  const nextParam = pickFirstParam(resolvedParams.next);
  const errorParam = pickFirstParam(resolvedParams.error);
  const nextPath = sanitizeAdminNextPath(nextParam);
  const session = await requireAdminSession();

  if (session.ok) {
    redirect(nextPath);
  }

  const initialError = errorParam === "forbidden" ? "forbidden" : null;
  const errorSyncKey =
    initialError === "forbidden" ? crypto.randomUUID() : undefined;
  const supabaseConfigured = hasSupabaseAuthEnv();

  return (
    <AdminLoginForm
      nextPath={nextPath}
      initialError={initialError}
      errorSyncKey={errorSyncKey}
      supabaseConfigured={supabaseConfigured}
    />
  );
}
