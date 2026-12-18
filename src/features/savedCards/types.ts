// Saved cards (travelmate_backend saved_cards_plan.md): cards a customer chose
// to save when paying, the devices that confirm payments with Face ID, and the
// ways to confirm it's them on a device without Face ID.

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  expiryMonth: number;
  expiryYear: number;
  /** e.g. "Visa •••• 4242" */
  label: string;
  isDefault: boolean;
  lastUsedAt: string | null;
  createdAt: string | null;
}

export interface Passkey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** How this customer can confirm it's them without Face ID: what they sign in with. */
export type ConfirmMethod = "password" | "google" | "apple";

/** One proof of "it's you": the password, or a fresh Google sign-in. */
export type ConfirmProof = { password: string } | { googleAccessToken: string };

export interface SavedCardsList {
  cards: SavedCard[];
  hasPasskey: boolean;
  confirmWith: ConfirmMethod[];
}

/** WebAuthn options from the server, websafe base64 for binary fields. */
export interface PasskeyChallenge {
  challengeId: string;
  publicKey: Record<string, unknown>;
}

export interface PaymentApproval {
  approvalId: string;
  expiresAt: string;
}

/** Which saved card a payment is for. */
export interface ApprovalTarget {
  bookingId: string;
  cardId: string;
  currency: string;
}
