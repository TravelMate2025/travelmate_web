import AddIcon from "@mui/icons-material/Add";
import type { SavedCard } from "../types";
import { CardMark } from "./CardMark";

// Mock (2 "Next booking: pay with a saved card"): the customer's saved cards,
// default first, then "Pay another way".
export const NEW_PAYMENT = "new";

interface PayWithSavedCardsProps {
  cards: SavedCard[];
  /** A card id, or NEW_PAYMENT. */
  value: string;
  onChange: (value: string) => void;
}

const option = (selected: boolean) =>
  `flex min-h-15 w-full cursor-pointer items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-left text-[#181818] ${
    selected ? "border-2 border-[#023E8A] bg-[#E8EEF7]" : "border border-[#CDCED1] bg-white"
  }`;

const expiry = (card: SavedCard) => `${String(card.expiryMonth).padStart(2, "0")}/${String(card.expiryYear).slice(-2)}`;

export const PayWithSavedCards = ({ cards, value, onChange }: PayWithSavedCardsProps) => (
  <div className="flex flex-col gap-2">
    <h3 className="text-[0.9375rem] font-bold text-[#181818]">Pay with</h3>
    <div role="radiogroup" aria-label="Pay with" className="flex flex-col gap-2">
      {cards.map((card) => (
        <button key={card.id} type="button" role="radio" aria-checked={value === card.id} onClick={() => onChange(card.id)} className={option(value === card.id)}>
          <CardMark brand={card.brand} />
          <span className="flex-1">
            <span className="block font-bold">{card.label}</span>
            <span className="block text-[0.8125rem] text-[#4E4F52]">
              Expires {expiry(card)}
              {card.isDefault ? " · Default" : ""}
            </span>
          </span>
        </button>
      ))}
      <button type="button" role="radio" aria-checked={value === NEW_PAYMENT} onClick={() => onChange(NEW_PAYMENT)} className={option(value === NEW_PAYMENT)}>
        <span aria-hidden className="flex h-7.5 w-11 items-center justify-center rounded-md bg-[#EBECED] text-[#4E4F52]">
          <AddIcon fontSize="small" />
        </span>
        <span className="flex-1">
          <span className="block font-bold">Pay another way</span>
          <span className="block text-[0.8125rem] text-[#4E4F52]">New card, bank transfer or USSD</span>
        </span>
      </button>
    </div>
  </div>
);

interface SaveCardTickProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

// Mock (1 "First payment: save this card"): unticked; saved only after a successful card payment.
export const SaveCardTick = ({ checked, onChange }: SaveCardTickProps) => (
  <div className="flex flex-col gap-1.5 rounded-xl border border-[#DEDFE1] px-4 py-3.5">
    <label className="flex cursor-pointer items-start gap-2.5 text-[0.9375rem] font-semibold text-[#181818]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[#023E8A]" />
      Save this card for next time
    </label>
    <p className="ml-7 text-[0.8125rem] leading-relaxed text-[#4E4F52]">
      Only if you pay by card. Next time you won't type the card details: you confirm with Face ID or your sign-in instead.
      Flutterwave keeps the card; we only keep its type and last 4 digits. Remove it any time in your account.
    </p>
  </div>
);
