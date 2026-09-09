/*
 * 우리말 맞춤법·띄어쓰기가 틀린 곳을 찾는다.
 *
 *   node tools/맞춤법.mjs                 보여만 준다
 *   node tools/맞춤법.mjs UT              은행 골라서
 *   node tools/맞춤법.mjs --써라           고친다
 *
 * ★ 규칙은 「반드시 틀린 것」만 넣는다.
 *
 *   처음에 「명사 + 하다」를 붙이는 규칙을 넣었다가 「해야 한다」까지
 *   붙여 버렸다. 「하다」가 보조용언으로 쓰인 자리와 명사에 붙는 자리를
 *   기계로 가를 수 없어서 뺐다. 그런 자리는 눈으로 찾아 하나씩 고친다.
 *
 *   괄호 앞 띄어쓰기도 뺐다. 이 은행은 「각장(leg size)」처럼 우리말에
 *   원어를 바로 붙여 적는 것이 표기 원칙이다.
 */
import fs from "node:fs";
import path from "node:path";

const 쓰기 = process.argv.includes("--써라");
const 찾을것 = process.argv.slice(2).filter((a) => !a.startsWith("--"))[0] || "";

/* [갈래, 찾을 정규식, 바꿀 것 — $1 쓸 수 있다] */
const 규칙 = [
  /* ── 이중 피동 ─────────────────────────────────── */
  ["이중 피동", /되어\s*지는/g, "되는"],
  ["이중 피동", /되어\s*진다/g, "된다"],
  ["이중 피동", /되어\s*져야/g, "되어야"],
  ["이중 피동", /되어\s*져서/g, "되어서"],
  ["이중 피동", /되어\s*졌다/g, "되었다"],
  ["이중 피동", /만들어\s+지는/g, "만들어지는"],
  ["이중 피동", /만들어\s+진다/g, "만들어진다"],
  ["이중 피동", /나눠\s*지는/g, "나뉘는"],
  ["이중 피동", /보여\s*지는/g, "보이는"],
  ["이중 피동", /보여\s*진다/g, "보인다"],
  ["이중 피동", /쓰여\s*지는/g, "쓰이는"],
  ["이중 피동", /모아\s*지는/g, "모이는"],

  /* ── 「않-」 활용 ──────────────────────────────── */
  ["않았/않했", /않했/g, "않았"],
  ["않았/않했", /않되/g, "안 되"],

  /* ── 의존명사 앞은 띄어 쓴다 ────────────────────── */
  ["의존명사", /다음중/g, "다음 중"],
  ["의존명사", /것중/g, "것 중"],
  ["의존명사", /할수(?=\s|$)/g, "할 수"],
  ["의존명사", /될수(?=\s|$)/g, "될 수"],
  ["의존명사", /있을수(?=\s|$)/g, "있을 수"],
  ["의존명사", /없을수(?=\s|$)/g, "없을 수"],
  ["의존명사", /몇년/g, "몇 년"],
  ["의존명사", /몇개/g, "몇 개"],
  ["의존명사", /몇분(?=\s|$)/g, "몇 분"],

  /* ── 숫자 + 의존명사 ───────────────────────────── */
  ["숫자 띄기", /(\d+\s*(?:개월|년|시간|분|초|일|주|회))동안/g, "$1 동안"],

  /* ── 잘못 쓰는 말 ──────────────────────────────── */
  ["틀린 말", /갖어/g, "가져"],
  ["틀린 말", /갖인/g, "가진"],
  ["틀린 말", /되요(?=[\s.,?]|$)/g, "돼요"],
  ["틀린 말", /몇일/g, "며칠"],
  ["틀린 말", /틀린점/g, "틀린 점"],
  ["틀린 말", /다른점/g, "다른 점"],
  ["틀린 말", /같은점/g, "같은 점"],
  ["틀린 말", /어떤것/g, "어떤 것"],
  ["틀린 말", /이라고하/g, "이라고 하"],
  ["틀린 말", /라고하나/g, "라고 하나"],
  ["틀린 말", /라고하는/g, "라고 하는"],
  ["틀린 말", /고하는가/g, "고 하는가"],
  ["틀린 말", /하는다(?=[\s.,?]|$)/g, "한다"],

  /* ── 겹쳐 쓴 조사·빈틈 ─────────────────────────── */
  ["빈틈", /([가-힣])\s+의(?=\s)/g, "$1의"],
  ["빈틈", / {2,}/g, " "],
  ["빈틈", /\s+([.,?!])/g, "$1"],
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

let 모두 = 0;
const 갈래셈 = new Map();

for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  if (찾을것 && !이름.includes(찾을것)) continue;
  const list = JSON.parse(fs.readFileSync(p, "utf8"));

  const 탈 = [];
  let 바뀜 = false;

  const 훑기 = (s, 자리, id) => {
    if (typeof s !== "string") return s;
    /* 영문만 있는 줄은 건드리지 않는다 */
    return s.split("\n").map((줄) => {
      if (!/[가-힣]/.test(줄)) return 줄;
      let 결과 = 줄;
      for (const [갈래, 찾, 바꿀] of 규칙) {
        결과 = 결과.replace(찾, (...m) => {
          const 온것 = m[0];
          const 새것 = 바꿀.replace(/\$(\d)/g, (_, n) => m[Number(n)]);
          if (새것 === 온것) return 온것;
          탈.push({ id, 자리, 갈래, 전: 온것, 후: 새것, 글: 줄.trim().slice(0, 72) });
          갈래셈.set(갈래, (갈래셈.get(갈래) || 0) + 1);
          바뀜 = true;
          return 새것;
        });
      }
      return 결과;
    }).join("\n");
  };

  for (const q of list) {
    const 새물음 = 훑기(q.question, "물음", q.id);
    if (쓰기) q.question = 새물음;
    if (q.options) {
      const 새보기 = q.options.map((o, i) => 훑기(o, "보기" + (i + 1), q.id));
      if (쓰기) q.options = 새보기;
    }
  }

  if (!탈.length) continue;
  모두 += 탈.length;
  console.log("\n══ " + 이름 + "  " + 탈.length + "곳 ══");
  for (const t of 탈) {
    console.log("  [" + String(t.id).padStart(3) + "] " + t.자리.padEnd(5) + " " + t.갈래.padEnd(8) +
      " 「" + t.전.replace(/ /g, "␣") + "」→「" + t.후.replace(/ /g, "␣") + "」");
  }
  if (쓰기 && 바뀜) fs.writeFileSync(p, JSON.stringify(list, null, 2) + "\n", "utf8");
}

console.log("\n" + "─".repeat(64));
for (const [g, n] of [...갈래셈.entries()].sort((a, b) => b[1] - a[1])) {
  console.log("  " + g.padEnd(10) + n + "곳");
}
console.log(모두 + "곳" + (쓰기 ? " — 고쳤다" : " (보기만 했다. 고치려면 --써라)"));
