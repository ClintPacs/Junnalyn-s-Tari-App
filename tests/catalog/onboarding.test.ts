// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OnboardingTour,
  TOUR_STORAGE_KEY,
} from "@/components/layout/OnboardingTour";

describe("OnboardingTour first-time Tagalog tutorial", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("auto-opens on first visit at Step 1 of 4 and navigates between v2 Tagalog steps", () => {
    render(React.createElement(OnboardingTour));

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Hakbang 1 ng 4")).toBeTruthy();
    expect(screen.getByText(/Pre-Cut Blade, Garol, at Tari/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText("Hakbang 2 ng 4")).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: /Pagawa ng Tari \(Laging Finish Garol\)/i,
      })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText("Hakbang 3 ng 4")).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: /LBC COD, LBC Cash on Pickup, o QR/i,
      })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText("Hakbang 4 ng 4")).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: /I-save ang Resibo at I-track ang Order/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/I-save ang Resibo bilang Larawan/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Bumalik/i }));
    expect(screen.getByText("Hakbang 3 ng 4")).toBeTruthy();
  });

  it("closes on Laktawan and persists gg_store_tour_seen_v1 so next mount stays closed", () => {
    const { unmount } = render(React.createElement(OnboardingTour));
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Laktawan/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.localStorage.getItem(TOUR_STORAGE_KEY)).toBe("1");

    unmount();
    render(React.createElement(OnboardingTour));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on final step Simulan na! and supports controlled reopen via open prop", () => {
    const { unmount } = render(React.createElement(OnboardingTour));

    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText("Hakbang 4 ng 4")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Simulan na!/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.localStorage.getItem(TOUR_STORAGE_KEY)).toBe("1");

    unmount();

    const handleClose = vi.fn();
    render(
      React.createElement(OnboardingTour, {
        open: true,
        onClose: handleClose,
      })
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Hakbang 1 ng 4")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Laktawan/i }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
