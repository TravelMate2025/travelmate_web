import CreditCardIcon from "@mui/icons-material/CreditCard";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FEATURES } from "../../../config/features";
import type { AppDispatch, RootState } from "../../../store";
import { useAddThisDevice } from "../hooks/useAddThisDevice";
import { fetchSavedCards } from "../slice";
import { deviceCanUseFaceId, thisDevicePasskey } from "../webauthn";
import { ConfirmItsYouDialog } from "./ConfirmItsYouDialog";

const dismissedKey = (userId: number) => `tm_faceid_offer_dismissed_${userId}`;

// Mock (5 "After the first saved card: turn on Face ID"): shown once, on the
// booking status page, when this payment saved a card and this device can use
// Face ID / Touch ID / fingerprint / Windows Hello but isn't set up for it.
export const FaceIdOffer = ({ savedCardLabel }: { savedCardLabel: string }) => {
  const dispatch = useDispatch<AppDispatch>();
  const userId = useSelector((state: RootState) => state.auth.user?.id ?? null);
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const device = useAddThisDevice(() => setDone(true));

  useEffect(() => {
    if (!FEATURES.savedCards || userId == null || localStorage.getItem(dismissedKey(userId)) || thisDevicePasskey(userId)) return;
    let live = true;
    dispatch(fetchSavedCards()); // which ways to confirm it's you
    deviceCanUseFaceId().then((can) => live && setShow(can));
    return () => {
      live = false;
    };
  }, [dispatch, userId]);

  if (!show || userId == null) return null;

  const dismiss = () => {
    localStorage.setItem(dismissedKey(userId), "1");
    setShow(false);
  };

  return (
    <section aria-labelledby="faceid-offer-h" className="flex flex-col gap-3.5 rounded-2xl border border-[#DEDFE1] bg-white p-5.5 text-[#181818]">
      <p className="flex items-center gap-2.5 text-[0.9375rem]">
        <CreditCardIcon aria-hidden className="text-[#023E8A]" />
        <span>
          <strong>{savedCardLabel}</strong> is saved for next time.
        </span>
      </p>
      {done ? (
        <p role="status" className="font-semibold text-[#1E7B4F]">
          Face ID is on for this device. Next time, pay with a look or a touch.
        </p>
      ) : (
        <>
          <h2 id="faceid-offer-h" className="text-[1.1875rem] font-bold">
            Confirm future payments with Face ID?
          </h2>
          <p className="text-[0.9375rem] leading-relaxed text-[#4E4F52]">
            Next time you pay with this card, you just look at your phone or touch the sensor, instead of typing anything. You'll
            confirm it's you once to turn it on for this device.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={device.start}
              className="min-h-13 flex-[1_1_12rem] cursor-pointer rounded-xl bg-[#023E8A] font-bold text-white hover:bg-[#012A5D]"
            >
              Turn on Face ID
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="min-h-13 flex-[1_1_12rem] cursor-pointer rounded-xl border border-[#CDCED1] bg-white font-semibold"
            >
              Not now
            </button>
          </div>
          <p className="text-[0.8125rem] text-[#4E4F52]">"Not now": you'll confirm with your sign-in when you pay. Turn it on later in Account → Saved cards.</p>
        </>
      )}
      <ConfirmItsYouDialog
        open={device.confirmOpen}
        purpose="turn on Face ID for this device"
        intro="Confirm it's you once to turn on Face ID for this device."
        submitLabel="Continue"
        confirmWith={device.confirmWith}
        busy={device.busy}
        error={device.error}
        onConfirm={device.confirm}
        onCancel={device.cancel}
      />
    </section>
  );
};
