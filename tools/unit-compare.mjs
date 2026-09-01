/*
 * 은행의 단위 표기를 원본 시험지와 맞대어 본다.
 *
 *   node tools/unit-compare.mjs <원본.hwp> <은행.json>
 *
 * 원본은 「13mm(0.5 in.)」처럼 SI 와 인치를 함께 적어 둔 데가 많다.
 * 옮기면서 괄호 안이 떨어져 나간 곳이 있는지 본다.
 *
 * 숫자에 붙은 단위를 모두 뽑아, 원본에는 있는데 은행에 없는 것을 알린다.
 */
import fs from "node:fs";
import { readRich } from "./hwprich.mjs";

const [, , HWP, BANK] = process.argv;
if (!HWP || !BANK) {
  console.error("쓰임 : node tools/unit-compare.mjs <원본.hwp> <은행.json>");
  process.exit(1);
}

function flat(bs, o = []) {
  for (const b of bs || []) {
    if (b && b.t === "p") o.push(b.s == null ? "" : String(b.s));
    else if (b && b.t === "table") {
      for (const r of b.grid || []) for (const c of r || []) {
        if (c && c !== "covered") flat(c.blocks, o);
      }
    } else if (b && b.blocks) flat(b.blocks, o);
  }
  return o;
}

/* 숫자 + 단위. 괄호로 병기한 것은 한 덩이로 잡는다 */
const UNIT = "(?:mm|cm|m|in\\.?|inch(?:es)?|ft|μm|um|nm|kHz|MHz|Hz|kV|V|mA|A|W|μW\\/cm2|μW\\/cm²|Lx|lx|fc|%|℃|°C|°F|dB|Ω|ohms?|lb|kg|psi|ksi|MPa|N|턴|회|도|deg(?:rees?)?)";
const RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT + ")(\\s*\\(\\s*\\d+(?:[.,]\\d+)?\\s*" + UNIT + "\\s*\\))?", "g");

/*
 * 같은 값이 여러 번 나오면 괄호로 병기한 쪽을 남긴다.
 *
 * 원본은 영문 줄에 「13mm(0.5 in.)」로 적고 그 아래 한글 줄에
 * 「직경 13mm인 바가」로 다시 적는다. 뒤엣것이 덮어쓰면 병기가
 * 사라져, 은행에서 떨어진 것을 못 잡는다.
 */
function grab(text) {
  const out = new Map();
  for (const m of String(text).matchAll(RE)) {
    const whole = m[0].replace(/\s+/g, "");
    const bare = (m[1] + m[2]).replace(/\s+/g, "");
    const old = out.get(bare);
    if (old && old.includes("(") && !whole.includes("(")) continue;
    out.set(bare, whole);
  }
  return out;
}

const doc = await readRich(HWP);
const srcText = flat(doc.blocks).join("\n");
const src = grab(srcText);

const list = JSON.parse(fs.readFileSync(BANK, "utf8"));

/* 은행 전체에서 뽑은 표기 */
const bankAll = new Map();
for (const q of list) {
  const t = [q.question, ...(q.options || []), q.groupNote || ""].join("\n");
  for (const [bare, whole] of grab(t)) {
    if (!bankAll.has(bare)) bankAll.set(bare, []);
    bankAll.get(bare).push({ id: q.id, whole });
  }
}

console.log("원본에서 뽑은 단위 표기 " + src.size + "가지 · 은행 " + bankAll.size + "가지\n");

/* 원본은 괄호 병기인데 은행은 안 그런 것 */
const lost = [];
for (const [bare, whole] of src) {
  if (!whole.includes("(")) continue;          /* 원본이 병기가 아니면 볼 것 없다 */
  const hits = bankAll.get(bare);
  if (!hits) continue;                          /* 은행에 그 값이 없으면 넘긴다 */
  for (const h of hits) {
    if (!h.whole.includes("(")) lost.push({ id: h.id, src: whole, bank: h.whole });
  }
}

if (lost.length) {
  console.log("════ 원본은 괄호로 병기했는데 은행에서 떨어진 것 " + lost.length + "곳 ════");
  for (const l of lost) console.log("  [" + String(l.id).padStart(3) + "]  원본 " + l.src.padEnd(20) + "→  은행 " + l.bank);
} else {
  console.log("원본이 병기한 것 가운데 은행에서 떨어진 곳 없음");
}

/* 은행에만 있는 표기 — 지어 넣었을 수 있다 */
const only = [...bankAll.keys()].filter((k) => !src.has(k));
console.log("\n════ 원본에 없는 표기 " + only.length + "가지 ════");
console.log("  " + only.slice(0, 40).join(" · ") + (only.length > 40 ? " …" : ""));
