import axios from "axios";
import api from "../../../api/services/api";
import type {
  ApprovalTarget,
  ConfirmProof,
  Passkey,
  PasskeyChallenge,
  PaymentApproval,
  SavedCard,
  SavedCardsList,
} from "../types";

const BASE = "/v2/payments";

/** A refusal from the saved cards API: `code` to branch on, `message` to show. */
export class SavedCardsApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SavedCardsApiError";
    this.code = code;
  }
}

const call = async <T>(request: () => Promise<{ data: T }>): Promise<T> => {
  try {
    return (await request()).data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const body = error.response?.data as { code?: string; message?: string } | undefined;
      if (body?.code && body.message) throw new SavedCardsApiError(body.code, body.message);
      if (!error.response) throw new SavedCardsApiError("NETWORK", "We couldn't reach TravelMate. Check your connection.");
    }
    throw new SavedCardsApiError("UNKNOWN", "Something went wrong. Please try again.");
  }
};

const id = (value: string) => encodeURIComponent(value);

export const savedCardsApi = {
  listCards: () => call<SavedCardsList>(() => api.get(`${BASE}/cards/`)),
  makeDefault: (cardId: string) => call<{ card: SavedCard }>(() => api.patch(`${BASE}/cards/${id(cardId)}`, { isDefault: true })),
  removeCard: (cardId: string) => call<void>(() => api.delete(`${BASE}/cards/${id(cardId)}`)),

  listPasskeys: () => call<{ passkeys: Passkey[] }>(() => api.get(`${BASE}/passkeys/`)),
  passkeyOptions: (proof: ConfirmProof) => call<PasskeyChallenge>(() => api.post(`${BASE}/passkeys/options`, proof)),
  registerPasskey: (challengeId: string, credential: unknown, name: string) =>
    call<{ passkey: Passkey }>(() => api.post(`${BASE}/passkeys/`, { challengeId, credential, name })),
  removePasskey: (passkeyId: string) => call<void>(() => api.delete(`${BASE}/passkeys/${id(passkeyId)}`)),

  /** No Face ID on this device: the password or Google again. */
  approveByConfirming: (target: ApprovalTarget, proof: ConfirmProof) =>
    call<PaymentApproval>(() => api.post(`${BASE}/approvals/confirm`, { ...target, ...proof })),
  approvePasskeyOptions: (target: ApprovalTarget) => call<PasskeyChallenge>(() => api.post(`${BASE}/approvals/passkey/options`, target)),
  approveWithPasskey: (challengeId: string, credential: unknown) =>
    call<PaymentApproval>(() => api.post(`${BASE}/approvals/passkey`, { challengeId, credential })),
};
