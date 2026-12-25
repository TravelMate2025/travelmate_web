import { describe, expect, it } from "vitest";
import fareOptionsFixture from "../../mocks/fixtures/fareOptions.json";
import type { FareOption, FlightOffer } from "../../types";
import { buildFareCards } from "./fareCards";

// Real Royal Air Maroc fare families (test host); the searched offer is Eco Essential both ways.
const options = fareOptionsFixture as unknown as (FareOption & { _offer: FlightOffer })[];
const offer = options[0]._offer;

describe("fare card names", () => {
  it("older fare options (one name) use it for every direction, not the searched fare's", () => {
    const names = buildFareCards(options, offer, () => false).map((c) => c.name);
    expect(names).toEqual(["Eco Essential", "Eco Classic", "Eco Flex"]);
  });

  it("per-direction names when the fare family differs", () => {
    const mixed = [{ ...options[1], brandNames: ["Economy Classic", "Economy Convenience"] }];
    expect(buildFareCards(mixed, offer, () => false)[0].name).toBe("Economy Classic out, Economy Convenience back");
  });

  it("a note when bags differ by direction", () => {
    const legs = [{ ...options[1], baggageByItinerary: [{ checked: { quantity: 2, weightKg: null }, cabin: null }, { checked: { quantity: 1, weightKg: null }, cabin: null }] }];
    expect(buildFareCards(legs, offer, () => false)[0].bagNote).toEqual([
      "Outbound: 2 checked bags, no cabin bag",
      "Return: 1 checked bag, no cabin bag",
    ]);
  });
});
