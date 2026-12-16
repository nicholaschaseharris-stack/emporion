import { KalshiClient, createSigner, parsePrivateKey } from "@emporion/kalshi";
import { buildApp } from "./app.js";
import { fileAuditLog } from "./audit.js";

const env = (process.env.KALSHI_ENV ?? "demo") as "demo" | "prod";
if (env !== "demo" && process.env.EMPORION_ALLOW_PROD !== "yes") {
  throw new Error("Refusing to start against Kalshi prod without EMPORION_ALLOW_PROD=yes");
}
const id = process.env.KALSHI_API_KEY_ID;
const pk = process.env.KALSHI_PRIVATE_KEY;
const kalshi = new KalshiClient({ env, signer: id && pk ? createSigner(id, parsePrivateKey(pk)) : undefined });
const audit = await fileAuditLog(process.env.AUDIT_LOG_PATH ?? "./audit-log/audit.jsonl");

const app = buildApp({ kalshi, audit });
await app.listen({ port: Number(process.env.API_PORT ?? 8787), host: "0.0.0.0" });
