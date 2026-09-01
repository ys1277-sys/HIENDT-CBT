/*
 * 문항마다 어느 절차서를 근거로 하는지 가려낸다.
 *
 *   node tools/문항-절차서.mjs [--써라]
 *
 * 원본 시험지는 문항 묶음 앞에 어느 절차서를 보라고 적어 둔다.
 *
 *   * The following questions (1-6) refer to HIE procedure, HIE-NDT-PT-N21 (Rev.2)
 *   * Refer to HIE-NDT-MT-P6A(SKB) … and answer question No.16.
 *
 * 그런데 이 안내문이 문제은행에 하나도 안 들어와 있다. 응시자는 어느
 * 절차서를 봐야 하는지 모른 채 문항을 푼다. 더 나쁜 것은, CBT 에 실리지
 * 않은 절차서를 근거로 한 문항이 섞여 있다는 것이다.
 *
 * 여기서는 은행 문항을 원본에서 찾고, 그 앞에 가장 가까운 안내문을 그
 * 문항의 근거로 삼는다. --써라 를 붙이면 결과를 docs 에 적는다.
 */
import fs from "node:fs";
import path from "node:path";
import { readRich } from "./hwprich.mjs";

const 쓰기 = process.argv.includes("--써라");
const R = "D:/Visual Studio Code/원본자료";

function 모으기(bs, o = []) {
  for (const b of bs || []) {
    if (b && b.t === "p") o.push(b.s == null ? "" : String(b.s));
    else if (b && b.t === "table") {
      for (const r of b.grid || []) for (const c of r || []) {
        if (c && c !== "covered") 모으기(c.blocks, o);
      }
    } else if (b && b.blocks) 모으기(b.blocks, o);
  }
  return o;
}

const 눌러 = (s) => String(s).toLowerCase().replace(/[^a-z0-9가-힣]/g, "");
const 영문줄 = (s) => String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ").trim();
const 한글줄 = (s) => String(s).split("\n").filter((l) => /[가-힣]/.test(l)).join(" ").trim();

/* 원본을 다 읽어 둔다 */
const 원본들 = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.hwp$/i.test(f)) 원본들.push(p);
  }
})(R);

const 읽음 = [];
for (const p of 원본들) {
  let 줄;
  try { 줄 = 모으기((await readRich(p)).blocks); } catch { continue; }

  /* 안내문 자리를 글자 위치와 함께 모은다 */
  const 안내 = [];
  let 쪽 = 0;
  for (const l of 줄) {
    const s = String(l);
    if (/refer to|답하시오|따라 .*답/i.test(s) && /HIE-|ASME|API/i.test(s)) {
      안내.push({ 쪽, 글: s.trim() });
    }
    쪽 += s.length + 1;
  }

  const 글 = 줄.join("\n");
  /* 눌러쓴 글과 원래 자리를 함께 들고 있는다 */
  let 눌 = "", 자리 = [];
  for (let i = 0; i < 글.length; i++) {
    const c = 글[i].toLowerCase();
    if (/[a-z0-9가-힣]/.test(c)) { 눌 += c; 자리.push(i); }
  }
  읽음.push({ 이름: p.slice(R.length + 1), 안내, 눌, 자리 });
}

/* 은행을 훑는다 */
const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

const 실린것 = new Set(fs.readdirSync("public/data/procedures")
  .filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.replace(".json", "")));

const 줄들 = [];
const 셈 = new Map();

for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  for (const q of list) {
    if (q.note && /새로 지은 문항이다/.test(q.note)) continue;

    let 맞음 = null;
    for (const 글 of [영문줄(q.question), 한글줄(q.question)]) {
      const n = 눌러(글);
      if (n.length < 18) continue;
      for (const o of 읽음) {
        const at = o.눌.indexOf(n.slice(0, Math.min(45, n.length)));
        if (at >= 0) { 맞음 = { o, 쪽: o.자리[at] }; break; }
      }
      if (맞음) break;
    }
    if (!맞음) continue;

    /* 그 앞에 가장 가까운 안내문 */
    let 앞 = null;
    for (const a of 맞음.o.안내) if (a.쪽 < 맞음.쪽) 앞 = a;
    if (!앞) continue;

    const 절차서 = (앞.글.match(/HIE-[A-Z0-9\-]+(?:\([A-Z]+\))?/) || [])[0];
    if (!절차서) continue;
    const 있나 = [...실린것].some((x) => 절차서.startsWith(x) || x.startsWith(절차서));

    const k = 절차서 + (있나 ? "" : " ★없음");
    셈.set(k, (셈.get(k) || 0) + 1);
    줄들.push({ 은행: 이름, id: q.id, 절차서, 있나, 안내: 앞.글.slice(0, 100), 원본: 맞음.o.이름 });
  }
}

console.log("문항이 근거로 삼는 절차서\n");
for (const [k, v] of [...셈].sort((a, b) => b[1] - a[1])) {
  console.log("  " + String(v).padStart(3) + "문항  " + k);
}

const 없는것 = 줄들.filter((x) => !x.있나);
console.log("\n★ CBT 에 없는 절차서에 걸린 문항 " + 없는것.length + "개");
const 은행별 = new Map();
for (const x of 없는것) {
  const k = x.은행 + " ← " + x.절차서;
  if (!은행별.has(k)) 은행별.set(k, []);
  은행별.get(k).push(x.id);
}
for (const [k, v] of [...은행별].sort()) console.log("   " + k.padEnd(46) + " id " + v.sort((a, b) => a - b).join(","));

if (쓰기) {
  const 줄글 = ["# 문항이 근거로 삼는 절차서", "",
    "원본 시험지는 문항 묶음 앞에 어느 절차서를 보라고 적어 둔다.",
    "그 안내문이 문제은행에는 들어와 있지 않아, 이 표로 갈음한다.", "",
    "`tools/문항-절차서.mjs` 로 다시 만들 수 있다.", "",
    "| 은행 | id | 절차서 | CBT 에 있나 | 원본 시험지 |", "|---|---|---|---|---|"];
  for (const x of 줄들) {
    줄글.push("| " + x.은행 + " | " + x.id + " | " + x.절차서 + " | " + (x.있나 ? "있음" : "**없음**") + " | " + x.원본.split(path.sep).pop() + " |");
  }
  fs.writeFileSync("docs/문항-절차서.md", 줄글.join("\n") + "\n", "utf8");
  console.log("\ndocs/문항-절차서.md 에 썼다");
}
