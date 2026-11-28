export const NGN_PER_USDC = 1600;

export const PRODUCTS = [
  { sku: "WAEC-RESULT-CHECKER", name: "WAEC Result Checker PIN", ngnPrice: 3500, inventoryKey: "waec" },
  { sku: "NECO-RESULT-CHECKER", name: "NECO Result Checker PIN", ngnPrice: 1500, inventoryKey: "neco" },
  { sku: "MTN-AIRTIME-1000", name: "MTN Airtime ₦1,000", ngnPrice: 1000, inventoryKey: "airtime" },
  { sku: "MTN-DATA-1GB", name: "MTN Data 1GB", ngnPrice: 500, inventoryKey: "data" },
] as const;

export function priceUsdcMinor(ngnPrice: number): number {
  return Math.ceil((ngnPrice / NGN_PER_USDC) * 1_000_000);
}