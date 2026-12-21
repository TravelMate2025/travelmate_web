import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import Footer from "../../../components/2Footer";
import { usePageMeta } from "../../../hooks/usePageMeta";
import Navbar from "../../../pages/homePage/Navbar";
import type { AppDispatch, RootState } from "../../../store";
import { flightBookingStatusPath, flightStepPath, flightsLandingPath } from "../../shared/bookingFlowRoutes";
import { refreshFlightBooking } from "../slice";
import { PAID_STATUSES, RECHECK_EVERY_MS, RECHECKS, returnedBookingId, returnedStatus, returnedUnpaid } from "../booking/paymentReturn";

// /flights/payment-return: Flutterwave sends the customer back here. After its
// checkout it adds ?status=successful|cancelled|failed; after the bank's check
// on a saved-card payment it adds ?response={…JSON with status…} instead. The
// server confirms payments through its signed webhook and its own checks with
// Flutterwave, so when the address doesn't say "successful" this page asks the
// server before telling the customer anything.
const FlightPaymentReturnPage = () => {
  usePageMeta({ title: "Payment | TravelMate", description: "Returning from secure payment." });
  const [params] = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();
  // Flutterwave's response also carries the customer's email and a card
  // reference: the redirects below replace this address in the history.
  const bookingId = returnedBookingId(params);
  const status = returnedStatus(params);
  const booking = useSelector((state: RootState) => state.flights.booking.result);
  const succeeded = status === "successful" || status === "completed";
  const [checked, setChecked] = useState(false);

  // Ask the server (it checks with Flutterwave). Unless Flutterwave said plainly
  // that nothing was paid, ask again a few times: a payment can take seconds to settle.
  useEffect(() => {
    if (!bookingId || succeeded) return;
    let stopped = false;
    const check = async (left: number) => {
      const result = await dispatch(refreshFlightBooking(bookingId));
      if (stopped) return;
      const paid = refreshFlightBooking.fulfilled.match(result) && PAID_STATUSES.includes(result.payload.status);
      if (paid || left <= 0 || returnedUnpaid(status)) {
        setChecked(true);
        return;
      }
      window.setTimeout(() => check(left - 1), RECHECK_EVERY_MS);
    };
    check(RECHECKS);
    return () => {
      stopped = true;
    };
  }, [bookingId, dispatch, status, succeeded]);

  if (bookingId && succeeded) return <Navigate to={flightBookingStatusPath(bookingId)} replace />;
  // The server has the payment (the address just didn't say so): on to the confirmation
  if (bookingId && booking?.id === bookingId && PAID_STATUSES.includes(booking.status)) {
    return <Navigate to={flightBookingStatusPath(bookingId)} replace />;
  }
  if (bookingId && !checked) {
    return (
      <div className="min-h-screen bg-[#F4F6FA] text-[#181818]">
        <Navbar />
        <main className="mx-auto flex w-full max-w-[40rem] flex-col items-center gap-4 px-6 pb-16 pt-32" aria-live="polite">
          <span aria-hidden className="h-10 w-10 animate-spin rounded-full border-4 border-[#023E8A] border-t-transparent" />
          <h1 className="text-center text-[1.5rem] font-bold">Checking your payment…</h1>
          <p className="text-center text-[#4E4F52]">This takes a few seconds. Please don't pay again.</p>
        </main>
        <Footer />
      </div>
    );
  }

  const stillHeld = booking?.id === bookingId && booking.status === "HELD";
  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#181818]">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[40rem] flex-col gap-5 px-6 pb-16 pt-32">
        <span className="inline-flex h-15 w-15 items-center justify-center self-center rounded-full bg-[#FFF1E8] text-[#9A3412]">
          <ErrorOutlineIcon aria-hidden />
        </span>
        <h1 className="text-center text-[1.75rem] font-bold">Your payment wasn't completed</h1>
        <p className="text-center text-[#4E4F52]">
          {status === "cancelled" ? "You left the payment page before paying." : "The payment didn't go through."} You haven't been charged.
          {stillHeld ? " Your seats are still held, so you can try again." : ""}
        </p>
        {stillHeld && booking ? (
          <Link
            to={flightStepPath("flightReviewAndPay", booking.offer.offerToken)}
            className="flex min-h-13 items-center justify-center rounded-xl bg-[#023E8A] font-extrabold text-white no-underline"
          >
            Back to payment
          </Link>
        ) : (
          <Link to={flightsLandingPath()} className="flex min-h-13 items-center justify-center rounded-xl bg-[#023E8A] font-extrabold text-white no-underline">
            Search flights
          </Link>
        )}
      </main>
      <Footer />
    </div>
  );
};

// Default export for React.lazy in App.tsx
export default FlightPaymentReturnPage;
