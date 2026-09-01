/*
 * 스캔본 PDF 에서 쪽 그림(JPEG)을 그대로 꺼낸다.
 *
 *   node tools/pdf-jpg.mjs <잘라 낸.pdf> <내보낼 디렉터리> [앞머리]
 *
 * 규격 서버의 KEPIC MEN 은 글자층이 없는 스캔본이라 pdftotext 로는
 * 한 글자도 안 나온다. 이 컴퓨터에는 pdftoppm 도 OCR 도 없다.
 *
 * 그런데 스캔본은 한 쪽이 통짜 JPEG 로 들어 있다. /DCTDecode 로 담긴
 * XObject 의 stream 바이트를 그대로 쓰면 그것이 곧 그 쪽의 그림이고,
 * 그림은 눈으로 읽을 수 있다.
 *
 * /Length 는 반드시 그 객체의 사전 안에서 읽어야 한다. 앞을 넓게
 * 훑으면 바로 앞 객체의 /Length 를 집어 42바이트짜리가 나온다.
 *
 * 먼저 tools/pdf-cut.mjs 로 쪽을 잘라 놓고 쓴다.
 */
import fs from "node:fs";
import path from "node:path";

const [, , SRC, OUT, PRE = "p"] = process.argv;
if (!SRC || !OUT) {
  console.error("쓰임 : node tools/pdf-jpg.mjs <잘라 낸.pdf> <내보낼 디렉터리> [앞머리]");
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });

const buf = fs.readFileSync(SRC);
const s = buf.toString("latin1");

let n = 0;
const RE = /\/DCTDecode/g;
let m;
while ((m = RE.exec(s))) {
  const st = s.indexOf("stream", m.index);
  if (st < 0) continue;

  /* 이 객체의 사전만 떼어 본다 — << 부터 stream 앞까지 */
  const upto = s.slice(0, st);
  const dict = upto.slice(upto.lastIndexOf("<<"));
  const L = dict.match(/\/Length\s+(\d+)/);
  if (!L) continue;

  let b = st + "stream".length;
  if (s[b] === "\r") b++;
  if (s[b] === "\n") b++;

  const bytes = buf.subarray(b, b + Number(L[1]));
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) continue;   /* JPEG 머리 */

  n++;
  const p = path.join(OUT, PRE + String(n).padStart(3, "0") + ".jpg");
  fs.writeFileSync(p, bytes);
  const w = dict.match(/\/Width\s+(\d+)/), h = dict.match(/\/Height\s+(\d+)/);
  console.log("  " + path.basename(p) + "  " + (w ? w[1] : "?") + "×" + (h ? h[1] : "?") +
    "  " + (bytes.length / 1024).toFixed(0) + "KB");
}
console.log("\n그림 " + n + "장 꺼냈다");
