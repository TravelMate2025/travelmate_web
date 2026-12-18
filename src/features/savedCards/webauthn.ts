// Face ID / Touch ID / fingerprint / Windows Hello in the browser (WebAuthn).
// The server sends options with binary fields as websafe base64; the browser
// wants ArrayBuffers, and its answer goes back as websafe base64 again.

const toBytes = (value: string): ArrayBuffer => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
};

export const toWebsafe = (buffer: ArrayBuffer | ArrayBufferView): string => {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// The browser's own option types, taken from navigator.credentials
type CreationOptions = NonNullable<NonNullable<Parameters<typeof navigator.credentials.create>[0]>["publicKey"]>;
type RequestOptions = NonNullable<NonNullable<Parameters<typeof navigator.credentials.get>[0]>["publicKey"]>;
type CredentialDescriptor = NonNullable<CreationOptions["excludeCredentials"]>[number];

type Descriptor = { id: string; type: string; transports?: string[] };

const descriptors = (list: unknown): CredentialDescriptor[] | undefined =>
  Array.isArray(list)
    ? (list as Descriptor[]).map((d) => ({ ...d, id: toBytes(d.id), type: "public-key" }) as CredentialDescriptor)
    : undefined;

export const creationOptions = (publicKey: Record<string, unknown>): CreationOptions => {
  const user = publicKey.user as { id: string; name: string; displayName: string };
  return {
    ...(publicKey as unknown as CreationOptions),
    challenge: toBytes(publicKey.challenge as string),
    user: { ...user, id: toBytes(user.id) },
    excludeCredentials: descriptors(publicKey.excludeCredentials),
  };
};

export const requestOptions = (publicKey: Record<string, unknown>): RequestOptions => ({
  ...(publicKey as unknown as RequestOptions),
  challenge: toBytes(publicKey.challenge as string),
  allowCredentials: descriptors(publicKey.allowCredentials),
});

/** The browser's answer as the JSON the server reads (fido2's websafe base64). */
export const credentialJson = (credential: PublicKeyCredential) => {
  const response = credential.response as AuthenticatorAttestationResponse & AuthenticatorAssertionResponse;
  const body: Record<string, string> = { clientDataJSON: toWebsafe(response.clientDataJSON) };
  if ("attestationObject" in response && response.attestationObject) body.attestationObject = toWebsafe(response.attestationObject);
  if ("authenticatorData" in response && response.authenticatorData) body.authenticatorData = toWebsafe(response.authenticatorData);
  if ("signature" in response && response.signature) body.signature = toWebsafe(response.signature);
  if ("userHandle" in response && response.userHandle) body.userHandle = toWebsafe(response.userHandle);
  return { id: credential.id, rawId: toWebsafe(credential.rawId), type: credential.type, response: body };
};

/** Whether this device has Face ID / Touch ID / fingerprint / Windows Hello for websites. */
export const deviceCanUseFaceId = async (): Promise<boolean> => {
  try {
    return typeof window !== "undefined" && "PublicKeyCredential" in window
      ? await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
      : false;
  } catch {
    return false;
  }
};

/** The customer closed or cancelled the Face ID prompt (not an error to show). */
export const isCancelled = (error: unknown) => error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError");

/** A short name for this device, shown in Account → Saved cards. */
export const deviceName = (userAgent: string = typeof navigator !== "undefined" ? navigator.userAgent : ""): string => {
  if (/iPhone/.test(userAgent)) return "iPhone";
  if (/iPad/.test(userAgent)) return "iPad";
  if (/Android/.test(userAgent)) return "Android phone";
  if (/Macintosh|Mac OS X/.test(userAgent)) return "Mac";
  if (/Windows/.test(userAgent)) return "Windows computer";
  return "This device";
};

// Which of the customer's Face ID devices is THIS browser (device-level, like
// recent searches: kept on logout, keyed by user so people sharing a browser
// don't mix them up).
const deviceKey = (userId: string | number) => `tm_faceid_device_${userId}`;
export const thisDevicePasskey = (userId: string | number | null | undefined) =>
  userId == null ? null : localStorage.getItem(deviceKey(userId));
export const rememberThisDevice = (userId: string | number, passkeyId: string) => localStorage.setItem(deviceKey(userId), passkeyId);
export const forgetThisDevice = (userId: string | number) => localStorage.removeItem(deviceKey(userId));
