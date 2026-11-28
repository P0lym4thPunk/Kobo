import dotenv from "dotenv";
dotenv.config({ quiet: true });
dotenv.config({ path: process.env.AGENT_ENV_FILE ?? ".env.agent", quiet: true });
import fs from "node:fs";
import { Connection, Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction } from "@solana/spl-token";
import { withRpcRetry } from "../lib/solana-rpc";

const base = process.env.API_URL ?? "http://localhost:3000";
const headers = { "content-type": "application/json", authorization: `Bearer ${process.env.AGENT_API_KEY}` };
const sku = process.argv[2] ?? "WAEC-RESULT-CHECKER";
const first = await fetch(`${base}/api/purchase`, { method: "POST", headers, body: JSON.stringify({ sku }) });
if (first.status !== 402) throw new Error(await first.text());
const quote = await first.json();
const terms = quote.accepts[0];
const keyPath = process.env.MUSA_KEYPAIR_PATH ?? "./secrets/musa-devnet.json";
const key = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, "utf8"))));
const mint = new PublicKey(terms.asset);
const recipient = new PublicKey(terms.payTo);
const connection = new Connection(process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com", "confirmed");
const source = await getAssociatedTokenAddress(mint, key.publicKey, false, TOKEN_PROGRAM_ID);
const destination = await getAssociatedTokenAddress(mint, recipient, true, TOKEN_PROGRAM_ID);
const latest = await withRpcRetry(() => connection.getLatestBlockhash("confirmed"));
const tx = new Transaction().add(
  createAssociatedTokenAccountIdempotentInstruction(key.publicKey, destination, recipient, mint, TOKEN_PROGRAM_ID),
  new TransactionInstruction({ programId: new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"), keys: [], data: Buffer.from(`musa:${terms.requestId}:${sku}`) }),
  createTransferCheckedInstruction(source, mint, destination, key.publicKey, BigInt(terms.amount), 6, [], TOKEN_PROGRAM_ID),
);
tx.feePayer = key.publicKey;
tx.recentBlockhash = latest.blockhash;
tx.sign(key);
const signature = await withRpcRetry(() => connection.sendRawTransaction(tx.serialize()));
const confirmation = await withRpcRetry(() => connection.confirmTransaction({ signature, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight }, "confirmed"));
if (confirmation.value.err) throw new Error(`Transfer failed: ${JSON.stringify(confirmation.value.err)}`);
console.log(`Transaction signature: ${signature}`);
const response = await fetch(`${base}/api/purchase`, { method: "POST", headers, body: JSON.stringify({ sku, requestId: terms.requestId, signature }) });
const result = await response.json();
console.log(JSON.stringify(result, null, 2));
if (!response.ok) process.exitCode = 1;