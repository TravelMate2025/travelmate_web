import CreditCardIcon from "@mui/icons-material/CreditCard";
import type { ReactNode } from "react";
import { FEATURES } from "../../config/features";

/** An entry of the account menus (the pages that repeat the menu all use it). */
export type AccountMenuItem = {
  icon: ReactNode;
  title: string;
  description: string;
  link?: string;
  onClick?: () => void | Promise<void>;
};

export const SAVED_CARDS_PATH = "/account/saved-cards";

/** The account menus' "Saved cards" entry (none while the feature is off). */
export const savedCardsAccountLinks: AccountMenuItem[] = FEATURES.savedCards
  ? [{ icon: <CreditCardIcon />, title: "Saved cards", description: "Cards and Face ID for payments", link: SAVED_CARDS_PATH }]
  : [];
