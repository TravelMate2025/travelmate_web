import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CookieConsent } from "./CookieConsent";
import { CONSENT_KEY, openCookieSettings, storedConsent } from "../analytics/googleAds";

const banner = () => screen.queryByRole("region", { name: "Cookie choices" });

describe("cookie banner", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-123");
    window.gtag = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    delete window.gtag;
  });

  it("asks a first-time visitor, with Accept and Reject side by side", () => {
    render(<CookieConsent />);
    expect(banner()).toBeTruthy();
    expect(screen.getByRole("button", { name: "Accept" }).className).toBe(
      screen.getByRole("button", { name: "Reject" }).className,
    );
    expect(screen.getByRole("link", { name: "Cookie Policy" }).getAttribute("href")).toBe("/cookie-policy");
  });

  it("Accept turns advertising cookies on and closes", () => {
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(storedConsent()).toBe("granted");
    expect(window.gtag).toHaveBeenCalledWith("consent", "update", expect.objectContaining({ ad_storage: "granted" }));
    expect(banner()).toBeNull();
  });

  it("Reject keeps them off and closes", () => {
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(storedConsent()).toBe("denied");
    expect(banner()).toBeNull();
  });

  it("doesn't ask again once chosen, but Cookie Settings reopens it", () => {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ choice: "denied", at: "2026-12-01" }));
    render(<CookieConsent />);
    expect(banner()).toBeNull();
    act(() => openCookieSettings());
    expect(banner()).toBeTruthy();
  });

  it("isn't shown when Google Ads is off", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "");
    render(<CookieConsent />);
    expect(banner()).toBeNull();
    act(() => openCookieSettings());
    expect(banner()).toBeNull();
  });
});
