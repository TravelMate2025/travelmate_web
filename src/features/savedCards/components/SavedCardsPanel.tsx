import Dialog from "@mui/material/Dialog";
import LaptopIcon from "@mui/icons-material/LaptopMac";
import PhoneIcon from "@mui/icons-material/PhoneIphone";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../../../store";
import { useAddThisDevice } from "../hooks/useAddThisDevice";
import { fetchPasskeys, fetchSavedCards, makeDefaultCard, removePasskey, removeSavedCard } from "../slice";
import type { Passkey, SavedCard } from "../types";
import { deviceCanUseFaceId, forgetThisDevice, thisDevicePasskey } from "../webauthn";
import { CardMark } from "./CardMark";
import { ConfirmItsYouDialog } from "./ConfirmItsYouDialog";

// Mock (7 "Account: saved cards and Face ID").
const SECTION = "flex flex-col gap-3.5 rounded-2xl border border-[#EBECED] bg-white p-6 text-[#181818]";
const HINT = "text-sm leading-relaxed text-[#4E4F52]";
const SMALL_BUTTON = "min-h-11 cursor-pointer rounded-[0.625rem] border border-[#CDCED1] bg-white px-3.5 text-sm font-semibold disabled:opacity-60";

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;
const expiry = (card: SavedCard) => `${String(card.expiryMonth).padStart(2, "0")}/${String(card.expiryYear).slice(-2)}`;
const isPhone = (name: string) => /iPhone|iPad|Android/.test(name);

type Removing = { kind: "card"; card: SavedCard } | { kind: "device"; passkey: Passkey } | null;

export const SavedCardsPanel = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { cards, passkeys, status, passkeysLoaded } = useSelector((state: RootState) => state.savedCards);
  const userId = useSelector((state: RootState) => state.auth.user?.id ?? null);
  const [canFaceId, setCanFaceId] = useState(false);
  const [thisDevice, setThisDevice] = useState<string | null>(() => thisDevicePasskey(userId));
  const [removing, setRemoving] = useState<Removing>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const device = useAddThisDevice(() => setThisDevice(thisDevicePasskey(userId)));

  useEffect(() => {
    dispatch(fetchSavedCards());
    dispatch(fetchPasskeys());
    deviceCanUseFaceId().then(setCanFaceId);
  }, [dispatch]);

  // This browser's key was removed elsewhere: forget it here too. Only once the
  // devices list itself has arrived: the cards often come first, and checking
  // then used to make this browser forget it was set up for Face ID.
  useEffect(() => {
    if (userId != null && thisDevice && passkeysLoaded && !passkeys.some((p) => p.id === thisDevice)) {
      forgetThisDevice(userId);
      setThisDevice(null);
    }
  }, [passkeys, passkeysLoaded, thisDevice, userId]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setRemoving(null);
    } catch {
      setError("That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = () => {
    if (removing?.kind === "card") run(() => dispatch(removeSavedCard(removing.card.id)).unwrap());
    if (removing?.kind === "device")
      run(async () => {
        await dispatch(removePasskey(removing.passkey.id)).unwrap();
        if (userId != null && removing.passkey.id === thisDevice) {
          forgetThisDevice(userId);
          setThisDevice(null);
        }
      });
  };

  return (
    <div className="flex flex-col gap-4.5">
      <section aria-labelledby="cards-h" className={SECTION}>
        <h2 id="cards-h" className="text-[1.1875rem] font-bold">
          Saved cards
        </h2>
        <p className={HINT}>
          Cards you chose to save when paying. Flutterwave keeps the card; we only keep its type, last 4 digits and expiry. Expired
          cards are removed on their own.
        </p>
        {status === "loading" && <p className={HINT}>Loading your cards…</p>}
        {status === "failed" && (
          <p role="alert" className="text-sm font-semibold text-[#B42318]">
            We couldn't load your cards. Please refresh the page.
          </p>
        )}
        {status === "ready" && cards.length === 0 && (
          <p className={HINT}>No saved cards yet. Tick "Save this card for next time" when you pay for a flight.</p>
        )}
        {cards.length > 0 && (
          <ul className="flex flex-col divide-y divide-[#EBECED] rounded-xl border border-[#EBECED]">
            {cards.map((card) => (
              <li key={card.id} className="flex flex-wrap items-center gap-3.5 px-4 py-3.5">
                <CardMark brand={card.brand} />
                <div className="min-w-0 flex-[1_1_12rem]">
                  <p className="font-bold">
                    {card.label}
                    {card.isDefault && (
                      <span className="ml-1.5 rounded-full bg-[#E8EEF7] px-2 py-0.5 text-xs font-bold text-[#023E8A]">Default</span>
                    )}
                  </p>
                  <p className="text-[0.8125rem] text-[#4E4F52]">
                    Expires {expiry(card)}
                    {card.lastUsedAt ? ` · Last used ${day(card.lastUsedAt)}` : ""}
                  </p>
                </div>
                {!card.isDefault && (
                  <button type="button" disabled={busy} onClick={() => run(() => dispatch(makeDefaultCard(card.id)).unwrap())} className={`${SMALL_BUTTON} text-[#023E8A]`}>
                    Make default
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => setRemoving({ kind: "card", card })} className={`${SMALL_BUTTON} text-[#B42318]`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="faceid-h" className={SECTION}>
        <h2 id="faceid-h" className="text-[1.1875rem] font-bold">
          Face ID for payments
        </h2>
        <p className={HINT}>
          Devices that can confirm saved-card payments with Face ID, Touch ID, fingerprint or Windows Hello. On any other device you
          confirm with your password or Google sign-in.
        </p>
        {passkeys.length > 0 && (
          <ul className="flex flex-col divide-y divide-[#EBECED] rounded-xl border border-[#EBECED]">
            {passkeys.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3.5 px-4 py-3.5">
                {isPhone(p.name) ? <PhoneIcon aria-hidden className="text-[#4E4F52]" /> : <LaptopIcon aria-hidden className="text-[#4E4F52]" />}
                <div className="min-w-0 flex-[1_1_12rem]">
                  <p className="font-bold">
                    {p.name || "Device"}
                    {p.id === thisDevice && (
                      <span className="ml-1.5 rounded-full bg-[#EAF6EF] px-2 py-0.5 text-xs font-bold text-[#1E7B4F]">This device</span>
                    )}
                  </p>
                  <p className="text-[0.8125rem] text-[#4E4F52]">
                    Added {day(p.createdAt)}
                    {p.lastUsedAt ? ` · Last used ${day(p.lastUsedAt)}` : ""}
                  </p>
                </div>
                <button type="button" disabled={busy} onClick={() => setRemoving({ kind: "device", passkey: p })} className={`${SMALL_BUTTON} text-[#B42318]`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {canFaceId && !thisDevice && (
          <button
            type="button"
            onClick={device.start}
            className="min-h-12 cursor-pointer self-start rounded-xl bg-[#023E8A] px-4.5 font-bold text-white hover:bg-[#012A5D]"
          >
            Add this device
          </button>
        )}
        {!canFaceId && passkeys.length === 0 && (
          <p className={HINT}>This device can't use Face ID for websites. You'll confirm payments with your sign-in instead.</p>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm font-semibold text-[#B42318]">
          {error}
        </p>
      )}

      <Dialog
        open={removing !== null}
        onClose={busy ? undefined : () => setRemoving(null)}
        aria-labelledby="remove-h"
        slotProps={{ paper: { className: "!m-4 !w-full !max-w-[28rem] !rounded-2xl" } }}
      >
        <div className="flex flex-col gap-4 p-6 text-[#181818]">
          <h2 id="remove-h" className="text-xl font-bold">
            {removing?.kind === "card" ? `Remove ${removing.card.label}?` : `Remove ${removing?.kind === "device" ? removing.passkey.name || "this device" : ""}?`}
          </h2>
          <p className={HINT}>
            {removing?.kind === "card"
              ? "You'll type the card details again next time you pay with it."
              : "That device will confirm payments with your sign-in instead of Face ID."}
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button type="button" disabled={busy} onClick={() => setRemoving(null)} className={SMALL_BUTTON}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={confirmRemove} className="min-h-11 cursor-pointer rounded-[0.625rem] bg-[#B42318] px-4 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Removing…" : "Remove"}
            </button>
          </div>
        </div>
      </Dialog>

      <ConfirmItsYouDialog
        open={device.confirmOpen}
        purpose="add this device"
        intro="Confirm it's you once to turn on Face ID for this device."
        submitLabel="Continue"
        confirmWith={device.confirmWith}
        busy={device.busy}
        error={device.error}
        onConfirm={device.confirm}
        onCancel={device.cancel}
      />
    </div>
  );
};
