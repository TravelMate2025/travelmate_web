import { cabinLabel } from "../search/searchDraft";
import type { BagAllowance, BaggageAllowance, Itinerary, Segment, TravelerType } from "../types";

// Details Amadeus gives per flight and per traveller (backend normalize.py,
// audit of 25 Dec 2026): bags and fare families can differ between outbound
// and return, a lap infant has its own allowance, and some flights land on
// the way. One line when everything matches, the difference spelled out
// when it doesn't.

interface WithLegs {
  itineraries: Itinerary[];
  baggageByItinerary?: BaggageAllowance[];
  baggageByTraveler?: { type: TravelerType; itineraries: BaggageAllowance[] }[];
}

export const directionLabel = (count: number, index: number) =>
  count === 2 ? (index === 0 ? "Outbound" : "Return") : count === 1 ? "Outbound" : `Flight ${index + 1}`;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const bagWords = (bag: BagAllowance | null | undefined, kind: "checked" | "cabin") => {
  const quantity = bag?.quantity ?? 0;
  if (!quantity) return `no ${kind} bag`;
  const weight = bag?.weightKg ? ` (${bag.weightKg} kg${quantity > 1 ? " each" : ""})` : "";
  return `${quantity} ${kind} ${quantity === 1 ? "bag" : "bags"}${weight}`;
};

/** "1 checked bag (23 kg), 1 cabin bag" */
export const allowanceText = (bags: BaggageAllowance) => `${bagWords(bags.checked, "checked")}, ${bagWords(bags.cabin, "cabin")}`;

/** ["Outbound: 2 checked bags, 1 cabin bag", "Return: 1 checked bag, 1 cabin bag"], or null when every direction is the same. */
export const bagsByDirection = (offer: WithLegs): string[] | null => {
  const legs = offer.baggageByItinerary;
  if (!legs || legs.length < 2 || legs.every((leg) => same(leg, legs[0]))) return null;
  return legs.map((leg, i) => `${directionLabel(legs.length, i)}: ${allowanceText(leg)}`);
};

const TRAVELLER: Record<TravelerType, string> = {
  ADULT: "Adult",
  CHILD: "Child",
  HELD_INFANT: "Infant on a lap",
  SEATED_INFANT: "Infant with a seat",
};

/** Travellers whose allowance differs from the first traveller's (the price check gives them): ["Infant on a lap: 1 checked bag (10 kg), no cabin bag"]. */
export const travellerBags = (offer: WithLegs): string[] => {
  const list = offer.baggageByTraveler ?? [];
  if (list.length < 2) return [];
  const first = list[0].itineraries;
  return list
    .slice(1)
    .filter((t) => !same(t.itineraries, first))
    .map((t) => {
      const legs = t.itineraries;
      const text = legs.every((leg) => same(leg, legs[0]))
        ? allowanceText(legs[0])
        : legs.map((leg, i) => `${directionLabel(legs.length, i).toLowerCase()} ${allowanceText(leg)}`).join("; ");
      return `${TRAVELLER[t.type]}: ${text}`;
    });
};

const familyOf = (segment: Segment) => segment.brandedFare ?? cabinLabel(segment.cabin);

/** "Eco Classic", or "Economy Classic out, Economy Convenience back" when the directions differ. */
export const fareFamilyName = (offer: { itineraries: Itinerary[]; brandNames?: (string | null)[] }) => {
  const names = offer.itineraries.map((it, i) => offer.brandNames?.[i] ?? familyOf(it.segments[0]));
  if (names.every((n) => n === names[0])) return names[0];
  if (names.length === 2) return `${names[0]} out, ${names[1]} back`;
  return names.join(" / ");
};

/** Airports where the plane lands on the way (you stay on board). */
export const technicalStopsOf = (itinerary: Itinerary) => itinerary.segments.flatMap((s) => s.technicalStops ?? []);
