import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App";
import { Provider } from "react-redux";
import { persistor, store } from "./store";
import { injectStore } from "./api/services/api";
import { PersistGate } from "redux-persist/integration/react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { ThemeProvider } from "@mui/material/styles";

import { NotificationProvider } from "./features/account/components/notifications/NotificationProvider";
import ScrollToTop from "./ScrollToTop";
import { muiTheme } from "./theme/muiTheme";
import { listenForNewRelease } from "./newRelease";
import { initGoogleAds } from "./analytics/googleAds";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
if (!googleClientId) {
  // Log a dev-time warning so deploys include the env var
  console.warn("VITE_GOOGLE_CLIENT_ID is not set. Google OAuth will not function.");
}

injectStore(store);
// An open page after a new release: reload into it instead of "Something went wrong"
listenForNewRelease();
// Google Ads tag, with advertising cookies off until the visitor accepts (CookieConsent)
initGoogleAds();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={googleClientId}>
      <ThemeProvider theme={muiTheme}>
        <Provider store={store}>
          <PersistGate loading={null} persistor={persistor}>
            <NotificationProvider>
              <BrowserRouter>
                <ScrollToTop />
                <App />
              </BrowserRouter>
            </NotificationProvider>
          </PersistGate>
        </Provider>
      </ThemeProvider>
    </GoogleOAuthProvider>
  </StrictMode>
);
