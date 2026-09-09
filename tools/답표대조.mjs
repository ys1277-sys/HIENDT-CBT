/*
 * 원본 시험지의 답표와 은행의 답을 맞대어 본다.
 *
 *   node tools/답표대조.mjs
 *   node tools/답표대조.mjs MTG            원본 파일 골라서
 *
 * ★ 왜 이제야 만들었나
 *   전에는 「원본 답 테이블은 번호를 믿을 수 없다」고 보고 포기했다.
 *   그런데 원본 hwp 를 다시 들여다보니 답표가
 *
 *      문제 │ 31 │ 32 │ 33 │ 34 │ …
 *      해답 │ B,C,D │ C │ D │ B │ …
 *
 *   처럼 문제 번호와 해답이 한 표에 같이 들어 있다. 번호가 붙어 있으니
 *   짐작할 것이 없다. 이걸로 답을 전수 대조할 수 있다.
 *
 * 어떻게 맞추나
 *   1) 원본에서 「n. 영문 물음」 을 뽑아 번호↔영문을 만든다.
 *   2) 답표에서 번호↔해답(A~E)을 만든다.
 *   3) 은행 문항의 영문 물음을 원본 영문과 맞춰 번호를 찾는다.
 *   4) 그 번호의 원본 해답과 은행 답을 견준다.
 *
 *   보기 차례가 원본과 달라졌을 수 있으므로, 답 글자(A/B/C/D)가 아니라
 *   그 글자가 가리키는 보기의 글을 견준다.
 */
import fs from "node:fs";
import path from "node:path";
import { readRich } from "./hwprich.mjs";

const 고를것 = process.argv[2] || "";
const 원본터 = "D:/Visual Studio Code/원본자료";

/* ── 원본 hwp 를 줄로 편다 ─────────────────── */
function 펴기(bs, o = []) {
  for (const b of bs || []) {
    if (!b) continue;
    if (b.t === "table") {
      for (const row of b.grid || []) {
        const 칸 = [];
        for (const c of row || []) {
          if (!c || c === "covered") continue;
          const t = [];
          펴기(c.blocks, t);
          칸.push(t.join(" ").trim());
        }
        if (칸.length) o.push("\u0001" + 칸.join("\u0001"));   /* 표는 칸을 \x01 로 나눈다 */
      }
    } else if (b.s != null) o.push(String(b.s));
    else if (b.blocks) 펴기(b.blocks, o);
  }
  return o;
}

const hwp = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.hwp$/i.test(f)) hwp.push(p);
  }
})(원본터);
hwp.sort();

/* ── 은행 ───────────────────────────────────── */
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

const 눌러 = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

const 문항들 = [];
for (const p of banks) {
  for (const q of JSON.parse(fs.readFileSync(p, "utf8"))) {
    const 영 = String(q.question).split("\n").find((l) => !/[가-힣]/.test(l) && l.trim());
    if (!영) continue;
    문항들.push({ 은행: 짧게(p), q, 영, 열쇠: 눌러(영).slice(0, 60) });
  }
}

let 맞음 = 0, 다름 = 0, 못찾음 = 0;
const 어긋난것 = [];

for (const p of hwp) {
  const 이름 = path.basename(p);
  if (고를것 && !이름.includes(고를것)) continue;
  let 줄;
  try { 줄 = 펴기((await readRich(p)).blocks); } catch { continue; }

  /* 답표 : 「문제 n n n …」 다음 줄에 「해답 A B C …」 */
  const 답 = new Map();
  for (let i = 0; i < 줄.length - 1; i++) {
    if (!줄[i].startsWith("\u0001")) continue;
    const 위 = 줄[i].slice(1).split("\u0001").map((x) => x.trim());
    if (!/^(문제|번호|No)/.test(위[0])) continue;
    const 아래 = (줄[i + 1] || "").startsWith("\u0001")
      ? 줄[i + 1].slice(1).split("\u0001").map((x) => x.trim()) : null;
    if (!아래 || !/^(해답|정답|답)/.test(아래[0])) continue;
    for (let k = 1; k < 위.length && k < 아래.length; k++) {
      const n = Number(위[k]);
      if (Number.isNaN(n) || !아래[k]) continue;
      답.set(n, 아래[k].toUpperCase().replace(/[^A-E,]/g, ""));
    }
  }
  if (!답.size) continue;

  /*
   * 원본의 「n. 영문」 과, 그 뒤에 이어지는 보기 줄.
   *
   * 원본은 물음이 한 줄에 안 끝나기도 하고, 보기가 「A. 가 B. 나」처럼
   * 한 줄에 둘씩 붙어 있기도 하다. 그래서 다음 물음 번호가 나올 때까지를
   * 한 문항으로 본다.
   */
  const 물음 = new Map();
  {
    const 자리 = [];
    for (let i = 0; i < 줄.length; i++) {
      const m = 줄[i].match(/^\s*(\d{1,3})\s*[.)]\s*([A-Za-z].{10,})/);
      if (m) 자리.push({ n: Number(m[1]), i, 첫줄: m[2].trim() });
    }
    for (let k = 0; k < 자리.length; k++) {
      const 끝 = k + 1 < 자리.length ? 자리[k + 1].i : Math.min(줄.length, 자리[k].i + 8);
      물음.set(자리[k].n, {
        영: 자리[k].첫줄,
        온글: 줄.slice(자리[k].i, 끝).join(" ").replace(//g, " "),
      });
    }
  }
  if (!물음.size) continue;

  console.log("\n══════ " + 이름 + "   답표 " + 답.size + "개 · 물음 " + 물음.size + "개 ══════");

  for (const [n, 답글자] of [...답.entries()].sort((a, b) => a[0] - b[0])) {
    const 원문 = 물음.get(n);
    if (!원문) continue;
    /*
     * 물음이 짧으면(「What is (Ⅰ)?」 따위) 엉뚱한 문항끼리 붙는다.
     * 양쪽 다 눌러서 45자 넘게 같아야 같은 문항으로 본다.
     */
    const 원열쇠 = 눌러(원문.영);
    if (원열쇠.length < 45) continue;
    const 짝 = 문항들.filter((x) => {
      const b = 눌러(x.영);
      if (b.length < 45) return false;
      const n2 = Math.min(원열쇠.length, b.length, 70);
      return 원열쇠.slice(0, n2) === b.slice(0, n2);
    });
    if (!짝.length) { 못찾음++; continue; }

    /*
     * 원본 답글자가 가리키는 보기 글을 뽑는다.
     * 원본 보기는 「A. 가나다 B. 라마바」 꼴로 한 줄에 여럿 붙어 있다.
     */
    const 보기 = new Map();
    for (const m2 of 원문.온글.matchAll(/\b([A-E])[.)]\s*([^\n]*?)(?=\s+\b[A-E][.)]|\s*$)/g)) {
      if (!보기.has(m2[1])) 보기.set(m2[1], m2[2].replace(/\(.*?\)/g, "").trim());
    }
    const 원답글 = 보기.get(답글자.split(",")[0]);
    if (!원답글 || 눌러(원답글).length < 6) continue;

    for (const x of 짝) {
      const 은행답영 = String(x.q.options[x.q.answer]).split("\n")[0].trim();

      /*
       * 같은 답인데 글자만 다른 것을 걸러 낸다. 다섯 갈래가 있다.
       *   ① 병기가 붙었다        0.1 mm  ↔  0.1 mm(0.004in.)
       *   ② 보기 표기가 바뀌었다  a mixture of B and C ↔ A mixture of 2 and 3
       *   ③ 원본 오타를 고쳤다    could the vision ↔ cloud the vision
       *   ④ 참/거짓 표기         False ↔ No,  True ↔ Yes
       *   ⑤ 원본 답글에 다음 문항 머리가 딸려 왔다
       */
      const 씻기 = (s) => 눌러(
        String(s)
          .replace(/\([^)]*\)/g, " ")                 /* 괄호 병기 */
          .replace(/\b[a-e]\b/gi, " ")                /* 보기 글자 */
          .replace(/\b[1-5]\b/g, " ")                 /* 보기 번호 */
          .replace(/\btrue\b/gi, "yes").replace(/\bfalse\b/gi, "no")
      );
      /*
       * 날것으로 먼저 견준다. 씻기는 숫자·글자를 지우므로
       * 「1/2 inch」나 「7/16", 1/16"」 같은 답이 뭉개진다.
       */
      const a1 = 눌러(원답글), b1 = 눌러(은행답영);
      const n1 = Math.min(a1.length, b1.length, 20);
      if (n1 >= 5 && a1.slice(0, n1) === b1.slice(0, n1)) { 맞음++; continue; }

      const a0 = 씻기(원답글), b0 = 씻기(은행답영);
      const n3 = Math.min(a0.length, b0.length, 20);
      /* 글자 하나 차이(원본 오타)까지 같은 것으로 본다 */
      const 거의같나 = (p, q2) => {
        if (p === q2) return true;
        if (Math.abs(p.length - q2.length) > 1) return false;
        let i = 0, j = 0, 틀림 = 0;
        while (i < p.length && j < q2.length) {
          if (p[i] === q2[j]) { i++; j++; continue; }
          if (++틀림 > 1) return false;
          if (p.length === q2.length) { i++; j++; } else if (p.length > q2.length) i++; else j++;
        }
        return 틀림 + (p.length - i) + (q2.length - j) <= 1;
      };
      const 같나 = n3 >= 6 &&
        (a0.slice(0, n3) === b0.slice(0, n3) || 거의같나(a0.slice(0, n3), b0.slice(0, n3)));

      if (같나) 맞음++;
      else {
        다름++;
        어긋난것.push({ 이름, n, 답글자, 원답글, x, 은행답영 });
      }
    }
  }
}

console.log("\n" + "═".repeat(70));
console.log("원본 답표와 견준 결과 — 같음 " + 맞음 + " · 다름 " + 다름 + " · 원본에서 못 찾음 " + 못찾음);
if (어긋난것.length) {
  console.log("\n★ 은행 답이 원본 답표와 달라 보이는 곳");
  for (const e of 어긋난것.slice(0, 40)) {
    console.log("\n  " + e.x.은행 + " " + e.x.q.id + "번   (원본 " + e.이름 + " " + e.n + "번, 답표 " + e.답글자 + ")");
    console.log("     물음   " + e.x.영.slice(0, 88));
    console.log("     원본답 " + e.원답글.slice(0, 74));
    console.log("     은행답 " + e.은행답영.slice(0, 74));
  }
  if (어긋난것.length > 40) console.log("\n  … " + (어긋난것.length - 40) + "곳 더");
}
