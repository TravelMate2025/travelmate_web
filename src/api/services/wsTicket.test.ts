import { describe, expect, it, vi } from "vitest";

vi.mock("./api", () => ({ default: { post: vi.fn() }, API_BASE_URL: "https://staging-api.travelmateglo.com/api" }));

import { wsBaseFrom } from "./wsTicket";

describe("wsBaseFrom", () => {
  it("uses the API's server for live connections", () => {
    expect(wsBaseFrom("https://staging-api.travelmateglo.com/api")).toBe("wss://staging-api.travelmateglo.com/ws");
    expect(wsBaseFrom("https://travelmate-backend-staging.onrender.com/api/")).toBe("wss://travelmate-backend-staging.onrender.com/ws");
    expect(wsBaseFrom("http://127.0.0.1:8000/api")).toBe("ws://127.0.0.1:8000/ws");
  });
});
