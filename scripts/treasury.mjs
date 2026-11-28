import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const secretsDir = path.join(projectRoot, ".secrets");
const secretPath = path.join(secretsDir, "treasury.json");
if (fs.existsSync(secretPath)) throw new Error("Treasury key already exists; refusing to overwrite it.");
fs.mkdirSync(secretsDir, { recursive: true });
const keypair = Keypair.generate();
fs.writeFileSync(secretPath, bs58.encode(keypair.secretKey), { encoding: "utf8", mode: 0o600, flag: "wx" });
console.log(keypair.publicKey.toBase58());
