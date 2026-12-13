import React from "react";
import { NextRequest } from "next/server";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGetUserServer = vi.fn();
const mockGetUserMiddleware = vi.fn();
const mockSignOut = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockRouterReplace = vi.fn();
const mockRouterRefresh = vi.fn();
const mockCookiesGetAll = vi.fn(() => []);
const mockCookiesSet = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/orders",
  useRouter: () => ({
    replace: mockRouterReplace,
    refresh: mockRouterRefresh,
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    getAll: mockCookiesGetAll,
    set: mockCookiesSet,
  })),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUserServer,
    },
  })),
}));

vi.mock("@/lib/supabase/client", () => ({
  createBrowserSupabaseClient: vi.fn(() => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
    },
  })),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUserMiddleware,
      signOut: mockSignOut,
    },
  })),
}));

import {
  requireAdminSession,
  sanitizeAdminNextPath,
  verifyAdminUser,
} from "@/lib/auth/admin";
import { middleware } from "@/middleware";
import { POST as logoutPost } from "@/app/api/admin/auth/logout/route";
import AdminLayout from "@/app/admin/layout";
import AdminIndexPage from "@/app/admin/page";
import AdminLoginPage from "@/app/admin/login/page";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminLoginForm } from "@/app/admin/login/AdminLoginForm";

const ORIGINAL_ENV = { ...process.env };

describe("verifyAdminUser (admin auth guard)", () => {
  it("returns 401 when user is null", () => {
    const result = verifyAdminUser(null, "owner@shop.ph");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(401);
      expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("returns 403 when user email does not match allowedEmail", () => {
    const result = verifyAdminUser(
      { id: "u1", email: "intruder@example.com" },
      "owner@shop.ph"
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
      expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("returns 403 when user email is null and allowedEmail is configured", () => {
    const result = verifyAdminUser({ id: "u1", email: null }, "owner@shop.ph");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
    }
  });

  it("returns ok true with case-insensitive email match", () => {
    const result = verifyAdminUser(
      { id: "u2", email: "OWNER@shop.ph" },
      "owner@shop.ph"
    );
    expect(result).toEqual({
      ok: true,
      userId: "u2",
      email: "OWNER@shop.ph",
    });
  });

  it("trims surrounding whitespace on both user email and allowedEmail", () => {
    const result = verifyAdminUser(
      { id: "u2", email: "  Owner@Shop.PH  " },
      "  owner@shop.ph "
    );
    expect(result).toEqual({
      ok: true,
      userId: "u2",
      email: "Owner@Shop.PH",
    });
  });

  it("allows any authenticated user when allowedEmail is empty or unset", () => {
    expect(
      verifyAdminUser({ id: "u3", email: "anyone@example.com" }, "")
    ).toEqual({
      ok: true,
      userId: "u3",
      email: "anyone@example.com",
    });
    expect(
      verifyAdminUser({ id: "u4", email: "anyone@example.com" }, "   ")
    ).toEqual({
      ok: true,
      userId: "u4",
      email: "anyone@example.com",
    });
    expect(verifyAdminUser({ id: "u5", email: "anyone@example.com" })).toEqual({
      ok: true,
      userId: "u5",
      email: "anyone@example.com",
    });
  });
});

describe("sanitizeAdminNextPath (open redirect protection)", () => {
  it("preserves safe internal /admin paths and query params", () => {
    expect(sanitizeAdminNextPath("/admin/orders")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("/admin/products?filter=sold_out")).toBe(
      "/admin/products?filter=sold_out"
    );
    expect(sanitizeAdminNextPath("/admin/orders/ord-123")).toBe(
      "/admin/orders/ord-123"
    );
  });

  it("rejects external, protocol-relative, non-admin, and login paths", () => {
    expect(sanitizeAdminNextPath("https://evil.com/admin")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("//evil.com/admin/orders")).toBe(
      "/admin/orders"
    );
    expect(sanitizeAdminNextPath("/\\evil.com")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("/admin-fake")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("/checkout")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("/admin/login")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("/admin")).toBe("/admin/orders");
    expect(sanitizeAdminNextPath(null)).toBe("/admin/orders");
    expect(sanitizeAdminNextPath("")).toBe("/admin/orders");
    expect(
      sanitizeAdminNextPath(["/admin/orders", "/admin/products"] as unknown as string)
    ).toBe("/admin/orders");
    expect(sanitizeAdminNextPath(123 as unknown as string)).toBe(
      "/admin/orders"
    );
  });
});

describe("requireAdminSession", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    mockGetUserServer.mockReset();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("fails closed with 401 when Supabase env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const result = await requireAdminSession();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(401);
    }
    expect(mockGetUserServer).not.toHaveBeenCalled();
  });

  it("verifies live user via auth.getUser() and checks ADMIN_EMAIL", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.ADMIN_EMAIL = "owner@shop.ph";

    mockGetUserServer.mockResolvedValueOnce({
      data: { user: { id: "u1", email: "intruder@example.com" } },
      error: null,
    });
    const forbidden = await requireAdminSession();
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) {
      expect(forbidden.status).toBe(403);
    }

    mockGetUserServer.mockResolvedValueOnce({
      data: { user: { id: "u2", email: "OWNER@shop.ph" } },
      error: null,
    });
    const allowed = await requireAdminSession();
    expect(allowed).toEqual({
      ok: true,
      userId: "u2",
      email: "OWNER@shop.ph",
    });
  });
});

describe("Admin middleware & logout route", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    mockGetUserMiddleware.mockReset();
    mockSignOut.mockReset();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("redirects /admin/orders to /admin/login cleanly when Supabase env vars are missing without looping on /admin/login", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const protectedReq = new NextRequest("http://localhost:3000/admin/orders");
    const protectedRes = await middleware(protectedReq);
    expect(protectedRes.status).toBe(307);
    expect(protectedRes.headers.get("location")).toBe(
      "http://localhost:3000/admin/login"
    );

    const loginReq = new NextRequest("http://localhost:3000/admin/login");
    const loginRes = await middleware(loginReq);
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("location")).toBeNull();
  });

  it("redirects unauthenticated users from /admin/products?filter=sold_out to /admin/login with safe next param", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.ADMIN_EMAIL = "owner@shop.ph";

    mockGetUserMiddleware.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const req = new NextRequest(
      "http://localhost:3000/admin/products?filter=sold_out"
    );
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/admin/login?next=%2Fadmin%2Fproducts%3Ffilter%3Dsold_out"
    );

    const loginReq = new NextRequest("http://localhost:3000/admin/login");
    const loginRes = await middleware(loginReq);
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("location")).toBeNull();
  });

  it("allows authorized admin onto /admin/orders and redirects away from /admin/login", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.ADMIN_EMAIL = "owner@shop.ph";

    mockGetUserMiddleware.mockResolvedValue({
      data: { user: { id: "u2", email: "OWNER@shop.ph" } },
      error: null,
    });

    const ordersRes = await middleware(
      new NextRequest("http://localhost:3000/admin/orders")
    );
    expect(ordersRes.status).toBe(200);
    expect(ordersRes.headers.get("location")).toBeNull();

    const loginRes = await middleware(
      new NextRequest("http://localhost:3000/admin/login?next=%2Fadmin%2Fsettings")
    );
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get("location")).toBe(
      "http://localhost:3000/admin/settings"
    );
  });

  it("redirects wrong-email user (403) from /admin/orders to /admin/login?error=forbidden without looping", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.ADMIN_EMAIL = "owner@shop.ph";

    mockGetUserMiddleware.mockResolvedValue({
      data: { user: { id: "u9", email: "wrong@example.com" } },
      error: null,
    });

    const ordersRes = await middleware(
      new NextRequest("http://localhost:3000/admin/orders")
    );
    expect(ordersRes.status).toBe(307);
    expect(ordersRes.headers.get("location")).toBe(
      "http://localhost:3000/admin/login?error=forbidden"
    );

    const loginRes = await middleware(
      new NextRequest("http://localhost:3000/admin/login?error=forbidden")
    );
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("location")).toBeNull();
  });

  it("logs out via POST /api/admin/auth/logout and redirects 303 to /admin/login", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    mockSignOut.mockResolvedValue({ error: null });

    const req = new Request("http://localhost:3000/api/admin/auth/logout", {
      method: "POST",
    });
    const res = await logoutPost(req);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/admin/login"
    );
  });
});

describe("AdminLayout isolation, AdminNav, and AdminLoginForm UI", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    mockGetUserServer.mockReset();
    mockSignInWithPassword.mockReset();
    mockRouterReplace.mockReset();
    mockRouterRefresh.mockReset();
  });

  afterEach(() => {
    cleanup();
    process.env = { ...ORIGINAL_ENV };
  });

  it("renders unauthenticated AdminLayout children cleanly WITHOUT AdminNav sidebar", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const layoutElement = await AdminLayout({
      children: React.createElement("div", null, "Login Card Content"),
    });
    render(layoutElement);

    expect(screen.getByText("Login Card Content")).toBeTruthy();
    expect(screen.queryByText("Mga Order")).toBeNull();
    expect(screen.queryByText("Mag-logout")).toBeNull();
  });

  it("renders authenticated AdminLayout with persistent Sidebar, mobile Menu drawer, bottom bar, and Tagalog nav items", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.ADMIN_EMAIL = "owner@shop.ph";
    mockGetUserServer.mockResolvedValue({
      data: { user: { id: "u2", email: "owner@shop.ph" } },
      error: null,
    });

    const layoutElement = await AdminLayout({
      children: React.createElement("div", null, "Orders Queue Body"),
    });
    render(layoutElement);

    expect(screen.getByText("Orders Queue Body")).toBeTruthy();
    expect(screen.getByText("owner@shop.ph")).toBeTruthy();
    expect(screen.queryAllByText(/Admin Pandayan/i)).toHaveLength(0);
    expect(screen.getAllByText(/Mollaneda Tari/i).length).toBeGreaterThanOrEqual(
      1
    );

    const sidebar = screen.getByRole("complementary", {
      name: "Sidebar ng Admin",
    });
    const sidebarLogo = sidebar.querySelector(
      'img[src="/images/mollaneda-tari-logo.jpg"]'
    );
    expect(sidebarLogo).toBeTruthy();
    expect(within(sidebar).getByRole("link", { name: /Mga Order/i }).getAttribute("href")).toBe("/admin/orders");
    expect(within(sidebar).getByRole("link", { name: /Mga Produkto/i }).getAttribute("href")).toBe("/admin/products");
    expect(within(sidebar).getByRole("link", { name: /Custom Tari/i }).getAttribute("href")).toBe("/admin/custom-tari");
    expect(within(sidebar).getByRole("link", { name: /Settings/i }).getAttribute("href")).toBe("/admin/settings");
    expect(within(sidebar).getByRole("link", { name: /Tingnan ang Tindahan/i }).getAttribute("href")).toBe("/");

    const logoutButton = within(sidebar).getByRole("button", {
      name: /Mag-logout/i,
    });
    const logoutForm = logoutButton.closest("form");
    expect(logoutForm?.getAttribute("action")).toBe("/api/admin/auth/logout");
    expect(logoutForm?.getAttribute("method")?.toUpperCase()).toBe("POST");

    const bottomBar = screen.getByRole("navigation", {
      name: "Mabilisang Menu ng Admin",
    });
    expect(within(bottomBar).getAllByRole("link")).toHaveLength(4);

    // Open mobile drawer via Menu button
    const menuButton = screen.getByRole("button", { name: /Menu/i });
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    const drawer = screen.getByRole("dialog", { name: "Menu ng Admin" });
    expect(within(drawer).getByRole("button", { name: /Mag-logout/i })).toBeTruthy();
  });

  it("renders AdminLoginForm with labeled Email/Password fields, no signup link, setup banner when unconfigured, and signInWithPassword submit", async () => {
    render(
      React.createElement(AdminLoginForm, {
        nextPath: "/admin/products",
        initialError: "forbidden",
        supabaseConfigured: false,
      })
    );

    expect(
      screen.getByText(/Hindi pa naka-setup ang Supabase Auth/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/Walang pahintulot ang account na ito sa Admin/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Gaff & Garol Store/i)).toBeNull();
    expect(screen.getByText(/Mollaneda Tari/i)).toBeTruthy();
    const loginLogo = document.querySelector(
      'img[src="/images/mollaneda-tari-logo.jpg"]'
    );
    expect(loginLogo).toBeTruthy();
    expect(screen.queryByText(/Sign up|Mag-register|Gumawa ng Account/i)).toBeNull();

    const emailInput = screen.getByLabelText(/Email ng Admin/i);
    const passwordInput = screen.getByLabelText(/^Password/i);
    const togglePasswordBtn = screen.getByRole("button", {
      name: /Ipakita ang password/i,
    });
    expect(emailInput).toBeTruthy();
    expect(passwordInput).toBeTruthy();
    expect(togglePasswordBtn.getAttribute("aria-pressed")).toBe("false");
    expect(
      Boolean(
        passwordInput.compareDocumentPosition(togglePasswordBtn) &
          Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u2", email: "owner@shop.ph" } },
      error: null,
    });

    fireEvent.change(emailInput, { target: { value: "owner@shop.ph" } });
    fireEvent.change(passwordInput, { target: { value: "secret-pass" } });
    fireEvent.click(screen.getByRole("button", { name: /Mag-login sa Admin/i }));

    await waitFor(() => {
      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: "owner@shop.ph",
        password: "secret-pass",
      });
    });

    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith("/admin/products");
    });
  });

  it("exports AdminNav directly for client navigation", () => {
    render(
      React.createElement(AdminNav, {
        adminEmail: "owner@shop.ph",
        children: React.createElement("p", null, "Inside Shell"),
      })
    );
    expect(screen.getByText("Inside Shell")).toBeTruthy();
  });

  it("shows Tagalog validation and invalid credentials messages on AdminLoginForm", async () => {
    render(
      React.createElement(AdminLoginForm, {
        nextPath: "/admin/orders",
        supabaseConfigured: true,
      })
    );

    fireEvent.click(screen.getByRole("button", { name: /Mag-login sa Admin/i }));
    expect(
      screen.getByText(/Pakilagay ang wastong email address ng Admin/i)
    ).toBeTruthy();
    expect(screen.getByText(/Pakilagay ang iyong password/i)).toBeTruthy();
    expect(mockSignInWithPassword).not.toHaveBeenCalled();

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });

    fireEvent.change(screen.getByLabelText(/Email ng Admin/i), {
      target: { value: "owner@shop.ph" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: "wrong-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Mag-login sa Admin/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Mali ang email o password\. Pakisubukan muli\./i)
      ).toBeTruthy();
    });
  });

  it("redirects /admin root to /admin/orders and redirects authenticated /admin/login away", async () => {
    expect(() => AdminIndexPage()).toThrow("NEXT_REDIRECT:/admin/orders");

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.ADMIN_EMAIL = "owner@shop.ph";
    mockGetUserServer.mockResolvedValueOnce({
      data: { user: { id: "u2", email: "owner@shop.ph" } },
      error: null,
    });

    await expect(
      AdminLoginPage({
        searchParams: Promise.resolve({ next: "/admin/settings" }),
      })
    ).rejects.toThrow("NEXT_REDIRECT:/admin/settings");
  });

  it("handles repeated ?next= and ?error= array searchParams on AdminLoginPage without crashing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const element = await AdminLoginPage({
      searchParams: Promise.resolve({
        next: ["/admin/products", "/admin/orders"],
        error: ["forbidden"],
      } as unknown as { next?: string; error?: string }),
    });
    render(element);

    expect(
      screen.getByText(/Walang pahintulot ang account na ito sa Admin/i)
    ).toBeTruthy();

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u2", email: "owner@shop.ph" } },
      error: null,
    });

    fireEvent.change(screen.getByLabelText(/Email ng Admin/i), {
      target: { value: "owner@shop.ph" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: "secret-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Mag-login sa Admin/i }));

    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith("/admin/products");
    });
  });

  it("updates AdminLoginForm to show forbidden alert when initialError becomes forbidden after prior submit", async () => {
    const { rerender } = render(
      React.createElement(AdminLoginForm, {
        nextPath: "/admin/orders",
        supabaseConfigured: true,
      })
    );

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u9", email: "intruder@example.com" } },
      error: null,
    });

    fireEvent.change(screen.getByLabelText(/Email ng Admin/i), {
      target: { value: "intruder@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: "valid-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Mag-login sa Admin/i }));

    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith("/admin/orders");
    });

    expect(
      screen.queryByText(/Walang pahintulot ang account na ito sa Admin/i)
    ).toBeNull();

    rerender(
      React.createElement(AdminLoginForm, {
        nextPath: "/admin/orders",
        initialError: "forbidden",
        supabaseConfigured: true,
      })
    );

    expect(
      screen.getByText(/Walang pahintulot ang account na ito sa Admin/i)
    ).toBeTruthy();
  });
});
