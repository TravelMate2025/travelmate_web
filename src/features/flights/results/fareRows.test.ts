import { describe, expect, it } from "vitest";
import fareOptionsFixture from "../mocks/fixtures/fareOptions.json";
import type { FareOption } from "../types";
import { bestForBagsToken, fareRows, fareTagline } from "./fareRows";

// Real Royal Air Maroc fare families from the test host (Branded Fares Upsell)
const [essential, classic, flex] = fareOptionsFixture as unknown as FareOption[];
const asText = (option: FareOption) => fareRows(option).map((r) => `${r.state}: ${r.text}`);

describe("fare rows (mock: Fares)", () => {
  it("Eco Essential", () => {
    expect(asText(essential)).toEqual([
      "Included: 1 checked bag, 23 kg",
      "Included: Cabin bag, 10 kg",
      "Included: Meal and drinks",
      "For a fee: Choose your seat",
      "For a fee: Changes before and after departure",
      "No: Refunds",
      "For a fee: Priority check-in and boarding",
      "Included: 50% miles earned",
    ]);
  });

  it("Eco Classic", () => {
    expect(asText(classic)).toEqual([
      "Included: 2 checked bags, 23 kg each",
      "Included: Cabin bag, 10 kg",
      "Included: Meal and drinks",
      "Included: Choose your seat",
      "For a fee: Changes before and after departure",
      "For a fee: Refunds before and after departure",
      "For a fee: Priority check-in and boarding",
      "Included: 100% miles earned",
    ]);
  });

  it("Eco Flex", () => {
    expect(asText(flex)).toEqual([
      "Included: 2 checked bags, 23 kg each",
      "Included: Cabin bag, 10 kg",
      "Included: Meal and drinks",
      "Included: Choose your seat",
      "Free: Changes before and after departure",
      "Free: Refunds before and after departure",
      "Included: Priority check-in and boarding",
      "Included: 150% miles earned",
    ]);
  });

  it("taglines and the bags badge match the mock", () => {
    expect(fareTagline(essential, essential)).toBe("Lowest price");
    expect(fareTagline(classic, essential)).toBe("More bags, free seat choice");
    expect(fareTagline(flex, essential)).toBe("Change or cancel freely");
    expect(bestForBagsToken([essential, classic, flex])).toBe(classic.offerToken);
    expect(bestForBagsToken([essential])).toBeNull();
  });

  it("falls back to fare conditions when the airline lists no amenities", () => {
    const plain = fareRows({
      baggage: { checked: null, cabin: null },
      amenities: [],
      fareConditions: { refundable: true, changeable: true, changePenalty: { amount: "50.00", currency: "USD" } },
    });
    expect(plain.map((r) => `${r.state}: ${r.text}`)).toEqual(["No: Checked bag", "For a fee: Changes", "Included: Refunds"]);
  });
});

describe("refund row from the backend's refund terms (24 Dec 2026)", () => {
  const refundRow = (refund: FareOption["fareConditions"]["refund"], option = essential) =>
    asText({ ...option, fareConditions: { ...option.fareConditions, refund } }).find((t) => t.includes("Refunds"));

  it("the airline's rules win over the fare family", () => {
    // Eco Classic's fare family says refunds for a fee; its rules say non-refundable
    expect(refundRow({ status: "NOT_REFUNDABLE", fee: null, source: "FARE_RULES" }, classic)).toBe("No: Refunds");
  });

  it("a fee with the airline's amount", () => {
    expect(refundRow({ status: "FEE", fee: { amount: "240.00", currency: "USD" }, source: "FARE_RULES" })).toBe(
      "For a fee: Refunds, airline fee $240.00",
    );
    expect(refundRow({ status: "FEE", fee: { amount: "130.00", currency: "EUR" }, source: "FARE_RULES" })).toBe(
      "For a fee: Refunds, airline fee EUR 130.00",
    );
  });

  it("unknown is never shown as non-refundable", () => {
    expect(refundRow({ status: "UNKNOWN", fee: null, source: "FARE_FAMILY" })).toBe("See rules: Refunds");
    expect(refundRow({ status: "UNKNOWN", fee: null, source: "FARE_RULES" })).toBe("See rules: Refunds");
  });

  it("one direction only, and free", () => {
    expect(refundRow({ status: "MIXED", fee: null, source: "FARE_RULES" })).toBe("Partly: Refunds (one part of the trip only)");
    expect(refundRow({ status: "FREE", fee: null, source: "FARE_RULES" })).toBe("Free: Refunds");
  });

  it("in search results the fare family's wording stays", () => {
    expect(refundRow({ status: "FEE", fee: null, source: "FARE_FAMILY" }, classic)).toBe("For a fee: Refunds before and after departure");
  });
});
