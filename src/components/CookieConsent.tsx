import { useEffect, useState } from "react";
import {
  OPEN_COOKIE_SETTINGS,
  googleAdsEnabled,
  setConsent,
  storedConsent,
  type ConsentChoice,
} from "../analytics/googleAds";

/**
 * Cookie banner for Google Ads cookies. Shown until the visitor chooses, and again from the
 * footer's "Cookie settings". Accept and Reject look the same (UK/EU rules: refusing must be as
 * easy as accepting). Not shown when Google Ads is off, since the site then sets no such cookies.
 */
export function CookieConsent() {
  const enabled = googleAdsEnabled();
  const [open, setOpen] = useState(() => enabled && storedConsent() === null);

  useEffect(() => {
    if (!enabled) return;
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, reopen);
  }, [enabled]);

  if (!open) return null;

  const choose = (choice: ConsentChoice) => {
    setConsent(choice);
    setOpen(false);
  };

  const button =
    "flex-1 sm:flex-none min-w-[120px] rounded-full border-2 border-[#023E8A] px-5 py-2.5 text-sm font-semibold text-[#023E8A] bg-white hover:bg-[#023E8A] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#023E8A]";

  return (
    <section
      role="region"
      aria-label="Cookie choices"
      className="fixed inset-x-0 bottom-0 z-[2147483100] p-4 sm:p-6 pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-[880px] rounded-2xl bg-white p-5 shadow-[0_12px_40px_rgba(10,30,70,0.22)] sm:flex sm:items-center sm:gap-6">
        <p className="text-sm leading-relaxed text-[#4E4F52]">
          We'd like to use Google advertising cookies to measure how our ads perform. They're off
          unless you accept. The site works the same either way.{" "}
          <a href="/cookie-policy" className="font-medium text-[#023E8A] underline">
            Cookie Policy
          </a>
        </p>
        <div className="mt-4 flex gap-3 sm:mt-0 sm:shrink-0">
          <button type="button" className={button} onClick={() => choose("denied")}>
            Reject
          </button>
          <button type="button" className={button} onClick={() => choose("granted")}>
            Accept
          </button>
        </div>
      </div>
    </section>
  );
}
