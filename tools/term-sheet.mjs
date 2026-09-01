/*
 * 용어 검토표를 만든다 — docs/문제은행-용어검토.xlsx
 *
 *   node tools/term-sheet.mjs
 *
 * 규격 자료(KS 112개에서 뽑은 용어집, KEPIC MEN)와 문제은행을 대 보고
 * 판단이 필요한 자리를 한데 모은다. 「고칠 말」 칸은 비워 둔다.
 *
 * 문항 수정은 해당 종목 NDE Level Ⅲ 승인 사항이므로(HIE-QP-E02
 * 6.1.2·6.3.1) 여기서 고치지 않는다. 채워 주시면 그대로 반영한다.
 *
 * 낱장
 *   요약          갈래별 몇 건인지
 *   ① 규격말과 다름   직역 티가 나거나 규격이 딴 말을 쓰는 것
 *   ② 영어 날것      우리말 줄에 영어가 그대로 박힌 것
 *   ③ 말 갈림        한 은행 안에서 같은 개념을 달리 부르는 것
 */
import fs from "node:fs";
import path from "node:path";
import XLSX from "xlsx";

/* ── 은행 읽기 ───────────────────────────── */
const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

const 은행 = [];
for (const p of banks) {
  let list;
  try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
  if (!Array.isArray(list)) continue;
  은행.push({
    이름: p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").replace(/\\/g, "/"),
    문항: list,
  });
}

const 지음 = (q) => (q.note && /새로 지은 문항이다/.test(q.note) ? "내가 지음" : "원본");
const 줄들 = (q) => [q.question, ...(q.options || [])].filter(Boolean).flatMap((s) => String(s).split("\n"));

/* ── ① 규격말과 다름 ─────────────────────── */
const 바꿀말 = [
  ["계단쐐기", "스텝 웨지", "KS B ISO 5576 2.114 Step wedge"],
  ["계단시험편", "스텝 웨지", "KS B ISO 5576 2.114 Step wedge"],
  ["입도", "입상성 · 입상도", "KS B ISO 5576 2.65 Graininess · 2.66 Granularity"],
  ["감쇄", "감쇠", "KS B ISO 5576 Attenuation"],
  ["명암도", "콘트라스트", "KS B ISO 5576 2.70 Image contrast · KEPIC MEN 색채 콘트라스트"],
  ["크렉", "균열", "KS·MEN 모두 균열"],
  ["선형표시", "선형 지시", "linear indication — 은행 다른 데는 모두 「선형 지시」"],
  ["검사관", "검사자 · 비파괴검사원", "KEPIC MEN 부록 I 비파괴검사원"],
  ["현상분말", "건식 현상제", "KS B 0816 건식 현상제"],
  ["둥근 지시", "원형 지시", "은행 다른 데는 모두 「원형 지시」"],
];

const 표1 = [];
for (const b of 은행) {
  for (const q of b.문항) {
    for (const line of 줄들(q)) {
      if (!/[가-힣]/.test(line)) continue;
      for (const [있는, 규격, 근거] of 바꿀말) {
        if (!line.includes(있는)) continue;
        표1.push({
          은행: b.이름, ID: q.id, 갈래: 지음(q),
          "지금 말": 있는, "규격 말": 규격, 근거,
          문항: line.trim().slice(0, 120),
          "고칠 말": "", 비고: "",
        });
      }
    }
  }
}

/* ── ② 우리말 줄에 영어 날것 ──────────────── */

/* 규격도 그대로 쓰는 말 — 바꾸면 오히려 어색하다 */
const 그대로 = new RegExp("^(" + [
  "lift-off", "edge", "effect", "differential", "absolute", "dent", "IACS", "fg",
  "nonrelevant", "indication", "relevant", "pie", "gauge", "head", "shot", "edition",
  "PRF", "PA", "phased", "array", "Phased", "Array", "PCS", "offset", "Offset",
  "SAFT", "DSP", "lateral", "wave", "backwall", "zone", "Zone", "Remote", "Field",
  "Fill", "Factor", "support", "plate", "couplant", "transfer", "correction",
  "wrap-around", "near", "field", "scan", "Scan", "mil", "KVP", "Vs", "steel", "AL",
  "Clad", "clad", "DAC", "TCG", "pitch", "aperture", "focal", "law", "S-scan",
  "E-scan", "gate", "Gate", "probe", "wedge", "skip", "root", "cap", "sizing",
  "Depth", "depth", "Amplitude", "amplitude", "Time", "Base", "Encoder", "encoder",
  "linear", "sectorial", "matrix", "annular", "delay", "element", "elements",
  "beam", "Beam", "angle", "Angle", "mode", "Mode", "gain", "Gain", "noise",
  "Signal", "signal", "phase", "Phase", "impedance", "coil", "Coil", "fill",
  "factor", "frequency", "Frequency", "saturation", "Saturation", "eddy", "current",
  "Eddy", "Current", "reference", "Reference", "block", "Block", "notch", "Notch",
  "through", "wall", "Wall", "hole", "Hole", "EDM", "ID", "OD", "IR", "UV",
] .join("|") + ")$");

const 표2 = [];
for (const b of 은행) {
  for (const q of b.문항) {
    for (const line of 줄들(q)) {
      if (!/[가-힣]/.test(line)) continue;
      /*
       * 「심(seam)」·「자외선등(black light)」처럼 우리말 뒤 괄호에 영문을
       * 단 것은 규격도 쓰는 옳은 꼴이다. 걷어 내고 본다.
       */
      const 본 = line.replace(/(?<=[가-힣])\s*\([^()]*\)/g, " ");
      const ws = [...new Set([...본.matchAll(/[A-Za-z][A-Za-z-]{1,}/g)].map((m) => m[0]))]
        .filter((w) => !그대로.test(w));
      if (!ws.length) continue;
      표2.push({
        은행: b.이름, ID: q.id, 갈래: 지음(q),
        "박힌 영어": ws.join(", "),
        문항: line.trim().slice(0, 120),
        권고: "", "고칠 말": "", 비고: "",
      });
    }
  }
}

/* 손대야 할 만한 것만 권고를 미리 적어 둔다 */
const 고칠영어 = {
  tight: "꽉 닫힌", crack: "균열", Crack: "균열",
  black: "자외선", light: "자외선", seam: "심(seam)",
  Direct: "직접 육안검사", "fit-up": "이음 맞춤(fit-up)",
};
for (const r of 표2) {
  /* 「EW seam 용접부」는 API 5L 이 그렇게 부르는 이름이다 — 옮기지 않는다 */
  const hit = /EW\s+seam/i.test(r.문항)
    ? []
    : r["박힌 영어"].split(", ").filter((w) => 고칠영어[w]);
  r.권고 = hit.length ? "우리말로 — " + [...new Set(hit.map((w) => 고칠영어[w]))].join(" · ") : "그대로 둘 것";
}
표2.sort((a, b) => (a.권고 === "그대로 둘 것") - (b.권고 === "그대로 둘 것"));

/* ── ③ 한 은행 안에서 말 갈림 ─────────────── */
const 개념 = [
  ["penetrant 침투액", ["침투액", "침투제", "침투 액"], "침투액", "KS B 0816 · KEPIC MEN"],
  ["developer 현상제", ["현상제", "현상액", "현상분말"], "현상제", "KS B 0816"],
  ["radiograph 방사선투과사진", ["방사선 투과 사진", "방사선투과사진", "방사선 사진", "방사선사진", "투과사진"], "방사선투과사진", "KEPIC MEN · KS B ISO 5576 2.101"],
  ["specimen 시험편", ["시험편", "시편"], "시험편", "KS B 0831 표준 시험편"],
  ["probe 탐촉자", ["탐촉자", "프로브"], "탐촉자", "KS B 0896"],
  ["crack 균열", ["균열", "크랙", "크렉", "갈라짐"], "균열", "KS·MEN"],
  ["nonrelevant 무관련 지시", ["무관련 지시", "무관련지시", "비관련 지시", "비관련지시"], "무관련 지시", "ASME Sec.V nonrelevant indication"],
  ["linear indication 선형 지시", ["선형 지시", "선형지시", "선형 결함", "선형표시"], "선형 지시", "—"],
  ["rounded indication 원형 지시", ["원형 지시", "원형지시", "둥근 지시"], "원형 지시", "—"],
  ["examiner 검사자", ["검사자", "검사원", "검사관"], "비파괴검사원", "KEPIC MEN 부록 I"],
  ["nominal thickness 호칭 두께", ["호칭 두께", "공칭 두께"], "호칭 두께", "KS 호칭 두께"],
  ["contrast 콘트라스트", ["콘트라스트", "명암도"], "콘트라스트", "KS B ISO 5576 2.70 · KEPIC MEN"],
  ["screen 증감지", ["증감지", "납스크린"], "증감지", "KS B ISO 5576 2.82"],
];

const 세기 = (h, n) => h.split(n).length - 1;
const 표3 = [];
for (const [이름, 갈래, 규격, 근거] of 개념) {
  for (const b of 은행) {
    const t = b.문항.flatMap((q) => [q.question, ...(q.options || [])]).filter(Boolean).join("\n");
    /*
     * 「방사선투과사진」은 「투과사진」을 품고 있어 그냥 세면 두 번
     * 세어진다. 품은 쪽의 횟수를 품긴 쪽에서 뺀다.
     */
    const 셈 = new Map(갈래.map((v) => [v, 세기(t, v)]));
    for (const 긴 of 갈래) {
      for (const 짧 of 갈래) {
        if (긴 !== 짧 && 긴.includes(짧)) 셈.set(짧, 셈.get(짧) - 셈.get(긴));
      }
    }
    const 씀 = [...셈].filter((x) => x[1] > 0);
    if (씀.length < 2) continue;
    표3.push({
      개념: 이름, 은행: b.이름,
      "쓰인 말": 씀.map((x) => x[0] + " " + x[1] + "번").join(" / "),
      "규격 말": 규격, 근거,
      "고칠 말": "", 비고: "",
    });
  }
}

/* ── 요약 ────────────────────────────────── */
const 요약 = [
  { 갈래: "① 규격말과 다름", 건수: 표1.length, 설명: "직역 티가 나거나 규격이 딴 말을 쓰는 것" },
  { 갈래: "② 영어 날것 — 고칠 것", 건수: 표2.filter((r) => r.권고 !== "그대로 둘 것").length, 설명: "우리말 자리에 영어가 그대로 박힌 것" },
  { 갈래: "② 영어 날것 — 그대로 둘 것", 건수: 표2.filter((r) => r.권고 === "그대로 둘 것").length, 설명: "규격도 그대로 쓰는 말. 바꾸면 오히려 어색하다" },
  { 갈래: "③ 말 갈림", 건수: 표3.length, 설명: "한 은행 안에서 같은 개념을 달리 부르는 것" },
  {},
  { 갈래: "쓰는 법", 건수: "", 설명: "「고칠 말」 칸에 쓰실 말을 적어 주십시오. 빈칸은 그대로 둡니다" },
  { 갈래: "", 건수: "", 설명: "문항 수정은 종목 NDE Level Ⅲ 승인 사항입니다(HIE-QP-E02 6.1.2·6.3.1)" },
  { 갈래: "", 건수: "", 설명: "「갈래」가 원본이면 원본 시험지의 말을 바꾸는 것입니다" },
];

/* ── 쓰기 ────────────────────────────────── */
const wb = XLSX.utils.book_new();
const 넣기 = (이름, rows, 너비) => {
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = 너비.map((w) => ({ wch: w }));
  XLSX.utils.book_append_sheet(wb, ws, 이름);
};

/*
 * 그대로 둘 것은 785줄이나 되어 표를 뒤덮는다. 낱말별로 간추려
 * 따로 놓는다. 내가 잘못 가른 말이 있으면 이 낱장에서 보인다.
 */
const 남길것 = 표2.filter((r) => r.권고 !== "그대로 둘 것").map(({ 권고, ...r }) => ({ ...r, 권고 }));
const 낱말 = new Map();
for (const r of 표2.filter((r) => r.권고 === "그대로 둘 것")) {
  for (const w of r["박힌 영어"].split(", ")) {
    if (!낱말.has(w)) 낱말.set(w, { 낱말: w, 나온횟수: 0, 은행: new Set(), 보기: r.문항 });
    const e = 낱말.get(w);
    e.나온횟수++;
    e.은행.add(r.은행);
  }
}
const 표2b = [...낱말.values()]
  .sort((a, b) => b.나온횟수 - a.나온횟수)
  .map((e) => ({
    낱말: e.낱말, 나온횟수: e.나온횟수, "은행 수": e.은행.size,
    보기: e.보기, "바꿀 말": "", 비고: "",
  }));

넣기("요약", 요약, [30, 8, 62]);
넣기("① 규격말과 다름", 표1, [22, 6, 10, 12, 20, 44, 60, 14, 14]);
넣기("② 영어 날것", 남길것, [22, 6, 10, 26, 60, 26, 14, 14]);
넣기("② 참고-그대로 둔 영어", 표2b, [18, 10, 8, 60, 16, 16]);
넣기("③ 말 갈림", 표3, [30, 22, 46, 18, 34, 14, 14]);

const OUT = "docs/문제은행-용어검토.xlsx";
XLSX.writeFile(wb, OUT);

console.log("① 규격말과 다름       " + 표1.length + "건");
console.log("② 영어 날것 — 고칠 것  " + 표2.filter((r) => r.권고 !== "그대로 둘 것").length + "건");
console.log("   영어 날것 — 그대로   " + 표2.filter((r) => r.권고 === "그대로 둘 것").length + "건");
console.log("③ 말 갈림             " + 표3.length + "건");
console.log("\n" + OUT + " 에 썼다");
