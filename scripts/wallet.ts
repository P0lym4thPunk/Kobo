import "dotenv/config";
import fs from "node:fs";
import { Keypair } from "@solana/web3.js";
const path=process.env.MUSA_KEYPAIR_PATH??"./secrets/musa-devnet.json";
fs.mkdirSync("./secrets",{recursive:true});
if(!fs.existsSync(path)){const k=Keypair.generate();fs.writeFileSync(path,JSON.stringify([...k.secretKey]),{mode:0o600});}
const key=Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(path,"utf8"))));console.log(key.publicKey.toBase58());
