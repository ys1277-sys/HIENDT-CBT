/*
 * 전문/VT 에 HIE-NDT-VT-P11(Rev.3) 묶음을 붙인다.
 *
 * 전문 은행 아홉 가운데 VT 만 자기 절차서를 한 번도 부르지 않아
 * VT 응시자는 절차서 문항을 받지 못했다. 다른 종목은 11~26문항이다.
 *
 * 이미 묻고 있는 것은 피했다 —
 *   조명(1) · J-1(2) · 시선 각도 30°(4) · 거리 24 in.(5) ·
 *   보고서 항목(6) · 인접 모재 1 in.(23) · 확대경 배율(25) ·
 *   언더컷 1/32 in.(27) · 보강 높이(28)
 */
import fs from "node:fs";

const 파일 = "public/data/Level II/Specific/VT.json";
const 은행 = JSON.parse(fs.readFileSync(파일, "utf8"));

const 묶음 =
  "* The following questions refer to HIE procedure, HIE-NDT-VT-P11 (Rev.3) " +
  "for direct visual examination of welds and carbon or low alloy steel piping " +
  "fabricated in accordance with ASME B & PV Code Sec.Ⅷ Div.2, ASME B31.1 and ASME Sec.Ⅰ.\n" +
  "다음 문제는 ASME B & PV 규격 Sec.Ⅷ Div.2, ASME B31.1 및 ASME Sec.Ⅰ 에 따른 " +
  "용접부와 탄소강·저합금강 배관의 직접 육안검사 절차서(HIE-NDT-VT-P11, Rev.3)에 관한 것이다.";

const 자국 = (근거) =>
  "2026-12-02 : 전문/VT 가 아홉 종목 가운데 홀로 자기 절차서를 한 번도 부르지 " +
  "않아 VT 응시자만 절차서 문항을 받지 못했다. 새로 지은 문항이다. " +
  "근거 : HIE-NDT-VT-P11(Rev.3) " + 근거 + " " +
  "오답은 지어 넣었다. 종목 NDE Level Ⅲ 승인 필요 — HIE-QP-E02 6.1.2, 6.3.1";

const 새것 = [
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), this procedure describes the requirements for :\n절차서 HIE-NDT-VT-P11(Rev.3) 은 무엇에 대한 요건을 다루는가?",
    o: [
      "Remote visual examination of castings only\n주조품의 원격 육안검사만",
      "Direct visual examination of welds and carbon or low alloy steel piping\n용접부와 탄소강·저합금강 배관의 직접 육안검사",
      "Leak testing of pressure vessels\n압력용기의 누설검사",
      "Translucent visual examination of plastics\n플라스틱의 반투명 육안검사",
    ],
    a: 1,
    근거: "1.0 개요 — 본 절차서는 ASME Sec.Ⅷ Div.2 의 용접부 및 ASME B31.1, ASME Sec.Ⅰ 에 대한 저합금강으로 만들어지거나 탄소강 배관의 직접 육안검사법의 요건과 기법 및 합격기준을 기술한다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), which weld configurations are covered?\n절차서 HIE-NDT-VT-P11(Rev.3) 이 다루는 용접부 형상은?",
    o: [
      "Butt weld and fillet weld\n맞대기 용접부와 필릿 용접부",
      "Socket weld only\n소켓 용접부만",
      "Overlay weld only\n덧살올림 용접부만",
      "Spot weld and seam weld\n점용접부와 심용접부",
    ],
    a: 0,
    근거: "1.0 개요 — 시험부 형상 : Butt weld, Fillet weld. 기초 재료형태 : Pipings, Plate.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), the results of visual examination shall be evaluated by :\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 육안검사 결과를 평가할 수 있는 사람은?",
    o: [
      "Any examiner regardless of level\n등급에 관계없이 모든 검사원",
      "VT Level Ⅰ or above\nVT Level Ⅰ 이상",
      "VT Level Ⅱ or Ⅲ personnel\nVT Level Ⅱ 또는 Ⅲ 자격자",
      "The welding supervisor\n용접 감독자",
    ],
    a: 2,
    근거: "3.2 — 육안검사의 결과는 VT Level Ⅱ 또는 Ⅲ 자격자가 평가해야 한다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), a fine line used to demonstrate the procedure shall have a width of :\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 절차서 검증에 쓰는 가는 선의 폭은?",
    o: [
      "1/16 in.(1.5 mm) or less\n1/16 in.(1.5 mm) 이하",
      "1/8 in.(3.0 mm) or less\n1/8 in.(3.0 mm) 이하",
      "3/16 in.(5.0 mm) or less\n3/16 in.(5.0 mm) 이하",
      "1/32 in.(0.8 mm) or less\n1/32 in.(0.8 mm) 이하",
    ],
    a: 3,
    근거: "4.2 검증 — 검사될 대상의 표면 혹은 비슷한 표면 위에 놓여진 1/32 in.(0.8mm) 폭 이하의 가는 선, 인공적인 불완전부 혹은 모의된 형태를 절차서 증명의 방법으로 고려할 수 있다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), where shall the condition or imperfection used for procedure demonstration be located?\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 절차서 검증에 쓰는 불완전부는 어디에 두어야 하는가?",
    o: [
      "At the location most difficult to detect within the area being examined\n검사대상 부위 중에서 인지하기 가장 어려운 위치",
      "At the center of the examination area\n검사 부위의 한가운데",
      "At the edge nearest the examiner\n검사원에게 가장 가까운 가장자리",
      "Outside the examination area\n검사 부위 밖",
    ],
    a: 0,
    근거: "4.2 검증 — 절차서를 검증하기 위해 이와 같은 상태 또는 불완전부는 검사대상 부위 중에서 인지하기 가장 어려운 위치에 있어야 한다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), what portion of the welds and adjacent base metal shall be examined?\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 용접부와 인접 모재는 얼마만큼 검사해야 하는가?",
    o: [
      "10%",
      "25%",
      "100%",
      "50%",
    ],
    a: 2,
    근거: "4.4 시험 범위 — 모든 용접부와 인접한 모재의 100%를 검사해야 한다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), how often shall the light meter be calibrated?\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 조도계는 얼마나 자주 교정해야 하는가?",
    o: [
      "Every three years\n3년에 한 번",
      "Only when it is repaired\n수리될 때만",
      "Every six months\n6개월에 한 번",
      "At least once a year, and whenever it is repaired\n적어도 1년에 한 번, 그리고 수리될 때마다",
    ],
    a: 3,
    근거: "4.6 조도계 교정 — 조도계는 적어도 일년에 한번 또는 수리될 때 마다 교정해야만 한다. 만약 1년 이상 사용하지 않았다면 사용하기 전에 교정해야만 한다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), prior to visual examination the surface and adjacent area shall be dry and free of foreign matter. How far does this requirement extend?\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 육안검사 전에 건조하고 이물질이 없어야 하는 인접 영역의 범위는?",
    o: [
      "At least 1 in.(25 mm)\n최소 1 in.(25 mm) 이내",
      "At least 2 in.(50 mm)\n최소 2 in.(50 mm) 이내",
      "At least 1/2 in.(13 mm)\n최소 1/2 in.(13 mm) 이내",
      "The weld only, no adjacent area\n용접부만, 인접 영역은 해당 없음",
    ],
    a: 0,
    근거: "5.1.1 — 육안 검사 전에 검사할 표면과 최소 1인치(25mm) 이내의 모든 인접 영역은 건조해야 하며, 먼지·기름·보푸라기·스케일·용접 플럭스 및 스패터·오일 및 기타 이물질이 없어야 한다.",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3), what shall be used to plan the visual examination and verify that the required observations were performed?\n절차서 HIE-NDT-VT-P11(Rev.3) 에서 육안검사를 계획하고 요구된 관찰이 수행되었는지 확인하기 위해 사용하는 것은?",
    o: [
      "A radiographic technique sheet\n방사선투과 기법서",
      "A checklist\n검사점검표",
      "A welding procedure specification\n용접절차서",
      "A calibration block\n대비시험편",
    ],
    a: 1,
    근거: "5.2.2 — 육안검사를 계획하고 요구된 육안관찰이 수행되었는지를 확인하기 위해서 검사점검표를 사용하여야 한다. 점검목록은 본 절차서에 첨부되었다(첨부 1 참조).",
  },
  {
    q: "Under procedure HIE-NDT-VT-P11(Rev.3) applying ASME B31.1, a linear indication is rejectable when its length exceeds :\n절차서 HIE-NDT-VT-P11(Rev.3) 의 ASME B31.1 합격기준에서 선형지시는 길이가 얼마를 넘으면 불합격인가?",
    o: [
      "1/32 in.(0.8 mm)",
      "1/16 in.(1.5 mm)",
      "3/16 in.(5.0 mm)",
      "1/8 in.(3.0 mm)",
    ],
    a: 2,
    근거: "6.2 ASME B31.1(136.4.2 항) (7) — 길이 3/16 in.(5.0mm)를 초과하는 선형지시는 불합격으로 한다.",
  },
];

let 다음id = Math.max(...은행.map((q) => q.id)) + 1;

for (const n of 새것) {
  은행.push({
    id: 다음id++,
    level: "Level II",
    method: "VT",
    category: "Specific",
    source: "HIE-NDT-VT-P11(Rev.3)",
    question: n.q,
    options: n.o,
    answer: n.a,
    groupNote: 묶음,
    note: 자국(n.근거),
  });
}

/* 들여쓰기는 원래 파일 그대로 */
const 폭 = (fs.readFileSync(파일, "utf8").match(/^\[\r?\n( +)\{/) || [, "  "])[1].length;
fs.writeFileSync(파일, JSON.stringify(은행, null, 폭) + "\n");

console.log("전문/VT " + (은행.length - 새것.length) + " → " + 은행.length + "문항");
console.log("붙인 id : " + 은행.slice(-새것.length).map((q) => q.id).join(", "));
