import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  HOLIDAY_PROMO,
  rememberPromoDismissed,
  shouldShowPromo,
} from "../promo";

type Props = {
  /** "Find my hotel": take the guest to the search box. */
  onFindHotel: () => void;
  /** Wait before showing, so the page itself appears first. */
  delayMs?: number;
};

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/** The holiday offer pop-up on the hotels page (see promo.ts). */
export function HolidayPromo({ onFindHotel, delayMs = 1200 }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!shouldShowPromo()) return;
    const t = window.setTimeout(() => {
      returnFocus.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    }, delayMs);
    return () => window.clearTimeout(t);
  }, [delayMs]);

  const close = () => {
    rememberPromoDismissed();
    setOpen(false);
    returnFocus.current?.focus?.();
  };

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  if (!open) return null;

  const copy = async () => setCopied(await copyText(HOLIDAY_PROMO.code));
  const findHotel = () => {
    close();
    onFindHotel();
  };

  // On <body> (outside the page's layers, so it covers the site bar too), inside .tmh for the page's fonts and colours
  return createPortal(
    <div className="tmh tmh-promo-root">
      <div
        className="tmh-promo-backdrop"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="tmh-promo"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tmh-promo-title"
          aria-describedby="tmh-promo-desc"
        >
          <button
            type="button"
            className="tmh-promo-close"
            aria-label="Close"
            onClick={close}
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <div className="tmh-promo-art">
            <svg
              className="tmh-promo-flakes"
              aria-hidden="true"
              viewBox="0 0 280 460"
              preserveAspectRatio="xMidYMid slice"
            >
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path
                  transform="translate(46 62)"
                  d="M0 -14V14M-14 0H14M-10 -10L10 10M10 -10L-10 10"
                />
                <path
                  transform="translate(232 108)"
                  d="M0 -10V10M-10 0H10M-7 -7L7 7M7 -7L-7 7"
                />
                <path
                  transform="translate(218 380)"
                  d="M0 -16V16M-16 0H16M-11 -11L11 11M11 -11L-11 11"
                />
                <path
                  transform="translate(58 400)"
                  d="M0 -8V8M-8 0H8M-6 -6L6 6M6 -6L-6 6"
                />
                <circle cx="250" cy="240" r="3" />
                <circle cx="30" cy="250" r="3" />
                <circle cx="140" cy="40" r="2.5" />
              </g>
            </svg>
            <span className="tmh-promo-kicker">Holiday offer</span>
            <span className="tmh-promo-big" aria-hidden="true">
              {HOLIDAY_PROMO.percent}
              <span>%</span>
            </span>
            <span className="tmh-promo-off" aria-hidden="true">
              Off
            </span>
            <span className="tmh-promo-every">every hotel on TravelMate</span>
          </div>

          <div className="tmh-promo-body">
            <h2 id="tmh-promo-title" className="tmh-promo-title">
              Your holiday stay just got cheaper
            </h2>
            <p id="tmh-promo-desc" className="tmh-promo-text">
              Book any hotel this holiday season and get {HOLIDAY_PROMO.percent}
              % off at checkout with this code.
            </p>

            <div className="tmh-promo-code">
              <div>
                <span className="tmh-promo-code-label">Your code</span>
                <span className="tmh-promo-code-value">
                  {HOLIDAY_PROMO.code}
                </span>
              </div>
              <button type="button" className="tmh-promo-copy" onClick={copy}>
                {copied ? "Copied" : "Copy"}
              </button>
              <span className="tmh-sr-only" role="status">
                {copied ? "Code copied" : ""}
              </span>
            </div>

            <div className="tmh-promo-actions">
              <button
                type="button"
                className="tmh-promo-cta"
                onClick={findHotel}
              >
                Find my hotel
              </button>
              <button type="button" className="tmh-promo-later" onClick={close}>
                Maybe later
              </button>
            </div>

            <p className="tmh-promo-small">
              Holiday offer, for a limited time. {HOLIDAY_PROMO.percent}% comes
              off the room price at checkout.{" "}
              <Link to="/terms-of-use" onClick={close}>
                Terms apply
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
