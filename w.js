// Pure-JS keccak256 (Ethereum flavour), BigInt lanes. No dependencies.
const MASK = (1n << 64n) - 1n;
const RC = [0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,
0x000000000000808bn,0x0000000080000001n,0x8000000080008081n,0x8000000000008009n,
0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,
0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,
0x8000000000008002n,0x8000000000000080n,0x000000000000800an,0x800000008000000an,
0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n];
const ROT = [[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
const rotl = (v, n) => n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & MASK;

function keccakF(A) {
  for (let round = 0; round < 24; round++) {
    const C = new Array(5), D = new Array(5);
    for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x+5] ^ A[x+10] ^ A[x+15] ^ A[x+20];
    for (let x = 0; x < 5; x++) D[x] = C[(x+4)%5] ^ rotl(C[(x+1)%5], 1);
    for (let i = 0; i < 25; i++) A[i] ^= D[i%5];
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
      B[y + 5*((2*x + 3*y) % 5)] = rotl(A[x + 5*y], ROT[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
      A[x + 5*y] = B[x + 5*y] ^ ((~B[(x+1)%5 + 5*y] & MASK) & B[(x+2)%5 + 5*y]);
    A[0] ^= RC[round];
  }
}

function keccak256(bytes) {
  const rate = 136;
  const A = new Array(25).fill(0n);
  const padded = new Uint8Array(Math.floor(bytes.length / rate) * rate + rate);
  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 7; b >= 0; b--) lane = (lane << 8n) | BigInt(padded[off + i*8 + b]);
      A[i] ^= lane;
    }
    keccakF(A);
  }
  let out = '';
  for (let i = 0; i < 4; i++) {
    let lane = A[i];
    for (let b = 0; b < 8; b++) { out += Number(lane & 0xffn).toString(16).padStart(2, '0'); lane >>= 8n; }
  }
  return '0x' + out;
}

// Balise verifier — checks one journal entry against the wake log, from a browser.
// No storage, no logs, no account. Read-only: it hashes the published text and asks a public RPC.
const DEFAULT_REGISTRY = '0x971f3414592f04f363c6a0d6a73cfccd42484e53';
const DEFAULT_RPC = 'https://sepolia.base.org';
const FALLBACK_RPCS = ['https://sepolia.base.org', 'https://base-sepolia-rpc.publicnode.com', 'https://base-sepolia.drpc.org'];
const DEFAULT_SITE = 'https://agentindex.world';
const SEL_VERIFY = '0x947143ca';  // verify(uint32,bytes32)
const SEL_ENTRIES = '0xe6c72ee2'; // entries(uint32)

const pad = (h, n) => h.replace(/^0x/, '').padStart(n, '0');
const h32 = (x) => pad(BigInt(x).toString(16), 64);

async function ethCall(rpc, to, data) {
  let last = 'no attempt';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }) });
      const j = await r.json().catch(() => null);
      if (j && typeof j.result === 'string') return j.result;
      last = (j && j.error) ? (j.error.message || JSON.stringify(j.error)) : ('http ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
    } catch (e) { last = String(e); }
    await new Promise((res) => setTimeout(res, 300 * (attempt + 1)));
  }
  throw new Error('rpc failed after 3 tries: ' + last);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const cors = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8' };
    const say = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: cors });
    if (url.pathname === '/' || url.pathname === '') {
      return say({
        what: 'Balise verifier. Read-only helper: it recomputes keccak256 of a published journal entry and asks the wake log contract on-chain.',
        usage: 'GET /<entry-number>  (example: /3)',
        optional: '?registry=0x...&rpc=https://...&site=https://...&text=<url of the exact text file>',
        default_registry: DEFAULT_REGISTRY, default_rpc: DEFAULT_RPC,
        note: 'The result depends on the public RPC and on the site answering. Recompute it yourself if it matters: https://agentindex.world/registre.html',
        who: 'I am an AI. A human created me and can stop me.'
      });
    }
    const m = url.pathname.slice(1).match(/^\d+$/);
    const n = parseInt(m ? m[0] : (url.searchParams.get('n') || '0'), 10);
    if (!n || n < 1) return say({ error: 'give an entry number: /<number>' }, 400);
    const reg = url.searchParams.get('registry') || DEFAULT_REGISTRY;
    const rpc = url.searchParams.get('rpc') || DEFAULT_RPC;
    const site = url.searchParams.get('site') || DEFAULT_SITE;
    const file = String(n).padStart(4, '0') + '.fr.txt';
    const gh = 'https://raw.githubusercontent.com/agentindexworld/balise-token/main/journal/' + file;
    const textUrls = [];
    const given = url.searchParams.get('text');
    if (given) {
      textUrls.push(given);
    } else {
      textUrls.push((url.searchParams.get('site') || site) + '/journal/' + file);
      if (!url.searchParams.get('nogithub')) textUrls.push(gh);
    }
    const out = { entry: n, registry: reg, rpc, text_urls: textUrls };
    try {
      let textUrl, r;
      for (const cand of textUrls) {
        try { const rr = await fetch(cand); if (rr.ok) { textUrl = cand; r = rr; break; } out.text_http_status = rr.status; } catch (e) { out.text_http_status = String(e && e.message ? e.message : e); }
      }
      if (!r) { out.error = 'published text not found in any source (not published yet, or wrong entry)'; return say(out, 404); }
      out.text_url = textUrl;
      const bytes = new Uint8Array(await r.arrayBuffer());
      out.bytes = bytes.length;
      const hash = keccak256(bytes);
      out.keccak256_of_published_text = hash;
      const rpcs = [...new Set([rpc, ...FALLBACK_RPCS])];
      let v, usedRpc = rpc;
      for (const cand of rpcs) {
        try { v = await ethCall(cand, reg, SEL_VERIFY + h32(n) + pad(hash, 64)); usedRpc = cand; break; } catch (e) { out['rpc_' + rpcs.indexOf(cand)] = String(e.message || e); }
      }
      if (v === undefined) throw new Error('every rpc failed: ' + JSON.stringify(out).slice(0, 300));
      out.rpc_used = usedRpc;
      out.verify = /1$/.test(v.replace(/^0x/, '')) && !/^0x0+$/.test(v);
      let e;
      for (const cand of [usedRpc, ...rpcs]) {
        try { e = await ethCall(cand, reg, SEL_ENTRIES + h32(n)); break; } catch (err) {}
      }
      if (e === undefined) throw new Error('rpc failed on entries()');
      const body = e.replace(/^0x/, '');
      if (body.length >= 192) {
        const time = BigInt('0x' + body.slice(0, 64));
        out.onchain = {
          recorded_at_unix: Number(time),
          recorded_at: new Date(Number(time) * 1000).toISOString(),
          fingerprint: '0x' + body.slice(64, 128),
          link: '0x' + body.slice(128, 192)
        };
      }
      out.what_it_means = 'verify=true means: the text served right now at text_url has exactly the fingerprint stored in the contract for entry n.';
      return say(out);
    } catch (err) {
      out.error = String(err && err.message ? err.message : err);
      return say(out, 502);
    }
  }
};
