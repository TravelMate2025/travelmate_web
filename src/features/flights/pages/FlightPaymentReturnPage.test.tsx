import { cleanup, render, screen } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { returnedBookingId, returnedStatus } from "../booking/paymentReturn";
import flightsReducer from "../slice";
import FlightPaymentReturnPage from "./FlightPaymentReturnPage";

const { getBooking } = vi.hoisted(() => ({ getBooking: vi.fn() }));
vi.mock("../api", async (importOriginal) => ({ ...(await importOriginal<typeof import("../api")>()), flightsApi: { getBooking } }));
vi.mock("../../../pages/homePage/Navbar", () => ({ default: () => <div /> }));
vi.mock("../../../components/2Footer", () => ({ default: () => <div /> }));

const open = (query: string) =>
  render(
    <Provider store={configureStore({ reducer: { flights: flightsReducer } })}>
      <MemoryRouter initialEntries={[`/flights/payment-return?${query}`]}>
        <Routes>
          <Route path="/flights/payment-return" element={<FlightPaymentReturnPage />} />
          <Route path="/flights/bookings/:id/status" element={<h1>Status page</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

const response = (status: string) => encodeURIComponent(JSON.stringify({ status, txRef: "TM-1-2" }));

describe("back from Flutterwave", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("reads the result in both forms Flutterwave uses", () => {
    expect(returnedStatus(new URLSearchParams("status=successful"))).toBe("successful");
    expect(returnedStatus(new URLSearchParams(`response=${response("successful")}`))).toBe("successful");
    expect(returnedStatus(new URLSearchParams("response=not-json"))).toBeNull();
    expect(returnedStatus(new URLSearchParams(""))).toBeNull();
  });

  it("after the bank's check Flutterwave drops ?bookingId and keeps it inside its response (as seen in test mode)", async () => {
    // The shape Flutterwave's test host sent back on 18 Dec 2026 (trimmed)
    const flw = encodeURIComponent(JSON.stringify({
      id: 10681439, txRef: "TMFK2QCXST-1", status: "successful", chargeResponseCode: "00",
      redirectUrl: "https://testing.travelmateglo.com/flights/payment-return?bookingId=b-9",
    }));
    expect(returnedBookingId(new URLSearchParams(`response=${flw}`))).toBe("b-9");
    expect(returnedStatus(new URLSearchParams(`response=${flw}`))).toBe("successful");
    open(`response=${flw}`);
    expect(await screen.findByRole("heading", { name: "Status page" })).toBeInTheDocument();
    expect(screen.queryByText("Your payment wasn't completed")).not.toBeInTheDocument();
  });

  it("after the bank's check on a saved card (?response=…): straight to the confirmation", async () => {
    open(`bookingId=b-1&response=${response("successful")}`);
    expect(await screen.findByRole("heading", { name: "Status page" })).toBeInTheDocument();
    expect(getBooking).not.toHaveBeenCalled();
  });

  it("no clear result: asks the server, and goes on to the confirmation if it has the payment", async () => {
    getBooking.mockResolvedValue({ id: "b-1", status: "PAID" });
    open("bookingId=b-1");
    expect(screen.getByRole("heading", { name: "Checking your payment…" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Status page" })).toBeInTheDocument();
    expect(screen.queryByText("Your payment wasn't completed")).not.toBeInTheDocument();
  });

  it("cancelled and still unpaid: says so (after asking the server once)", async () => {
    getBooking.mockResolvedValue({ id: "b-1", status: "HELD", offer: { offerToken: "tok" } });
    open("bookingId=b-1&status=cancelled");
    expect(await screen.findByRole("heading", { name: "Your payment wasn't completed" })).toBeInTheDocument();
    expect(screen.getByText(/You left the payment page before paying/)).toBeInTheDocument();
    expect(getBooking).toHaveBeenCalledTimes(1);
  });
});
