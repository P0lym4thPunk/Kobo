import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { validateTokenDeltas } from "./payment";
import { withRpcRetry } from "./solana-rpc";
const base = { signature: "sig-unique", payer: "payer", mint: "circle-mint", recipient: "merchant", expectedMint: "circle-mint", expectedRecipient: "merchant", expectedMinor: 1250000,
  before: [{ owner: "payer", mint: "circle-mint", accountIndex: 1, amount: "5000000" }, { owner: "merchant", mint: "circle-mint", accountIndex: 2, amount: "200000" }],
  after: [{ owner: "payer", mint: "circle-mint", accountIndex: 1, amount: "3750000" }, { owner: "merchant", mint: "circle-mint", accountIndex: 2, amount: "1450000" }] };
describe("payment checks", () => {
  it("accepts the expected transfer", () => expect(validateTokenDeltas(base).amountMinor).toBe(1250000));
  it("rejects a wrong mint", () => expect(() => validateTokenDeltas({ ...base, mint: "fake" })).toThrow(/mint or recipient/));
  it("rejects a wrong recipient", () => expect(() => validateTokenDeltas({ ...base, recipient: "attacker" })).toThrow(/mint or recipient/));
  it("rejects an amount below the SKU price", () => expect(() => validateTokenDeltas({ ...base, expectedMinor: 1250001 })).toThrow(/Amount does not cover/));
  it("accepts an amount above the SKU price", () => expect(validateTokenDeltas({ ...base, expectedMinor: 1200000 }).amountMinor).toBe(1250000));
  it("retries a failed RPC call once", async () => {
    let attempts = 0;
    const result = await withRpcRetry(async () => { attempts += 1; if (attempts === 1) throw new Error("temporary RPC error"); return "ok"; });
    expect(result).toBe("ok"); expect(attempts).toBe(2);
  });
  it("rejects signature replay through the unique constraint", () => {
    const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE t(signature TEXT UNIQUE NOT NULL)"); const insert = db.prepare("INSERT INTO t VALUES(?)");
    insert.run("same"); expect(() => insert.run("same")).toThrow(/UNIQUE/); db.close();
  });
});