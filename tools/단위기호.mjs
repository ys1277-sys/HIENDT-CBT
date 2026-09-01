/*
 * 문제은행의 단위 기호를 훑는다.
 *
 *   node tools/단위기호.mjs
 *
 * 옛 한글 문서에서 옮겨 온 글이라 눈으로는 같아 보여도 속은 다른
 * 글자가 섞여 있다. 시험지에 찍히면 깨지거나 엉뚱하게 보인다.
 *
 *   0。   온점(U+3002)을 도 자리에 썼다
 *   0〫   성조 부호(U+302B)를 도 자리에 썼다
 *   45˚   링 부호(U+02DA)는 도(U+00B0)가 아니다
 *   ㎜ ㎲ ㎼ ㎠   한 글자로 뭉친 단위(CJK 호환). 글꼴 없으면 깨진다
 *   µ vs μ        마이크로 기호(U+00B5)와 그리스 뮤(U+03BC)
 *   Ω vs Ω        옴 기호(U+2126)와 그리스 오메가(U+03A9)
 *   ” ″ ’ ′       따옴표를 인치·피트 자리에 썼다
 */
import fs from "node:fs";
import path from "node:path";

const 볼것 = [
  ["。", "U+3002 온점 — 도(°) 자리에 쓴 것으로 보인다"],
  ["〫", "U+302B 성조 부호 — 도(°) 자리"],
  ["˚", "U+02DA 링 부호 — 도(°)가 아니다"],
  ["º", "U+00BA 남성 서수 — 도(°)가 아니다"],
  ["∘", "U+2218 링 연산자 — 도(°)가 아니다"],
  ["㎜", "U+339C 한 글자로 뭉친 mm"],
  ["㎝", "U+339D 한 글자로 뭉친 cm"],
  ["㎛", "U+339B 한 글자로 뭉친 μm"],
  ["㎟", "U+33A0 한 글자로 뭉친 mm²"],
  ["㎠", "U+33A0 한 글자로 뭉친 cm²"],
  ["㎲", "U+33B2 한 글자로 뭉친 μs"],
  ["㎳", "U+33B3 한 글자로 뭉친 ms"],
  ["㎼", "U+33BC 한 글자로 뭉친 μW"],
  ["㎽", "U+33BD 한 글자로 뭉친 mW"],
  ["㎑", "U+3391 한 글자로 뭉친 kHz"],
  ["㎒", "U+3392 한 글자로 뭉친 MHz"],
  ["㎸", "U+33B8 한 글자로 뭉친 kV"],
  ["㎂", "U+3382 한 글자로 뭉친 μA"],
  ["㎃", "U+3383 한 글자로 뭉친 mA"],
  ["µ", "U+00B5 마이크로 기호 — 그리스 뮤(μ, U+03BC)와 섞여 있다"],
  ["Ω", "U+2126 옴 기호 — 그리스 오메가(Ω, U+03A9)와 섞여 있다"],
  ["″", "U+2033 겹프라임 — 인치"],
  ["′", "U+2032 프라임 — 피트"],
  ["”", "U+201D 닫는 큰따옴표 — 인치 자리에 쓴 것으로 보인다"],
  ["“", "U+201C 여는 큰따옴표 — 인치 자리에 쓴 것으로 보인다"],
  ["’", "U+2019 닫는 작은따옴표 — 피트 자리에 쓴 것으로 보인다"],
];

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

/* 따옴표는 숫자 뒤에 붙었을 때만 단위로 본다 */
const 따옴표 = new Set(["”", "“", "’", "″", "′"]);

const 모음 = new Map();
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  for (const q of list) {
    const 온 = [q.question, ...(q.options || []), q.note || ""].filter(Boolean).join("\n");
    for (const [글자, 설명] of 볼것) {
      let at = -1;
      while ((at = 온.indexOf(글자, at + 1)) >= 0) {
        /* 따옴표는 앞이 숫자·인치일 때만 */
        if (따옴표.has(글자) && !/[\d\/]/.test(온[at - 1] || "")) continue;
        if (!모음.has(글자)) 모음.set(글자, { 설명, 곳: [] });
        const 앞뒤 = 온.slice(Math.max(0, at - 14), at + 8).replace(/\n/g, "⏎");
        모음.get(글자).곳.push(이름 + " [" + q.id + "] …" + 앞뒤 + "…");
      }
    }
  }
}

if (!모음.size) { console.log("수상한 단위 기호 없음"); process.exit(0); }

let 모두 = 0;
for (const [글자, { 설명, 곳 }] of 모음) {
  모두 += 곳.length;
  console.log("\n══ 「" + 글자 + "」  " + 곳.length + "곳 ══");
  console.log("   " + 설명);
  const 은행별 = new Map();
  for (const c of 곳) {
    const b = c.slice(0, c.indexOf(" ["));
    은행별.set(b, (은행별.get(b) || 0) + 1);
  }
  console.log("   " + [...은행별].map((x) => x[0] + " " + x[1]).join(" · "));
  for (const c of 곳.slice(0, 4)) console.log("     " + c);
  if (곳.length > 4) console.log("     … " + (곳.length - 4) + "곳 더");
}
console.log("\n" + "─".repeat(58));
console.log("수상한 단위 기호 " + 모두 + "곳");
