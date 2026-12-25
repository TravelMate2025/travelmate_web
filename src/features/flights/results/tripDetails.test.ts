import { describe, expect, it } from "vitest";
import type { BaggageAllowance, Itinerary, Segment } from "../types";
import { allowanceText, bagsByDirection, fareFamilyName, technicalStopsOf, travellerBags } from "./tripDetails";

const seg = (brandedFare: string | null, technicalStops?: Segment["technicalStops"]): Segment =>
  ({ id: "1", brandedFare, cabin: "ECONOMY", stops: technicalStops?.length ?? 0, technicalStops }) as unknown as Segment;
const leg = (...segments: Segment[]): Itinerary => ({ durationMinutes: 600, segments });
const bags = (checked: number, cabin: number, kg: number | null = null): BaggageAllowance => ({
  checked: checked ? { quantity: checked, weightKg: kg } : null,
  cabin: cabin ? { quantity: cabin, weightKg: null } : null,
});

describe("bags per direction (audit 25 Dec 2026)", () => {
  it("one line when both directions match", () => {
    expect(bagsByDirection({ itineraries: [leg(seg("A")), leg(seg("A"))], baggageByItinerary: [bags(1, 1), bags(1, 1)] })).toBeNull();
    expect(bagsByDirection({ itineraries: [leg(seg("A"))] })).toBeNull(); // offers from before
  });

  it("spelled out when they differ (EgyptAir: 2 out, 1 back)", () => {
    expect(bagsByDirection({ itineraries: [leg(seg("A")), leg(seg("A"))], baggageByItinerary: [bags(2, 1), bags(1, 1)] })).toEqual([
      "Outbound: 2 checked bags, 1 cabin bag",
      "Return: 1 checked bag, 1 cabin bag",
    ]);
  });

  it("weights and none", () => {
    expect(allowanceText(bags(1, 0, 10))).toBe("1 checked bag (10 kg), no cabin bag");
  });
});

describe("traveller bags from the price check", () => {
  it("only travellers whose allowance differs (a lap infant)", () => {
    const offer = {
      itineraries: [leg(seg("A"))],
      baggageByTraveler: [
        { type: "ADULT" as const, itineraries: [bags(1, 1)] },
        { type: "CHILD" as const, itineraries: [bags(1, 1)] },
        { type: "HELD_INFANT" as const, itineraries: [bags(1, 0, 10)] },
      ],
    };
    expect(travellerBags(offer)).toEqual(["Infant on a lap: 1 checked bag (10 kg), no cabin bag"]);
  });

  it("nothing when only adults are known (search results)", () => {
    expect(travellerBags({ itineraries: [leg(seg("A"))], baggageByTraveler: [{ type: "ADULT", itineraries: [bags(1, 1)] }] })).toEqual([]);
  });
});

describe("fare family per direction", () => {
  it("one name when the same", () => {
    expect(fareFamilyName({ itineraries: [leg(seg("Eco Classic")), leg(seg("Eco Classic"))] })).toBe("Eco Classic");
  });

  it("both when they differ (Qatar)", () => {
    expect(fareFamilyName({ itineraries: [leg(seg("Economy Classic")), leg(seg("Economy Convenience"))] })).toBe(
      "Economy Classic out, Economy Convenience back",
    );
  });

  it("falls back to the cabin, and fare options' own names win", () => {
    expect(fareFamilyName({ itineraries: [leg(seg(null))] })).toBe("Economy");
    expect(fareFamilyName({ itineraries: [leg(seg("X")), leg(seg("X"))], brandNames: ["Eco Flex", "Eco Flex"] })).toBe("Eco Flex");
  });
});

describe("technical stops", () => {
  it("lists where the plane lands", () => {
    expect(technicalStopsOf(leg(seg("A", [{ iata: "ABJ", city: "Abidjan" }]), seg("A")))).toEqual([{ iata: "ABJ", city: "Abidjan" }]);
  });
});
