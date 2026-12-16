import { createPrivateKey, sign, constants, type KeyObject } from "node:crypto";

/**
 * Parses a Kalshi API private key. Accepts:
 *  - full PEM text (RSA or Ed25519)
 *  - a PEM with literal "\n" escapes (common in env vars)
 *  - the base64 body of a PKCS#8 key on one line (no header/footer)
 */
export function parsePrivateKey(raw: string): KeyObject {
  const text = raw.trim().replace(/\\n/g, "\n");
  const key = text.includes("-----BEGIN")
    ? createPrivateKey(text)
    : createPrivateKey({ key: Buffer.from(text.replace(/\s+/g, ""), "base64"), format: "der", type: "pkcs8" });
  if (key.asymmetricKeyType !== "rsa" && key.asymmetricKeyType !== "ed25519") {
    throw new Error(`Unsupported Kalshi key type: ${key.asymmetricKeyType}`);
  }
  return key;
}

export interface Signer {
  headers(method: string, path: string, now?: number): Record<string, string>;
}

/** Signs `${timestampMs}${METHOD}${path}` (path without query string). */
export function createSigner(apiKeyId: string, privateKey: KeyObject): Signer {
  return {
    headers(method, path, now = Date.now()) {
      const ts = String(now);
      const pathOnly = path.split("?")[0]!;
      const msg = Buffer.from(ts + method.toUpperCase() + pathOnly, "utf8");
      const sig =
        privateKey.asymmetricKeyType === "ed25519"
          ? sign(null, msg, privateKey)
          : sign("sha256", msg, {
              key: privateKey,
              padding: constants.RSA_PKCS1_PSS_PADDING,
              saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
            });
      return {
        "KALSHI-ACCESS-KEY": apiKeyId,
        "KALSHI-ACCESS-TIMESTAMP": ts,
        "KALSHI-ACCESS-SIGNATURE": sig.toString("base64"),
      };
    },
  };
}
