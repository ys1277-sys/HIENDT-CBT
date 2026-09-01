/*
 * 문제은행의 우리말이 KS 규격의 비파괴 용어를 쓰는지 본다.
 *
 *   node tools/ks-term-check.mjs [은행경로일부]
 *
 * 문항은 「영문 줄 / 우리말 줄」이 짝을 이룬다. 영문 줄에 규격
 * 용어가 나오면 우리말 줄에도 규격이 정한 우리말이 있어야 한다.
 * 사전식 직역이 아니라 현장 규격이 쓰는 말로 적혀 있는지 보는 것이다.
 *
 * 용어집은 tools/ks-glossary.mjs 가 만든 docs/KS-비파괴-용어집.json.
 *
 * 짧거나 흔한 낱말은 뺀다. batch·background 같은 것은 비파괴
 * 용어로 나온 게 아니라 아무 문장에나 걸려 시끄럽기만 하다.
 */
import fs from "node:fs";
import path from "node:path";

const 찾을것 = process.argv[2] || "";

const 용어 = JSON.parse(fs.readFileSync("docs/KS-비파괴-용어집.json", "utf8"));

/* 비파괴 용어로 보기 어려운 흔한 낱말 */
const 뺄것 = new Set([
  "batch", "background", "arrangement", "candidate", "anode", "absorption",
  "activity", "attenuation", "examination", "test", "method", "level",
  "employer", "certification", "qualification", "sector", "training",
]);

const 쓸것 = 용어.filter(
  (t) => t.en.length >= 6 && !뺄것.has(t.key) && /^[A-Za-z][A-Za-z \-]*$/.test(t.en),
);

/* 견주기 쉽게 — 띄어쓰기를 지운다 */
const 붙임 = (s) => String(s).replace(/\s+/g, "");

/* 영문 줄과 우리말 줄을 가른다. 문항은 줄마다 영문/우리말이 갈린다 */
function 가르기(s) {
  const en = [], ko = [];
  for (const line of String(s).split("\n")) {
    (/[가-힣]/.test(line) ? ko : en).push(line);
  }
  return { en: en.join(" "), ko: ko.join(" ") };
}

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");

let 모두 = 0;
for (const p of banks.sort()) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "");
  if (찾을것 && !이름.includes(찾을것)) continue;

  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  const 걸림 = [];
  for (const q of list) {
    for (const 덩이 of [q.question, ...(q.options || [])]) {
      if (!덩이) continue;
      const { en, ko } = 가르기(덩이);
      if (!en || !ko) continue;

      for (const t of 쓸것) {
        const re = new RegExp("\\b" + t.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
        if (!re.test(en)) continue;

        const 후보 = [t.ko, ...(t.또 || [])].map(붙임);
        if (후보.some((k) => 붙임(ko).includes(k))) continue;

        걸림.push({ id: q.id, en: t.en, 규격말: t.ko, 우리: ko.trim(), 출처: t.규격[0] });
      }
    }
  }

  if (!걸림.length) continue;
  모두 += 걸림.length;
  console.log("\n══ " + 이름 + "  " + 걸림.length + "곳 ══");
  for (const c of 걸림.slice(0, 12)) {
    console.log("  [" + String(c.id).padStart(3) + "] " + c.en + "  → 규격은 「" + c.규격말 + "」");
    console.log("        우리 : " + c.우리.slice(0, 96));
  }
  if (걸림.length > 12) console.log("  … " + (걸림.length - 12) + "곳 더");
}

console.log("\n" + "─".repeat(60));
console.log("규격 용어와 어긋나 보이는 곳 " + 모두 + "곳 (걸러 볼 것)");
