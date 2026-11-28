import { NextResponse } from "next/server";
import { PRODUCTS, NGN_PER_USDC, priceUsdcMinor } from "@/config/pricing";
export function GET() { return NextResponse.json({ currency: "tUSDC", ngnPerUsdc: NGN_PER_USDC, products: PRODUCTS.map(p=>({sku:p.sku,name:p.name,ngnPrice:p.ngnPrice,priceMinor:priceUsdcMinor(p.ngnPrice),sample:true})) }); }
