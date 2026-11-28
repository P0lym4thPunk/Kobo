import { timingSafeEqual } from "node:crypto";
export function authorized(req: Request): boolean {
 const actual = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
 const expected = process.env.AGENT_API_KEY ?? "";
 if (!actual || !expected) return false;
 const a=Buffer.from(actual), b=Buffer.from(expected);
 return a.length===b.length && timingSafeEqual(a,b);
}
