import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import { Toaster } from "react-hot-toast";
import AppErrorBoundary from "./AppErrorBoundary";
import { CookieConsent } from "./components/CookieConsent";
import PrivateRoute from "./routes/PrivateRoute";
import { bookingFlowRoutes } from "./features/shared/bookingFlowRoutes";
import { hotelsRoutes } from "./features/hotels/routes";
import { FEATURES, HAS_TRAVELMATE_BOOKINGS, HOME_IS_HOTELS } from "./config/features";
import { SAVED_CARDS_PATH } from "./features/savedCards/accountLink";

// Eagerly loaded — lightweight, always needed on first paint
import Home from "./pages/Home";
import Login from "./features/account/pages/Login";
import CreateAccount from "./features/account/pages/CreateAccount";

// Account pages (lazy)
const VerifyPage = lazy(() => import("./features/account/pages/VerifyPage"));
const CreatePassword = lazy(() => import("./features/account/pages/CreatePassword"));
const ResetPassword = lazy(() => import("./features/account/pages/ResetPassword"));
const ProfileInfo = lazy(() => import("./features/account/pages/ProfileInfo"));
const Profile = lazy(() => import("./features/account/pages/Account"));
const Security = lazy(() => import("./features/account/pages/Security"));
const SavedCardsPage = lazy(() => import("./features/savedCards/pages/SavedCardsPage"));
const UpdateEmailContainer = lazy(() => import("./features/account/pages/UpdateEmailContainer"));
const UpdatePasswordContainer = lazy(() => import("./features/account/pages/UpdatePasswordContainer"));
const NotificationContainer = lazy(() => import("./features/account/pages/NotificationContainer"));
const NotPreferenceContainer = lazy(() => import("./features/account/pages/NotPreferenceContainer"));
const CreateNewPassword = lazy(() => import("./features/account/pages/CreateNewPassword"));
const VerifyEmailForPasswordReset = lazy(() => import("./features/account/pages/VerifyEmailForPasswordReset"));
const ReviewDetails = lazy(() => import("./features/account/pages/ReviewDetails").then(m => ({ default: m.ReviewDetails })));

// Stays pages (lazy)
const StaysSearchResults = lazy(() => import("./features/stays/pages/StaysSearchResults"));
const PartnerStaySearchPage = lazy(() => import("./features/stays/pages/PartnerStaySearchPage"));
const StaysDetail = lazy(() => import("./features/stays/pages/StaysDetail"));
const BookingConfirmationPage = lazy(() => import("./features/stays/pages/BookingConfirmationPage"));
const BookingProgress = lazy(() => import("./features/stays/pages/BookingProgress"));
const DownloadStaysPage = lazy(() => import("./features/stays/components/confirmation/Download"));

const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

// Hotels page (lazy)
const HotelsPage = lazy(() => import("./features/hotels/pages/HotelsPage"));
const HotelResultsPage = lazy(() => import("./features/hotels/pages/HotelResultsPage"));
const HotelDetailsPage = lazy(() => import("./features/hotels/pages/HotelDetailsPage"));

// Flights pages (lazy)
const FlightsPage = lazy(() => import("./features/flights/pages/FlightsPage"));
const FlightResultsPage = lazy(() => import("./features/flights/pages/FlightResultsPage"));
const FlightMultiCityPage = lazy(() => import("./features/flights/pages/FlightMultiCityPage"));
const FlightFarePage = lazy(() => import("./features/flights/pages/FlightFarePage"));
const FlightTravellersPage = lazy(() => import("./features/flights/pages/FlightTravellersPage"));
const FlightReviewPayPage = lazy(() => import("./features/flights/pages/FlightReviewPayPage"));
const FlightPaymentReturnPage = lazy(() => import("./features/flights/pages/FlightPaymentReturnPage"));
const FlightExtrasPage = lazy(() => import("./features/flights/pages/FlightExtrasPage"));
const FlightBookingStatusPage = lazy(() => import("./features/flights/pages/FlightBookingStatusPage"));
const FlightManageBookingPage = lazy(() => import("./features/flights/pages/FlightManageBookingPage"));

// Car rental pages (lazy)
const DisplayCars = lazy(() => import("./features/car_rentals/displayAllCars/DisplayCars"));
const TransferDetail = lazy(() => import("./features/car_rentals/transferDetail/TransferDetail"));
const CarOfferPage = lazy(() => import("./features/car_rentals/offerAcceptedPage/Page"));
const CarPaidForPage = lazy(() => import("./features/car_rentals/carPaidFor/CarPaidForPage"));
const DownloadPage = lazy(() => import("./features/car_rentals/carPaidFor/DownloadPage"));
const CarFailedPayment = lazy(() => import("./features/car_rentals/carPaidFor/CarFailedPayment"));

// Other pages (lazy)
const FaqPage = lazy(() => import("./features/customer-management/pages/faq"));
const ChatPage = lazy(() => import("./features/customer-management/pages/ChatPage"));
const TicketsPage = lazy(() => import("./features/customer-management/pages/TicketsPage"));
const TicketDetailPage = lazy(() => import("./features/customer-management/pages/TicketDetailPage"));
const BookingStaysDetailsPage = lazy(() => import("./pages/BookingsDetails/stays"));
const BookingTransfersDetails = lazy(() => import("./pages/BookingsDetails/transfers"));
const Bookings = lazy(() => import("./pages/Bookings"));
const Favorites = lazy(() => import("./pages/Favorites"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicy").then(m => ({ default: m.PrivacyPolicyPage })));
const TermsOfUsePage = lazy(() => import("./pages/TermsOfUse").then(m => ({ default: m.TermsOfUsePage })));
const AboutPage = lazy(() => import("./pages/About").then(m => ({ default: m.AboutPage })));
const PartnersPage = lazy(() => import("./pages/Partners").then(m => ({ default: m.PartnersPage })));
const ContactPage = lazy(() => import("./pages/Contact").then(m => ({ default: m.ContactPage })));
const RefundPolicyPage = lazy(() => import("./pages/RefundPolicy").then(m => ({ default: m.RefundPolicyPage })));
const CookiePolicyPage = lazy(() => import("./pages/CookiePolicy").then(m => ({ default: m.CookiePolicyPage })));const ReviewsSettingsPage = lazy(() => import("./pages/settings/ReviewsPage").then(m => ({ default: m.ReviewsSettingsPage })));
const ProfilePage = lazy(() => import("./pages/settings/ProfilePage").then(m => ({ default: m.ProfilePage })));
const AcademyRegisterPage = lazy(() => import("./pages/academy/AcademyRegisterPage").then(m => ({ default: m.AcademyRegisterPage })));
const AcademyCheckInPage = lazy(() => import("./pages/academy/AcademyCheckInPage").then(m => ({ default: m.AcademyCheckInPage })));
const AcademyAssignmentSubmitPage = lazy(() => import("./pages/academy/AcademyAssignmentSubmitPage").then(m => ({ default: m.AcademyAssignmentSubmitPage })));

function App() {
  return (
    <>
      <Toaster />
      <CookieConsent />
      <AppErrorBoundary>
      <Suspense fallback={<div className="flex items-center justify-center h-screen"><div className="w-10 h-10 border-4 border-gray-300 border-t-blue-500 rounded-full animate-spin" /></div>}>
      <Routes>
        {/* Public Pages */}
        {/* Hotels-only launch: the home page is the hotels search */}
        <Route path="/" element={HOME_IS_HOTELS ? <HotelsPage /> : <Home />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms-of-use" element={<TermsOfUsePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/partners" element={<PartnersPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/cookie-policy" element={<CookiePolicyPage />} />
        <Route path="/academy/:classSlug/register" element={<AcademyRegisterPage />} />
        <Route path="/academy/checkin/:qrToken" element={<AcademyCheckInPage />} />
        <Route path="/academy/questions/:shareToken" element={<AcademyAssignmentSubmitPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/create-account" element={<CreateAccount />} />
        <Route path="/verify-page" element={<VerifyPage />} />
        <Route
          path="/reset-email-link"
          element={<VerifyEmailForPasswordReset />}
        />
        <Route path="/create-password" element={<CreatePassword />} />
        <Route path="/create-new-password" element={<CreateNewPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Stays (switch: VITE_FEATURE_STAYS) */}
        {FEATURES.stays && (
          <>
          <Route path={bookingFlowRoutes.staySearch} element={<PartnerStaySearchPage />} />
          <Route path={bookingFlowRoutes.stayResults} element={<StaysSearchResults />} />
          <Route path={bookingFlowRoutes.stayBookingReview} element={<BookingProgress />} />
          <Route path={`${bookingFlowRoutes.stayDetail}/:hotelId`} element={<StaysDetail />} />
          <Route path={bookingFlowRoutes.stayDownload} element={<DownloadStaysPage />} />
          <Route
            path={bookingFlowRoutes.stayConfirmation}
            element={<BookingConfirmationPage />}
          />
          </>
        )}

        {/* FAQ & Customer Support */}
        <Route path="/faqs" element={<FaqPage />} />
        <Route
          path="/chat-with-us"
          element={
            <PrivateRoute>
              <ChatPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/tickets"
          element={
            <PrivateRoute>
              <TicketsPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/tickets/:id"
          element={
            <PrivateRoute>
              <TicketDetailPage />
            </PrivateRoute>
          }
        />

        {/* Protected Routes */}
        <Route
          path="/account"
          element={
            <PrivateRoute>
              <Profile />
            </PrivateRoute>
          }
        />
        <Route
          path="/profile-info"
          element={
            <PrivateRoute>
              <ProfileInfo />
            </PrivateRoute>
          }
        />
        {FEATURES.stays && (
          <Route
            path="/reviews/:hotel_id"
            element={
              <PrivateRoute>
                <ReviewDetails />
              </PrivateRoute>
            }
          />
        )}

        {FEATURES.savedCards && (
          <Route
            path={SAVED_CARDS_PATH}
            element={
              <PrivateRoute>
                <SavedCardsPage />
              </PrivateRoute>
            }
          />
        )}
        <Route
          path="/account/security"
          element={
            <PrivateRoute>
              <Security />
            </PrivateRoute>
          }
        />
        <Route
          path="/account/profile"
          element={
            <PrivateRoute>
              <ProfilePage />
            </PrivateRoute>
          }
        /> 
        {FEATURES.stays && (
          <Route
            path="/account/reviews"
            element={
              <PrivateRoute>
                <ReviewsSettingsPage />
              </PrivateRoute>
            }
          />
        )}

        <Route
          path="/account/update-email"
          element={
            <PrivateRoute>
              <UpdateEmailContainer />
            </PrivateRoute>
          }
        />

        <Route
          path="/account/update-password"
          element={
            <PrivateRoute>
              <UpdatePasswordContainer />
            </PrivateRoute>
          }
        />

        <Route
          path="/account/notifications"
          element={
            <PrivateRoute>
              <NotPreferenceContainer />
            </PrivateRoute>
          }
        />

        <Route
          path="/notification"
          element={
            <PrivateRoute>
              <NotificationContainer />
            </PrivateRoute>
          }
        />

        {/* Favorites and My bookings: only when a product booked on TravelMate is on */}
        {HAS_TRAVELMATE_BOOKINGS && (
          <>
          <Route
            path="/favorites"
            element={
              <PrivateRoute>
                <Favorites />
              </PrivateRoute>
            }
          />

          <Route
            path="/bookings"
            element={
              <PrivateRoute>
                <Bookings />
              </PrivateRoute>
            }
          />
          <Route
            path="/bookings/stays-details"
            element={
              <PrivateRoute>
                <BookingStaysDetailsPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/bookings/transfers-details"
            element={
              <PrivateRoute>
                <BookingTransfersDetails />
              </PrivateRoute>
            }
          />

          </>
        )}

        {/* Hotels */}
        <Route path={hotelsRoutes.home} element={<HotelsPage />} />
        <Route path={hotelsRoutes.results} element={<HotelResultsPage />} />
        <Route path={`${hotelsRoutes.home}/:hotelId`} element={<HotelDetailsPage />} />

        {/* Flights (features.md W0-W11; switch: VITE_FEATURE_FLIGHTS) */}
        {FEATURES.flights && (
          <>
          <Route path={bookingFlowRoutes.flightsLanding} element={<FlightsPage />} />
          <Route path={bookingFlowRoutes.flightResults} element={<FlightResultsPage />} />
          <Route path={bookingFlowRoutes.flightMultiCity} element={<FlightMultiCityPage />} />
          <Route path={bookingFlowRoutes.flightFare} element={<FlightFarePage />} />
          {/* Booking needs an account: sign in before entering traveller details */}
          <Route
            path={bookingFlowRoutes.flightTravellers}
            element={
              <PrivateRoute>
                <FlightTravellersPage />
              </PrivateRoute>
            }
          />
          <Route
            path={bookingFlowRoutes.flightExtras}
            element={
              <PrivateRoute>
                <FlightExtrasPage />
              </PrivateRoute>
            }
          />
          <Route
            path={bookingFlowRoutes.flightReviewAndPay}
            element={
              <PrivateRoute>
                <FlightReviewPayPage />
              </PrivateRoute>
            }
          />
          <Route path={bookingFlowRoutes.flightPaymentReturn} element={<FlightPaymentReturnPage />} />
          <Route
            path={bookingFlowRoutes.flightBookingStatus}
            element={
              <PrivateRoute>
                <FlightBookingStatusPage />
              </PrivateRoute>
            }
          />
          <Route
            path={bookingFlowRoutes.flightBookingManage}
            element={
              <PrivateRoute>
                <FlightManageBookingPage />
              </PrivateRoute>
            }
          />

          </>
        )}

        {/* Transfers (switch: VITE_FEATURE_TRANSFERS) */}
        {FEATURES.transfers && (
          <>
          <Route path={bookingFlowRoutes.transferResults} element={<DisplayCars />} />
          <Route path={`${bookingFlowRoutes.transferDetail}/:transferId`} element={<TransferDetail />} />
          <Route path={bookingFlowRoutes.transferBookingReview} element={<CarOfferPage />} />
          <Route path={bookingFlowRoutes.transferGuestDetails} element={<CarOfferPage />} />
          <Route
            path={bookingFlowRoutes.transferPaymentSuccess}
            element={<CarPaidForPage />}
          />
          <Route
            path={bookingFlowRoutes.transferPaymentFailure}
            element={<CarFailedPayment />}
          />
          <Route
            path={bookingFlowRoutes.transferDownload}
            element={
              <PrivateRoute>
                <DownloadPage />
              </PrivateRoute>
            }
          />

          {/* Legacy airport-taxi routes redirect to the canonical Transfers tab */}
          <Route path="/airport-taxi" element={<Navigate to="/?tab=transfers" replace />} />
          <Route path="/transfer-flow" element={<Navigate to="/?tab=transfers" replace />} />
          </>
        )}
        {/* Anything else, including switched-off products */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      </AppErrorBoundary>
    </>
  );
}

export default App;
