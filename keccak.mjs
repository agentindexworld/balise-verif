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

export function keccak256(bytes) {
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
