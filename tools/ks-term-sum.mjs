/*
 * 규격이 쓰는 우리말과 문제은행이 쓰는 우리말을 용어 단위로 견준다.
 *
 *   node tools/ks-term-sum.mjs
 *
 * ks-term-check 는 걸린 자리를 하나하나 뱉어 700곳이 넘는다.
 * 대개는 딴 분야 규격에서 온 헛것이다. 여기서는 용어 하나에 한 줄만
 * 내어, 사람이 보고 가릴 수 있게 한다.
 *
 * 보는 잣대
 *   영문 용어가 은행에 나오는 문항 수
 *   그 가운데 규격이 정한 우리말이 함께 있는 문항 수
 *
 * 규격말이 은행에 아예 안 보이면 우리가 딴 말을 쓰고 있다는 뜻이다.
 * 그 말이 무엇인지는 사람이 문항을 보고 가린다.
 *
 * 비파괴와 무관한 규격은 뺀다. ISO 9712 의 examiner 는 시험 감독관이지
 * 검사자가 아니고, 적외선 건축 규격의 pattern 은 열화상 무늬다.
 */
import fs from "node:fs";
import path from "node:path";

const 용어 = JSON.parse(fs.readFileSync("docs/KS-비파괴-용어집.json", "utf8"));

/* 비파괴 시험법 규격만 남긴다 */
const 쓸규격 = /5576|0816|0213|0896|0845|0888|0251|0250|3452|9934|6520|5817|1106|1027|4054|0831|0534|0894|0233|0227|0248|0252|0075|0074|10863|13588|15626|16828|19232|23277|4986|4987|0208|0914/;

/* 비파괴 용어로 보기 어려운 흔한 낱말 */
const 뺄것 = new Set([
  "batch", "background", "arrangement", "candidate", "anode", "absorption",
  "activity", "attenuation", "component", "examiner", "pattern", "specimen",
  "in-service", "general examination", "basic examination", "test piece",
]);

const 쓸것 = 용어.filter(
  (t) =>
    t.en.length >= 5 &&
    !뺄것.has(t.key) &&
    /^[A-Za-z][A-Za-z \-]*$/.test(t.en) &&
    (t.규격 || []).some((s) => 쓸규격.test(s)),
);

const 붙임 = (s) => String(s).replace(/\s+/g, "");

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");

/* 은행 문항을 한 벌로 모은다 */
const 문항 = [];
for (const p of banks) {
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "");
  for (const q of list) {
    const 온 = [q.question, ...(q.options || [])].filter(Boolean).join("\n");
    const en = [], ko = [];
    for (const l of 온.split("\n")) (/[가-힣]/.test(l) ? ko : en).push(l);
    문항.push({ 은행: 이름, id: q.id, en: en.join(" "), ko: ko.join(" ") });
  }
}

const rows = [];
for (const t of 쓸것) {
  const re = new RegExp("\\b" + t.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
  const 나온것 = 문항.filter((q) => re.test(q.en));
  if (!나온것.length) continue;

  const 후보 = [t.ko, ...(t.또 || [])].map(붙임);
  const 맞은것 = 나온것.filter((q) => 후보.some((k) => 붙임(q.ko).includes(k)));

  rows.push({
    en: t.en,
    규격말: t.ko,
    나옴: 나온것.length,
    맞음: 맞은것.length,
    보기: 나온것.filter((q) => !후보.some((k) => 붙임(q.ko).includes(k))).slice(0, 2),
  });
}

rows.sort((a, b) => (a.맞음 / a.나옴) - (b.맞음 / b.나옴) || b.나옴 - a.나옴);

const 어긋남 = rows.filter((r) => r.맞음 === 0 && r.나옴 >= 2);
const 섞임 = rows.filter((r) => r.맞음 > 0 && r.맞음 < r.나옴);
const 맞음 = rows.filter((r) => r.맞음 === r.나옴);

console.log("비파괴 규격 용어 " + 쓸것.length + "가지 가운데 은행에 나오는 것 " + rows.length + "가지\n");

console.log("════ 규격말이 은행에 아예 안 보이는 것 " + 어긋남.length + "가지 ════");
console.log("(우리가 딴 말을 쓰고 있다는 뜻 — 사람이 가릴 것)\n");
for (const r of 어긋남) {
  console.log("  " + r.en.padEnd(28) + " 규격 「" + r.규격말 + "」   문항 " + r.나옴 + "개");
  for (const q of r.보기) console.log("      " + q.은행 + " [" + q.id + "] " + q.ko.slice(0, 82));
}

console.log("\n════ 규격말과 딴 말을 섞어 쓰는 것 " + 섞임.length + "가지 ════");
for (const r of 섞임) {
  console.log("  " + r.en.padEnd(28) + " 규격 「" + r.규격말 + "」   " + r.맞음 + "/" + r.나옴 + " 문항만 규격말");
}

console.log("\n════ 규격말대로 쓰고 있는 것 " + 맞음.length + "가지 ════");
console.log("  " + 맞음.map((r) => r.en + "→" + r.규격말).join(" · "));
