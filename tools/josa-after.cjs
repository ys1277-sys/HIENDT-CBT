/*
 * 낱말을 바꾸면 받침이 달라져 조사가 어긋난다.
 *
 *   현상액(받침 ㄱ) → 현상제(받침 없음)   …이 →가 · …은 →는 · …을 →를
 *   침투제(받침 없음) → 침투액(받침 ㄱ)   …가 →이 · …는 →은 · …를 →을
 *
 *   node josa.cjs        어긋난 자리를 보여만 준다
 *   node josa.cjs --써라  고친다
 */
const fs = require("fs");
const path = require("path");

const ROOT = "D:/Visual Studio Code/HIENDT-CBT/public/data/";
const 쓰기 = process.argv.includes("--써라");

/* [낱말, 받침있음?] */
const 볼말 = [["현상제", false], ["침투액", true], ["스텝 웨지", false], ["선형 지시", false], ["원형 지시", false]];

/* 받침 없는 말 뒤 → 받침 있는 말 뒤 */
const 짝 = [["이", "가"], ["은", "는"], ["을", "를"], ["으로", "로"], ["과", "와"]];

const banks = [];
(function w(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) w(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})(ROOT);

let 모두 = 0;
for (const p of banks.sort()) {
  let l;
  try { l = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(l)) continue;
  const b = p.slice(ROOT.length).replace(/\.json$/, "").split(path.sep).join("/");

  let n = 0;
  for (const q of l) {
    const 고쳐 = (s) => {
      if (typeof s !== "string") return s;
      for (const [말, 받침] of 볼말) {
        for (const [있을때, 없을때] of 짝) {
          /* 받침 있는 말 뒤에는 「있을때」, 없는 말 뒤에는 「없을때」가 와야 한다 */
          const 틀린 = 말 + (받침 ? 없을때 : 있을때);
          const 옳은 = 말 + (받침 ? 있을때 : 없을때);
          /* 조사 뒤가 글자면 조사가 아니다 — 「현상제이다」 같은 건 넘긴다 */
          const re = new RegExp(틀린.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![가-힣])", "g");
          const 몇 = (s.match(re) || []).length;
          if (!몇) continue;
          console.log("  " + b.padEnd(21) + String(q.id).padStart(3) +
            "  「" + 틀린 + "」→「" + 옳은 + "」  " + 몇 + "군데");
          n += 몇;
          s = s.replace(re, 옳은);
        }
      }
      return s;
    };
    q.question = 고쳐(q.question);
    if (q.options) q.options = q.options.map(고쳐);
  }
  if (n) {
    모두 += n;
    if (쓰기) fs.writeFileSync(p, JSON.stringify(l, null, 2) + "\n", "utf8");
  }
}

console.log("\n조사가 어긋난 곳 " + 모두 + "군데" + (쓰기 ? " — 고쳤다" : " (보기만 했다. 고치려면 --써라)"));
