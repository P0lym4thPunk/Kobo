# Kobo

A shop counter that software can use. Kobo sells the codes Nigerian kiosks already sell, WAEC and NECO result checker PINs, airtime and data, and charges per request: an agent's software asks for a code, gets a 402 with the price, pays a fraction of a dollar in USDC on Solana, and gets the code back. No account, no card, no monthly plan.

Ada walks to Musa's kiosk and hands him naira. Musa's client calls Kobo, gets a code, hands it over. Ada never touches crypto and Kobo never touches her cash.

Working today: one confirmed devnet payment 2JDxgaZp6drb83dKC1k1iqvYRUWLr5aQMYc16v4dFkbo5gFiRPXmHrhcME8U9DjKTRj2avoVTdwgcVwAkB1MBk63 returned SAMPLE-WAEC-001-4821, and replaying that signature was rejected with 409.

Not built yet: sample codes instead of a supplier, direct on-chain verification instead of an x402 facilitator, devnet only, local SQLite instead of a hosted database. Demo video: <your link>

## What this MVP includes

- One paid endpoint: `POST /api/purchase`.
- Three read-only endpoints: `GET /api/catalog`, `GET /api/balance`, and `GET /api/transactions`.
- One API key for agent access; no customer accounts or sign-up flow.
- Circle's Solana devnet test token, displayed as `tUSDC`, stands in for USDC. It has no mainnet value.
- Sample codes live in `data/sample-codes.json`; there is no supplier connection.
- The server verifies the submitted signature directly against a confirmed Solana devnet transaction. It checks the treasury token-account owner, configured mint, amount against the requested SKU price, and transaction payer. It ignores memo text and client-supplied payment claims.
- A unique signature constraint rejects replays. The signature insert and sample-code allocation happen in one SQLite transaction.

The route returns an x402-style `402 Payment Required` quote and verifies/settles directly on-chain. The x402 facilitator adapter is the documented next integration step.

## Local demo only

SQLite is stored at `data/app.sqlite` on the local machine. Do not deploy this build to Vercel or another ephemeral serverless filesystem: the database file is not durable there. Keep the first demo local; moving persistence to Turso or Neon is a later task.

## Setup

1. Install Node.js 24 LTS and npm.
2. Copy `.env.example` to `.env`, set a long random `AGENT_API_KEY`, set `TREASURY_ADDRESS` to a wallet you control, and configure a Helius or QuickNode devnet RPC URL. Do not commit `.env`.
3. Copy `.env.agent.example` to `.env.agent`. This file is read only by the local demo client. Keep the Musa key file in the ignored `secrets/` directory; the server code never loads or signs with that private key.
4. Install packages and start the local app:

       npm install
       npm run dev

5. Open `http://localhost:3000` to view the dashboard. It is one page with section links, not separate navigation pages.
6. In another terminal, run the reference agent client script:

       npx tsx scripts/agent.ts WAEC-RESULT-CHECKER

The reference agent client script requests a quote, signs one SPL transfer from its own wallet, confirms it on devnet, prints the transaction signature, and submits that signature for fulfillment. The app releases a sample code only after verification and durable recording. The local wallet is a demo client credential; the service has only its public address and never uses the private key to move funds.

## API shape

- `POST /api/purchase` with `{"sku":"WAEC-RESULT-CHECKER"}` returns a `402` quote with the SKU price, mint, treasury address, and request ID.
- `POST /api/purchase` with `{"sku":"WAEC-RESULT-CHECKER","requestId":"…","signature":"…"}` checks the confirmed transaction from devnet RPC and returns the sample code and signature.
- `GET /api/catalog` lists product SKUs and sample prices.
- `GET /api/balance` reads the configured agent wallet's public on-chain `tUSDC` balance.
- `GET /api/transactions` returns recent calls and fulfilled purchases.

All routes except the public catalog require `Authorization: Bearer <AGENT_API_KEY>`.

## Pricing

`NGN_PER_USDC` is the only conversion constant in `config/pricing.ts`. The example kiosk prices are ₦3,500 for WAEC, ₦1,500 for NECO, ₦1,000 airtime, and ₦500 for 1 GB data. `NGN_PER_USDC` currently defaults to 1,600 NGN per tUSDC.

## Verification and follow-up

- `npm test` checks wrong mint, wrong treasury, insufficient amount, above-price amount, and duplicate-signature rejection.
- `npm run build` checks the Next.js app.
- The same signature later delivered code SAMPLE-WAEC-001-4821 once the verifier was fixed, and replaying it was rejected with 409.
- The current shared devnet RPC can be rate-limited. Configure a Helius or QuickNode devnet endpoint before a recorded demo.
- GitHub is not connected from this folder yet. Before creating a repository, inspect `git status`; secret and local database ignore rules are prepared below. Do not push secrets or wallet files.

## Ignore rules

`.env*` except example templates, `.secrets/`, `secrets/`, `node_modules/`, `.data/`, and local SQLite database files are ignored.
## RPC settings

`SOLANA_RPC_URL` is read from `.env`; the default is the shared Solana devnet RPC (`https://api.devnet.solana.com`). Change that environment value to switch providers without editing code. Each Solana RPC request gets one retry after a 500 ms delay if the first request throws.