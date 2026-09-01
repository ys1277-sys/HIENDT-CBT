/*
 * 옮기다가 생긴 자국을 은행 전체에서 찾는다.
 *
 *   node tools/보기흘러듦.mjs [은행경로일부]
 *
 * 손으로 한 문항씩 읽어서는 800문항을 다 볼 수 없다. 지금까지 나온
 * 탈은 몇 가지 꼴로 되풀이되므로, 그 꼴을 찾아 사람이 볼 자리만 좁힌다.
 *
 *   ① 흘러듦   앞 보기의 우리말이 다음 보기 앞에 그대로 붙어 있다
 *              PAUT·TOFD 에서 스무 곳 넘게 나왔다
 *   ② 갈림     물음의 영문 끝이 「ASME Sec.」처럼 잘리고 그 뒤가
 *              우리말 앞에 붙었다
 *   ③ 조각     보기가 「N = (A²」·「/4f」처럼 토막나 있다
 *   ④ 겹침     한 보기 안에 「c.」·「d.」 같은 다음 보기 자국이 남아 있다
 *   ⑤ 괄호     여는 괄호와 닫는 괄호 수가 안 맞는다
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

const 한글줄 = (s) => String(s).split("\n").filter((l) => /[가-힣]/.test(l)).join(" ").trim();
const 영문줄 = (s) => String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ").trim();
const 눌러 = (s) => String(s).replace(/\s+/g, "");

let 모두 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  if (찾을것 && !이름.includes(찾을것)) continue;
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;

  const 탈 = [];
  for (const q of list) {
    const op = q.options || [];

    /* ① 앞 보기의 우리말이 다음 보기 앞에 붙었나 */
    for (let i = 1; i < op.length; i++) {
      const 앞 = 눌러(한글줄(op[i - 1]));
      const 이 = 눌러(한글줄(op[i]));
      if (앞.length >= 3 && 이.length > 앞.length && 이.startsWith(앞)) {
        탈.push("① 흘러듦  보기" + (i + 1) + " 앞에 보기" + i + " 의 우리말이 붙었다 : " +
          한글줄(op[i]).slice(0, 52));
      }
    }

    /* ② 물음이 갈렸나 */
    const en = 영문줄(q.question);
    if (/\b(ASME|API|AWS|ISO)\s*(Sec\.?|Section)?\s*\.?\s*$/i.test(en) ||
        /\b(Sec|Art|Div|App)\.\s*$/i.test(en)) {
      탈.push("② 갈림    물음 영문이 「" + en.slice(-26) + "」에서 잘렸다");
    }

    /* ③·④ 보기가 토막났거나 다음 보기 자국이 남았나 */
    op.forEach((o, i) => {
      const s = String(o);
      const 첫줄 = s.split("\n")[0].trim();
      /*
       * 짧다고 다 토막난 것은 아니다. Yes·No·Z·XL·Dry 처럼 짧고 멀쩡한
       * 보기가 훨씬 많다. 잘린 자국이 뚜렷한 것만 잡는다.
       */
      const 열 = (첫줄.match(/\(/g) || []).length;
      const 닫 = (첫줄.match(/\)/g) || []).length;
      if (/[(=+\-*/]$/.test(첫줄) || 열 !== 닫) {
        탈.push("③ 조각    보기" + (i + 1) + " 이 「" + 첫줄 + "」에서 잘린 듯하다");
      }
      if (/\s[b-e]\.\s+[A-Z(]/.test(s)) {
        탈.push("④ 겹침    보기" + (i + 1) + " 안에 다음 보기 자국이 있다 : " + 첫줄.slice(0, 52));
      }
    });

    /* ⑤ 괄호 짝 */
    for (const [무엇, s] of [["물음", q.question], ...op.map((o, i) => ["보기" + (i + 1), o])]) {
      const t = String(s);
      const 열 = (t.match(/\(/g) || []).length, 닫 = (t.match(/\)/g) || []).length;
      if (열 !== 닫) 탈.push("⑤ 괄호    " + 무엇 + " 의 괄호가 " + 열 + " : " + 닫 + " 로 안 맞는다 : " +
        t.split("\n")[0].slice(0, 52));
    }

    if (탈.length && 탈[탈.length - 1].indexOf("[") !== 0) {
      /* 문항 번호를 앞에 붙인다 */
      while (탈.length && !탈[탈.length - 1].startsWith("[")) {
        탈[탈.length - 1] = "[" + String(q.id).padStart(3) + "] " + 탈.pop();
        break;
      }
    }
  }

  if (!탈.length) continue;
  모두 += 탈.length;
  console.log("\n══ " + 이름 + "  " + 탈.length + "곳 ══");
  for (const t of 탈) console.log("  " + t);
}

console.log("\n" + "─".repeat(60));
console.log(모두 ? "살펴볼 곳 " + 모두 + "곳" : "걸린 곳 없음");
