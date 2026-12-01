import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONSENT_KEY,
  CONVERSION_LABELS,
  initGoogleAds,
  setConsent,
  storedConsent,
  trackConversion,
} from "./googleAds";

const lastCall = () => calls()[calls().length - 1];
const calls = () =>(window.dataLayer ?? []).map((args) => Array.from(args as ArrayLike<unknown>));
const tagScripts = () => document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]');

const reset = () => {
  delete window.gtag;
  delete window.dataLayer;
  tagScripts().forEach((s) => s.remove());
  window.localStorage.clear();
};

describe("Google Ads tag", () => {
  beforeEach(reset);
  afterEach(() => {
    vi.unstubAllEnvs();
    reset();
  });

  it("loads nothing without VITE_GOOGLE_ADS_ID", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "");
    initGoogleAds();
    expect(window.gtag).toBeUndefined();
    expect(tagScripts()).toHaveLength(0);
  });

  it("ignores a value that isn't a Google Ads id", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "G-ABC123");
    initGoogleAds();
    expect(window.gtag).toBeUndefined();
  });

  it("starts with advertising cookies off, then loads the tag", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-123");
    initGoogleAds();
    const [first] = calls();
    expect(first[0]).toBe("consent");
    expect(first[1]).toBe("default");
    expect(first[2]).toMatchObject({
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    });
    expect(calls()).toContainEqual(["config", "AW-123"]);
    expect(tagScripts()).toHaveLength(1);
    expect(tagScripts()[0].getAttribute("src")).toContain("id=AW-123");
  });

  it("applies a choice saved on an earlier visit", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-123");
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ choice: "granted", at: "2026-12-01" }));
    initGoogleAds();
    expect(calls()).toContainEqual(["consent", "update", expect.objectContaining({ ad_storage: "granted" })]);
  });

  it("saves the visitor's choice and tells Google", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-123");
    initGoogleAds();
    setConsent("denied");
    expect(storedConsent()).toBe("denied");
    expect(lastCall()).toEqual(["consent", "update", expect.objectContaining({ ad_storage: "denied" })]);
  });

  it("treats a damaged saved choice as no choice", () => {
    window.localStorage.setItem(CONSENT_KEY, "{oops");
    expect(storedConsent()).toBeNull();
  });

  it("sends a conversion to its label", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-123");
    initGoogleAds();
    trackConversion("checkPrice");
    const label = CONVERSION_LABELS.checkPrice;
    const last = lastCall();
    if (label) {
      expect(last).toEqual(["event", "conversion", { send_to: `AW-123/${label}`, transport_type: "beacon" }]);
    } else {
      // No label yet: nothing is sent
      expect(last?.[0]).not.toBe("event");
    }
  });

  it("sends no conversion when Google Ads is off", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "");
    const gtag = vi.fn();
    window.gtag = gtag;
    trackConversion("signUp");
    expect(gtag).not.toHaveBeenCalled();
  });
});
