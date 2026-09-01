/*
 * 은행 전부를 원본 시험지와 맞대어 단위 표기가 떨어진 곳을 찾는다.
 *
 *   node tools/unit-sweep.mjs
 *
 * 원본은 「13mm(0.5 in.)」처럼 SI 와 인치를 함께 적어 둔 데가 많다.
 * 옮기면서 괄호 안이 빠진 곳을 은행 단위로 훑는다.
 *
 * 은행 하나에 원본이 A·B 두 벌인 경우가 있어 둘 다 읽어 합친다.
 *
 * 다음 셋은 떨어진 것이 아니므로 걸러 낸다.
 *  1) 분수 앞머리 — 「1/8in.」의 8in. 이 원본의 「1/8in.(3mm)」와 짝지어져
 *     잘못 잡힌다. 앞이 「/」면 넘긴다.
 *  2) 그 문항 어딘가에 이미 병기가 있는 것 — 영문 줄에 「13mm(0.5 in.)」로
 *     적고 한글 줄에 「13mm」로 다시 적은 경우다. 원본도 그렇게 돼 있다.
 *  3) 새로 지은 문항 — 원본에 없던 것이니 견줄 대상이 아니다.
 */
import fs from "node:fs";
import path from "node:path";
import { readRich } from "./hwprich.mjs";

const SRC = "D:/Visual Studio Code/원본자료/Level II 문제";
const G = path.join(SRC, "Genernal(40문항)");
const S = path.join(SRC, "Specific(25문항)");

/* 은행 → 원본 파일들 */
const MAP = [
  ["Level II/General/ECT.json", [[G, "ECTG-II(B).hwp"]]],
  ["Level II/General/MT.json", [[G, "MTG-II(A).hwp"], [G, "MTG-II(B).hwp"]]],
  ["Level II/General/PAUT.json", [[G, "PAUT General - A 20200317.hwp"], [G, "PAUT General - B 20200317.hwp"]]],
  ["Level II/General/PT.json", [[G, "PTG-II(A).hwp"], [G, "PTG-II(B).hwp"]]],
  ["Level II/General/RFT.json", [[G, "RFTG-II(B).hwp"]]],
  ["Level II/General/RT.json", [[G, "RTG-II(A).hwp"], [G, "RTG-II(B).hwp"]]],
  ["Level II/General/TOFD.json", [[G, "TOFD General - A 20200317.hwp"], [G, "TOFD General - B 20200317.hwp"]]],
  ["Level II/General/UT.json", [[G, "UTG-II(A).hwp"], [G, "UTG-II(B).hwp"]]],
  ["Level II/General/VT.json", [[G, "VTG-llA(개정판)-2016.10.18.hwp"]]],

  ["Level II/Specific/ECT.json", [[S, "ECTS-II.hwp"]]],
  ["Level II/Specific/MT.json", [[S, "MTS-II(2020)(A).hwp"], [S, "MTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/PAUT.json", [[S, "PAUTSpec-II-A-type(2014).hwp"], [S, "PAUTSpec-II-B-type(2014).hwp"]]],
  ["Level II/Specific/PT.json", [[S, "PTS-II(2020)(A).hwp"], [S, "PTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/RFT.json", [[S, "RFTS-II.hwp"]]],
  ["Level II/Specific/RT.json", [[S, "RTS-II(2020)(A).hwp"], [S, "RTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/TOFD.json", [[S, "TOFDSpec-II-A-type(2014).hwp"], [S, "TOFDSpec-II-B-type(2014).hwp"]]],
  ["Level II/Specific/UT.json", [[S, "UTS-II(2020)(A).hwp"], [S, "UTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/VT.json", [[S, "VTS-II(2020)(A).hwp"]]],
];

function flat(bs, o = []) {
  for (const b of bs || []) {
    if (b && b.t === "p") o.push(b.s == null ? "" : String(b.s));
    else if (b && b.t === "table") {
      for (const r of b.grid || []) for (const c of r || []) {
        if (c && c !== "covered") flat(c.blocks, o);
      }
    } else if (b && b.blocks) flat(b.blocks, o);
  }
  return o;
}

const UNIT = "(?:mm|cm|m|in\\.?|inch(?:es)?|ft|μm|um|nm|kHz|MHz|Hz|kV|kW|V|mA|A|W|Lx|lx|fc|%|℃|°C|°F|dB|Ω|lb|kg|psi|ksi|MPa|N)";
const RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT + ")(\\s*\\(\\s*\\d+(?:[.,/]\\d+)?\\s*" + UNIT + "\\s*\\))?", "g");

function grab(text) {
  const out = new Map();
  for (const m of String(text).matchAll(RE)) {
    const whole = m[0].replace(/\s+/g, "");
    const bare = (m[1] + m[2]).replace(/\s+/g, "");
    const old = out.get(bare);
    if (old && old.includes("(") && !whole.includes("(")) continue;
    out.set(bare, whole);
  }
  return out;
}

let total = 0;
for (const [bank, srcs] of MAP) {
  const p = "public/data/" + bank;
  if (!fs.existsSync(p)) { console.log("  (은행 없음) " + bank); continue; }

  let text = "";
  for (const [dir, f] of srcs) {
    const full = path.join(dir, f);
    if (!fs.existsSync(full)) { console.log("  (원본 없음) " + f); continue; }
    try { text += flat((await readRich(full)).blocks).join("\n") + "\n"; }
    catch (e) { console.log("  (못 읽음) " + f); }
  }
  if (!text) continue;

  const src = grab(text);
  const list = JSON.parse(fs.readFileSync(p, "utf8"));

  const lost = [];
  for (const q of list) {
    if (q.note && /새로 지은 문항이다/.test(q.note)) continue;   /* 3) */
    const t = [q.question, ...(q.options || []), q.groupNote || ""].join("\n");

    /* 2) 이 문항이 이미 병기해 둔 값 */
    const paired = new Set();
    for (const m of String(t).matchAll(RE)) {
      if (m[3]) paired.add((m[1] + m[2]).replace(/\s+/g, ""));
    }

    for (const m of String(t).matchAll(RE)) {
      const whole = m[0].replace(/\s+/g, "");
      if (whole.includes("(")) continue;
      if (t[m.index - 1] === "/") continue;                      /* 1) 분수 */
      const bare = (m[1] + m[2]).replace(/\s+/g, "");
      if (paired.has(bare)) continue;                            /* 2) */
      const want = src.get(bare);
      if (want && want.includes("(")) lost.push({ id: q.id, want, got: whole });
    }
  }

  /* 같은 문항 같은 값이 여러 번이면 한 번만 */
  const seen = new Set();
  const uniq = lost.filter((l) => {
    const k = l.id + "|" + l.got;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });

  if (!uniq.length) continue;
  total += uniq.length;
  console.log("\n══ " + bank.replace("Level II/", "") + "  " + uniq.length + "곳 ══");
  for (const l of uniq) console.log("  [" + String(l.id).padStart(3) + "]  " + l.got.padEnd(12) + "→  " + l.want);
}

console.log("\n" + "─".repeat(58));
console.log(total ? "단위 병기가 떨어진 곳 " + total + "곳" : "떨어진 곳 없음");
