/*
 * 문제은행을 원본 시험지와 통째로 맞대어 본다.
 *
 *   node tools/원본대조.mjs [은행경로일부]
 *
 * 원본 hwp 는 종목마다 꼴이 제각각이라 파싱하지 않는다. 원본 글에서
 * 은행 물음의 영문을 찾는 쪽이 훨씬 튼튼하다.
 *
 * 원본 자리
 *   Level II 문제/Genernal(40문항)/            일반
 *   Level II 문제/Specific(25문항)/            전문
 *   Level II 문제/Specific(25문항)/B16.34(밸브)/   전문 — 밸브 판
 *   Level III 문제/basic/                      LⅢ 기초
 *   Level III 문제/Level III(2023년 edition) - B16.34(밸브)/  LⅢ 종목
 *   Level III 문제/문항추가/                   LⅢ 더 넣은 문항
 *
 * 알려 주는 것
 *   찾음    은행 물음이 원본에 그대로 있다
 *   못 찾음  원본에 없다 — 지어 넣었거나 많이 손댄 것이다
 *   남음    원본에 있는데 은행에 안 담긴 것 (물음 수로만 어림한다)
 */
import fs from "node:fs";
import path from "node:path";
import { readRich } from "./hwprich.mjs";

const 찾을것 = process.argv[2] || "";

const R2 = "D:/Visual Studio Code/원본자료/Level II 문제";
const R3 = "D:/Visual Studio Code/원본자료/Level III 문제";
const G = path.join(R2, "Genernal(40문항)");
const S = path.join(R2, "Specific(25문항)");
const SV = path.join(S, "B16.34(밸브)");
const L3 = path.join(R3, "Level III(2023년 edition) - B16.34(밸브)");
const L3B = path.join(R3, "basic");
const L3A = path.join(R3, "문항추가");

const MAP = [
  ["Level II/General/ECT", [[G, "ECTG-II(B).hwp"]]],
  ["Level II/General/MT", [[G, "MTG-II(A).hwp"], [G, "MTG-II(B).hwp"]]],
  ["Level II/General/PAUT", [[G, "PAUT General - A 20200317.hwp"], [G, "PAUT General - B 20200317.hwp"]]],
  ["Level II/General/PT", [[G, "PTG-II(A).hwp"], [G, "PTG-II(B).hwp"]]],
  ["Level II/General/RFT", [[G, "RFTG-II(B).hwp"]]],
  ["Level II/General/RT", [[G, "RTG-II(A).hwp"], [G, "RTG-II(B).hwp"]]],
  ["Level II/General/TOFD", [[G, "TOFD General - A 20200317.hwp"], [G, "TOFD General - B 20200317.hwp"]]],
  ["Level II/General/UT", [[G, "UTG-II(A).hwp"], [G, "UTG-II(B).hwp"]]],
  ["Level II/General/VT", [[G, "VTG-llA(개정판)-2016.10.18.hwp"]]],

  ["Level II/Specific/ECT", [[S, "ECTS-II.hwp"]]],
  ["Level II/Specific/MT", [[S, "MTS-II(2020)(A).hwp"], [S, "MTS-II(2020)(B).hwp"],
    [SV, "MTS-II(2020)(A).hwp"], [SV, "MTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/PAUT", [[S, "PAUTSpec-II-A-type(2014).hwp"], [S, "PAUTSpec-II-B-type(2014).hwp"]]],
  ["Level II/Specific/PT", [[S, "PTS-II(2020)(A).hwp"], [S, "PTS-II(2020)(B).hwp"],
    [SV, "PTS-II(2020)(A).hwp"], [SV, "PTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/RFT", [[S, "RFTS-II.hwp"]]],
  ["Level II/Specific/RT", [[S, "RTS-II(2020)(A).hwp"], [S, "RTS-II(2020)(B).hwp"],
    [SV, "RTS-II(2020)(A).hwp"], [SV, "RTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/TOFD", [[S, "TOFDSpec-II-A-type(2014).hwp"], [S, "TOFDSpec-II-B-type(2014).hwp"]]],
  ["Level II/Specific/UT", [[S, "UTS-II(2020)(A).hwp"], [S, "UTS-II(2020)(B).hwp"],
    [SV, "UTS-II(2020)(A).hwp"], [SV, "UTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/VT", [[S, "VTS-II(2020)(A).hwp"]]],

  ["Level III/Basic", [[L3B, "B-III.hwp"]]],
  ["Level III/MT", [[L3, "MTS - III(Sec.I,Ⅲ,Ⅷ,API,B31.1,B16.34용) by SYH.hwp"], [L3A, "MTM-III.HWP"]]],
  ["Level III/PT", [[L3, "PTS - III(Sec.I,Ⅲ,Ⅷ,API,B31.1,B16.34용) by SYH.hwp"], [L3A, "PTM-III.HWP"]]],
  ["Level III/RT", [[L3, "RTS - III(Sec.I,Ⅲ,Ⅷ,API,B31.1,B16.34용) by SYH.hwp"],
    [L3A, "RTM-III.HWP"], [L3A, "RTM-III-서명첨부.hwp"]]],
  ["Level III/UT", [[L3, "UTS - III(Sec.I,Ⅲ,Ⅷ,API,B31.1,B16.34용) by SYH.hwp"], [L3A, "UTM-III.HWP"]]],
  ["Level III/VT", [[L3, "VTS-IIIB(Sec.I,Ⅲ,Ⅷ,API,B31.1,B16.34용) by SYH.hwp"]]],
];

function 문단모으기(bs, o = []) {
  for (const b of bs || []) {
    if (b && b.t === "p") o.push(b.s == null ? "" : String(b.s));
    else if (b && b.t === "table") {
      for (const r of b.grid || []) for (const c of r || []) {
        if (c && c !== "covered") 문단모으기(c.blocks, o);
      }
    } else if (b && b.blocks) 문단모으기(b.blocks, o);
  }
  return o;
}

/* 낱자만 남긴다 */
const 눌러 = (s) => String(s).toLowerCase().replace(/[^a-z0-9가-힣]/g, "");

/* 은행 문항의 영문 줄만 */
const 영문줄 = (s) => String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ").trim();
/* 우리말 줄만 */
const 한글줄 = (s) => String(s).split("\n").filter((l) => /[가-힣]/.test(l)).join(" ").trim();

let 온통찾음 = 0, 온통못찾음 = 0;
console.log("      은행           문항   원본에서 찾음   못 찾음   지어 넣은 것");
console.log("  " + "─".repeat(68));

for (const [은행, srcs] of MAP) {
  if (찾을것 && !은행.includes(찾을것)) continue;
  const bp = "public/data/" + 은행 + ".json";
  if (!fs.existsSync(bp)) { console.log("  " + 은행.padEnd(20) + "은행 파일이 없다"); continue; }
  const bank = JSON.parse(fs.readFileSync(bp, "utf8"));

  let 원본글 = "", 읽은수 = 0, 못읽음 = [];
  for (const [dir, f] of srcs) {
    const full = path.join(dir, f);
    if (!fs.existsSync(full)) { 못읽음.push("없음:" + f); continue; }
    try { 원본글 += 문단모으기((await readRich(full)).blocks).join("\n") + "\n"; 읽은수++; }
    catch { 못읽음.push("못읽음:" + f); }
  }
  const 원본눌 = 눌러(원본글);

  const 못찾은것 = [], 지음 = [];
  let 찾음 = 0;
  for (const q of bank) {
    if (q.note && /새로 지은 문항이다/.test(q.note)) { 지음.push(q.id); continue; }

    /* 영문으로 먼저, 없으면 우리말로 찾는다 */
    let 걸림 = false;
    for (const 글 of [영문줄(q.question), 한글줄(q.question)]) {
      const n = 눌러(글);
      if (n.length < 18) continue;
      if (원본눌.includes(n.slice(0, Math.min(45, n.length)))) { 걸림 = true; break; }
    }
    if (걸림) 찾음++;
    else 못찾은것.push(q);
  }

  온통찾음 += 찾음; 온통못찾음 += 못찾은것.length;
  console.log("  " + 은행.padEnd(20) + String(bank.length).padStart(4) +
    String(찾음).padStart(13) + String(못찾은것.length).padStart(11) + String(지음.length).padStart(13) +
    (못읽음.length ? "   ★ " + 못읽음.join(" ") : ""));

  if (찾을것 && 못찾은것.length) {
    console.log("\n  ── 원본에서 못 찾은 문항 ──");
    for (const q of 못찾은것) {
      console.log("   [" + String(q.id).padStart(3) + "] " + (영문줄(q.question) || 한글줄(q.question)).slice(0, 84));
    }
  }
}

console.log("  " + "─".repeat(68));
console.log("  모두 : 원본에서 찾은 문항 " + 온통찾음 + " · 못 찾은 문항 " + 온통못찾음);
