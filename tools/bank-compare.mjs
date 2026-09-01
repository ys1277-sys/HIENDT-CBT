/*
 * 문제은행을 원본 시험지와 한 문항씩 맞대어 본다.
 *
 *   node tools/bank-compare.mjs [은행경로일부]
 *
 * 원본 hwp 는 종목마다 꼴이 제각각이다. 번호가 한글 자동 번호라
 * 글자로 안 들어오기도 하고, 첫 보기의 「A.」가 통째로 빠지기도 하고,
 * PAUT·TOFD 는 문항이 표 칸마다 흩어져 있다. 그래서 꼴을 파싱하지
 * 않는다. 원본 글에서 은행 물음의 자리를 찾는 쪽이 훨씬 튼튼하다.
 *
 * 하는 일
 *   1) 원본 글을 낱자만 남겨 늘어놓고, 은행 물음의 영문을 거기서 찾는다
 *   2) 찾은 자리 순서가 곧 원본 문항 차례다
 *   3) 한 문항의 자리에서 다음 문항 자리까지가 그 문항의 몫이다.
 *      그 안에 은행 보기의 영문이 다 들어 있는지 본다
 *   4) 원본에 정답표가 있으면 은행 답과 맞대어 본다
 *
 * 보는 것
 *   못 찾음   은행에 있는데 원본에서 못 찾았다 (지은 문항이면 넘긴다)
 *   보기 빠짐  원본에는 있는데 은행 보기에 없다
 *   답        정답표와 은행 답이 다르다
 */
import fs from "node:fs";
import path from "node:path";
import { readRich } from "./hwprich.mjs";

const 찾을것 = process.argv[2] || "";

const SRC = "D:/Visual Studio Code/원본자료/Level II 문제";
const G = path.join(SRC, "Genernal(40문항)");
const S = path.join(SRC, "Specific(25문항)");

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
  ["Level II/Specific/MT", [[S, "MTS-II(2020)(A).hwp"], [S, "MTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/PAUT", [[S, "PAUTSpec-II-A-type(2014).hwp"], [S, "PAUTSpec-II-B-type(2014).hwp"]]],
  ["Level II/Specific/PT", [[S, "PTS-II(2020)(A).hwp"], [S, "PTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/RFT", [[S, "RFTS-II.hwp"]]],
  ["Level II/Specific/RT", [[S, "RTS-II(2020)(A).hwp"], [S, "RTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/TOFD", [[S, "TOFDSpec-II-A-type(2014).hwp"], [S, "TOFDSpec-II-B-type(2014).hwp"]]],
  ["Level II/Specific/UT", [[S, "UTS-II(2020)(A).hwp"], [S, "UTS-II(2020)(B).hwp"]]],
  ["Level II/Specific/VT", [[S, "VTS-II(2020)(A).hwp"]]],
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

/* 정답표 — 첫 줄이 숫자, 다음 줄이 A~E 인 표 */
function 정답표(blocks) {
  const 답 = new Map();
  for (const b of blocks || []) {
    if (!b || b.t !== "table") continue;
    const 칸 = (c) => (!c || c === "covered" ? "" : 문단모으기(c.blocks).join(" ").trim());
    const grid = b.grid || [];
    for (let r = 0; r + 1 < grid.length; r++) {
      const 위 = (grid[r] || []).map(칸).filter((x) => x !== "");
      const 아래 = (grid[r + 1] || []).map(칸).filter((x) => x !== "");
      if (위.length < 3 || 위.length !== 아래.length) continue;
      if (!위.every((x) => /^\d{1,3}$/.test(x))) continue;
      if (!아래.every((x) => /^[A-Ea-e]$/.test(x))) continue;
      for (let c = 0; c < 위.length; c++) 답.set(Number(위[c]), 아래[c].toUpperCase());
      r++;
    }
  }
  return 답;
}

/*
 * 원본에서 보기 뭉치가 시작하는 자리를 모두 찾는다.
 *
 * 한 문항에 보기 뭉치는 하나뿐이므로, 뭉치를 세면 그것이 곧 문항 번호다.
 * 찾은 문항의 차례로 번호를 매기면 못 찾은 문항만큼 번호가 밀려,
 * 정답표와 엉뚱하게 짝지어진다. 그 탈을 막으려는 것이다.
 *
 * 보기가 한 줄에 넷 다 있는 것도, 한 줄에 하나씩인 것도 있다.
 *
 *     A. null-balancer B. phase shifter        ← 둘
 *     C. reference standard D. high pass filter
 *
 *     low-pass filter B. oscillator            ← A 가 자동 번호라 빠졌다
 *     C. decrease the inductance ...           ← 하나
 *
 * 그래서 자국 개수로 가리면 안 된다. 다음에 올 글자를 좇는다.
 * 뭉치 밖이면 A 나 B 로 시작할 때 새 뭉치가 열리고(B 는 A 가 빠진 것),
 * 뭉치 안이면 기다리던 글자가 나올 때만 이어진다.
 */
const 자국 = /(^|[\s(（])([A-E])[.)]\s*(?=\S)/g;

function 뭉치자리(글) {
  const 자리 = [];
  let 쪽 = 0, 안에 = false, 다음 = "A";

  for (const l of 글.split("\n")) {
    const 글자 = [...String(l).matchAll(자국)].map((m) => m[2]);
    let 이었나 = false;

    if (글자.length) {
      if (!안에) {
        /* 뭉치 밖 — A 나 B 로 열린다 */
        const i = 글자.findIndex((c) => c === "A" || c === "B");
        if (i >= 0) { 자리.push(쪽); 안에 = true; 이었나 = true; 다음 = 글자[글자.length - 1]; }
      } else if (글자.includes(다음)) {
        이었나 = true;
        다음 = 글자[글자.length - 1];
      }
      if (이었나) 다음 = String.fromCharCode(다음.charCodeAt(0) + 1);
    }

    if (!이었나) { 안에 = false; 다음 = "A"; }
    쪽 += l.length + 1;
  }
  return 자리;
}

/*
 * 낱자만 남긴다. 어디까지가 원래 몇 번째 글자였는지도 같이 들고 있어야
 * 찾은 자리에서 원문 토막을 도로 떠올 수 있다.
 */
function 눌러쓰기(s) {
  let 눌 = "";
  const 자리 = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i].toLowerCase();
    if ((c >= "a" && c <= "z") || (c >= "0" && c <= "9")) { 눌 += c; 자리.push(i); }
  }
  return { 눌, 자리 };
}

/* 은행 문항의 영문 줄만 */
const 영문줄 = (s) =>
  String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ").trim();

let 모두 = 0;
for (const [은행, srcs] of MAP) {
  if (찾을것 && !은행.includes(찾을것)) continue;

  const bp = "public/data/" + 은행 + ".json";
  if (!fs.existsSync(bp)) continue;
  const bank = JSON.parse(fs.readFileSync(bp, "utf8"));

  /* 원본을 파일마다 따로 들고 있는다. 정답표가 파일마다 따로이기 때문이다 */
  const 원본들 = [];
  for (const [dir, f] of srcs) {
    const full = path.join(dir, f);
    if (!fs.existsSync(full)) continue;
    let doc;
    try { doc = await readRich(full); } catch { continue; }
    const 글 = 문단모으기(doc.blocks).join("\n");
    원본들.push({ 이름: f, 글, ...눌러쓰기(글), 정답: 정답표(doc.blocks), 뭉치: 뭉치자리(글), 찾음: [] });
  }
  if (!원본들.length) { console.log("\n══ " + 은행 + " ══\n  원본을 못 읽었다"); continue; }

  const 탈 = [];
  const 못찾음 = [];

  for (const q of bank) {
    const en = 영문줄(q.question);
    const { 눌: qn } = 눌러쓰기(en);
    if (qn.length < 20) continue;                       /* 너무 짧으면 못 찾는다 */

    /* 앞 60자로 찾는다. 옮기면서 뒤쪽을 손본 데가 있다 */
    const 실마리 = qn.slice(0, Math.min(60, qn.length));
    let 맞은것 = null;
    for (const o of 원본들) {
      const at = o.눌.indexOf(실마리);
      if (at >= 0) { 맞은것 = { o, at }; break; }
    }
    if (!맞은것) {
      /* 앞 35자로 한 번 더 */
      const 짧게 = qn.slice(0, 35);
      for (const o of 원본들) {
        const at = o.눌.indexOf(짧게);
        if (at >= 0) { 맞은것 = { o, at }; break; }
      }
    }

    if (!맞은것) {
      if (!(q.note && /새로 지은 문항이다|held\/ 로 빼 두었던 문항/.test(q.note))) {
        못찾음.push({ id: q.id, 말: en.slice(0, 76) });
      }
      continue;
    }
    맞은것.o.찾음.push({ q, at: 맞은것.at });
  }

  /*
   * 원본 번호는 그 물음 뒤에 오는 첫 보기 뭉치가 몇 번째인가로 정한다.
   * 찾은 차례로 매기면 못 찾은 문항만큼 번호가 밀린다.
   */
  for (const o of 원본들) {
    o.찾음.sort((a, b) => a.at - b.at);
    for (const x of o.찾음) {
      const 쪽 = o.자리[x.at];
      const i = o.뭉치.findIndex((p) => p >= 쪽);
      x.번호 = i >= 0 ? i + 1 : null;
    }

    /*
     * 정답표 대조는 번호가 맞다고 믿을 수 있을 때만 한다.
     *
     * 원본마다 보기 꼴이 달라 뭉치 셈이 어긋난다. ECT 는 27, MT 는 44,
     * VT 는 57 이 나오는데 문항은 40개다. 번호가 밀린 채로 답을 대면
     * 멀쩡한 답이 죄다 틀린 것처럼 나온다. 없느니만 못하다.
     *
     * 뭉치 수가 정답표 크기와 딱 맞고, 찾은 문항의 번호가 서로 겹치지
     * 않을 때만 믿는다.
     */
    const 번호들 = o.찾음.map((x) => x.번호).filter(Boolean);
    o.답믿음 = o.정답.size > 0 &&
      o.뭉치.length === o.정답.size &&
      new Set(번호들).size === 번호들.length;
  }

  for (const o of 원본들) {
    for (let i = 0; i < o.찾음.length; i++) {
      const { q, at, 번호 } = o.찾음[i];
      const 끝눌 = i + 1 < o.찾음.length ? o.찾음[i + 1].at : o.눌.length;
      const 몫 = o.글.slice(o.자리[at], o.자리[Math.min(끝눌, o.자리.length - 1)]);
      const { 눌: 몫눌 } = 눌러쓰기(몫);

      /* 보기가 원본 몫 안에 다 있는가 */
      for (let k = 0; k < (q.options || []).length; k++) {
        const oe = 영문줄(q.options[k]);
        const { 눌: on } = 눌러쓰기(oe);
        if (on.length < 4) continue;
        if (!몫눌.includes(on.slice(0, Math.min(24, on.length)))) {
          탈.push({
            갈래: "보기 없음", id: q.id,
            말: "보기 " + (k + 1) + " 가 원본 " + 번호 + "번 자리에 없다 : " + oe.slice(0, 52),
          });
        }
      }

      /* 정답표 — 번호를 믿을 수 있을 때만 */
      if (o.답믿음 && 번호 && typeof q.answer === "number") {
        const 원답 = o.정답.get(번호);
        const 은답 = String.fromCharCode(65 + q.answer);
        if (원답 && 원답 !== 은답) {
          탈.push({
            갈래: "답 다름", id: q.id,
            말: "원본 " + 번호 + "번 = " + 원답 + " · 은행 = " + 은답 +
              "  │ " + 영문줄(q.question).slice(0, 44),
          });
        }
      }
    }
  }

  const 찾은수 = 원본들.reduce((s, o) => s + o.찾음.length, 0);
  const 답표 = 원본들.reduce((s, o) => s + o.정답.size, 0);

  if (!탈.length && !못찾음.length) {
    console.log("\n══ " + 은행 + "  ✔ 어긋난 곳 없음   (원본에서 찾은 문항 " +
      찾은수 + "/" + bank.length + " · 정답표 " + 답표 + ")");
    continue;
  }

  모두 += 탈.length + 못찾음.length;
  console.log("\n══ " + 은행 + "   원본에서 찾은 문항 " + 찾은수 + "/" + bank.length +
    " · 정답표 " + 답표 + " ══");
  for (const t of 탈) console.log("  " + t.갈래.padEnd(8) + String(t.id).padStart(3) + "  " + t.말);
  if (못찾음.length) {
    console.log("  ── 원본에서 못 찾은 문항 " + 못찾음.length + "개 ──");
    for (const x of 못찾음.slice(0, 10)) console.log("      [" + String(x.id).padStart(3) + "] " + x.말);
    if (못찾음.length > 10) console.log("      … " + (못찾음.length - 10) + "개 더");
  }
}

console.log("\n" + "─".repeat(62));
console.log(모두 ? "살펴볼 곳 " + 모두 + "곳" : "어긋난 곳 없음");
