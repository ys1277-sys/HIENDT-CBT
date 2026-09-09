/*
 * 영문 철자·어법이 틀린 곳을 찾는다.
 *
 *   node tools/영문.mjs            모두
 *   node tools/영문.mjs UT         은행 골라서
 *   node tools/영문.mjs --철자      철자만
 *   node tools/영문.mjs --어법      어법만
 *
 * 이 은행의 영문은 원본 시험지에서 그대로 옮겨 온 것이라, 우리 손으로
 * 지은 오타보다 원본 자체의 오타가 많다. 그래도 응시자가 읽는 글이므로
 * 찾아서 목록을 만든다.
 *
 * 두 갈래로 본다.
 *
 * ① 철자 — 국어 쪽 tools/철자.mjs 와 같은 수를 쓴다.
 *    은행 자신을 사전으로 삼아, 자주 나오는 낱말과 글자 하나만 다른
 *    드문 낱말을 찾는다. 사전이 없어도 「transducer/transducor」 같은
 *    것이 걸린다.
 *
 * ② 어법 — 반드시 틀린 것만 규칙으로 둔다.
 *    a/an, 겹친 낱말, its/it's, 흔히 뒤바뀌는 짝(affect/effect 따위).
 *    문법을 통째로 보는 일은 기계로 안 되므로 눈으로 읽을 자리를
 *    좁히는 데만 쓴다.
 */
import fs from "node:fs";
import path from "node:path";

const 만볼것 = process.argv.includes("--철자") ? "철자"
  : process.argv.includes("--어법") ? "어법" : "";
const 찾을것 = process.argv.slice(2).filter((a) => !a.startsWith("--"))[0] || "";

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

const 짧게 = (p) =>
  p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/")
    .replace("Level III/", "LⅢ/").replace("Level II/General/", "일반/")
    .replace("Level II/Specific/", "전문/");

/* 영문 줄만 고른다. 「우리말(English)」 병기 줄은 우리말 줄이다 */
const 영문줄 = (s) => String(s).split("\n").filter((l) => l.trim() && !/[가-힣]/.test(l));

const 덩이들 = [];   /* {은행, id, 자리, 줄} */
for (const p of banks) {
  const 이름 = 짧게(p);
  if (찾을것 && !이름.includes(찾을것)) continue;
  for (const q of JSON.parse(fs.readFileSync(p, "utf8"))) {
    const 곳 = [["지문", q.groupNote], ["물음", q.question],
      ...(q.options || []).map((o, i) => ["보기" + (i + 1), o])];
    for (const [자리, s] of 곳) {
      if (!s) continue;
      for (const 줄 of 영문줄(s)) 덩이들.push({ 은행: 이름, id: q.id, 자리, 줄 });
    }
  }
}

/* ══════════ ① 철자 ══════════ */
function 철자() {
  const 셈 = new Map(), 어디 = new Map();
  const 낱말뽑기 = (s) =>
    s.split(/[^A-Za-z']+/).filter((w) => /^[a-z][a-z']{2,}$/.test(w));

  for (const d of 덩이들) {
    for (const w of 낱말뽑기(d.줄.toLowerCase())) {
      셈.set(w, (셈.get(w) || 0) + 1);
      if (!어디.has(w)) 어디.set(w, d);
    }
  }

  const 자주 = [...셈.entries()].filter(([, n]) => n >= 8).map(([w]) => w);
  const 드문 = [...셈.entries()].filter(([, n]) => n <= 2).map(([w]) => w);

  /* 글자 하나 차이 */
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

  /* 길이로 나눠 견줄 것을 줄인다 */
  const 묶음 = new Map();
  for (const w of 자주) for (const k of [w.length - 1, w.length, w.length + 1]) {
    if (!묶음.has(k)) 묶음.set(k, []);
    묶음.get(k).push(w);
  }

  /*
   * 낱말 꼴이 달라진 것은 오타가 아니다.
   *   -s 복수 · -ed · -ing · 영국식/미국식
   */
  const 꼴바뀜 = (a, b) =>
    a + "s" === b || b + "s" === a || a + "d" === b || b + "d" === a ||
    a + "e" === b || b + "e" === a || a.replace(/s$/, "") === b.replace(/s$/, "");

  const 나온것 = [];
  for (const w of 드문) {
    const 닮음 = (묶음.get(w.length) || [])
      .filter((v) => v !== w && 거리1(w, v) && !꼴바뀜(w, v));
    if (닮음.length) 나온것.push({ w, 닮음, d: 어디.get(w) });
  }
  나온것.sort((a, b) =>
    b.닮음.reduce((s, v) => s + 셈.get(v), 0) - a.닮음.reduce((s, v) => s + 셈.get(v), 0));

  console.log("══════ ① 철자 — 자주 쓰는 낱말의 드문 변종 ══════");
  console.log("영문 낱말 " + 셈.size + "가지 · 자주 " + 자주.length + " · 드문 " + 드문.length + "\n");
  for (const n of 나온것) {
    console.log("  「" + n.w + "」  ↔  " + n.닮음.map((v) => v + "(" + 셈.get(v) + ")").join(" · "));
    console.log("        " + n.d.은행 + " " + n.d.id + " " + n.d.자리 + "  │  " + n.d.줄.slice(0, 78));
  }
  console.log("\n  살펴볼 낱말 " + 나온것.length + "가지");
  return 나온것.length;
}

/* ══════════ ② 어법 ══════════ */
const 어법규칙 = [
  /*
   * a / an — 글자가 아니라 소리로 갈린다.
   *   an NDT · an RFT · an SDH  →  N·R·S 는 「엔·아르·에스」라 모음 소리다
   *   a UT · a European          →  U 는 「유」라 자음 소리다
   * 그래서 대문자 약어와 몇몇 낱말은 빼고 본다.
   */
  ["a→an", /\b[aA]\s+(?=[aeiouAEIOU][a-z])/g, "모음 앞은 an"],
  ["an→a", /\b[aA]n\s+(?=[bcdfgjklmnpqrstvwxyzBCDFGJKLMNPQRSTVWXYZ][a-z])/g, "자음 앞은 a"],
  /* 겹친 낱말 */
  ["겹친 낱말", /\b([A-Za-z]{3,})\s+\1\b/g, "같은 낱말이 두 번"],
  /* 흔히 뒤바뀌는 짝 */
  ["its / it's", /\bit's\s+(?:own|purpose|use|size|value|length|shape)\b/gi, "소유는 its"],
  ["affect / effect", /\bthe\s+affect\b|\ban\s+affect\b/gi, "명사는 effect"],
  ["effect / affect", /\bto\s+effect\s+the\b/gi, "동사는 affect"],
  ["principle / principal", /\bprinciple\s+(?:advantage|purpose|reason|use)\b/gi, "형용사는 principal"],
  ["than / then", /\b(?:greater|less|more|smaller|larger|thinner|thicker|higher|lower)\s+then\b/gi, "비교는 than"],
  /* 흔한 오타 */
  ["오타", /\bteh\b|\bfrom\s+of\b|\bof\s+of\b|\bthe\s+the\b|\bis\s+is\b|\bin\s+in\b/gi, ""],
  ["오타", /\bwhich\s+of\s+the\s+follow\b/gi, "following"],
  ["오타", /\bnondestructive\s+testing\s+testing\b/gi, ""],
];

function 어법() {
  console.log("\n══════ ② 어법 ══════\n");
  const 셈 = new Map();
  let 모두 = 0;
  for (const d of 덩이들) {
    for (const [갈래, re, 말] of 어법규칙) {
      for (const m of d.줄.matchAll(re)) {
        /*
         * a/an 은 예외가 많다. 소리로 갈리는 것들을 뺀다.
         *   a one · a uniform · a use · a European   (U·EU 는 「유」 소리)
         *   an hour · an honest                       (h 가 묵음)
         *   an NDT · an RFT · an SDH                  (약어의 첫 글자 이름이 모음)
         *   a·b·c above / by A is / exceed A in.      (보기 표시나 그림 라벨)
         */
        const 뒤 = d.줄.slice(m.index, m.index + 22);
        if (갈래 === "a→an" && /^a\s+(?:one|once|uni|use|user|usual|utili|euro)/i.test(뒤)) continue;
        if (갈래 === "an→a" && /^an\s+(?:hour|honest|honor)/i.test(뒤)) continue;
        /* 뒤에 오는 것이 대문자 약어면 소리로 따져야 한다 */
        const 약어 = 뒤.match(/^an?\s+([A-Z]{2,})/);
        if (약어) {
          const 모음소리 = /^[AEFHILMNORSX]/.test(약어[1]);   /* 에이·에프·에이치·아이·엘·엠·엔·오·아르·에스·엑스 */
          const an쓴것 = /^an\s/i.test(뒤);
          if (모음소리 === an쓴것) continue;
        }
        /* 보기 표시(a and b above)나 그림 라벨(by A is) */
        if (/^a\s+(?:and|or|,)\s/i.test(뒤) || /^A\s+(?:is|in\.|and|or)\b/.test(뒤)) continue;
        모두++;
        const k = 갈래;
        if (!셈.has(k)) 셈.set(k, []);
        셈.get(k).push({ d, 잡힌것: m[0].trim(), 말, 앞뒤: d.줄.slice(Math.max(0, m.index - 30), m.index + m[0].length + 34) });
      }
    }
  }
  for (const [k, v] of [...셈.entries()].sort((a, b) => b[1].length - a[1].length)) {
    console.log("── " + k + "  " + v.length + "곳" + (v[0].말 ? "   (" + v[0].말 + ")" : ""));
    for (const x of v.slice(0, 14)) {
      console.log("   " + (x.d.은행 + " " + x.d.id + " " + x.d.자리).padEnd(24) + "…" + x.앞뒤 + "…");
    }
    if (v.length > 14) console.log("   … " + (v.length - 14) + "곳 더");
    console.log("");
  }
  console.log("  어법으로 걸린 곳 " + 모두 + "곳");
  return 모두;
}

if (만볼것 !== "어법") 철자();
if (만볼것 !== "철자") 어법();
