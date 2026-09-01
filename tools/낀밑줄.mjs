/*
 * 문장 한가운데 잘못 낀 밑줄을 찾는다.
 *
 *   node tools/낀밑줄.mjs          보여만 준다
 *   node tools/낀밑줄.mjs --써라    걷어 낸다
 *
 * 원본 시험지를 옮기면서 줄바꿈 자리에 「______」가 들어간 데가 있다.
 * 빈칸 채우기 문항의 진짜 빈칸과는 갈라야 한다.
 *
 *   진짜 빈칸  Recommended maximum recertification intervals are ____ years
 *   낀 자국    the differences in ultrasonic velocities ______ among materials
 *
 * 우리말에 빈칸이 있느냐로 가르려 했으나 안 된다. 「at least ______ inch」
 * 처럼 영문에만 빈칸이 있는 진짜 문항이 많다.
 *
 * 그래서 원본 hwp 에서 밑줄 양옆 낱말이 붙어 있는지를 본다.
 *
 * ★ 아직 믿을 만하지 않다. 원본에서 빈칸이 밑줄이 아니라 공백으로
 *   들어온 데가 있어, 진짜 빈칸까지 자국으로 잡는다. 일반/MT 1·9,
 *   전문/PT 5 가 그런 자리다. 그래서 --써라 는 쓰지 말 것.
 *   지금은 「살펴볼 자리를 좁히는 데」만 쓴다. 낀 밑줄은 답을 바꾸지
 *   않으므로 급하지 않고, 진짜 빈칸을 지우면 문항이 망가진다.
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

/* 원본을 낱자만 남겨 이어 둔다 */
const 눌러 = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

const 원본 = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.hwp$/i.test(f)) 원본.push(p);
  }
})(R);

/*
 * 원본을 날글 그대로 이어 둔다. 눌러 쓰면 밑줄까지 지워져 진짜 빈칸과
 * 낀 자국을 가릴 수 없다. 밑줄 양옆 낱말이 원본에서 붙어 있는지를 본다.
 */
let 원본글 = "";
for (const p of 원본) {
  try { 원본글 += 모으기((await readRich(p)).blocks).join(" ") + " "; } catch { /* 넘긴다 */ }
}
원본글 = 원본글.replace(/\s+/g, " ").toLowerCase();

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

/* 앞뒤가 다 소문자 낱말인 밑줄 — 문장 한가운데다 */
const 가운데 = /([a-z,;]) +_{3,} +([a-z])/;

let 모두 = 0, 진짜 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  const 자국 = [];
  for (const q of list) {
    const 줄 = String(q.question).split("\n");
    const 영 = 줄.filter((l) => !/[가-힣]/.test(l));
    const 온 = 영.join(" ");
    if (!가운데.test(온)) continue;

    /*
     * 밑줄 양옆 낱말 서넛을 뽑아, 원본에서 그 둘이 밑줄 없이 붙어 있는지 본다.
     * 붙어 있으면 원본에는 밑줄이 없다는 뜻이니 옮기다 낀 자국이다.
     */
    const m = 온.match(/((?:[A-Za-z0-9,;.()-]+ ){2,3})_{3,} +((?:[A-Za-z0-9,;.()-]+ ?){2,3})/);
    if (!m) continue;
    const 앞 = m[1].trim().toLowerCase(), 뒤 = m[2].trim().toLowerCase();
    if (앞.length < 6 || 뒤.length < 6) continue;
    const 붙은꼴 = (앞 + " " + 뒤).replace(/\s+/g, " ");
    if (!원본글.includes(붙은꼴)) { 진짜++; continue; }   /* 원본에도 밑줄이 있다 */

    자국.push({ id: q.id, 전: 온.slice(0, 86) });
    if (쓰기) {
      let i = 0;
      q.question = 줄.map((l) => (/[가-힣]/.test(l) ? l : 영[i++].replace(/ +_{3,} +/g, " "))).join("\n");
    }
  }

  if (!자국.length) continue;
  모두 += 자국.length;
  console.log("\n══ " + 이름 + "  " + 자국.length + "곳 ══");
  for (const c of 자국.slice(0, 4)) console.log("  [" + String(c.id).padStart(3) + "] " + c.전);
  if (자국.length > 4) console.log("  … " + (자국.length - 4) + "곳 더");
  if (쓰기) fs.writeFileSync(p, JSON.stringify(list, null, 2) + "\n", "utf8");
}

console.log("\n" + "─".repeat(60));
console.log("낀 자국 " + 모두 + "곳" + (쓰기 ? " — 걷어 냈다" : " (보기만 했다. 고치려면 --써라)") +
  " · 원본에도 밑줄이 있어 그대로 둔 진짜 빈칸 " + 진짜 + "곳");
