import { db, seedInventory } from "@/lib/db";
import { PRODUCTS, NGN_PER_USDC } from "@/config/pricing";
import { config } from "@/lib/config";
import { Connection } from "@solana/web3.js";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { musaPublicKey } from "@/lib/wallet";
import { withRpcRetry } from "@/lib/solana-rpc";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Purchase = { sku: string; signature: string; amount_minor: number; code: string; created_at: string };
type Call = { sku: string; outcome: string; created_at: string };
type InventoryCount = { sku: string; count: number };

export default async function Dashboard() {
  seedInventory();
  const purchases = db.prepare("SELECT sku,signature,amount_minor,code,created_at FROM transactions ORDER BY id DESC LIMIT 8").all() as Purchase[];
  const calls = db.prepare("SELECT sku,outcome,created_at FROM calls ORDER BY id DESC LIMIT 8").all() as Call[];
  const rejectedCalls = calls.filter((call) => call.outcome === "payment rejected");
  const inventory = db.prepare("SELECT sku,COUNT(*) count FROM inventory WHERE status='available' GROUP BY sku").all() as InventoryCount[];
  let balance = "Unavailable";
  let walletAddress = "Wallet address not configured";
  try {
    const wallet = musaPublicKey();
    walletAddress = wallet.toBase58();
    const connection = new Connection(config.rpc(), "confirmed");
    const tokenAccount = getAssociatedTokenAddressSync(config.mint(), wallet, true);
    const account = await withRpcRetry(() => getAccount(connection, tokenAccount, "confirmed"));
    balance = `${(Number(account.amount) / 1e6).toFixed(2)} tUSDC`;
  } catch {}

  return <main className="shell" id="top">
    <header className="topbar">
      <a className="brand" href="#top"><span className="brandMark">K</span><span>Kobo<span className="brandBang">!</span></span></a>
      <nav aria-label="Dashboard sections"><a href="#overview">Overview</a><a href="#catalog">Catalog</a><a href="#activity">Activity</a></nav>
      <span className="network"><i /> Solana Devnet</span>
    </header>

    <section className="hero" id="overview">
      <div><p className="eyebrow">AGENT COMMERCE · LOCAL DEMO</p><h1>Software buys WAEC pins, airtime and data, one request at a time.</h1><p className="heroCopy">Musa’s agent pays for a digital code only when it needs one. Ada gets the code from Musa, without touching crypto.</p></div>
      <aside className="flowCard"><p className="cardEyebrow">ONE REQUEST · ONE PAYMENT</p><div className="flowStep"><span>01</span><div><b>Agent asks</b><small>POST /api/purchase</small></div></div><div className="flowStep"><span>02</span><div><b>Agent pays</b><small>One tUSDC transfer on devnet</small></div></div><div className="flowStep"><span>03</span><div><b>Code is returned</b><small>Sample inventory only</small></div></div></aside>
    </section>

    <section className="metrics" aria-label="Agent overview">
      <article className="metric"><span>Agent wallet balance</span><strong>{balance}</strong><small className="walletAddress">{walletAddress}</small></article>
      <article className="metric"><span>Completed purchases</span><strong>{purchases.length.toString().padStart(2, "0")}</strong><small>Each delivery has a transaction signature</small></article>
      <article className="metric"><span>Agent access</span><strong>API key</strong><small>No account sign-up or login page</small></article>
    </section>

    <section className="panel catalogPanel" id="catalog">
      <div className="sectionHeading"><div><p className="eyebrow">READY FOR AGENTS</p><h2>Sample catalog</h2><p>Prices use one shared rate: {NGN_PER_USDC.toLocaleString()} NGN per tUSDC.</p></div><span className="sampleTag">SAMPLE CODES</span></div>
      <div className="catalog">{PRODUCTS.map((product) => <article className="product" key={product.sku}><div className="productIcon">{product.sku.startsWith("WAEC") ? "W" : product.sku.startsWith("NECO") ? "N" : "₦"}</div><div className="productInfo"><strong>{product.name}</strong><small>{product.sku}</small></div><div className="price"><b>₦{product.ngnPrice.toLocaleString()}</b><small>{(product.ngnPrice / NGN_PER_USDC).toFixed(4)} tUSDC</small></div></article>)}</div>
      <p className="catalogNote">The dashboard is read-only. An agent purchases through the API; every returned code is labeled as sample data.</p>
    </section>

    <section className="lowerGrid" id="activity">
      <section className="panel"><div className="sectionHeading compact"><div><p className="eyebrow">SETTLED ON-CHAIN</p><h2>Recent purchases</h2></div><span className="countTag">{purchases.length} logged</span></div>
        {purchases.length === 0 ? <div className="empty"><span>↗</span><p>No completed purchases yet.</p><small>Successful API deliveries will appear here with their signatures.</small></div> : <div className="rows">{purchases.map((purchase) => <article className="row" key={purchase.signature}><div><strong>{purchase.sku}</strong><small>Delivered sample code: {purchase.code} · {new Date(purchase.created_at).toLocaleString()}</small><a className="signature" href={`https://explorer.solana.com/tx/${purchase.signature}?cluster=devnet`} target="_blank" rel="noreferrer">{purchase.signature}</a></div><span>{(purchase.amount_minor / 1e6).toFixed(4)} tUSDC</span></article>)}</div>}
      </section>
      <section className="panel"><div className="sectionHeading compact"><div><p className="eyebrow">LIVE OPERATIONS</p><h2>Calls & inventory</h2></div><span className="countTag">{calls.length} recent</span></div>
        <h3>Recent API calls</h3>{calls.length === 0 ? <p className="emptyLine">Requests will appear here.</p> : <div className="rows callRows">{calls.slice(0, 5).map((call, index) => <article className="callRow" key={`${call.created_at}-${index}`}><div><strong>{call.sku}</strong><small>{new Date(call.created_at).toLocaleString()}</small></div><span>{call.outcome === "payment rejected" ? (rejectedCalls.indexOf(call) === 1 ? "test attempt: wrong memo" : "test attempt: invalid payment") : call.outcome}</span></article>)}</div>}
        <h3 className="stockTitle">Sample codes in stock</h3>{PRODUCTS.map((product) => <p className="stock" key={product.sku}><span>{product.name}</span><b>{inventory.find((item) => item.sku === product.sku)?.count ?? 0}</b></p>)}
      </section>
    </section>

    <footer><span className="footerDot" /> Demo mode · Circle’s Solana devnet test token is shown as tUSDC. No real supplier is connected; all codes are illustrative.</footer>
  </main>;
}