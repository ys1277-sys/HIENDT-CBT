/*
 * 은행끼리 같은 문항인데 답이 다른 곳을 찾는다.
 *
 *   node tools/답엇갈림.mjs
 *
 * 같은 문항이 여러 은행에 들어 있는 일이 많다. 일반과 전문, LevelⅡ와
 * LevelⅢ 가 같은 원본 문항을 나눠 쓰기 때문이다. 그때 답이 서로 다르면
 * 둘 중 하나는 틀린 것이다. 사람이 한 문항씩 풀어 보는 것보다 이쪽이
 * 훨씬 빨리 잘못을 짚어 낸다.
 *
 * 물음의 영문으로 짝짓고, 보기 차례가 다를 수 있으므로 답으로 고른
 * 보기의 글을 견준다.
 */
import fs from "node:fs";
import path from "node:path";

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

const 눌러 = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const 영문줄 = (s) => String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ").trim();

const 모음 = new Map();
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  for (const q of list) {
    if (typeof q.answer !== "number") continue;
    const k = 눌러(영문줄(q.question));
    if (k.length < 40) continue;
    const 고른것 = 영문줄(q.options[q.answer] || "");
    if (!고른것) continue;
    if (!모음.has(k)) 모음.set(k, []);
    모음.get(k).push({ 은행: 이름, id: q.id, 답글: 고른것, 물음: 영문줄(q.question) });
  }
}

let 모두 = 0;
for (const [, 들] of 모음) {
  if (들.length < 2) continue;
  const 답들 = new Set(들.map((x) => 눌러(x.답글)));
  if (답들.size < 2) continue;
  모두++;
  console.log("\n══ " + 들[0].물음.slice(0, 92) + " ══");
  for (const x of 들) console.log("   " + x.은행.padEnd(22) + String(x.id).padStart(3) + "  →  " + x.답글.slice(0, 62));
}

console.log("\n" + "─".repeat(62));
console.log(모두 ? "답이 엇갈리는 문항 " + 모두 + "가지" : "답이 엇갈리는 곳 없음");
