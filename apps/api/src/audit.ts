import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Append-only, hash-chained audit log (each record carries the previous record's hash),
 * so edits or deletions are detectable. Records order attempts, blocks, results and
 * safeguard changes for CFTC Reg 1.31-style retention. Swap the file sink for
 * Postgres + WORM object storage before beta.
 */
export interface AuditRecord {
  ts: string;
  userId: string;
  type: "order.attempt" | "order.blocked" | "order.placed" | "order.cancel" | "order.error" | "safeguards.change" | "geo.blocked";
  data: unknown;
  prev: string;
  hash: string;
}

export interface AuditLog {
  write(userId: string, type: AuditRecord["type"], data: unknown): Promise<AuditRecord>;
  all(): Promise<AuditRecord[]>;
}

function hashOf(r: Omit<AuditRecord, "hash">) {
  return createHash("sha256").update(JSON.stringify([r.ts, r.userId, r.type, r.data, r.prev])).digest("hex");
}

export function verifyChain(records: AuditRecord[]): boolean {
  let prev = "GENESIS";
  for (const r of records) {
    if (r.prev !== prev || hashOf(r) !== r.hash) return false;
    prev = r.hash;
  }
  return true;
}

export function memoryAuditLog(): AuditLog {
  const rows: AuditRecord[] = [];
  return {
    async write(userId, type, data) {
      const base = { ts: new Date().toISOString(), userId, type, data, prev: rows.at(-1)?.hash ?? "GENESIS" };
      const rec = { ...base, hash: hashOf(base) };
      rows.push(rec);
      return rec;
    },
    async all() { return [...rows]; },
  };
}

export async function fileAuditLog(path: string): Promise<AuditLog> {
  await mkdir(dirname(path), { recursive: true });
  let last = "GENESIS";
  try {
    const lines = (await readFile(path, "utf8")).trim().split("\n").filter(Boolean);
    if (lines.length) last = (JSON.parse(lines.at(-1)!) as AuditRecord).hash;
  } catch { /* new file */ }
  let chain = Promise.resolve();
  return {
    write(userId, type, data) {
      const p = chain.then(async () => {
        const base = { ts: new Date().toISOString(), userId, type, data, prev: last };
        const rec = { ...base, hash: hashOf(base) };
        await appendFile(path, JSON.stringify(rec) + "\n");
        last = rec.hash;
        return rec;
      });
      chain = p.then(() => undefined, () => undefined);
      return p;
    },
    async all() {
      try {
        return (await readFile(path, "utf8")).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
      } catch { return []; }
    },
  };
}
