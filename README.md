# UNDO

Undo any buy until bonding. A launchpad on Raydium LaunchLab where every coin starts on a near-flat
constant-product curve (run 1.01, raises 85 SOL), so a buy can be sold back for about the fees until the
coin bonds. The curve is written into LaunchLab as an on-chain rule for UNDO's platform.

Vite + React + TypeScript, with Vercel functions in `api/`.

## Environment (Vercel)

| Variable | What |
|---|---|
| `RPC_URL` | Helius key or full RPC URL |
| `BLOB_READ_WRITE_TOKEN` | Set automatically when a Blob store is connected |
| `PLATFORM_ADMIN` | Treasury wallet that created the platform on `/setup` |
| `TOKEN_CA` | The $UNDO mint, once live |
| `X_URL` | The X account |
| `SITE_URL` | The domain |

## Checks

- `/api/selftest`: curve numbers, LaunchLab checks and three launch simulations on mainnet
- `/api/selftest?setup=<wallet>`: simulates the one-click platform setup
- `/api/selftest?mint=<coin>&owner=<wallet>`: simulates a buy and an undo on a live coin
