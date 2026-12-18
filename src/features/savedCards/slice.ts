import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { savedCardsApi } from "./api";
import type { ConfirmMethod, Passkey, SavedCard } from "./types";

// The signed-in customer's saved cards and Face ID devices. Not persisted
// (read from the server when needed) and reset on logout (store/index.ts).
export interface SavedCardsState {
  cards: SavedCard[];
  hasPasskey: boolean;
  confirmWith: ConfirmMethod[];
  passkeys: Passkey[];
  status: "idle" | "loading" | "ready" | "failed";
  /** The Face ID devices list has arrived (separately from the cards). */
  passkeysLoaded: boolean;
}

const initialState: SavedCardsState = { cards: [], hasPasskey: false, confirmWith: [], passkeys: [], status: "idle", passkeysLoaded: false };

export const fetchSavedCards = createAsyncThunk("savedCards/fetch", () => savedCardsApi.listCards());
export const makeDefaultCard = createAsyncThunk("savedCards/makeDefault", async (cardId: string) => {
  await savedCardsApi.makeDefault(cardId);
  return savedCardsApi.listCards();
});
export const removeSavedCard = createAsyncThunk("savedCards/remove", async (cardId: string) => {
  await savedCardsApi.removeCard(cardId);
  return savedCardsApi.listCards();
});
export const fetchPasskeys = createAsyncThunk("savedCards/fetchPasskeys", async () => (await savedCardsApi.listPasskeys()).passkeys);
export const removePasskey = createAsyncThunk("savedCards/removePasskey", async (passkeyId: string) => {
  await savedCardsApi.removePasskey(passkeyId);
  return (await savedCardsApi.listPasskeys()).passkeys;
});

const savedCardsSlice = createSlice({
  name: "savedCards",
  initialState,
  reducers: {
    passkeyAdded: (state, action: { payload: Passkey }) => {
      state.passkeys = [action.payload, ...state.passkeys.filter((p) => p.id !== action.payload.id)];
      state.hasPasskey = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSavedCards.pending, (state) => {
        if (state.status !== "ready") state.status = "loading";
      })
      .addCase(fetchSavedCards.rejected, (state) => {
        if (state.status !== "ready") state.status = "failed";
      });
    for (const thunk of [fetchSavedCards, makeDefaultCard, removeSavedCard]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        state.cards = action.payload.cards;
        state.hasPasskey = action.payload.hasPasskey;
        state.confirmWith = action.payload.confirmWith;
        state.status = "ready";
      });
    }
    for (const thunk of [fetchPasskeys, removePasskey]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        state.passkeys = action.payload;
        state.hasPasskey = action.payload.length > 0;
        state.passkeysLoaded = true;
      });
    }
  },
});

export const { passkeyAdded } = savedCardsSlice.actions;
export default savedCardsSlice.reducer;
