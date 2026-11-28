import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { PRODUCTS, priceUsdcMinor } from "@/config/pricing";
import { db, seedInventory } from "@/lib/db";
import { authorized } from "@/lib/auth";
import { config } from "@/lib/config";
import { inspectConfirmedPayment } from "@/lib/payment";

const schema = z.object({ sku: z.string(), requestId: z.string().uuid().optional(), signature: z.string().min(80).optional() }).strict();
const now = () => new Date().toISOString();
function recordCall(sku: string, outcome: string) { db.prepare("INSERT INTO calls(agent_id,sku,outcome,created_at) VALUES('musa',?,?,?)").run(sku, outcome, now()); }

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Expected sku and, after payment, requestId and signature" }, { status: 400 });
  const { sku, requestId, signature } = parsed.data;
  const product = PRODUCTS.find((item) => item.sku === sku);
  if (!product) return NextResponse.json({ error: "Unknown SKU" }, { status: 404 });
  seedInventory();
  const amount = priceUsdcMinor(product.ngnPrice);

  if (!signature) {
    const id = randomUUID();
    recordCall(sku, "402 payment required");
    const accepts = {
      scheme: "exact",
      network: process.env.SOLANA_NETWORK ?? "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1",
      asset: config.mint().toBase58(),
      amount: String(amount),
      payTo: config.recipient().toBase58(),
      description: `Sample code ${sku}`,
      mimeType: "application/json",
      requestId: id,
    };
    return NextResponse.json({ error: "Payment Required", x402Version: 2, accepts }, {
      status: 402,
      headers: { "PAYMENT-REQUIRED": Buffer.from(JSON.stringify({ x402Version: 2, accepts: [accepts] })).toString("base64") },
    });
  }

  if (!requestId) return NextResponse.json({ error: "requestId from the 402 response is required" }, { status: 400 });
  try {
    const payment = await inspectConfirmedPayment(signature, amount);
    const fulfill = db.transaction(() => {
      // A UNIQUE signature insert happens before inventory allocation; SQLite rolls both back on any failure.
      db.prepare(`INSERT INTO transactions(signature,agent_id,sku,request_id,amount_minor,mint,recipient,payer,code,status,created_at)
        VALUES(?,?,?,?,?,?,?,?,?,'paid',?)`).run(payment.signature, "musa", sku, requestId, payment.amountMinor, payment.mint, payment.recipient, payment.payer, "PENDING", now());
      const item = db.prepare("SELECT id,code FROM inventory WHERE sku=? AND status='available' ORDER BY id LIMIT 1").get(sku) as { id: number; code: string } | undefined;
      if (!item) throw new Error("Sample inventory exhausted");
      const changed = db.prepare("UPDATE inventory SET status='sold',sold_at=?,sold_to='musa' WHERE id=? AND status='available'").run(now(), item.id);
      if (changed.changes !== 1) throw new Error("Inventory allocation conflict");
      db.prepare("UPDATE transactions SET code=? WHERE signature=?").run(item.code, payment.signature);
      return item.code;
    });
    const code = fulfill();
    console.log(`PURCHASE ${sku} signature=${payment.signature}`);
    recordCall(sku, "fulfilled");
    return NextResponse.json({ sku, code, sample: true, signature: payment.signature, explorer: `https://explorer.solana.com/tx/${payment.signature}?cluster=devnet` });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment verification failed";
    const replay = message.includes("UNIQUE");
    recordCall(sku, replay ? "replay rejected" : "payment rejected");
    return NextResponse.json({ error: replay ? "Transaction signature already used" : message }, { status: replay ? 409 : 402 });
  }
}