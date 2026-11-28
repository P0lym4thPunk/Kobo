import { Connection, PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { config } from "./config";
import { withRpcRetry } from "./solana-rpc";

export type ChainPayment = { signature: string; payer: string; amountMinor: number; mint: string; recipient: string };
type TokenBalance = { owner: string; mint: string; accountIndex: number; amount: string };

export function validateTokenDeltas(input: { signature: string; payer: string; mint: string; recipient: string; before: TokenBalance[]; after: TokenBalance[]; expectedMint: string; expectedRecipient: string; expectedMinor: number }): ChainPayment {
  const { signature, payer, mint, recipient, before, after, expectedMint, expectedRecipient, expectedMinor } = input;
  if (mint !== expectedMint || recipient !== expectedRecipient) throw new Error("Wrong mint or recipient");
  const received = after.reduce((sum, post) => {
    if (post.mint !== expectedMint || post.owner !== expectedRecipient) return sum;
    const prior = before.find((pre) => pre.accountIndex === post.accountIndex)?.amount ?? "0";
    const delta = BigInt(post.amount) - BigInt(prior);
    return sum + (delta > 0n ? delta : 0n);
  }, 0n);
  const paid = before.filter((balance) => balance.owner === payer && balance.mint === expectedMint).reduce((sum, balance) => sum + BigInt(balance.amount), 0n)
    - after.filter((balance) => balance.owner === payer && balance.mint === expectedMint).reduce((sum, balance) => sum + BigInt(balance.amount), 0n);
  if (received < BigInt(expectedMinor) || paid < BigInt(expectedMinor)) throw new Error("Amount does not cover the price or payer is invalid");
  if (received > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Payment amount is outside supported range");
  return { signature, payer, amountMinor: Number(received), mint, recipient };
}

export async function inspectConfirmedPayment(signature: string, expectedMinor: number): Promise<ChainPayment> {
  const connection = new Connection(config.rpc(), "confirmed");
  const status = (await withRpcRetry(() => connection.getSignatureStatuses([signature], { searchTransactionHistory: true }))).value[0];
  if (!status || status.err || !["confirmed", "finalized"].includes(status.confirmationStatus ?? "")) throw new Error("Transaction is not confirmed successfully");
  const tx = await withRpcRetry(() => connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }));
  if (!tx || !tx.meta || tx.meta.err) throw new Error("Transaction is not confirmed successfully");

  const keys = tx.transaction.message.getAccountKeys({ accountKeysFromLookups: tx.meta.loadedAddresses });
  const payerKey = keys.get(0);
  if (!payerKey || tx.transaction.signatures[0] !== signature) throw new Error("Transaction payer could not be verified");
  const expectedMint = config.mint().toBase58();
  const expectedRecipient = config.recipient().toBase58();
  const before: TokenBalance[] = (tx.meta.preTokenBalances ?? []).map((balance) => ({ owner: balance.owner ?? "", mint: balance.mint, accountIndex: balance.accountIndex, amount: balance.uiTokenAmount.amount }));
  const after: TokenBalance[] = (tx.meta.postTokenBalances ?? []).map((balance) => ({ owner: balance.owner ?? "", mint: balance.mint, accountIndex: balance.accountIndex, amount: balance.uiTokenAmount.amount }));

  const treasuryReceipts = after.filter((post) => {
    if (post.owner !== expectedRecipient) return false;
    const prior = before.find((pre) => pre.accountIndex === post.accountIndex)?.amount ?? "0";
    return BigInt(post.amount) > BigInt(prior);
  });
  if (treasuryReceipts.length === 0) throw new Error("No token transfer to the treasury was found");
  const matchingMint = treasuryReceipts.some((balance) => balance.mint === expectedMint);
  if (!matchingMint) throw new Error("Wrong mint");
  for (const balance of treasuryReceipts.filter((item) => item.mint === expectedMint)) {
    if (!keys.get(balance.accountIndex)) throw new Error("Treasury token account could not be verified");
  }
  const actualMint = treasuryReceipts.find((balance) => balance.mint === expectedMint)!.mint;
  return validateTokenDeltas({ signature, payer: payerKey.toBase58(), mint: actualMint, recipient: expectedRecipient, before, after, expectedMint, expectedRecipient, expectedMinor });
}

export async function tokenBalance(owner: PublicKey): Promise<number> {
  const connection = new Connection(config.rpc(), "confirmed");
  const mint = config.mint();
  for (const program of [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
    try {
      const ata = getAssociatedTokenAddressSync(mint, owner, true, program);
      const account = await withRpcRetry(() => getAccount(connection, ata, "confirmed", program));
      return Number(account.amount) / 1_000_000;
    } catch {}
  }
  return 0;
}