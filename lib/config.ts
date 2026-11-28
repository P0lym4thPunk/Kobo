import { PublicKey } from "@solana/web3.js";

export const DEVNET = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
export const CIRCLE_DEVNET_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
export function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}
export const config = {
  rpc: () => env("SOLANA_RPC_URL", "https://api.devnet.solana.com"),
  mint: () => new PublicKey(env("PAYMENT_MINT", CIRCLE_DEVNET_MINT)),
  recipient: () => new PublicKey((process.env.TREASURY_ADDRESS ?? env("PAYMENT_RECIPIENT"))),
  apiKey: () => env("AGENT_API_KEY"),
};