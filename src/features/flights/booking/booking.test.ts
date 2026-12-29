import { describe, expect, it } from "vitest";
import searchesFixture from "../mocks/fixtures/searches.json";
import type { FlightBooking, FlightOffer } from "../types";
import { bookingCalendar } from "./calendar";
import { airlineReference, airlineReferenceHint, bookingSteps, isClosed, refundSteps, shouldPoll, statusView } from "./bookingStatus";
import { itineraryLines } from "./itineraryPdf";
import { canCancel, cancelCopy, scheduleAlerts, fareLines, refundAmountText, refundHeading, routeName, segmentState, statusBadge, toBookingRow, travellersText, tripDates } from "./manage";

const offer = (searchesFixture as unknown as Record<string, { offers: FlightOffer[] }>).return_los_lon.offers[0];
const booking = (patch: Partial<FlightBooking> = {}): FlightBooking => ({
  id: "bk-1",
  reference: "TM-FL-ABC123",
  pnr: "YVR755",
  status: "TICKETING",
  offer,
  travelers: [{ travelerId: "1", type: "ADULT", firstName: "ADAEZE", lastName: "OKAFOR", ticketNumber: null }],
  contact: { email: "adaeze@example.com", phoneCountryCode: "+234", phoneNumber: "8012345678" },
  bags: [],
  total: { amount: "787.70", currency: "USD" },
  payable: [],
  priceChange: null,
  holdExpiresAt: null,
  payment: { status: "PAID", paidAt: "2026-11-13T10:00:00Z", amount: { amount: "787.70", currency: "USD" } },
  failure: null,
  refund: null,
  scheduleChanges: [],
  createdAt: "2026-11-13T09:58:00Z",
  ...patch,
});

describe("booking status", () => {
  it("follows the mock's four steps while the ticket is issued", () => {
    expect(statusView(booking())).toBe("issuing");
    expect(bookingSteps(booking()).map((s) => `${s.state}: ${s.title}`)).toEqual([
      "done: Payment received",
      "done: Booked with the airline",
      "now: Issuing your ticket",
      "next: E-ticket sent to your email",
    ]);
    expect(bookingSteps(booking())[1].detail).toBe("Your seats are confirmed on all 4 flights.");
    expect(shouldPoll(booking())).toBe(true);
  });

  it("is all done once ticketed, and stops asking", () => {
    const ticketed = booking({ status: "TICKETED" });
    expect(statusView(ticketed)).toBe("ticketed");
    expect(bookingSteps(ticketed).every((s) => s.state === "done")).toBe(true);
    expect(bookingSteps(ticketed)[3].detail).toBe("Sent to adaeze@example.com.");
    expect(shouldPoll(ticketed)).toBe(false);
  });

  it("says so when the ticket wasn't issued in time, and stops asking", () => {
    const late = booking({ status: "NOT_TICKETED" });
    expect(statusView(late)).toBe("not-ticketed");
    expect(bookingSteps(late).map((s) => `${s.state}: ${s.title}`)).toEqual([
      "done: Payment received",
      "done: Ticket not issued in time",
      "now: Our team contacts you",
    ]);
    expect(shouldPoll(late)).toBe(false);
    expect(statusBadge(late)).toEqual({ text: "Ticket not issued · we’ll contact you", tone: "red" });
    expect(canCancel(late)).toBe(false);
    expect(segmentState(late, ["1"])).toBe("seats released");
    expect(toBookingRow(late, Date.parse("2026-11-14T00:00:00Z")).status).toBe("confirmed");
  });

  it("explains a full refund our team sent for a ticket not issued in time", () => {
    const refunded = booking({
      status: "CANCELLED",
      refund: { status: "PROCESSING", amount: { amount: "787.70", currency: "USD" }, airlineConfirmed: null, cause: "NOT_TICKETED", startedAt: "2026-11-14T10:00:00Z", completedAt: null },
    });
    expect(refundSteps(refunded)[0].detail).toBe("In full, because we couldn’t issue your ticket in time.");
    expect(statusBadge(refunded).text).toBe("Ticket not issued · refund in progress");
    expect(refundHeading(refunded)).toBe("Full refund");
  });

  it("waits for the payment webhook after returning from Flutterwave", () => {
    const pending = booking({ status: "HELD", payment: { status: "PENDING", paidAt: null, amount: { amount: "787.70", currency: "USD" } } });
    expect(statusView(pending)).toBe("confirming-payment");
    expect(shouldPoll(pending)).toBe(true);
    expect(statusView(booking({ status: "HELD", payment: null }))).toBe("unpaid");
  });

  it("tracks the automatic refund when the booking fails after payment", () => {
    const failed = booking({
      status: "FAILED",
      failure: { stage: "AFTER_PAYMENT", reason: "Not confirmed" },
      refund: { status: "PROCESSING", amount: { amount: "787.70", currency: "USD" }, airlineConfirmed: null, startedAt: "2026-11-13T10:01:00Z", completedAt: null },
    });
    expect(statusView(failed)).toBe("failed-after-payment");
    expect(refundSteps(failed).map((s) => s.state)).toEqual(["done", "now", "next"]);
    expect(shouldPoll(failed)).toBe(true);
    const refunded = { ...failed, refund: { ...failed.refund!, status: "COMPLETED" as const, completedAt: "2026-11-15T10:00:00Z" } };
    expect(refundSteps(refunded).map((s) => s.state)).toEqual(["done", "done", "done"]);
    expect(shouldPoll(refunded)).toBe(false);
  });
});

describe("calendar", () => {
  it("adds one event per flight at local airport times", () => {
    const ics = bookingCalendar(booking(), new Date("2026-11-13T10:00:00Z"));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4);
    expect(ics).toContain("DTSTART:20261215T190500");
    expect(ics).toContain("SUMMARY:Flight AT556 LOS → CMN");
    expect(ics).toContain("Airline reference: YVR755");
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
  });
});

describe("my bookings and manage", () => {
  it("names the trip like the mock's Manage header", () => {
    expect(routeName(offer)).toBe("Lagos ⇄ London");
    expect(tripDates(offer)).toBe("15 – 29 Dec 2026");
    expect(travellersText(booking())).toBe("1 adult");
    expect(
      travellersText(
        booking({
          travelers: [
            { travelerId: "1", type: "ADULT", firstName: "A", lastName: "B", ticketNumber: null },
            { travelerId: "2", type: "ADULT", firstName: "C", lastName: "B", ticketNumber: null },
            { travelerId: "3", type: "HELD_INFANT", firstName: "D", lastName: "B", ticketNumber: null },
          ],
        })
      )
    ).toBe("2 adults, 1 infant on lap");
  });

  it("badges each state, and only paid bookings can be cancelled", () => {
    expect(statusBadge(booking())).toEqual({ text: "Booked · ticket being issued", tone: "blue" });
    expect(statusBadge(booking({ status: "TICKETED" }))).toEqual({ text: "Ticketed", tone: "green" });
    expect(statusBadge(booking({ status: "CANCELLED", refund: { status: "PROCESSING", amount: { amount: "787.70", currency: "USD" }, airlineConfirmed: null, startedAt: "", completedAt: null } })).text).toBe(
      "Cancelled · refund in progress"
    );
    expect(statusBadge(booking({ status: "HOLD_EXPIRED", payment: null })).text).toBe("Seats released");
    expect(canCancel(booking())).toBe(true);
    expect(canCancel(booking({ status: "TICKETED" }))).toBe(true);
    expect(canCancel(booking({ status: "CANCELLED" }))).toBe(false);
  });

  it("calls a void's full refund the customer's refund, an airline refund an estimate", () => {
    const pending = (amount: string) => booking({ status: "CANCELLATION_REQUESTED", refund: { status: "PENDING", amount: { amount, currency: "USD" }, airlineConfirmed: false, startedAt: "", completedAt: null } });
    expect(refundHeading(pending("787.70"))).toBe("Your refund"); // void: everything paid comes back
    expect(refundHeading(pending("120.00"))).toBe("Estimated refund");
  });

  it("keeps the flights booked while the airline hasn't confirmed a cancellation", () => {
    const ids = offer.itineraries[0].segments.map((s) => s.id);
    expect(segmentState(booking({ status: "CANCELLATION_REQUESTED" }), ids)).toBe("cancellation requested");
    expect(segmentState(booking({ status: "CANCELLED" }), ids)).toBe("cancelled");
    expect(segmentState(booking({ status: "TICKETED" }), ids)).toBe("confirmed");
  });

  it("says a refused refund is delayed, not in progress", () => {
    const failed = booking({ status: "CANCELLED", refund: { status: "FAILED", amount: { amount: "382.10", currency: "USD" }, airlineConfirmed: null, startedAt: "", completedAt: null } });
    expect(statusBadge(failed)).toEqual({ text: "Cancelled · refund delayed", tone: "amber" });
    expect(refundSteps(failed).map((s) => [s.title, s.state])).toEqual([
      ["Refund started", "done"], ["Refund delayed", "now"], ["Refund completed", "next"],
    ]);
  });

  it("shows a refund the airline hasn't priced yet as to be confirmed", () => {
    const refund = (amount: string, airlineConfirmed: boolean | null) => ({
      status: "PENDING" as const, amount: { amount, currency: "NGN" as const }, airlineConfirmed, startedAt: "", completedAt: null,
    });
    const requested = (amount: string, confirmed: boolean | null) => booking({ status: "CANCELLATION_REQUESTED", refund: refund(amount, confirmed) });
    expect(refundAmountText(requested("0.00", false))).toBe("To be confirmed");
    expect(refundAmountText(requested("45000.00", false))).toMatch(/45,000/);
    expect(refundAmountText(requested("0.00", true))).toMatch(/0/); // confirmed: nothing comes back
    expect(refundAmountText(booking())).toBeNull();
  });

  it("files bookings under the shared My bookings tabs", () => {
    const now = Date.parse("2026-11-13T12:00:00Z");
    const row = toBookingRow(booking(), now);
    expect(row).toMatchObject({ status: "confirmed", name: "Lagos ⇄ London", amount: 787.7, currency: "USD", detailsPath: "/flights/bookings/bk-1" });
    expect(row.cancelPath).toBe("/flights/bookings/bk-1?cancel=1");
    expect(toBookingRow(booking({ status: "TICKETED" }), Date.parse("2027-01-15T00:00:00Z")).status).toBe("completed");
    expect(toBookingRow(booking({ status: "CANCELLED" }), now).cancelPath).toBeNull();
    expect(toBookingRow(booking({ status: "FAILED", failure: { stage: "AFTER_PAYMENT", reason: "" } }), now).status).toBe("cancelled");
    expect(toBookingRow(booking({ status: "HOLD_EXPIRED" }), now).status).toBe("expired");
  });

  it("summarises the fare like the mock's aside", () => {
    expect(fareLines(offer)).toEqual([
      { label: "Refunds", value: "Not refundable" },
      { label: "Changes", value: "For a fee" },
      // The recorded fare gives quantities but no weights
      { label: "Checked bags", value: "1 bag" },
      { label: "Cabin bag", value: "1 bag" },
    ]);
    const weighed = { ...offer, baggage: { checked: { quantity: 1, weightKg: 23 }, cabin: { quantity: 1, weightKg: 10 } } };
    expect(fareLines(weighed).slice(2).map((l) => l.value)).toEqual(["1 × 23 kg", "1 × 10 kg"]);
  });

  it("puts references, tickets and every flight in the itinerary PDF", () => {
    const lines = itineraryLines(booking({ status: "TICKETED", travelers: [{ travelerId: "1", type: "ADULT", firstName: "ADAEZE", lastName: "OKAFOR", ticketNumber: "147-2400000000" }] })).map((l) => l.text);
    expect(lines).toContain("TravelMate booking: TM-FL-ABC123");
    expect(lines).toContain("Airline reference (Royal Air Maroc): YVR755");
    expect(lines).toContain("Adaeze Okafor · E-ticket 147-2400000000");
    expect(lines.filter((l) => /^AT\d+ · /.test(l))).toHaveLength(4);
  });
});

describe("cancelling after the ticket is issued", () => {
  const usd = (amount: string) => ({ amount, currency: "USD" as const });

  it("words the full refund, the void and the airline refund like the mock", () => {
    const full = cancelCopy({ kind: "FULL_REFUND", paid: usd("787.70"), deduction: usd("0.00"), refund: usd("787.70"), requiresAirlineConfirmation: false });
    expect([full.refundLabel, full.refundValue, full.cta]).toEqual(["You get back", "$787.70", "Cancel and get full refund"]);

    const voided = cancelCopy({ kind: "VOID", paid: usd("787.70"), deduction: usd("0.00"), refund: usd("787.70"), requiresAirlineConfirmation: false });
    expect(voided.intro).toMatch(/void it/);
    expect(voided.steps[0]).toBe("We ask the airline to void your ticket today.");

    // The recorded Eco Essential fare: base $182.00 kept, taxes $605.70 may come back
    const airline = cancelCopy({ kind: "AIRLINE_REFUND", paid: usd("787.70"), deduction: usd("182.00"), refund: usd("605.70"), requiresAirlineConfirmation: true });
    expect(airline.lines).toEqual([
      { label: "You paid", value: "$787.70" },
      { label: "Not refundable (fare and payment fee)", value: "$182.00" },
    ]);
    expect([airline.refundLabel, airline.refundValue, airline.cta]).toEqual(["Estimated refund (taxes)", "$605.70", "Request cancellation"]);

    const refundable = cancelCopy({ kind: "AIRLINE_REFUND", paid: usd("945.20"), deduction: null, refund: null, requiresAirlineConfirmation: true });
    expect(refundable.lines[1]).toEqual({ label: "Airline and payment fees", value: "To be confirmed" });
    expect(refundable.refundValue).toBe("To be confirmed");
    expect(refundable.intro).not.toMatch(/may charge up to/);
  });

  it("warns of the airline's highest fee within a day of the flight", () => {
    const late = cancelCopy({ kind: "AIRLINE_REFUND", paid: usd("945.20"), deduction: null, refund: null, requiresAirlineConfirmation: true,
      lateCancellationFee: { amount: "185.00", currency: "USD" } });
    expect(late.intro).toBe("Your ticket is issued. The airline confirms the exact refund, after any fee, before we refund you. The airline may charge up to $185.00 this close to the flight. The payment processing fee isn’t refundable.");
  });

  it("shows the payment processing fee customers bear, and no longer promises a full refund", () => {
    const withFee = cancelCopy({ kind: "FULL_REFUND", paid: usd("382.10"), deduction: usd("15.61"), refund: usd("366.49"), requiresAirlineConfirmation: false });
    expect(withFee.lines[1]).toEqual({ label: "Payment processing fee (non-refundable)", value: "$15.61" });
    expect([withFee.refundValue, withFee.cta]).toEqual(["$366.49", "Cancel and get refund"]);
    expect(withFee.intro).toMatch(/less the payment processing fee/);
    expect(withFee.steps[1]).toBe("We refund $366.49 to your original payment method.");
  });

  it("follows the airline's confirmation, then the refund", () => {
    const waiting = booking({
      status: "CANCELLATION_REQUESTED",
      refund: { status: "PENDING", amount: usd("605.70"), airlineConfirmed: false, startedAt: "2026-11-13T11:00:00Z", completedAt: null },
    });
    expect(refundSteps(waiting).map((s) => `${s.state}: ${s.title}`)).toEqual([
      "done: Cancellation sent to the airline",
      "now: Airline confirms the refundable amount",
      "next: Processing with Flutterwave",
      "next: Refund completed",
    ]);
    expect(shouldPoll(waiting)).toBe(true);
    expect(statusBadge(waiting).text).toBe("Cancellation requested");

    const confirmed = booking({ status: "CANCELLED", refund: { ...waiting.refund!, status: "PROCESSING", airlineConfirmed: true } });
    expect(refundSteps(confirmed).map((s) => s.state)).toEqual(["done", "done", "now", "next"]);
    const settled = booking({ status: "CANCELLED", refund: { ...waiting.refund!, status: "COMPLETED", airlineConfirmed: true, completedAt: "2026-11-14T00:00:00Z" } });
    expect(shouldPoll(settled)).toBe(false);
    expect(statusBadge(settled).text).toBe("Cancelled · refunded");
  });
});

describe("schedule changes", () => {
  it("explains the change like the mock's alert, and flags the booking in My bookings", () => {
    const back = offer.itineraries[1];
    const at557 = back.segments[back.segments.length - 1];
    const changed = booking({
      status: "TICKETED",
      scheduleChanges: [
        {
          segmentId: at557.id,
          detectedAt: "2026-11-20T08:00:00Z",
          previousDepartureLocal: at557.from.atLocal,
          newDepartureLocal: at557.from.atLocal.replace(/T\d\d:\d\d/, "T23:40"),
          newArrivalLocal: at557.to.atLocal.replace(/T\d\d:\d\d/, "T03:35"),
        },
      ],
    });
    const [alert] = scheduleAlerts(changed);
    expect(alert.title).toBe("Schedule change on your return");
    expect(alert.text).toMatch(/^The airline changed flight AT557 Casablanca → Lagos to depart at 23:40 \(was \d\d:\d\d\), landing at 03:35/);
    expect(alert.text).toMatch(/Your seat is still confirmed\. If the new time doesn't work, contact us about alternatives\.$/);
    expect(statusBadge(changed)).toEqual({ text: "Ticketed · schedule changed", tone: "amber" });
    expect(scheduleAlerts(booking({ status: "TICKETED" }))).toEqual([]);
  });

  it("puts the new times in the calendar file", () => {
    const back = offer.itineraries[1];
    const at557 = back.segments[back.segments.length - 1];
    const newDeparture = at557.from.atLocal.replace(/T\d\d:\d\d/, "T23:40");
    const newArrival = at557.to.atLocal.replace(/T\d\d:\d\d/, "T03:35");
    const changed = booking({
      status: "TICKETED",
      scheduleChanges: [
        { segmentId: at557.id, detectedAt: "2026-11-20T08:00:00Z", previousDepartureLocal: at557.from.atLocal, newDepartureLocal: newDeparture, newArrivalLocal: newArrival },
      ],
    });
    const ics = (local: string) => local.replace(/[-:]/g, "").slice(0, 15);
    const calendar = bookingCalendar(changed, new Date("2026-11-20T10:00:00Z"));
    expect(calendar).toContain(`DTSTART:${ics(newDeparture)}`);
    expect(calendar).toContain(`DTEND:${ics(newArrival)}`);
    expect(calendar).not.toContain(`DTSTART:${ics(at557.from.atLocal)}`);
  });
});

describe("airline reference", () => {
  it("prefers the airline's own reference and falls back to ours", () => {
    expect(airlineReference(booking({ pnr: "YVR755", airlineReference: "QH8RTW" }))).toBe("QH8RTW");
    expect(airlineReference(booking({ pnr: "YVR755", airlineReference: null }))).toBe("YVR755");
    expect(airlineReference(booking({ pnr: null, airlineReference: undefined }))).toBeNull();
  });

  it("says it works once the ticket is issued", () => {
    const airline = offer.validatingAirline.name;
    expect(airlineReferenceHint(booking({ status: "PAID" }))).toBe(`Use it with your surname on ${airline}'s website once your e-ticket is issued.`);
    expect(airlineReferenceHint(booking({ status: "TICKETED" }))).toContain("manage your booking or check in");
  });

  it("no longer promises an e-ticket on a cancelled booking", () => {
    for (const status of ["CANCELLED", "CANCELLATION_REQUESTED", "HOLD_EXPIRED"] as const) {
      expect(isClosed(booking({ status }))).toBe(true);
      expect(airlineReferenceHint(booking({ status }))).toContain("no longer active");
    }
    expect(isClosed(booking({ status: "TICKETED" }))).toBe(false);
  });
});
