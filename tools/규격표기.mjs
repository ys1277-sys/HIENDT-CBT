/*
 * 문제은행의 ASME 규격 표기를 한 꼴로 맞춘다.
 *
 *   node tools/규격표기.mjs          — 바꿀 곳만 보여 준다
 *   node tools/규격표기.mjs --써라   — 실제로 고친다
 *
 * 은행 24개가 같은 규격을 제각각 적고 있었다.
 *
 *   Sec.V / Sec. V / Sec V / Sec.Ⅴ      Art.4 / Art. 4 / Art 4
 *   Div.1 / Div. 1                       Sec.VIII / Sec.Ⅷ
 *
 * 한 파일 안에서 두 꼴을 같이 쓰는 은행이 11개였다. 두 가지만 맞춘다.
 *
 *   ① 로마 숫자는 유니코드 글자로  (V → Ⅴ, VIII → Ⅷ)
 *      은행에서 이미 521회 대 332회로 많이 쓰던 꼴이고, 절차서 제목과도 같다.
 *   ② 줄임말 뒤 점 다음은 붙여 쓴다  (Sec. Ⅴ → Sec.Ⅴ, Art. 4 → Art.4)
 *      풀어 쓴 Section·Article·Division 은 한 칸 띄운다.
 *
 * 낱말 고르기(Sec. 냐 Section 이냐)는 원본 시험지 그대로 둔다. 여기서
 * 맞추는 것은 글자꼴과 띄어쓰기뿐이다.
 *
 * 절차서(public/data/procedures)는 원본 문서를 그대로 옮긴 것이라 손대지 않는다.
 */
import fs from "node:fs";
import path from "node:path";

const 쓰기 = process.argv.includes("--써라");
const R = "public/data";
const 폴더 = ["Level II/General", "Level II/Specific", "Level III"];

const 로마 = { I: "Ⅰ", II: "Ⅱ", III: "Ⅲ", IV: "Ⅳ", V: "Ⅴ", VI: "Ⅵ",
               VII: "Ⅶ", VIII: "Ⅷ", IX: "Ⅸ", X: "Ⅹ", XI: "Ⅺ", XII: "Ⅻ" };

/* 긴 것부터 적어야 VIII 이 V 에서 잘리지 않는다 */
const 유니 = "ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ";

function 맞춤(s) {
  if (typeof s !== "string") return s;
  let t = s;

  /* ① 줄임말·풀어쓴말 뒤의 영문자 로마 숫자를 유니코드 글자로 */
  t = t.replace(
    /\b(Sec|Section|Div|Division|Appendix|App|Subsection)(\.?)([ \t]*)(XII|XI|IX|VIII|VII|VI|IV|III|II|X|V|I)(?![A-Za-z0-9])/g,
    (_, 말, 점, 빈, 수) => 말 + 점 + 빈 + 로마[수]);

  /* ② 줄임말 뒤 점 다음은 붙인다 — Sec. Ⅴ → Sec.Ⅴ , Art. 4 → Art.4 */
  t = t.replace(/\b(Sec|Art|Div|App)\.[ \t]+(?=[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ0-9])/g, "$1.");

  /* 점 없이 띄운 것도 붙인다 — Sec Ⅴ → Sec.Ⅴ , Art 4 → Art.4 */
  t = t.replace(/\b(Sec|Art|Div)[ \t]+(?=[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ0-9])/g, "$1.");

  /* 풀어 쓴 말은 한 칸 띄운다 — SectionⅢ → Section Ⅲ */
  t = t.replace(/\b(Section|Article|Division|Appendix|Subsection)\.?[ \t]*(?=[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ0-9])/g, "$1 ");

  /* 로마 숫자 뒤에 붙은 군더더기 점 — Sec.Ⅴ. Art.4 → Sec.Ⅴ Art.4 */
  t = t.replace(/\b(Sec\.[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ])\.[ \t]*(?=Art)/g, "$1 ");

  /* Div 뒤 로마 숫자는 원래 아라비아 숫자다 — Div.Ⅰ → Div.1, Div.Ⅱ → Div.2 */
  t = t.replace(/\b(Div(?:ision)?\.?[ \t]*)([ⅠⅡ])/g,
    (_, 말, 수) => 말 + (수 === "Ⅰ" ? "1" : "2"));

  return t;
}

const 짧게 = (s) => s.replace(/\n/g, " | ").slice(0, 95);
function 보고(이름, id, 자리, 옛, 새) {
  console.log(`  ${이름} #${id} ${자리}`);
  console.log(`    옛 ${짧게(옛)}`);
  console.log(`    새 ${짧게(새)}`);
}

let 바뀜 = 0, 파일수 = 0;
for (const d of 폴더) {
  for (const f of fs.readdirSync(path.join(R, d)).filter((x) => x.endsWith(".json"))) {
    const p = path.join(R, d, f);
    const 이름 = d + "/" + f.replace(".json", "");
    const 원문 = fs.readFileSync(p, "utf8");
    const j = JSON.parse(원문);
    let 이파일 = 0;

    /* 들여쓰기가 파일마다 1칸·2칸으로 다르다. 쓰던 대로 돌려 놔야
       고치지 않은 줄까지 통째로 바뀌어 보이지 않는다. */
    const 들여 = (원문.match(/^\[\r?\n( +)\{/) || [, "  "])[1].length;
    const 끝줄 = 원문.endsWith("\n") ? "\n" : "";

    for (const q of j.flat(Infinity)) {
      /* note 는 작업 메모라 그때 적은 대로 둔다 */
      for (const k of ["question", "groupNote", "topic"]) {
        if (typeof q[k] !== "string") continue;
        const n = 맞춤(q[k]);
        if (n !== q[k]) { 보고(이름, q.id, k, q[k], n); q[k] = n; 이파일++; }
      }
      if (Array.isArray(q.options)) q.options.forEach((o, i) => {
        const n = 맞춤(o);
        if (n !== o) { 보고(이름, q.id, "보기" + (i + 1), o, n); q.options[i] = n; 이파일++; }
      });
    }

    if (이파일) {
      바뀜 += 이파일; 파일수++;
      if (쓰기) fs.writeFileSync(p, JSON.stringify(j, null, 들여) + 끝줄, "utf8");
    }
  }
}

console.log(`\n파일 ${파일수}개 · 고친 자리 ${바뀜}곳` +
  (쓰기 ? " — 썼다" : " (보기만 했다. 고치려면 --써라)"));
