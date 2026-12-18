import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import type { AppDispatch, RootState } from "../../../store";
import { flightBookingStatusPath } from "../../shared/bookingFlowRoutes";
import { flightsApi, FlightApiError } from "../../flights/api";
import { refreshFlightBooking } from "../../flights/slice";
import type { CurrencyCode } from "../../flights/types";
import { savedCardsApi, SavedCardsApiError } from "../api";
import { fetchSavedCards } from "../slice";
import type { ConfirmProof, SavedCard } from "../types";
import { credentialJson, deviceCanUseFaceId, isCancelled, requestOptions, thisDevicePasskey } from "../webauthn";

/** The booking itself can't be paid (already paid, time ran out, cancelled). */
const BOOKING_CODES = ["ALREADY_PAID", "HOLD_EXPIRED", "BOOKING_CLOSED"];

const message = (error: unknown, fallback: string) =>
  error instanceof FlightApiError || error instanceof SavedCardsApiError ? error.message : fallback;

// Paying with a saved card (saved_cards_plan.md C3): confirm it's the customer
// (Face ID on a device set up for it, else the password or Google again), then
// charge the card; the bank's own check may follow, on another site.
export const useSavedCardPayment = (options: {
  bookingId: string | null;
  currency: CurrencyCode;
  card: SavedCard | null;
  /** The card was refused or expired: the page switches to "Pay another way". */
  onCardFailed: () => void;
}) => {
  const { bookingId, currency, card, onCardFailed } = options;
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const userId = useSelector((state: RootState) => state.auth.user?.id ?? null);
  const hasPasskey = useSelector((state: RootState) => state.savedCards.hasPasskey);
  const confirmWith = useSelector((state: RootState) => state.savedCards.confirmWith);

  const [faceIdHere, setFaceIdHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Face ID only on a device registered for it (the server may know others)
  useEffect(() => {
    let live = true;
    deviceCanUseFaceId().then((can) => live && setFaceIdHere(can && hasPasskey && Boolean(thisDevicePasskey(userId))));
    return () => {
      live = false;
    };
  }, [hasPasskey, userId]);

  const target = useCallback(() => (bookingId && card ? { bookingId, cardId: card.id, currency } : null), [bookingId, card, currency]);

  /** The booking can't be paid any more: close the box, say why, and reload it so the page shows its real state. */
  const bookingGone = useCallback(
    (err: unknown) => {
      if (!(err instanceof SavedCardsApiError) || !BOOKING_CODES.includes(err.code)) return false;
      setConfirmOpen(false);
      setConfirmError(null);
      setError(err.message);
      if (bookingId) dispatch(refreshFlightBooking(bookingId));
      return true;
    },
    [bookingId, dispatch],
  );

  const charge = useCallback(
    async (approvalId: string) => {
      const t = target();
      if (!t) return;
      try {
        const result = await flightsApi.payWithSavedCard(t.bookingId, { cardId: t.cardId, currency, approvalId });
        if (result.next === "bank_check" && result.url) {
          window.location.assign(result.url); // the bank's page; Flutterwave brings the customer back to the return page
          return;
        }
        navigate(flightBookingStatusPath(t.bookingId));
      } catch (err) {
        setBusy(false);
        setError(message(err, "We couldn't take the payment. Nothing was charged; please try again."));
        if (err instanceof FlightApiError && (err.code === "CARD_DECLINED" || err.code === "CARD_EXPIRED" || err.code === "CARD_UNAVAILABLE")) {
          dispatch(fetchSavedCards());
          onCardFailed();
        }
      }
    },
    [currency, dispatch, navigate, onCardFailed, target],
  );

  const start = useCallback(async () => {
    const t = target();
    if (!t) return;
    setError(null);
    setConfirmError(null);
    if (!faceIdHere) {
      setConfirmOpen(true);
      return;
    }
    setBusy(true);
    try {
      const challenge = await savedCardsApi.approvePasskeyOptions(t);
      const credential = (await navigator.credentials.get({ publicKey: requestOptions(challenge.publicKey) })) as PublicKeyCredential | null;
      if (!credential) throw new DOMException("No answer", "NotAllowedError");
      const approval = await savedCardsApi.approveWithPasskey(challenge.challengeId, credentialJson(credential));
      await charge(approval.approvalId);
    } catch (err) {
      setBusy(false);
      if (isCancelled(err)) return; // closed the Face ID prompt: back to the pay page, nothing charged
      if (bookingGone(err)) return;
      if (err instanceof SavedCardsApiError && (err.code === "NO_PASSKEY" || err.code === "NOT_VERIFIED")) {
        setConfirmError(err.code === "NOT_VERIFIED" ? err.message : null);
        setConfirmOpen(true); // fall back to the password / Google
        return;
      }
      setError(message(err, "Face ID didn't work. Please try again or pay another way."));
    }
  }, [bookingGone, charge, faceIdHere, target]);

  const confirm = useCallback(
    async (proof: ConfirmProof) => {
      const t = target();
      if (!t) return;
      setBusy(true);
      setConfirmError(null);
      try {
        const approval = await savedCardsApi.approveByConfirming(t, proof);
        setConfirmOpen(false);
        await charge(approval.approvalId);
      } catch (err) {
        setBusy(false);
        if (bookingGone(err)) return;
        setConfirmError(message(err, "That didn't work. Please try again."));
      }
    },
    [bookingGone, charge, target],
  );

  return {
    faceIdHere,
    busy,
    error,
    start,
    confirmOpen,
    confirmError,
    confirmWith,
    confirm,
    cancelConfirm: () => {
      setConfirmOpen(false);
      setConfirmError(null);
    },
  };
};
