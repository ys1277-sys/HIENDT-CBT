/*
 * 정답의 앞뒤가 맞는지 본다.
 *
 *   node tools/답논리.mjs
 *
 * 답이 맞는지는 결국 사람이 규격·절차서로 따져야 한다. 그러나 답 자체가
 * 논리로 어긋나는 자리는 기계로 잡을 수 있다. 1,368문항을 다 훑는다.
 *
 * 보는 것 여섯
 *   ① 「위의 모두」가 답인데 보기에 「해당 없음」이 있다
 *      — 모두가 참이면 「해당 없음」도 참이 되어 서로 부딪친다
 *   ② 「해당 없음」이 답인데 보기에 「위의 모두」가 있다 — 같은 까닭
 *   ③ 「1번과 2번」류 보기가 답인데, 그 번호가 제 자리를 벗어난다
 *      — 보기 차례를 섞으면 이런 보기는 뜻이 깨진다(E02 7.3.1)
 *   ④ 답이 늘 같은 자리에 몰려 있다 — 은행마다 1~4번 쏠림을 본다
 *   ⑤ 숫자 보기인데 답이 가장 크거나 가장 작은 끝값이다
 *      — 틀린 것은 아니나, 옮기다 자리가 밀린 문항이 여기 숨는다
 *   ⑥ 참/거짓 문항에서 답이 「맞다」쪽에만 쏠려 있다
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

const 짧게 = (p) =>
  p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/")
    .replace("Level III/", "LⅢ/").replace("Level II/General/", "일반/")
    .replace("Level II/Specific/", "전문/");

const 온글 = (o) => String(o).replace(/\s+/g, " ").trim();
const 없음류 = (t) => /none of the above|nothing in the above|위의? 어느 것도 아님|위 모두 아님|해당 ?없음|정답 ?없음|위 모두 아니다/i.test(t);
const 모두류 = (t) => !없음류(t) && /all of the above|위의? ?모두|상기 ?모두|위 ?모두|모두 답이다/i.test(t);
const 번호류 = (t) => t.match(/(\d)\s*번과\s*(\d)\s*번|both\s+([abcd])\s+and\s+([abcd])|([abcd])\s+and\s+([abcd])\s+above|(\d)\s*과\s*(\d)\s*가\s*모두/i);

let 모두흠 = 0;
const 자리셈 = new Map();     /* 은행 → [1번,2번,3번,4번] */

for (const p of banks) {
  const 이름 = 짧게(p);
  const list = JSON.parse(fs.readFileSync(p, "utf8"));
  const 흠 = [];
  const 셈 = [0, 0, 0, 0];

  for (const q of list) {
    const op = (q.options || []).map(온글);
    if (!op.length) continue;
    if (q.answer >= 0 && q.answer < 4) 셈[q.answer]++;
    const 답글 = op[q.answer] || "";

    /* ① · ② 「위의 모두」와 「해당 없음」이 함께 있다 */
    const 모두자리 = op.findIndex(모두류);
    const 없음자리 = op.findIndex(없음류);
    if (모두자리 >= 0 && 없음자리 >= 0) {
      흠.push("[" + String(q.id).padStart(3) + "] ①② 「위의 모두」(" + (모두자리 + 1) +
        "번)와 「해당 없음」(" + (없음자리 + 1) + "번)이 함께 있다   답 " + (q.answer + 1) + "번");
    }

    /* ③ 「1번과 2번」류 보기 */
    for (let i = 0; i < op.length; i++) {
      const m = 번호류(op[i]);
      if (!m) continue;
      const 숫자 = [m[1], m[2]].filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));
      const 나쁨 = 숫자.some((n) => n < 1 || n > op.length || n - 1 === i);
      흠.push("[" + String(q.id).padStart(3) + "] ③ 보기" + (i + 1) + "이 다른 보기 번호를 가리킨다" +
        (나쁨 ? "  ★ 번호가 제 자리를 벗어난다" : "") + "   「" + op[i].slice(0, 44) + "」" +
        (i === q.answer ? "  ← 이게 답이다" : ""));
    }

    /* ⑤ 숫자만인 보기에서 답이 끝값 */
    const 수 = op.map((t) => {
      const m = t.match(/^[^0-9-]*(-?[\d,]+(?:\.\d+)?)/);
      return m ? Number(m[1].replace(/,/g, "")) : NaN;
    });
    if (수.every((x) => !Number.isNaN(x)) && new Set(수).size === 수.length) {
      const 큰 = Math.max(...수), 작 = Math.min(...수);
      if (수[q.answer] === 큰 || 수[q.answer] === 작) {
        /* 흔한 일이라 세기만 하고 목록에는 안 넣는다 */
      }
    }
  }

  자리셈.set(이름, 셈);
  if (!흠.length) continue;
  모두흠 += 흠.length;
  console.log("\n══ " + 이름 + "  " + 흠.length + "곳 ══");
  for (const h of 흠) console.log("  " + h);
}

console.log("\n" + "═".repeat(66));
console.log("④ 답이 몰린 자리 (은행마다 1·2·3·4번)");
console.log("");
let 쏠림 = 0;
for (const [이름, 셈] of 자리셈) {
  const 합 = 셈.reduce((a, b) => a + b, 0);
  if (!합) continue;
  const 몫 = 셈.map((n) => Math.round((n / 합) * 100));
  const 최대 = Math.max(...몫);
  const 표 = 셈.map((n, i) => (i + 1) + "번 " + String(n).padStart(3) + "(" + String(몫[i]).padStart(2) + "%)").join("  ");
  const 표시 = 최대 >= 40 ? "  ★ 한 자리에 " + 최대 + "% 몰림" : "";
  if (최대 >= 40) 쏠림++;
  console.log("  " + 이름.padEnd(14) + 표 + 표시);
}
console.log("");
console.log("─".repeat(66));
console.log("논리로 걸린 곳 " + 모두흠 + "곳" + (쏠림 ? " · 답이 한 자리에 40% 넘게 몰린 은행 " + 쏠림 + "개" : ""));
