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

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const resolvedParams = await searchParams;
  const nextPath = sanitizeAdminNextPath(resolvedParams.next);
  const session = await requireAdminSession();

  if (session.ok) {
    redirect(nextPath);
  }

  const initialError =
    resolvedParams.error === "forbidden" ? "forbidden" : null;
  const supabaseConfigured = hasSupabaseAuthEnv();

  return (
    <AdminLoginForm
      nextPath={nextPath}
      initialError={initialError}
      supabaseConfigured={supabaseConfigured}
    />
  );
}
