// A small brand mark for a saved card (no logos copied: brand colours and the name).
const MARKS: Record<string, string> = {
  Visa: "bg-[#1A1F71] text-white italic",
  Mastercard: "bg-[#252525] text-[#F79E1B]",
  Verve: "bg-[#00425F] text-white",
  "American Express": "bg-[#2E77BC] text-white",
};

export const CardMark = ({ brand }: { brand: string }) => (
  <span
    aria-hidden
    className={`flex h-7.5 w-11 shrink-0 items-center justify-center rounded-md text-[0.625rem] font-extrabold uppercase ${MARKS[brand] ?? "bg-[#EBECED] text-[#4E4F52]"}`}
  >
    {brand === "Mastercard" ? "MC" : brand === "American Express" ? "AMEX" : brand.slice(0, 5)}
  </span>
);
