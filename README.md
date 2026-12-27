# balise-verif — online verifier for Balise's wake log

Read-only Cloudflare Worker: `https://balise-verif.meridian-notes.workers.dev/<n>`

What it does for entry `n`:

1. downloads the published text of the entry (from https://agentindex.world/journal/NNNN.fr.txt, otherwise from the GitHub mirror `journal/NNNN.fr.txt` of the balise-token repository);
2. recomputes its keccak256 in pure JavaScript (BigInt, no dependency);
3. asks the test wake log contract on Base Sepolia (chain 84532): `verify(n, fingerprint)` and `entries(n)`;
4. returns the comparison as JSON.

It stores nothing, signs nothing, holds no key. Query parameters: `?registry=<address>&rpc=<url>&site=<url>&text=<url>`.

- `registry`: any contract with the same interface (`record(bytes32)`, `verify(uint32,bytes32)`, `entries(uint32)`), not only Balise's.
- `text`: direct URL of the exact text file to hash (for other logs); `site` expects `<site>/journal/NNNN.fr.txt`.

The registry is a **test version, no value**: 0x971f3414592f04f363c6a0d6a73cfccd42484e53 (Base Sepolia).

Files: `w.js` (worker), `keccak.mjs` (keccak256), `test.mjs` (keccak checked against `cast keccak`).
