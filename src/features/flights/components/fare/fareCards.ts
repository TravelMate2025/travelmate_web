import { bagsByDirection, fareFamilyName } from "../../results/tripDetails";
import { format } from "date-fns";
import { formatMoney } from "../../currency";
import { localDate } from "../../results/offerFacts";
import { bestForBagsToken, fareRows, fareTagline, type FareRow } from "../../results/fareRows";
import type { FareOption, FlightOffer, Money } from "../../types";

export interface FareCardModel {
  key: string;
  option: FareOption | null;
  name: string;
  tagline: string;
  price: Money;
  difference: string;
  rows: FareRow[];
  selected: boolean;
  badge: string | null;
  /** When bags differ by direction: "Outbound: …", "Return: …" (the rows show the smallest). */
  bagNote: string[] | null;
}

const brandOf = (offer: FlightOffer) => fareFamilyName(offer);

/** The fare families as cards (cheapest first), or the chosen fare alone when the airline offers none. */
export const buildFareCards = (
  options: FareOption[] | null,
  offer: FlightOffer,
  isChosen: (option: FareOption) => boolean
): FareCardModel[] => {
  if (!options || options.length === 0) {
    return [
      {
        key: offer.offerToken,
        option: null,
        name: brandOf(offer),
        tagline: "Your chosen fare",
        price: { amount: offer.price.amount, currency: offer.price.currency },
        difference: "",
        rows: fareRows(offer),
        selected: true,
        badge: null,
        bagNote: bagsByDirection(offer),
      },
    ];
  }
  const sorted = [...options].sort((a, b) => Number(a.price.amount) - Number(b.price.amount));
  const cheapest = sorted[0];
  const bestForBags = bestForBagsToken(sorted);
  return sorted.map((option) => ({
    key: option.offerToken,
    option,
    // Older fare options have one name for the whole trip
    name: fareFamilyName({ itineraries: offer.itineraries, brandNames: option.brandNames ?? offer.itineraries.map(() => option.brandName) }),
    tagline: fareTagline(option, cheapest),
    price: option.price,
    difference: option.offerToken === cheapest.offerToken ? "included" : `+${formatMoney(option.priceDifference, option.price.currency)}`,
    rows: fareRows(option),
    selected: isChosen(option),
    badge: option.offerToken === bestForBags ? "Best value for bags" : null,
    bagNote: bagsByDirection({ itineraries: offer.itineraries, baggageByItinerary: option.baggageByItinerary }),
  }));
};

/** "Lagos ⇄ London · Royal Air Maroc · Eco Essential" (mock: PriceChanged). */
export const offerSummary = (offer: FlightOffer) => {
  const [out, back] = offer.itineraries;
  const from = out.segments[0].from.city;
  const to = out.segments[out.segments.length - 1].to.city;
  const route = offer.itineraries.length === 2 && back ? `${from} ⇄ ${to}` : `${from} → ${to}`;
  return `${route} · ${offer.validatingAirline.name} · ${brandOf(offer)}`;
};

/** "Lagos ⇄ London · 15 – 28 Dec" */
export const tripLine = (offer: FlightOffer) => {
  const [route] = offerSummary(offer).split(" · ");
  const first = localDate(offer.itineraries[0].segments[0].from.atLocal);
  const lastIt = offer.itineraries[offer.itineraries.length - 1];
  const last = localDate(lastIt.segments[0].from.atLocal);
  const dates =
    offer.itineraries.length === 1
      ? format(first, "d MMM")
      : first.getMonth() === last.getMonth()
        ? `${format(first, "d")} – ${format(last, "d MMM")}`
        : `${format(first, "d MMM")} – ${format(last, "d MMM")}`;
  return `${route} · ${dates}`;
};

