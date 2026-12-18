import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import authReducer, { loginSuccess } from "../account/slices/authSlice";
import { FlightApiError } from "../flights/api/errors";
import { PaymentCard } from "../flights/components/pay/PaymentCard";
import { useSavedCardPayment } from "./hooks/useSavedCardPayment";
import { SavedCardsPanel } from "./components/SavedCardsPanel";
import { rememberThisDevice, thisDevicePasskey } from "./webauthn";
import savedCardsReducer, { fetchSavedCards } from "./slice";
import type { SavedCard } from "./types";

const { api, flights } = vi.hoisted(() => ({
  api: {
    listCards: vi.fn(),
    approveByConfirming: vi.fn(),
    approvePasskeyOptions: vi.fn(),
    approveWithPasskey: vi.fn(),
    listPasskeys: vi.fn(),
  },
  flights: { payWithSavedCard: vi.fn(), getBooking: vi.fn() },
}));
vi.mock("./api", async (importOriginal) => ({ ...(await importOriginal<typeof import("./api")>()), savedCardsApi: api }));
vi.mock("../flights/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("../flights/api")>()), flightsApi: flights }));

const VISA: SavedCard = {
  id: "card-1", brand: "Visa", last4: "4242", expiryMonth: 8, expiryYear: 2028, label: "Visa •••• 4242",
  isDefault: true, lastUsedAt: null, createdAt: "2026-12-17T10:00:00Z",
};

const makeStore = () => {
  const store = configureStore({ reducer: { auth: authReducer, savedCards: savedCardsReducer } });
  store.dispatch(loginSuccess({ accessToken: "a", refreshToken: "r", registrationComplete: true, user: { id: 7, email: "ada@example.com", name: "Ada" } }));
  return store;
};

const wrapper = (store: ReturnType<typeof makeStore>) => ({ children }: { children: ReactNode }) => (
  <Provider store={store}>
    <MemoryRouter>{children}</MemoryRouter>
  </Provider>
);

describe("paying with a saved card", () => {
  const assign = vi.fn();
  beforeEach(() => {
    api.listCards.mockResolvedValue({ cards: [VISA], hasPasskey: false, confirmWith: ["password", "google"] });
    vi.stubGlobal("location", { ...window.location, assign });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("without Face ID on this device: confirm with the password, then the bank's check", async () => {
    const store = makeStore();
    await store.dispatch(fetchSavedCards());
    api.approveByConfirming.mockResolvedValue({ approvalId: "ap-1", expiresAt: "2026-12-18T10:05:00Z" });
    flights.payWithSavedCard.mockResolvedValue({ next: "bank_check", url: "https://bank.example/3ds" });
    const onCardFailed = vi.fn();
    const { result } = renderHook(() => useSavedCardPayment({ bookingId: "b-1", currency: "USD", card: VISA, onCardFailed }), { wrapper: wrapper(store) });

    await act(() => result.current.start());
    expect(result.current.confirmOpen).toBe(true); // no Face ID here: ask for the sign-in
    expect(result.current.confirmWith).toEqual(["password", "google"]);
    expect(api.approvePasskeyOptions).not.toHaveBeenCalled();

    await act(() => result.current.confirm({ password: "secret" }));
    expect(api.approveByConfirming).toHaveBeenCalledWith({ bookingId: "b-1", cardId: "card-1", currency: "USD" }, { password: "secret" });
    expect(flights.payWithSavedCard).toHaveBeenCalledWith("b-1", { cardId: "card-1", currency: "USD", approvalId: "ap-1" });
    expect(assign).toHaveBeenCalledWith("https://bank.example/3ds");
    expect(result.current.confirmOpen).toBe(false);
  });

  it("a declined card: nothing charged, the cards are read again and the page switches to another way", async () => {
    const store = makeStore();
    api.approveByConfirming.mockResolvedValue({ approvalId: "ap-2", expiresAt: "x" });
    flights.payWithSavedCard.mockRejectedValue(new FlightApiError("CARD_DECLINED", "Visa •••• 4242 was declined by your bank. Nothing was charged."));
    const onCardFailed = vi.fn();
    const { result } = renderHook(() => useSavedCardPayment({ bookingId: "b-1", currency: "USD", card: VISA, onCardFailed }), { wrapper: wrapper(store) });

    await act(() => result.current.confirm({ googleAccessToken: "ya29.x" }));
    expect(result.current.error).toContain("declined");
    expect(onCardFailed).toHaveBeenCalled();
    await waitFor(() => expect(api.listCards).toHaveBeenCalled());
    expect(assign).not.toHaveBeenCalled();
  });

  it("a wrong password keeps the box open with the server's message", async () => {
    const { SavedCardsApiError } = await import("./api");
    api.approveByConfirming.mockRejectedValue(new SavedCardsApiError("WRONG_PASSWORD", "That password isn't right."));
    const { result } = renderHook(() => useSavedCardPayment({ bookingId: "b-1", currency: "USD", card: VISA, onCardFailed: vi.fn() }), { wrapper: wrapper(makeStore()) });
    await act(() => result.current.start());
    await act(() => result.current.confirm({ password: "nope" }));
    expect(result.current.confirmOpen).toBe(true);
    expect(result.current.confirmError).toBe("That password isn't right.");
    expect(flights.payWithSavedCard).not.toHaveBeenCalled();
  });
});

describe("the Payment card", () => {
  afterEach(cleanup);
  const base = {
    payable: [{ currency: "USD" as const, flights: "622.34", bags: "0.00", total: "622.34" }],
    currency: "USD" as const,
    bookedCurrency: "USD" as const,
    onCurrencyChange: vi.fn(),
    agreed: true,
    onAgreedChange: vi.fn(),
    onPay: vi.fn(),
    paying: false,
    error: null,
  };

  it("offers the saved cards and labels the button for the chosen one", () => {
    const onPayWithChange = vi.fn();
    render(<PaymentCard {...base} savedCards={[VISA]} payWith="card-1" onPayWithChange={onPayWithChange} selectedCard={VISA} faceIdHere />);
    expect(screen.getByRole("radio", { name: /Visa •••• 4242/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /Pay \$622\.34 with Face ID/ })).toBeInTheDocument();
    expect(screen.queryByText("Save this card for next time")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /Pay another way/ }));
    expect(onPayWithChange).toHaveBeenCalledWith("new");
  });

  it("a new payment offers 'Save this card', unticked", () => {
    const onSaveCardChange = vi.fn();
    render(<PaymentCard {...base} showSaveCard saveCard={false} onSaveCardChange={onSaveCardChange} />);
    const tick = screen.getByRole("checkbox", { name: "Save this card for next time" });
    expect(tick).not.toBeChecked();
    fireEvent.click(tick);
    expect(onSaveCardChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { name: /Pay \$622\.34 securely/ })).toBeInTheDocument();
  });
});

describe("bookings that can't be paid any more", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("an already-paid booking closes the box, says so, and reloads the booking", async () => {
    const { SavedCardsApiError } = await import("./api");
    api.approveByConfirming.mockRejectedValue(new SavedCardsApiError("ALREADY_PAID", "This booking is already paid."));
    flights.getBooking.mockResolvedValue({ id: "b-1", status: "PAID" });
    const { result } = renderHook(() => useSavedCardPayment({ bookingId: "b-1", currency: "NGN", card: VISA, onCardFailed: vi.fn() }), { wrapper: wrapper(makeStore()) });
    await act(() => result.current.start());
    await act(() => result.current.confirm({ googleAccessToken: "ya29.x" }));
    expect(result.current.confirmOpen).toBe(false);
    expect(result.current.error).toBe("This booking is already paid.");
    await waitFor(() => expect(flights.getBooking).toHaveBeenCalledWith("b-1"));
  });
});

describe("Account → Saved cards remembers this browser's Face ID", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("isn't forgotten while the devices list is still on its way", async () => {
    rememberThisDevice(7, "pk-1");
    let sendDevices: (v: unknown) => void = () => undefined;
    api.listCards.mockResolvedValue({ cards: [VISA], hasPasskey: true, confirmWith: ["google"] });
    api.listPasskeys.mockReturnValue(new Promise((resolve) => (sendDevices = resolve)));
    const store = makeStore();
    await store.dispatch(fetchSavedCards()); // the pay page loaded the cards earlier, not the devices
    render(<SavedCardsPanel />, { wrapper: wrapper(store) });
    await screen.findByText("Visa •••• 4242");
    await new Promise((r) => setTimeout(r, 50));
    expect(thisDevicePasskey(7)).toBe("pk-1");
    await act(async () => sendDevices({ passkeys: [{ id: "pk-1", name: "Mac", createdAt: "2026-12-18T10:00:00Z", lastUsedAt: null }] }));
    expect(await screen.findByText("This device")).toBeInTheDocument();
    expect(thisDevicePasskey(7)).toBe("pk-1");
  });

  it("is forgotten when the devices list says it was removed elsewhere", async () => {
    rememberThisDevice(7, "pk-gone");
    api.listCards.mockResolvedValue({ cards: [], hasPasskey: false, confirmWith: ["google"] });
    api.listPasskeys.mockResolvedValue({ passkeys: [] });
    render(<SavedCardsPanel />, { wrapper: wrapper(makeStore()) });
    await waitFor(() => expect(thisDevicePasskey(7)).toBeNull());
  });
});
