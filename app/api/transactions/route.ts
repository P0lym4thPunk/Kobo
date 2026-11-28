import { NextResponse } from "next/server";
import { authorized } from "@/lib/auth";
import { db } from "@/lib/db";
export function GET(req: Request) {
 if (!authorized(req)) return NextResponse.json({error:"Unauthorized"},{status:401});
 return NextResponse.json({transactions:db.prepare("SELECT sku,signature,amount_minor,mint,recipient,payer,code,status,created_at FROM transactions ORDER BY id DESC LIMIT 50").all(),calls:db.prepare("SELECT sku,outcome,created_at FROM calls ORDER BY id DESC LIMIT 50").all()});
}
