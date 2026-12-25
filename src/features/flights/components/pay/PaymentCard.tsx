import FaceIcon from "@mui/icons-material/Face";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { formatMoney } from "../../currency";
import { PayWithSavedCards, SaveCardTick } from "../../../savedCards/components/PayWithSavedCards";
import type { SavedCard } from "../../../savedCards/types";
import type { PayableAmount } from "../../types";
import { CARD } from "./ReviewCards";

// Mock (Pay, "Payment"): the amount in the currency the customer searched in
// (no choice here since 25 Dec 2026: changing currency means a new search),
// the consent tick box, then the orange "Pay … securely" button.
// Saved cards (saved_cards_plan.md mock 1 and 2): "Pay with" a saved card
// (confirmed with Face ID or the sign-in), or "Save this card" for a new one.
interface PaymentCardProps {
  /** The booking's amount, in the currency it was searched and booked in. */
  payable: PayableAmount;
  agreed: boolean;
  onAgreedChange: (agreed: boolean) => void;
  onPay: () => void;
  paying: boolean;
  error: string | null;
  /** Saved cards: none when the feature is off or the customer has none. */
  savedCards?: SavedCard[];
  payWith?: string;
  onPayWithChange?: (value: string) => void;
  selectedCard?: SavedCard | null;
  /** This device confirms saved-card payments with Face ID. */
  faceIdHere?: boolean;
  showSaveCard?: boolean;
  saveCard?: boolean;
  onSaveCardChange?: (checked: boolean) => void;
}

export const PaymentCard = ({
  payable, agreed, onAgreedChange, onPay, paying, error,
  savedCards = [], payWith = "", onPayWithChange, selectedCard = null, faceIdHere = false,
  showSaveCard = false, saveCard = false, onSaveCardChange,
}: PaymentCardProps) => {
  const label = formatMoney(payable.total, payable.currency);
  const payLabel = paying
    ? selectedCard ? "Confirming…" : "Opening secure payment…"
    : selectedCard
      ? faceIdHere ? `Pay ${label} with Face ID` : `Pay ${label} with •••• ${selectedCard.last4}`
      : `Pay ${label} securely`;

  return (
    <section aria-labelledby="payment-h" className={CARD}>
      <h2 id="payment-h" className="text-[1.1875rem] font-bold text-[#181818]">
        Payment
      </h2>
      <div className="rounded-xl border-2 border-[#023E8A] bg-[#E8EEF7] px-3.5 py-3 text-[#181818]">
        <span className="block text-[0.8125rem] leading-snug text-[#4E4F52]">You pay ({payable.currency})</span>
        <span className="block text-[1.0625rem] font-extrabold leading-snug">{label}</span>
      </div>
      <p className="text-[0.8125rem] text-[#4E4F52]">
        You pay exactly this amount, in the currency you searched in. To pay in another currency, change the currency at the
        top of the page and search again. Your bank may add its own fees for foreign-currency payments.
      </p>
      {savedCards.length > 0 && onPayWithChange && <PayWithSavedCards cards={savedCards} value={payWith} onChange={onPayWithChange} />}
      {showSaveCard && onSaveCardChange && <SaveCardTick checked={saveCard} onChange={onSaveCardChange} />}
      <label className="flex cursor-pointer items-start gap-2.5 text-[0.9375rem] text-[#181818]">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => onAgreedChange(e.target.checked)}
          className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[#023E8A]"
        />
        I've checked the traveller names match the passports and I accept the fare conditions and TravelMate's terms.
      </label>
      {error && (
        <p role="alert" className="text-sm font-semibold text-[#B42318]">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onPay}
        disabled={!agreed || paying}
        className="flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#FF6F1E] text-[1.0625rem] font-extrabold text-[#181818] hover:bg-[#f2600b] disabled:cursor-not-allowed disabled:bg-[#FFD2B8] disabled:text-[#7C2D12]"
      >
        {selectedCard && faceIdHere ? <FaceIcon aria-hidden fontSize="small" /> : <LockOutlinedIcon aria-hidden fontSize="small" />}
        {payLabel}
      </button>
      <p className="text-center text-[0.8125rem] text-[#4E4F52]">
        {selectedCard
          ? `${faceIdHere ? "You confirm with Face ID" : "You confirm it's you"}; no card details to type. Your bank may also ask you to approve it.`
          : "Card, bank transfer or USSD through Flutterwave. Your ticket is issued after payment."}
      </p>
    </section>
  );
};
