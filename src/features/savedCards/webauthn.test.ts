import { describe, expect, it } from "vitest";
import { credentialJson, creationOptions, deviceName, requestOptions, toWebsafe } from "./webauthn";

const bytes = (...values: number[]) => new Uint8Array(values).buffer;
const text = (buffer: unknown) => Array.from(new Uint8Array(buffer as ArrayBuffer));

describe("Face ID (WebAuthn) in the browser", () => {
  it("turns the server's websafe base64 into bytes and back", () => {
    const challenge = toWebsafe(bytes(251, 255, 0, 62, 63));
    expect(challenge).toBe("-_8APj8"); // no "+", "/" or "=" padding
    const opts = creationOptions({
      challenge,
      rp: { id: "travelmateglo.com", name: "TravelMate" },
      user: { id: toWebsafe(bytes(1, 2, 3)), name: "ada@example.com", displayName: "Ada" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      excludeCredentials: [{ id: toWebsafe(bytes(9, 9)), type: "public-key" }],
    });
    expect(text(opts.challenge)).toEqual([251, 255, 0, 62, 63]);
    expect(text(opts.user.id)).toEqual([1, 2, 3]);
    expect(text(opts.excludeCredentials![0].id)).toEqual([9, 9]);
    expect(opts.rp).toEqual({ id: "travelmateglo.com", name: "TravelMate" });

    const req = requestOptions({ challenge, allowCredentials: [{ id: toWebsafe(bytes(7)), type: "public-key" }], userVerification: "required" });
    expect(text(req.allowCredentials![0].id)).toEqual([7]);
    expect(req.userVerification).toBe("required");
  });

  it("sends the browser's answer as the JSON the server reads", () => {
    const answer = {
      id: "cred-1",
      rawId: bytes(1, 2),
      type: "public-key",
      response: { clientDataJSON: bytes(3), authenticatorData: bytes(4), signature: bytes(5), userHandle: null },
    } as unknown as PublicKeyCredential;
    expect(credentialJson(answer)).toEqual({
      id: "cred-1",
      rawId: "AQI",
      type: "public-key",
      response: { clientDataJSON: "Aw", authenticatorData: "BA", signature: "BQ" },
    });
  });

  it("names the device for the account page", () => {
    expect(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iPhone");
    expect(deviceName("Mozilla/5.0 (Linux; Android 15)")).toBe("Android phone");
    expect(deviceName("Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)")).toBe("Mac");
    expect(deviceName("Mozilla/5.0 (Windows NT 10.0; Win64)")).toBe("Windows computer");
  });
});
