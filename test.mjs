import { keccak256 } from './keccak.mjs';
import { readFileSync } from 'fs';
const enc = new TextEncoder();
console.log('abc   ', keccak256(enc.encode('abc')));
console.log('att 0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
console.log('empty ', keccak256(new Uint8Array(0)));
console.log('att 0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
for (const n of ['0003','0004']) {
  const b = readFileSync(process.env.HOME + '/memoire/journal/entries/' + n + '.fr.txt');
  console.log(n, keccak256(new Uint8Array(b)));
}
