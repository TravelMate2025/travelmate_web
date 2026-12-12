import api, { API_BASE_URL } from "./api";

/** Live connections (chat, notifications) go to the same server as the API:
 *  https://host/api → wss://host/ws. VITE_WS_BASE_URL overrides it; without
 *  this, a build missing that variable connected to 127.0.0.1. */
export const wsBaseFrom = (apiBase: string): string => {
  const url = new URL(apiBase);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = url.pathname.replace(/\/api\/?$/, "") + "/ws";
  return url.toString().replace(/\/$/, "");
};

const WS_BASE_URL = (import.meta.env.VITE_WS_BASE_URL || wsBaseFrom(API_BASE_URL)).replace(/\/$/, "");

// Browsers can't send an Authorization header on a WebSocket handshake. Rather
// than putting the access token in the URL (where proxies and servers log it),
// fetch a single-use ticket that expires within seconds and connect with that.
export const getTicketedWsUrl = async (path: string): Promise<string> => {
  const res = await api.post<{ ticket: string }>("/auth/ws-ticket/");
  return `${WS_BASE_URL}${path}?ticket=${encodeURIComponent(res.data.ticket)}`;
};
