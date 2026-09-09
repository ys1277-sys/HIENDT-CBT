/*
 * 영문 줄과 우리말 줄의 숫자가 어긋난 곳을 찾는다.
 *
 *   node tools/숫자어긋남.mjs [은행경로일부]
 *
 * 문항은 「영문 줄 / 우리말 줄」이 짝을 이룬다. 옮기다가 숫자를 잘못
 * 적으면 응시자는 우리말만 보고 틀린 답을 고르게 된다. 눈으로는
 * 지나치기 쉬운 자리라 기계로 훑는다.
 *
 * 인치와 밀리미터처럼 서로 바꿔 적은 것은 어긋남이 아니므로, 한쪽에만
 * 있는 수는 넘긴다. 양쪽에 다 있는데 값이 다른 것만 잡는다.
 */
import fs from "node:fs";
import path from "node:path";

const 찾을것 = process.argv[2] || "";

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

/* 숫자를 뽑는다. 분수와 소수를 한 덩이로 본다 */
function 수뽑기(s) {
  const out = [];
  for (const m of String(s).matchAll(/\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g)) {
    const t = m[0].replace(/\s+/g, "");
    out.push(t);
  }
  return out;
}

/* 규격 이름·조항 번호에 붙은 수는 견주지 않는다 */
const 넘길것 = /(ASME|ASNT|API|AWS|ISO|EN|SNT|Sec|Art|App|Div|NB|NC|ND|Table|Fig|Rev|Case|B31|B16|E\d|SE-|SA-|Part|para|QW|UW|PW|NF|T-)/i;

let 모두 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  if (찾을것 && !이름.includes(찾을것)) continue;
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  const 탈 = [];
  for (const q of list) {
    for (const [어디, 덩이] of [["지문", q.groupNote || ""], ["물음", q.question], ...(q.options || []).map((o, i) => ["보기" + (i + 1), o])]) {
      if (!덩이) continue;
      const 줄 = String(덩이).split("\n");
      const 영 = 줄.filter((l) => !/[가-힣]/.test(l)).join(" ");
      const 한 = 줄.filter((l) => /[가-힣]/.test(l)).join(" ");
      if (!영.trim() || !한.trim()) continue;
      if (넘길것.test(영)) continue;

      const 영수 = 수뽑기(영), 한수 = 수뽑기(한);
      if (!영수.length || !한수.length) continue;

      /* 우리말에 있는 수가 영문에 하나도 없으면 어긋난 것으로 본다 */
      const 없는것 = 한수.filter((x) => !영수.includes(x));
      const 영에만 = 영수.filter((x) => !한수.includes(x));
      if (없는것.length && 영에만.length) {
        탈.push("[" + String(q.id).padStart(3) + "] " + 어디 +
          "  영문 " + 영수.join(",") + "  ↔  우리말 " + 한수.join(",") +
          "\n        " + 영.trim().slice(0, 62) + "\n        " + 한.trim().slice(0, 62));
      }
    }
  }

  if (!탈.length) continue;
  모두 += 탈.length;
  console.log("\n══ " + 이름 + "  " + 탈.length + "곳 ══");
  for (const t of 탈.slice(0, 10)) console.log("  " + t);
  if (탈.length > 10) console.log("  … " + (탈.length - 10) + "곳 더");
}

console.log("\n" + "─".repeat(60));
console.log(모두 ? "숫자가 어긋나 보이는 곳 " + 모두 + "곳" : "어긋난 곳 없음");
