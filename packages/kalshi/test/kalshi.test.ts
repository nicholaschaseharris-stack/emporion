import { describe, expect, it } from "vitest";
import { generateKeyPairSync, verify, constants } from "node:crypto";
import {
  allInCost, centsToDollars, createSigner, estimateFill, isFinanceMarket, kalshiFeeCents, normalizeBook, parsePrivateKey,
} from "../src/index.js";

describe("fees", () => {
  it("matches Kalshi taker schedule examples", () => {
    expect(kalshiFeeCents({ priceCents: 50, count: 100, taker: true })).toBe(175);
    expect(kalshiFeeCents({ priceCents: 50, count: 1, taker: true })).toBe(2); // 1.75c rounds up
    expect(kalshiFeeCents({ priceCents: 1, count: 1, taker: true })).toBe(1);
  });
  it("charges no maker fee on plain quadratic series", () => {
    expect(kalshiFeeCents({ priceCents: 40, count: 10, taker: false })).toBe(0);
    expect(kalshiFeeCents({ priceCents: 50, count: 100, taker: false, feeType: "quadratic_with_maker_fees" })).toBe(44);
  });
  it("rejects bad input", () => {
    expect(() => kalshiFeeCents({ priceCents: 0, count: 1, taker: true })).toThrow();
    expect(() => kalshiFeeCents({ priceCents: 50, count: 1.5, taker: true })).toThrow();
  });
  it("builds an all-in ticket", () => {
    const c = allInCost({ priceCents: 42, count: 10, taker: true, emporionFeePerContractCents: 1 });
    expect(c.contractsCents).toBe(420);
    expect(c.exchangeFeeCents).toBe(18); // 0.07*10*.42*.58 = $0.1705 -> rounds up to 18c
    expect(c.totalCents).toBe(420 + c.exchangeFeeCents + 10);
    expect(c.maxPayoutCents).toBe(1000);
    expect(centsToDollars(c.totalCents)).toMatch(/^\$\d+\.\d{2}$/);
  });
});

describe("finance filter", () => {
  it("allows finance series and blocks everything else", () => {
    expect(isFinanceMarket("KXINXU-26DEC17H1000-T7019.9999")).toBe(true);
    expect(isFinanceMarket("KXBTCD-26DEC1701-T52799.99")).toBe(true);
    expect(isFinanceMarket("KXNFLGAME-26DEC20-KC")).toBe(false);
    expect(isFinanceMarket("KXFALLOUTRELEASE-27")).toBe(false);
  });
});

describe("orderbook", () => {
  const book = normalizeBook({ yes_dollars: [["0.4000", "10"], ["0.4100", "5"]], no_dollars: [["0.5500", "3"], ["0.5700", "4"]] });
  it("derives yes asks from no bids", () => {
    expect(book.yesBids[0]).toEqual({ priceCents: 41, size: 5 });
    expect(book.yesAsks[0]).toEqual({ priceCents: 43, size: 4 });
    expect(book.spreadCents).toBe(2);
  });
  it("walks the book", () => {
    const f = estimateFill(book, "yes", 6);
    expect(f).toEqual({ filled: 6, unfilled: 0, costCents: 4 * 43 + 2 * 45, worstPriceCents: 45 });
  });
});

describe("signing", () => {
  it("signs ed25519 keys given as base64 DER body", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const b64 = privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
    const h = createSigner("kid", parsePrivateKey(b64)).headers("GET", "/trade-api/v2/portfolio/balance?x=1", 1700000000000);
    expect(h["KALSHI-ACCESS-TIMESTAMP"]).toBe("1700000000000");
    const ok = verify(null, Buffer.from("1700000000000GET/trade-api/v2/portfolio/balance"), publicKey, Buffer.from(h["KALSHI-ACCESS-SIGNATURE"]!, "base64"));
    expect(ok).toBe(true);
  });
  it("signs RSA PEM keys with PSS", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const pem = privateKey.export({ format: "pem", type: "pkcs8" }).toString().replace(/\n/g, "\\n");
    const h = createSigner("kid", parsePrivateKey(pem)).headers("POST", "/trade-api/v2/portfolio/orders", 1);
    const ok = verify("sha256", Buffer.from("1POST/trade-api/v2/portfolio/orders"), {
      key: publicKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
    }, Buffer.from(h["KALSHI-ACCESS-SIGNATURE"]!, "base64"));
    expect(ok).toBe(true);
  });
});

import { toYesBook } from "../src/index.js";
describe("v2 book mapping", () => {
  it("maps sides", () => {
    expect(toYesBook("yes", "buy", 42)).toEqual({ bookSide: "bid", yesPriceCents: 42 });
    expect(toYesBook("yes", "sell", 42)).toEqual({ bookSide: "ask", yesPriceCents: 42 });
    expect(toYesBook("no", "buy", 30)).toEqual({ bookSide: "ask", yesPriceCents: 70 });
    expect(toYesBook("no", "sell", 30)).toEqual({ bookSide: "bid", yesPriceCents: 70 });
  });
});
