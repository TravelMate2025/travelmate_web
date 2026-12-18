import Dialog from "@mui/material/Dialog";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { ConfirmMethod, ConfirmProof } from "../types";
import { GOOGLE_SIGN_IN_ON } from "../googleSignIn";
import { GoogleConfirmButton } from "./GoogleConfirmButton";

// Mock (3b "No Face ID on this device"): confirm with what the customer signs in
// with: the password for email accounts, Google again for Google accounts
// (they have no password). Apple accounts confirm in the app for now.
interface ConfirmItsYouDialogProps {
  open: boolean;
  /** What is being confirmed, e.g. "pay $622.34 with Visa •••• 4242". */
  purpose: ReactNode;
  /** Replaces the opening line ("This device doesn't use Face ID…"). */
  intro?: ReactNode;
  submitLabel: string;
  confirmWith: ConfirmMethod[];
  busy: boolean;
  error: string | null;
  onConfirm: (proof: ConfirmProof) => void;
  onCancel: () => void;
}

const INPUT = "min-h-12 w-full rounded-[0.625rem] border border-[#CDCED1] px-3.5 text-base text-[#181818] focus:border-[#023E8A] focus:outline-none";
const PRIMARY =
  "min-h-13 cursor-pointer rounded-xl bg-[#FF6F1E] text-base font-extrabold text-[#181818] hover:bg-[#f2600b] disabled:cursor-not-allowed disabled:bg-[#FFD2B8] disabled:text-[#7C2D12]";

export const ConfirmItsYouDialog = ({ open, purpose, intro, submitLabel, confirmWith, busy, error, onConfirm, onCancel }: ConfirmItsYouDialogProps) => {
  const [password, setPassword] = useState("");
  const [googleError, setGoogleError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) {
      setPassword("");
      setGoogleError(null);
    }
  }, [open]);

  const withPassword = confirmWith.includes("password");
  const withGoogle = confirmWith.includes("google") && GOOGLE_SIGN_IN_ON;
  const nothingHere = !withPassword && !withGoogle;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password) onConfirm({ password });
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onCancel}
      aria-labelledby="confirm-its-you-title"
      slotProps={{ paper: { className: "!m-4 !w-full !max-w-[31.25rem] !rounded-2xl" } }}
    >
      <form onSubmit={submit} className="flex flex-col gap-4 p-7 text-[#181818]">
        <h2 id="confirm-its-you-title" className="text-xl font-bold">
          Confirm it's you
        </h2>
        <p className="text-[0.9375rem] leading-relaxed text-[#4E4F52]">
          {nothingHere
            ? "This account signs in with Apple. Confirm with Face ID on a device where it's set up, or pay another way."
            : intro ?? <>This device doesn't use Face ID for TravelMate, so confirm it's you to {purpose}.</>}
        </p>

        {withPassword && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-password" className="text-sm font-semibold">
              Password
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT}
            />
          </div>
        )}
        {(error || googleError) && (
          <p role="alert" className="text-sm font-semibold text-[#B42318]">
            {error ?? googleError}
          </p>
        )}
        {withPassword && (
          <button type="submit" disabled={busy || !password} className={PRIMARY}>
            {busy ? "Confirming…" : submitLabel}
          </button>
        )}
        {withGoogle && (
          <GoogleConfirmButton
            label={busy ? "Confirming…" : "Continue with Google"}
            disabled={busy}
            onToken={(token) => {
              setGoogleError(null);
              onConfirm({ googleAccessToken: token });
            }}
            onError={setGoogleError}
          />
        )}
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="min-h-12 cursor-pointer rounded-xl border border-[#CDCED1] bg-white text-[0.9375rem] font-semibold"
        >
          Cancel
        </button>
        <p className="text-[0.8125rem] text-[#4E4F52]">After 5 wrong tries, saved cards pause for 15 minutes; you can still pay another way.</p>
      </form>
    </Dialog>
  );
};
