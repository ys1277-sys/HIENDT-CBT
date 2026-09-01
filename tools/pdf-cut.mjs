/*
 * 큰 PDF 에서 쪽 몇 장만 잘라 낸다.
 *
 *   node tools/pdf-cut.mjs <원본.pdf> <몇쪽부터> <몇쪽까지> <내보낼.pdf>
 *
 * 규격 서버의 KEPIC MEN 은 한 권이 300~400MB 라 통째로는 못 읽는다.
 * 볼 만큼만 잘라 내면 tools/pdf-jpg.mjs 로 쪽 그림을 꺼낼 수 있다.
 *
 * 메모리를 많이 쓴다. 큰 파일은 이렇게 돌린다.
 *   node --max-old-space-size=8192 tools/pdf-cut.mjs ...
 *
 * pdf-lib 이 있어야 한다.  npm i pdf-lib
 */
import fs from "node:fs";
import { PDFDocument } from "pdf-lib";

const [, , SRC, FROM, TO, OUT] = process.argv;
if (!SRC || !FROM || !TO || !OUT) {
  console.error("쓰임 : node tools/pdf-cut.mjs <원본.pdf> <부터> <까지> <내보낼.pdf>");
  process.exit(1);
}

const doc = await PDFDocument.load(fs.readFileSync(SRC), { updateMetadata: false });
console.log("모두 " + doc.getPageCount() + "쪽");

const idx = [];
for (let i = Number(FROM) - 1; i <= Number(TO) - 1 && i < doc.getPageCount(); i++) idx.push(i);

const out = await PDFDocument.create();
for (const p of await out.copyPages(doc, idx)) out.addPage(p);
fs.writeFileSync(OUT, await out.save());

console.log(OUT + " — " + idx.length + "쪽, " + (fs.statSync(OUT).size / 1048576).toFixed(1) + "MB");
