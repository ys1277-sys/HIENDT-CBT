/*
 * 영문 줄과 우리말 줄이 똑같은 곳을 찾아 한 줄로 줄인다.
 *
 *   node tools/겹친줄.mjs          보여만 준다
 *   node tools/겹친줄.mjs --써라    줄인다
 *
 * 문항은 「영문 줄 ⏎ 우리말 줄」로 되어 있고, 화면은 첫 줄을 영문,
 * 나머지를 우리말로 그린다(src/Quiz.jsx). 그래서 두 줄이 똑같으면
 * 응시자에게 같은 값이 위아래로 두 번 찍힌다.
 *
 *   10 fc (100 lx)
 *   10 fc (100 lx)      ← 이렇게 보인다
 *
 * 숫자나 기호만으로 된 보기는 옮길 우리말이 따로 없어 이런 일이
 * 생겼다. 한 줄로 두면 화면은 그 줄만 그린다.
 */
import fs from "node:fs";
import path from "node:path";

const 쓰기 = process.argv.includes("--써라");

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

/* 두 줄이 같으면 첫 줄만 남긴다 */
function 줄이기(s) {
  if (typeof s !== "string") return s;
  const 줄 = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (줄.length === 2 && 줄[0] === 줄[1]) return 줄[0];
  return s;
}

let 모두 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  const list = JSON.parse(fs.readFileSync(p, "utf8"));

  const 탈 = [];
  for (const q of list) {
    if (q.groupNote) {
      const 새지문 = 줄이기(q.groupNote);
      if (새지문 !== q.groupNote) {
        탈.push("[" + String(q.id).padStart(3) + "] 지문  " + 새지문.slice(0, 46));
        if (쓰기) q.groupNote = 새지문;
      }
    }
    const 새물음 = 줄이기(q.question);
    if (새물음 !== q.question) {
      탈.push("[" + String(q.id).padStart(3) + "] 물음  " + 새물음.slice(0, 46));
      if (쓰기) q.question = 새물음;
    }
    if (q.options) {
      q.options = q.options.map((o, i) => {
        const 새것 = 줄이기(o);
        if (새것 !== o) {
          탈.push("[" + String(q.id).padStart(3) + "] 보기" + (i + 1) + "  " + 새것.slice(0, 46));
          if (쓰기) return 새것;
        }
        return o;
      });
    }
  }

  if (!탈.length) continue;
  모두 += 탈.length;
  console.log("\n══ " + 이름 + "  " + 탈.length + "곳 ══");
  for (const t of 탈.slice(0, 5)) console.log("  " + t);
  if (탈.length > 5) console.log("  … " + (탈.length - 5) + "곳 더");
  if (쓰기) fs.writeFileSync(p, JSON.stringify(list, null, 2) + "\n", "utf8");
}

console.log("\n" + "─".repeat(60));
console.log(모두 ? "겹친 줄 " + 모두 + "곳" + (쓰기 ? " — 한 줄로 줄였다" : " (보기만 했다. 고치려면 --써라)")
  : "겹친 줄 없음");
