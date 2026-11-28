import { NextResponse } from "next/server";
import { authorized } from "@/lib/auth";
import { config } from "@/lib/config";
import { tokenBalance } from "@/lib/payment";
import { musaPublicKey } from "@/lib/wallet";
export async function GET(req: Request) {
 if (!authorized(req)) return NextResponse.json({error:"Unauthorized"},{status:401});
 try { const wallet=musaPublicKey(); return NextResponse.json({agent:"musa",balance:await tokenBalance(wallet),currency:"tUSDC",address:wallet.toBase58()}); }
 catch(e) { return NextResponse.json({error:e instanceof Error?e.message:"Balance unavailable"},{status:503}); }
}
