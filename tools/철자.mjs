/*
 * 철자가 틀린 낱말을 찾는다.
 *
 *   node tools/철자.mjs                모두
 *   node tools/철자.mjs UT             은행 골라서
 *   node tools/철자.mjs --자세히        어느 문항인지까지
 *
 * 국어사전이 없으므로 문제은행 자신을 사전으로 삼는다.
 *
 *   1) 은행 전부에서 어절을 뽑아 몇 번 나오는지 센다.
 *   2) 드물게(1~2번) 나오는 어절을 자주(6번 이상) 나오는 어절과 견준다.
 *   3) 자모 하나만 다르면 오타로 본다.
 *
 * 「가동/가공」「종은/좋은」「자분/자문」처럼 한 자모 차이는 눈으로
 * 넘기기 쉽지만, 자주 쓰는 낱말의 드문 변종은 거의 언제나 오타다.
 *
 * 자모로 풀어 견주는 까닭은 「촬영/촬영」처럼 받침 하나 차이를 글자
 * 단위로는 「완전히 다른 글자」로 보기 때문이다.
 */
import fs from "node:fs";
import path from "node:path";

const 자세히 = process.argv.includes("--자세히");
const 찾을것 = process.argv.slice(2).filter((a) => !a.startsWith("--"))[0] || "";

/* ── 한글을 자모로 푼다 ─────────────────────── */
const 초 = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split("");
const 중 = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split("");
const 종 = ["", ...("ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ".split(""))];

function 자모(s) {
  const o = [];
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) {
      const n = c - 0xac00;
      o.push(초[Math.floor(n / 588)], 중[Math.floor((n % 588) / 28)]);
      const j = 종[n % 28];
      if (j) o.push(j);
    } else o.push(ch);
  }
  return o;
}

/* 편집거리 — 1 을 넘으면 바로 그만둔다 */
function 거리1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, 틀림 = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++틀림 > 1) return false;
    if (a.length === b.length) { i++; j++; }
    else if (a.length > b.length) i++;
    else j++;
  }
  if (i < a.length || j < b.length) 틀림++;
  return 틀림 === 1;
}

/* ── 은행을 읽는다 ──────────────────────────── */
const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

const 셈 = new Map();          /* 어절 → 횟수 */
const 어디 = new Map();        /* 어절 → [은행/문항] */
const 보기글 = new Map();      /* 어절 → 그 낱말이 든 줄 */

const 어절뽑기 = (s) =>
  String(s).split(/[\s,.·:;?!()\[\]{}"'「」『』~\/×+=<>%–—-]+/)
    .filter((w) => /^[가-힣]{2,}$/.test(w));

for (const p of banks) {
  const 이름 = p.replace(/^public[\/]data[\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  const list = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const q of list) {
    for (const 덩이 of [q.groupNote || "", q.question, ...(q.options || [])]) {
      for (const w of 어절뽑기(덩이)) {
        셈.set(w, (셈.get(w) || 0) + 1);
        if (!보기글.has(w)) {
          const 줄 = String(덩이).split("\n").find((l) => l.includes(w));
          if (줄) 보기글.set(w, 줄.trim());
        }
        if (!어디.has(w)) 어디.set(w, []);
        const l = 어디.get(w);
        const 표 = 이름 + " " + q.id;
        if (l.length < 4 && !l.includes(표)) l.push(표);
      }
    }
  }
}

const 자주 = [...셈.entries()].filter(([, n]) => n >= 6).map(([w]) => w);
const 드문 = [...셈.entries()].filter(([, n]) => n <= 2).map(([w]) => w);

/* 자모로 미리 풀어 둔다 */
const 풀린 = new Map();
for (const w of [...자주, ...드문]) 풀린.set(w, 자모(w));

console.log("어절 " + 셈.size + "가지 · 자주 쓰는 것 " + 자주.length + " · 드문 것 " + 드문.length + "\n");

/* 길이별로 나눠 견줄 것을 줄인다 */
const 자주묶음 = new Map();
for (const w of 자주) {
  const n = 풀린.get(w).length;
  for (const k of [n - 1, n, n + 1]) {
    if (!자주묶음.has(k)) 자주묶음.set(k, []);
    자주묶음.get(k).push(w);
  }
}

const 나온것 = [];
for (const w of 드문) {
  const a = 풀린.get(w);
  const 후보 = 자주묶음.get(a.length) || [];
  const 닮음 = [];
  for (const v of 후보) {
    if (v === w) continue;
    if (거리1(a, 풀린.get(v))) 닮음.push(v);
  }
  if (닮음.length) 나온것.push({ 낱말: w, 셈: 셈.get(w), 닮음, 어디: 어디.get(w), 글: 보기글.get(w) || "" });
}

나온것.sort((x, y) => y.닮음.reduce((s, v) => s + 셈.get(v), 0) - x.닮음.reduce((s, v) => s + 셈.get(v), 0));

let 보인것 = 0;
for (const n of 나온것) {
  if (찾을것 && !n.어디.some((d) => d.includes(찾을것))) continue;
  보인것++;
  console.log("  「" + n.낱말 + "」(" + n.셈 + "번)  ↔  " +
    n.닮음.map((v) => v + "(" + 셈.get(v) + ")").join(" · "));
  console.log("        " + n.어디[0] + "  │  " + n.글.slice(0, 78));
}

console.log("\n" + "─".repeat(64));
console.log("살펴볼 낱말 " + 보인것 + "가지");
