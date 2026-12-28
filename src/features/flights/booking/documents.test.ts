import { describe, expect, it } from "vitest";
import type { FlightDocument } from "../types";
import { documentDetail, documentFileName } from "./documents";

const receipt: FlightDocument = {
  id: 1, kind: "payment_receipt", title: "Payment receipt", number: "TM-R-2026-000008",
  amount: "111796.20", currency: "NGN", issuedAt: "2026-12-26T13:32:00Z",
};

describe("flight documents", () => {
  it("names the files like the email attachments", () => {
    expect(documentFileName(receipt, "TMF8K2QX7P")).toBe("TravelMate-receipt-TM-R-2026-000008.pdf");
    expect(documentFileName({ ...receipt, kind: "refund_receipt", number: "TM-R-2026-000011" }, "TMF8K2QX7P")).toBe(
      "TravelMate-refund-receipt-TM-R-2026-000011.pdf"
    );
    expect(documentFileName({ ...receipt, kind: "eticket", number: null }, "TMF8K2QX7P")).toBe("TravelMate-e-ticket-TMF8K2QX7P.pdf");
  });

  it("shows the number, amount and date", () => {
    expect(documentDetail(receipt)).toBe("TM-R-2026-000008 · ₦111,796.20 · 26 Dec 2026");
    expect(documentDetail({ ...receipt, kind: "eticket", number: null, amount: null, currency: null })).toBe("26 Dec 2026");
  });
});
