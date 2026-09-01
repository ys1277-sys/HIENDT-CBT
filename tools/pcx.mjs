/*
 * PCX 그림을 PNG 로 바꾼다.
 *
 *   node tools/pcx.mjs <들.pcx> <날.png>
 *
 * 옛 한글 문서에 붙은 그림이 PCX 로 들어 있는 것이 있다. 웹에서는
 * 안 보이므로 PNG 로 바꿔야 시험지와 화면에 쓸 수 있다.
 *
 * 여기서는 16색(1비트 × 4면) PCX 만 다룬다. 원본 시험지의 그림이
 * 그 꼴이다. 다른 꼴이면 알리고 멈춘다.
 *
 * 이 컴퓨터에는 ImageMagick 도 Ghostscript 도 없어 직접 푼다.
 * PNG 압축은 Node 의 zlib 를 쓴다.
 */
import fs from "node:fs";
import zlib from "node:zlib";

const [, , IN, OUT] = process.argv;
if (!IN || !OUT) {
  console.error("쓰임 : node tools/pcx.mjs <들.pcx> <날.png>");
  process.exit(1);
}

const b = fs.readFileSync(IN);
if (b[0] !== 0x0a) { console.error("PCX 가 아니다"); process.exit(1); }

const 비트 = b[3];
const 면 = b[65];
const 줄바이트 = b.readUInt16LE(66);
const x1 = b.readUInt16LE(4), y1 = b.readUInt16LE(6);
const x2 = b.readUInt16LE(8), y2 = b.readUInt16LE(10);
const 너비 = x2 - x1 + 1, 높이 = y2 - y1 + 1;

if (비트 !== 1 || 면 !== 4) {
  console.error("16색(1비트 × 4면) PCX 만 다룬다. 이 파일은 " + 비트 + "비트 × " + 면 + "면이다");
  process.exit(1);
}

/* 머리 16바이트 뒤 48바이트가 16색 팔레트 */
const 팔레트 = [];
for (let i = 0; i < 16; i++) 팔레트.push([b[16 + i * 3], b[17 + i * 3], b[18 + i * 3]]);

/* RLE 풀기 */
const 몸 = b.subarray(128);
const 한줄 = 줄바이트 * 면;
const 픽셀 = new Uint8Array(너비 * 높이);
let p = 0;

for (let y = 0; y < 높이; y++) {
  const 줄 = new Uint8Array(한줄);
  let k = 0;
  while (k < 한줄 && p < 몸.length) {
    const c = 몸[p++];
    if ((c & 0xc0) === 0xc0) {
      const 몇 = c & 0x3f;
      const 값 = 몸[p++];
      for (let i = 0; i < 몇 && k < 한줄; i++) 줄[k++] = 값;
    } else 줄[k++] = c;
  }
  /* 네 면을 모아 한 픽셀에 4비트를 만든다 */
  for (let x = 0; x < 너비; x++) {
    let v = 0;
    for (let pl = 0; pl < 4; pl++) {
      const 바이트 = 줄[pl * 줄바이트 + (x >> 3)];
      const 비 = (바이트 >> (7 - (x & 7))) & 1;
      v |= 비 << pl;
    }
    픽셀[y * 너비 + x] = v;
  }
}

/* PNG 로 싼다 — 필터 0 인 RGB */
const 날 = Buffer.alloc(높이 * (1 + 너비 * 3));
let q = 0;
for (let y = 0; y < 높이; y++) {
  날[q++] = 0;
  for (let x = 0; x < 너비; x++) {
    const [r, g, bl] = 팔레트[픽셀[y * 너비 + x]];
    날[q++] = r; 날[q++] = g; 날[q++] = bl;
  }
}

function 덩이(이름, 속) {
  const 길이 = Buffer.alloc(4); 길이.writeUInt32BE(속.length);
  const 이 = Buffer.from(이름, "latin1");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([이, 속])) >>> 0);
  return Buffer.concat([길이, 이, 속, crc]);
}

let 표 = null;
function crc32(buf) {
  if (!표) {
    표 = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      표[n] = c;
    }
  }
  let c = -1;
  for (const v of buf) c = 표[(c ^ v) & 0xff] ^ (c >>> 8);
  return c ^ -1;
}

const IHDR = Buffer.alloc(13);
IHDR.writeUInt32BE(너비, 0); IHDR.writeUInt32BE(높이, 4);
IHDR[8] = 8; IHDR[9] = 2; IHDR[10] = 0; IHDR[11] = 0; IHDR[12] = 0;

fs.writeFileSync(OUT, Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  덩이("IHDR", IHDR),
  덩이("IDAT", zlib.deflateSync(날, { level: 9 })),
  덩이("IEND", Buffer.alloc(0)),
]));

console.log(OUT + " — " + 너비 + "×" + 높이 + ", " + (fs.statSync(OUT).size / 1024).toFixed(1) + "KB");
