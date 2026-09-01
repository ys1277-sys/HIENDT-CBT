/*
 * 단위 자리에 잘못 쓴 글자를 바로잡는다.
 *
 *   node tools/단위기호-고침.mjs          무엇이 바뀌는지 보여만 준다
 *   node tools/단위기호-고침.mjs --써라    고친다
 *
 * 옛 한글 문서에서 옮겨 온 글이라 눈으로는 같아 보여도 속이 다른
 * 글자가 섞여 있다. 시험지에 찍히면 글꼴에 따라 깨진다.
 *
 * 따옴표는 숫자나 분수 뒤에 붙은 것만 인치로 본다. 「“Offset" 스캔」
 * 이나 「“스카핑”」처럼 진짜 따옴표는 건드리면 안 된다.
 */
import fs from "node:fs";
import path from "node:path";

const 쓰기 = process.argv.includes("--써라");

/* 그대로 바꿔도 되는 것 */
const 통째로 = [
  ["㎜", "mm"], ["㎝", "cm"], ["㎛", "μm"], ["㎟", "mm²"], ["㎠", "cm²"],
  ["㎲", "μs"], ["㎳", "ms"], ["㎼", "μW"], ["㎽", "mW"],
  ["㎑", "kHz"], ["㎒", "MHz"], ["㎸", "kV"], ["㎂", "μA"], ["㎃", "mA"],
  ["〫", "°"], ["˚", "°"], ["º", "°"], ["∘", "°"],
  ["。", "°"],
];

/* 숫자·분수 뒤에 붙었을 때만 인치로 본다 */
const 인치 = /(?<=[\d½¼¾\/])\s*[”“″]/g;

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

let 모두 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  const 자국 = [];
  const 손질 = (s, id) => {
    if (typeof s !== "string") return s;
    let t = s;
    for (const [전, 후] of 통째로) {
      if (!t.includes(전)) continue;
      자국.push(id + " 「" + 전 + "」→「" + 후 + "」 " + (t.split(전).length - 1) + "곳");
      t = t.split(전).join(후);
    }
    const 인치수 = (t.match(인치) || []).length;
    if (인치수) {
      자국.push(id + " 인치 따옴표 → \" " + 인치수 + "곳");
      t = t.replace(인치, "\"");
    }
    return t;
  };

  for (const q of list) {
    q.question = 손질(q.question, "[" + q.id + "]");
    if (q.options) q.options = q.options.map((o) => 손질(o, "[" + q.id + "]"));
    if (q.note) q.note = 손질(q.note, "[" + q.id + "]");
  }

  if (!자국.length) continue;
  모두 += 자국.length;
  console.log("\n══ " + 이름 + " ══");
  for (const c of 자국) console.log("  " + c);
  if (쓰기) fs.writeFileSync(p, JSON.stringify(list, null, 2) + "\n", "utf8");
}

console.log("\n" + "─".repeat(58));
console.log(모두 ? "단위 기호 " + 모두 + "군데" + (쓰기 ? " — 고쳤다" : " (보기만 했다. 고치려면 --써라)")
  : "바로잡을 단위 기호 없음");
