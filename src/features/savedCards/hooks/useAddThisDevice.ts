import { useCallback, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../../../store";
import { savedCardsApi, SavedCardsApiError } from "../api";
import { passkeyAdded } from "../slice";
import type { ConfirmProof } from "../types";
import { credentialJson, creationOptions, deviceName, isCancelled, rememberThisDevice } from "../webauthn";

// "Turn on Face ID" for this device (saved_cards_plan.md C4): confirm it's the
// customer (password or Google), then the browser's Face ID / Touch ID /
// fingerprint / Windows Hello prompt creates this device's key.
export const useAddThisDevice = (onAdded?: () => void) => {
  const dispatch = useDispatch<AppDispatch>();
  const userId = useSelector((state: RootState) => state.auth.user?.id ?? null);
  const confirmWith = useSelector((state: RootState) => state.savedCards.confirmWith);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = useCallback(
    async (proof: ConfirmProof) => {
      if (userId == null) return;
      setBusy(true);
      setError(null);
      try {
        const challenge = await savedCardsApi.passkeyOptions(proof);
        const credential = (await navigator.credentials.create({ publicKey: creationOptions(challenge.publicKey) })) as PublicKeyCredential | null;
        if (!credential) throw new DOMException("No answer", "NotAllowedError");
        const { passkey } = await savedCardsApi.registerPasskey(challenge.challengeId, credentialJson(credential), deviceName());
        rememberThisDevice(userId, passkey.id);
        dispatch(passkeyAdded(passkey));
        setConfirmOpen(false);
        onAdded?.();
      } catch (err) {
        setError(
          err instanceof DOMException && err.name === "InvalidStateError"
            ? "This device is already set up for Face ID. Remove it from the list of devices, then add it again."
            : isCancelled(err)
            ? "Face ID was cancelled. Try again when you're ready."
            : err instanceof SavedCardsApiError
              ? err.message
              : "This device couldn't be added. Please try again.",
        );
      } finally {
        setBusy(false);
      }
    },
    [dispatch, onAdded, userId],
  );

  return {
    confirmOpen,
    confirmWith,
    busy,
    error,
    start: () => {
      setError(null);
      setConfirmOpen(true);
    },
    confirm,
    cancel: () => {
      setConfirmOpen(false);
      setError(null);
    },
  };
};
