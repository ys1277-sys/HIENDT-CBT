/*
 * 묶음 지문(groupNote)을 점검한다.
 *
 *   node tools/지문점검.mjs
 *
 * ★ 이 도구를 만든 까닭
 *   맞춤법·조사받침·철자 도구가 question·options 만 훑고 groupNote 를
 *   빠뜨리고 있었다. 지문은 241문항에 걸려 있고 응시자에게 그대로 보이는
 *   글이다. 도구들은 고쳤지만, 지문에는 기계 규칙으로 못 잡는 갈래가 따로
 *   있어 이 도구를 따로 둔다.
 *
 * 보는 것 다섯
 *   ① 원본 문항 번호가 남아 있는 것
 *      CBT 는 문항을 섞어 뽑으므로 「29번 물음에 답하시오」는 거짓말이 된다.
 *      src/groupRange.js 가 실제 번호를 끼워 넣게 되어 있으나, 괄호 없는
 *      「29번 물음에」 꼴은 그 자리에 걸리지 않아 원본 번호가 그대로 남는다.
 *   ② 영문 줄과 우리말 줄의 절차서 이름·Rev. 번호가 어긋난 것
 *   ③ 영문에는 있는데 우리말에 빠진 절차서·규격 이름
 *   ④ 괄호가 안 닫힌 것
 *   ⑤ 우리말 줄이 문장으로 안 끝난 것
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

/* 절차서·규격 이름 — 뒤에 붙은 「(Rev.2)」는 떼고 잡는다 */
const 절차서 = /HIE-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*(?:\([A-Za-z]+\))?/g;
const 개정 = /Rev\.?\s*(\d+)/gi;

/* CBT 에 실려 있는 절차서와 그 Rev. */
const 실린것 = new Map();
{
  const d = "public/data/procedures";
  if (fs.existsSync(d)) {
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith(".json") && x !== "index.json")) {
      const 코드 = f.replace(/\.json$/, "");
      const j = JSON.parse(fs.readFileSync(path.join(d, f), "utf8"));
      const m = String(j.rev || "").match(/(\d+)/);
      실린것.set(코드, m ? m[1] : null);
    }
  }
}

let 모두 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  const list = JSON.parse(fs.readFileSync(p, "utf8"));

  const 본것 = new Set();
  const 탈 = [];

  for (const q of list) {
    if (!q.groupNote || 본것.has(q.groupNote)) continue;
    본것.add(q.groupNote);

    const 식구 = list.filter((x) => x.groupNote === q.groupNote).map((x) => x.id);
    const 줄 = String(q.groupNote).split("\n").map((s) => s.trim()).filter(Boolean);
    const 영 = 줄.filter((l) => !/[가-힣]/.test(l)).join(" ");
    const 한 = 줄.filter((l) => /[가-힣]/.test(l)).join(" ");
    const 흠 = [];

    /* ① 원본 문항 번호 */
    for (const m of 한.matchAll(/(\d{1,3})\s*번(?:에서|부터|까지|은|는|의|\s*물음|\s*문제)/g)) {
      const n = Number(m[1]);
      흠.push("① 원본 번호 「" + m[0].trim() + "」" +
        (식구.includes(n) ? "" : "  ★ 이 묶음의 문항(" + 식구.join(",") + ")에 없는 번호다"));
    }
    for (const m of 한.matchAll(/(?:문제|문항)\s*(\d{1,3})\s*[-–~]\s*(\d{1,3})/g)) {
      흠.push("① 원본 번호 「" + m[0].trim() + "」");
    }

    /* ② 절차서 이름·Rev. 대조 */
    const 영절 = [...영.matchAll(절차서)].map((m) => m[0].replace(/[.,]$/, ""));
    const 한절 = [...한.matchAll(절차서)].map((m) => m[0].replace(/[.,]$/, ""));
    for (const c of new Set(영절)) {
      if (!한절.some((x) => x.replace(/[^A-Za-z0-9]/g, "") === c.replace(/[^A-Za-z0-9]/g, ""))) {
        흠.push("③ 영문의 「" + c + "」가 우리말에 없다");
      }
    }
    const 영rev = [...영.matchAll(개정)].map((m) => m[1]);
    const 한rev = [...한.matchAll(개정)].map((m) => m[1]);
    if (영rev.length && 한rev.length && 영rev.join() !== 한rev.join()) {
      흠.push("② Rev. 어긋남 — 영문 Rev." + 영rev.join("/") + "  ↔  우리말 Rev." + 한rev.join("/"));
    }

    /* ⑥ 지문이 가리키는 절차서가 CBT 에 실린 것과 Rev. 가 다른가 */
    for (const c of new Set([...영절, ...한절])) {
      if (!실린것.has(c)) continue;
      const 실린rev = 실린것.get(c);
      const 적힌 = (영 + " " + 한).match(new RegExp(c.replace(/-/g, "\\-") + "[^가-힣]{0,12}?Rev\\.?\\s*(\\d+)", "i"));
      if (실린rev && 적힌 && 적힌[1] !== 실린rev) {
        흠.push("⑥ 지문은 " + c + " Rev." + 적힌[1] +
          " 인데 CBT 에 실린 것은 Rev." + 실린rev + " 다");
      }
    }

    /* ④ 괄호 짝 */
    for (const [이름2, 여 , 닫] of [["소괄호", "(", ")"]]) {
      const a = (한.match(/\(/g) || []).length, b = (한.match(/\)/g) || []).length;
      if (a !== b) 흠.push("④ " + 이름2 + "가 안 맞는다 — 여는 " + a + "개, 닫는 " + b + "개");
    }

    /* ⑤ 우리말이 문장으로 안 끝남 */
    if (한 && !/[.!?」』\)]\s*$/.test(한) && !/(하시오|것이다|답하라|문제임|기준입니다|것입니다)\s*$/.test(한)) {
      흠.push("⑤ 우리말이 문장으로 안 끝난다 — 끝 : 「…" + 한.slice(-26) + "」");
    }

    /* ⑦ 지문이 가리키는 절차서가, 그 묶음 문항들이 실제로 쓰는 절차서와 같은가 */
    {
      const 지문코드 = new Set([...영절, ...한절].filter((c) => /^HIE-NDT-/.test(c)));
      const 문항코드 = new Set();
      /*
       * 물음 본문만 본다. 보기에는 오답으로 다른 절차서 이름을 일부러
       * 넣어 두기도 한다(전문/RFT 14번의 HIE-NDT-ET-P11 이 그렇다).
       */
      for (const id of 식구) {
        const x = list.find((y) => y.id === id);
        for (const m of String(x.question).matchAll(절차서)) {
          if (/^HIE-NDT-/.test(m[0])) 문항코드.add(m[0]);
        }
      }
      for (const c of 문항코드) {
        if (지문코드.size && !지문코드.has(c)) {
          흠.push("⑦ 문항 본문은 「" + c + "」를 쓰는데 지문은 「" +
            [...지문코드].join(", ") + "」를 가리킨다");
        }
      }
    }

    /*
     * ⑧ 지문이 가리키는 절차서가 CBT 에 실려 있는가
     *
     * src/GroupNote.jsx 는 실려 있는 절차서 이름만 누를 수 있게 만든다.
     * 코드가 한 글자라도 다르면 절차서 열기가 아예 안 뜬다.
     */
    for (const c of new Set([...영절, ...한절])) {
      if (!/^HIE-/.test(c) || 실린것.has(c)) continue;
      const 닮은 = [...실린것.keys()].find((k) => k.replace(/-/g, "").includes(c.replace(/^HIE-NDT-/, "").replace(/-/g, "")));
      흠.push("⑧ 지문의 「" + c + "」가 CBT 에 없다" + (닮은 ? "  → 실린 것은 「" + 닮은 + "」" : "  (절차서를 아직 안 넣었다)"));
    }

    if (흠.length) 탈.push({ 식구, 흠, 영: 영.slice(0, 96), 한: 한.slice(0, 96) });
  }

  if (!탈.length) continue;
  console.log("\n══════ " + 이름 + " ══════");
  for (const t of 탈) {
    모두 += t.흠.length;
    console.log("  문항 " + t.식구.join(","));
    console.log("     영 : " + t.영);
    console.log("     한 : " + t.한);
    for (const h of t.흠) console.log("       " + h);
  }
}

console.log("\n" + "─".repeat(66));
console.log(모두 ? "지문에서 살펴볼 곳 " + 모두 + "곳" : "지문에 걸리는 곳 없음");
