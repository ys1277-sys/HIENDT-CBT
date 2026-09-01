/*
 * KS 규격에서 「우리말(English)」 용어 짝을 뽑아 용어집을 만든다.
 *
 *   node tools/ks-glossary.mjs <풀어 둔 txt 디렉터리> [--써라]
 *
 * ISO 를 옮긴 KS 규격은 용어를 번호 붙여 이렇게 적는다.
 *
 *     2.40 노 출(Exposure) 방사선이 영상 시스템에 기록되는 과정
 *
 * 이 짝이 곧 「현장 규격이 쓰는 우리말」이다. 사전식 직역이 아니라
 * 이 말을 문제은행에서 써야 한다.
 *
 * 번호 없이 본문에 그냥 나오는 짝은 안 쓴다. 그렇게 뽑으면
 * 「kgf → 다만 지붕판은 제외」처럼 앞 문장이 통째로 딸려 온다.
 *
 * 조판 때문에 한 글자씩 벌어진 것(「노 출」, 「감 마 선」)은 붙인다.
 * 낱자만 늘어선 경우에만 붙이고, 「기하학적 불선명도」처럼 낱말
 * 사이의 띄어쓰기는 그대로 둔다.
 */
import fs from "node:fs";
import path from "node:path";

const [, , DIR, ...rest] = process.argv;
const WRITE = rest.includes("--써라");
if (!DIR) {
  console.error("쓰임 : node tools/ks-glossary.mjs <txt 디렉터리> [--써라]");
  process.exit(1);
}

/* 2.40 노 출(Exposure) */
const DEF = /(?:^|\s)(\d+\.\d+(?:\.\d+)?)\s+([가-힣][가-힣A-Za-z0-9 ]{0,24}?)\s*[（(]\s*([A-Za-z][A-Za-z0-9 \-,\/.’']{1,55}?)\s*[）)]/g;

/* 「노 출」처럼 낱자만 늘어선 것은 붙인다 */
function tidyKo(s) {
  const w = s.trim().split(/\s+/);
  if (w.length > 1 && w.every((x) => x.length === 1)) return w.join("");
  return w.join(" ");
}

/* 뒤에 붙은 약어를 떼어 낸다 — 「Film gradient, G」 */
const tidyEn = (s) => s.replace(/,\s*[A-Za-z]{1,5}\s*$/, "").replace(/\s+/g, " ").trim();

const g = new Map();   /* 영문(소문자) → { en, ko:Map, src:Set } */

const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".txt"));
for (const f of files) {
  const text = fs.readFileSync(path.join(DIR, f), "utf8");
  for (const m of text.matchAll(DEF)) {
    const ko = tidyKo(m[2]);
    const en = tidyEn(m[3]);
    if (ko.length < 2 || ko.length > 20) continue;
    if (en.length < 3 || en.length > 55) continue;
    if (!/[A-Za-z]{3}/.test(en)) continue;

    const k = en.toLowerCase();
    if (!g.has(k)) g.set(k, { en, ko: new Map(), src: new Set() });
    const e = g.get(k);
    e.ko.set(ko, (e.ko.get(ko) || 0) + 1);
    e.src.add(f.replace(/\.txt$/, ""));
  }
}

const out = [];
for (const [k, e] of g) {
  const ko = [...e.ko].sort((a, b) => b[1] - a[1]);
  out.push({
    en: e.en,
    key: k,
    ko: ko[0][0],
    또: ko.slice(1, 4).map((x) => x[0]),
    규격: [...e.src].slice(0, 3),
  });
}
out.sort((a, b) => a.key.localeCompare(b.key));

console.log("KS " + files.length + "개에서 뽑은 용어 " + out.length + "가지");
console.log("규격별 : " + [...new Set(out.flatMap((t) => t.규격))].length + "개 규격에서 나왔다\n");
console.log("── 맛보기 24가지 ──");
for (const t of out.slice(0, 24)) {
  console.log("  " + t.en.padEnd(36) + " → " + t.ko + (t.또.length ? "   (달리 " + t.또.join(", ") + ")" : ""));
}

if (WRITE) {
  const p = "docs/KS-비파괴-용어집.json";
  fs.writeFileSync(p, JSON.stringify(out, null, 2) + "\n", "utf8");
  console.log("\n" + p + " 에 썼다");
}
