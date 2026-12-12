import React from "react";
import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdminSession } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin — Gaff & Garol Store",
    template: "%s | Admin — Gaff & Garol Store",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminSession();

  if (!session.ok) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-background)] px-4 py-8 text-[var(--color-foreground)] sm:px-6">
        {children}
      </div>
    );
  }

  return <AdminNav adminEmail={session.email}>{children}</AdminNav>;
}
