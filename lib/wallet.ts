import { PublicKey } from "@solana/web3.js";

export function musaPublicKey(): PublicKey {
  return new PublicKey(process.env.MUSA_WALLET_ADDRESS ?? "");
}