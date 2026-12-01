/**
 * Google Ads: the Google tag, cookie consent (Google's Consent Mode v2) and conversions.
 *
 * Off unless VITE_GOOGLE_ADS_ID is set in the hosting environment (e.g. "AW-123456789"), so local
 * builds and environments without it load nothing from Google and show no cookie banner.
 *
 * Advertising cookies stay off until the visitor accepts them in the cookie banner. Until then
 * Google only gets cookieless signals (Consent Mode), which it uses to estimate conversions.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Conversion actions created in Google Ads → Goals → Conversions (the part after "AW-…/"). */
export const CONVERSION_LABELS = {
  /** An account created with email and password. */
  signUp: "qU6zCLOx9sIdEPLMiahF",
  /** A signed-in visitor leaving for the booking page ("Check price"). */
  checkPrice: "on6XCJWA-MIdEPLMiahF",
} as const;

export type Conversion = keyof typeof CONVERSION_LABELS;
export type ConsentChoice = "granted" | "denied";

export const CONSENT_KEY = "tm_cookie_consent";
export const OPEN_COOKIE_SETTINGS = "tm:open-cookie-settings";

export const googleAdsId = (): string => (import.meta.env.VITE_GOOGLE_ADS_ID ?? "").trim();
export const googleAdsEnabled = (): boolean => /^AW-\d+$/.test(googleAdsId());

export const storedConsent = (): ConsentChoice | null => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CONSENT_KEY) ?? "null");
    return saved?.choice === "granted" || saved?.choice === "denied" ? saved.choice : null;
  } catch {
    return null;
  }
};

const consentState = (choice: ConsentChoice) => ({
  ad_storage: choice,
  ad_user_data: choice,
  ad_personalization: choice,
  analytics_storage: choice,
});

const gtag = (...args: unknown[]): void => {
  window.gtag?.(...args);
};

/** Loads the Google tag (once). Call before the app renders. */
export const initGoogleAds = (): void => {
  if (!googleAdsEnabled() || window.gtag) return;
  const id = googleAdsId();
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtagShim() {
    // gtag.js reads the `arguments` object itself, not an array
    window.dataLayer!.push(arguments);
  };
  gtag("consent", "default", { ...consentState("denied"), wait_for_update: 500 });
  gtag("set", "ads_data_redaction", true);
  gtag("set", "url_passthrough", true);
  const saved = storedConsent();
  if (saved) gtag("consent", "update", consentState(saved));
  gtag("js", new Date());
  gtag("config", id);

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
};

/** Saves the visitor's choice from the cookie banner and tells Google. */
export const setConsent = (choice: ConsentChoice): void => {
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ choice, at: new Date().toISOString() }));
  } catch {
    // Private mode: the choice applies to this visit only
  }
  gtag("consent", "update", consentState(choice));
};

/** Reopens the cookie banner (footer "Cookie settings"). */
export const openCookieSettings = (): void => {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS));
};

/** Records a conversion. Does nothing when Google Ads is off or the conversion has no label yet. */
export const trackConversion = (conversion: Conversion): void => {
  const label = CONVERSION_LABELS[conversion];
  if (!googleAdsEnabled() || !label) return;
  // Beacon: "Check price" leaves the site straight away
  gtag("event", "conversion", { send_to: `${googleAdsId()}/${label}`, transport_type: "beacon" });
};
