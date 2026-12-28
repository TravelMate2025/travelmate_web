import { format } from "date-fns";
import { formatMoney } from "../currency";
import type { CurrencyCode, FlightDocument } from "../types";

// Receipts and the e-ticket confirmation on Manage (backend documents.py, 28 Dec 2026).

/** The same file name the email attachment has. */
export const documentFileName = (doc: FlightDocument, reference: string) =>
  doc.kind === "eticket"
    ? `TravelMate-e-ticket-${reference}.pdf`
    : `TravelMate-${doc.kind === "refund_receipt" ? "refund-receipt" : "receipt"}-${doc.number ?? reference}.pdf`;

/** "TM-R-2026-000008 · ₦111,796.20 · 26 Dec 2026" (what to show under the title). */
export const documentDetail = (doc: FlightDocument) => {
  const parts: string[] = [];
  if (doc.number) parts.push(doc.number);
  if (doc.amount && doc.currency)
    parts.push(["USD", "NGN", "GBP"].includes(doc.currency) ? formatMoney(doc.amount, doc.currency as CurrencyCode) : `${doc.currency} ${doc.amount}`);
  parts.push(format(new Date(doc.issuedAt), "d MMM yyyy"));
  return parts.join(" · ");
};
