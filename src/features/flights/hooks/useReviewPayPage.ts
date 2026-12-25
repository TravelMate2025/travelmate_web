import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { AppDispatch, RootState } from "../../../store";
import {
  flightBookingStatusPath,
  flightMultiCityPath,
  flightResultsPath,
  flightStepPath,
  flightsLandingPath,
} from "../../shared/bookingFlowRoutes";
import { flightsApi } from "../api";
import { FlightApiError } from "../api/errors";
import { criteriaToQuery } from "../search/criteriaUrl";
import { holdFlightBooking, refreshFlightBooking } from "../slice";
import type { CurrencyCode } from "../types";
import { useFlightCurrency } from "./useFlightCurrency";
import { FEATURES } from "../../../config/features";
import { NEW_PAYMENT } from "../../savedCards/components/PayWithSavedCards";
import { useSavedCardPayment } from "../../savedCards/hooks/useSavedCardPayment";
import { fetchSavedCards } from "../../savedCards/slice";

export type ReviewView = "holding" | "held" | "expired" | "unavailable" | "error";

const secondsUntil = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000)) : 0);

// Review and pay (mock: Pay, HoldExpired, BookingFailed before payment).
// "Book, then pay" (flights_plan.md C3): arriving here holds the seats with the
// airline; the customer then pays within the hold window.
export const useReviewPayPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("offer");
  const { currency } = useFlightCurrency();
  const travelers = useSelector((state: RootState) => state.flights.travelers);
  const contact = useSelector((state: RootState) => state.flights.contact);
  const bagOptionIds = useSelector((state: RootState) => state.flights.bagOptionIds);
  const bookingState = useSelector((state: RootState) => state.flights.booking);
  const priceCheck = useSelector((state: RootState) => state.flights.priceCheck);
  const lastCriteria = useSelector((state: RootState) => state.flights.criteria);

  const savedBookingId = useSelector((state: RootState) => state.flights.bookingId);
  const booking = bookingState.result && bookingState.result.offer.offerToken === token ? bookingState.result : null;
  const missingTravellers = travelers.length === 0 || !contact;
  // Customers pay in the currency they searched in (25 Dec 2026): the offer's
  // own currency, even if the site currency was changed since
  const holdCurrency: CurrencyCode = priceCheck.result?.offer.price.currency ?? currency;

  // After a reload only the booking id survives (traveller details are never stored):
  // read that booking back before deciding anything, so the seats are never held twice.
  // "Resuming" lasts until that read has finished: the booking state isn't marked
  // loading for it, so any re-render in between (e.g. saved cards arriving) used
  // to end it early and send the customer back to the travellers step.
  const resumeRequested = useRef(false);
  const [resumeFinished, setResumeFinished] = useState(false);
  useEffect(() => {
    if (!token || booking || !savedBookingId || resumeRequested.current) return;
    resumeRequested.current = true;
    dispatch(refreshFlightBooking(savedBookingId)).finally(() => setResumeFinished(true));
  }, [booking, dispatch, savedBookingId, token]);
  const resuming = Boolean(savedBookingId) && !booking && bookingState.status !== "failed" && !resumeFinished;

  // No booking and no traveller details for this offer: they're entered on the step before
  useEffect(() => {
    if (token && !resuming && !booking && missingTravellers) navigate(flightStepPath("flightTravellers", token), { replace: true });
  }, [booking, missingTravellers, navigate, resuming, token]);

  // Hold the seats once. The ref also stops React's development double-run from creating two PNRs.
  const holdRequested = useRef(false);
  useEffect(() => {
    if (!token || resuming || holdRequested.current) return;
    if (booking) {
      holdRequested.current = true;
      if (booking.status === "HELD") dispatch(refreshFlightBooking(booking.id));
      return;
    }
    if (missingTravellers || !contact) return;
    holdRequested.current = true;
    dispatch(holdFlightBooking({ offerToken: token, travelers, contact, bagOptionIds, currency: holdCurrency }));
    // Decides once the resume (if any) has finished
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, resuming, booking?.id]);

  // ---- countdown to the payment deadline (mock: "Pay within 14:52")
  const [secondsLeft, setSecondsLeft] = useState(() => secondsUntil(booking?.holdExpiresAt ?? null));
  const expiryChecked = useRef(false);
  useEffect(() => {
    if (!booking?.holdExpiresAt || booking.status !== "HELD") return;
    expiryChecked.current = false;
    const tick = () => {
      const left = secondsUntil(booking.holdExpiresAt);
      setSecondsLeft(left);
      if (left === 0 && !expiryChecked.current) {
        expiryChecked.current = true;
        dispatch(refreshFlightBooking(booking.id));
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [booking?.holdExpiresAt, booking?.id, booking?.status, dispatch]);

  // Paid already (e.g. back button after checkout): the status page shows progress
  useEffect(() => {
    if (booking && ["PAID", "TICKETING", "TICKETED"].includes(booking.status)) {
      navigate(flightBookingStatusPath(booking.id), { replace: true });
    }
  }, [booking, navigate]);

  // ---- payment
  // One currency: the booking's own (no choice at payment since 25 Dec 2026)
  const payCurrency: CurrencyCode = booking?.total.currency ?? holdCurrency;
  const [agreed, setAgreed] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [priceChangeAccepted, setPriceChangeAccepted] = useState(false);

  const payable = booking?.payable.find((p) => p.currency === payCurrency) ?? booking?.payable[0] ?? null;

  // ---- saved cards (saved_cards_plan.md): pay with one, or tick "Save this card"
  const savedCards = useSelector((state: RootState) => state.savedCards.cards);
  const savedCardsStatus = useSelector((state: RootState) => state.savedCards.status);
  const [payWith, setPayWith] = useState<string | null>(null);
  const [saveCard, setSaveCard] = useState(false);
  useEffect(() => {
    if (FEATURES.savedCards) dispatch(fetchSavedCards());
  }, [dispatch]);
  useEffect(() => {
    // Once the cards are in: the default card, else a new payment
    if (payWith === null && savedCardsStatus !== "idle" && savedCardsStatus !== "loading") {
      setPayWith(savedCards.find((c) => c.isDefault)?.id ?? savedCards[0]?.id ?? NEW_PAYMENT);
    }
  }, [payWith, savedCards, savedCardsStatus]);
  const selectedCard = savedCards.find((c) => c.id === payWith) ?? null;
  const savedPayment = useSavedCardPayment({
    bookingId: booking?.id ?? null,
    currency: payCurrency,
    card: selectedCard,
    onCardFailed: useCallback(() => setPayWith(NEW_PAYMENT), []),
  });

  const pay = useCallback(async () => {
    if (!booking || !agreed) return;
    if (selectedCard) {
      savedPayment.start();
      return;
    }
    setPaying(true);
    setPayError(null);
    try {
      const { checkoutUrl } = await flightsApi.startCheckout(booking.id, payCurrency, { saveCard: FEATURES.savedCards && saveCard });
      // Flutterwave's hosted page is another site; the fake API returns an in-app path
      if (checkoutUrl.startsWith("/")) navigate(checkoutUrl);
      else window.location.assign(checkoutUrl);
    } catch (error) {
      setPaying(false);
      if (error instanceof FlightApiError && error.code === "HOLD_EXPIRED") {
        dispatch(refreshFlightBooking(booking.id));
        return;
      }
      setPayError(error instanceof FlightApiError ? error.message : "We couldn't start the payment. Please try again.");
    }
  }, [agreed, booking, dispatch, navigate, payCurrency, saveCard, savedPayment, selectedCard]);

  const resultsPath = useMemo(() => {
    if (!lastCriteria) return flightsLandingPath();
    const query = criteriaToQuery(lastCriteria);
    return lastCriteria.tripType === "MULTI_CITY" ? flightMultiCityPath(query) : flightResultsPath(query);
  }, [lastCriteria]);

  /** "See other flights" from the price-change dialog: release the seats first. */
  const releaseAndSeeOtherFlights = useCallback(async () => {
    if (booking) await flightsApi.cancelBooking(booking.id, "Price changed at hold").catch(() => undefined);
    navigate(resultsPath);
  }, [booking, navigate, resultsPath]);

  const view: ReviewView =
    bookingState.status === "failed" && !booking
      ? bookingState.error?.code === "OFFER_UNAVAILABLE" || bookingState.error?.code === "OFFER_EXPIRED"
        ? "unavailable"
        : "error"
      : !booking
        ? "holding"
        : booking.status === "HOLD_EXPIRED"
          ? "expired"
          : "held";

  return {
    token,
    view,
    error: bookingState.error,
    booking,
    fareRules: priceCheck.result?.offer.offerToken === token ? priceCheck.result.fareRules : [],
    secondsLeft,
    payCurrency,
    payable,
    agreed,
    setAgreed,
    pay,
    paying: paying || savedPayment.busy,
    payError: payError ?? savedPayment.error,
    savedCards: FEATURES.savedCards ? savedCards : [],
    payWith: payWith ?? NEW_PAYMENT,
    setPayWith,
    selectedCard,
    saveCard,
    setSaveCard,
    showSaveCard: FEATURES.savedCards && !selectedCard,
    savedPayment,
    priceChangePending: Boolean(booking?.priceChange?.direction === "UP" && !priceChangeAccepted),
    acceptPriceChange: () => setPriceChangeAccepted(true),
    releaseAndSeeOtherFlights,
    resultsPath,
    farePath: token ? flightStepPath("flightFare", token) : resultsPath,
    travellersPath: token ? flightStepPath("flightTravellers", token) : resultsPath,
    retry: () => {
      holdRequested.current = false;
      if (token && contact) dispatch(holdFlightBooking({ offerToken: token, travelers, contact, bagOptionIds, currency: holdCurrency }));
    },
  };
};
