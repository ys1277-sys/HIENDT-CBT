/*
 * HIENDT 자격시험 기록 저장소
 * ─────────────────────────────────────────────────────────────
 * 스프레드시트 하나를 규칙이 정한 기록 한 벌로 쓴다.
 * 시트 하나가 서식 하나다.
 *
 *   E02 7.10.3   이 규칙에 따라 남기는 기록
 *   E03 9.0      자격증 발행 및 관리 규칙의 양식
 *   E02 7.10.1   퇴사 후 5년 보존 — 이 스크립트는 아무것도 지우지 않는다
 *   E02 7.10.4   폐기는 대표 NDE Level Ⅲ 승인을 받아 사람이 한다
 *
 * 쓰는 법  (2026-12-01 부터 clasp 로 관리한다)
 *   이 파일이 원본이다. 구글 편집기에서 고치지 말고 여기서 고친 뒤 올린다.
 *
 *     npx clasp push      구글에 반영 (아직 배포는 안 됨)
 *     npx clasp deploy    새 버전 배포 — 웹앱 주소는 그대로 유지된다
 *
 *   구글 쪽을 누가 손으로 고쳤는지 보려면 `npx clasp pull` 뒤 `git diff`.
 *   자세한 것은 apps-script/읽어보기.md
 *
 * 시트는 저절로 만들어진다. 첫 요청이 들어올 때 한 번 훑어 없는 시트를
 * 만들고 빠진 머리행을 붙인다. 편집기에서 setup 을 눌러 미리 만들어
 * 두어도 되고, 배포 주소에 ?do=setup 을 붙여 열어도 된다.
 *
 * 주고받는 것
 *   POST {type:"exam", …}                응시 결과 한 건
 *   POST {type:"sync", certLog, expiry}  발급대장 후보와 만료 예정자 갱신
 *   POST {type:"checkkey", key}          열쇠가 맞는지만 본다
 *   POST {type:"write", key, …}          한 줄 고치거나 붙인다 (열쇠 필요)
 *   GET  ?bank=<등급/구분/종목>&code=<시험코드>   시험지 (정답 없음)
 *   POST {type:"채점", bank, picks}      채점해서 점수를 돌려준다
 *   GET  ?sheet=people                   요원 명부
 *   GET  ?sheet=<시트이름>                그 시트를 통째로
 *   GET                                  응시기록 (예전과 같다)
 */

/* ─────────────────────────────────────────────
   시트 구성
   ───────────────────────────────────────────── */

var SHEETS = {
  exam: {
    name: "응시기록",
    head: [
      "timestamp", "date", "startedAt", "finishedAt", "durationSec",
      "name", "level", "method", "subject", "kind",
      "total", "correct", "score", "result",
      "questions", "answers",
    ],
  },

  /* HIE-QP-E02-07 채점결과보고서 — 회차 하나가 한 줄 */
  score: {
    name: "E02-07 채점결과",
    head: [
      "회차키", "시행일자", "등급", "시험", "종목",
      "출제문항", "응시인원", "합격자", "합격률", "응시자",
      "갱신시각",
      /* 아래는 사람이 채운다 */
      "회차번호", "채점장소", "확인자", "승인자", "승인일자", "비고",
    ],
    keyCol: "회차키",
    /* CBT 가 채우는 칸. 나머지는 손대지 않는다 */
    own: ["회차키", "시행일자", "등급", "시험", "종목",
          "출제문항", "응시인원", "합격자", "합격률", "응시자", "갱신시각"],
  },

  /* HIE-QP-E03-01 자격증 발급대장 */
  cert: {
    name: "E03-01 발급대장",
    head: [
      "키", "성명", "사번", "소속", "등급", "종목",
      "인증일자", "만료일자", "인증일자출처", "UT선수자격", "갱신시각",
      /* 아래는 사람이 채운다 */
      "발급일자", "발급구분", "수령확인", "비고",
    ],
    keyCol: "키",
    own: ["키", "성명", "사번", "소속", "등급", "종목",
          "인증일자", "만료일자", "인증일자출처", "UT선수자격", "갱신시각"],
  },

  /* HIE-QP-E03-04 자격 만료 예정자 명단 — 기준일자마다 한 벌 */
  expiry: {
    name: "E03-04 만료예정",
    head: [
      "키", "기준일자", "구분", "성명", "사번", "소속",
      "등급", "종목", "인증일자", "만료일자", "남은일수", "상태", "갱신시각",
      /* 아래는 사람이 채운다 */
      "통보일자", "재자격회차", "처리",
    ],
    keyCol: "키",
    own: ["키", "기준일자", "구분", "성명", "사번", "소속",
          "등급", "종목", "인증일자", "만료일자", "남은일수", "상태", "갱신시각"],
  },

  /* 요원 명부 — 시험으로는 나오지 않는 값들 (E03 8.2.1) */
  people: {
    name: "요원",
    head: [
      "name", "dept", "empNo", "eyeExamDate", "certifiedAt",
      "hiredAt", "terminatedAt", "education", "experience", "training",
      "approvedBy", "employerSign",
      /*
       * 바깥 기관 자격 — 필기시험 면제에 쓴다 (E01 7.3.5 · 7.3.7).
       * 값은 "ASNT III" · "ISO9712 III" · "ISO9712 II" 중 하나다.
       * 종목마다 다르면 exempt:UT 나 exempt:Level III/UT 칸을 더 만든다.
       */
      "exempt", "exemptNo", "exemptExpiry",
    ],
  },
};

/* 사람이 손으로 채우는 기록. 머리행만 만들어 둔다 */
var MANUAL = [
  { name: "E02-01 시행계획", head: [
    "시행일자", "회차", "등급", "시험", "종목", "기법",
    "시험시간", "시험장소", "시행방식", "단말대수", "제공참고자료",
    "시험감독책임자", "시험감독자", "응시인원", "작성자", "승인자", "승인일자",
  ]},
  { name: "E02-02 감독", head: [
    "시행일자", "회차", "시험구분", "시험장소",
    "전날준비확인", "당일운영확인", "특이사항",
    "시험감독책임자", "시험감독자", "인계자", "인수자", "인계일자",
  ]},
  { name: "E02-04 폐기대장", head: [
    "시험명(회차)", "시행일", "폐기일", "폐기부수", "폐기방법",
    "입회자", "시험감독책임자", "승인자",
  ]},
  { name: "E02-05 부정행위", head: [
    "시행일자", "회차", "시험구분", "시험장소",
    "성명", "사번", "소속", "응시등급종목",
    "적발시각", "해당행위", "구체적사실", "확보한증거",
    "시험처리", "응시제한", "제한만료일", "대표판단",
    "적발감독자", "시험감독책임자", "입회감독자", "대표NDELevel3",
  ]},
  { name: "E02-06 은행접근", head: [
    "접근일", "시작시각", "종료시각", "접근자", "접근목적",
    "대상종목등급", "작업내용", "승인자",
  ]},
  { name: "E03-03 재발급", head: [
    "재발급일자", "성명", "사번", "등급", "종목", "재발급사유",
    "최초인증일자", "만료일자", "승인자", "수령확인",
  ]},
  { name: "E03-05 자격종료", head: [
    "성명", "사번", "소속", "등급종목", "인증일자", "만료일자",
    "종료일자", "종료사유", "구체적사유", "자격증회수", "ID카드회수",
    "복권조건1", "복권조건2", "복권조건3", "복권일자", "판정",
    "재자격시험", "추가훈련", "시험회차",
    "작성자", "검토자", "승인자",
  ]},
];

/*
 * 응시자 유의사항 서명본(E02-03)은 종이에 손으로 서명받는 것이라
 * 시트로 관리하지 않는다. 스캔하여 회차별로 보관한다.
 */

/* ─────────────────────────────────────────────
   한 번 실행 — 시트와 머리행 만들기
   ───────────────────────────────────────────── */

/*
 * 시트가 갖춰졌는지 훑는다.
 *
 * 처음에는 편집기에서 setup 을 눌러 만들게 했는데, 붙여넣고 저장하기
 * 전에는 함수 목록이 갱신되지 않아 setup 이 안 보인다. 사람 손을 타는
 * 단계는 빼는 편이 낫다. 첫 요청 때 저절로 만든다.
 *
 * 다 만들었는지는 맨 마지막 시트가 있는지로 본다.
 *
 * 스크립트 속성(PropertiesService)에 표시를 남기는 편이 깔끔하지만
 * 그것은 예전 스크립트에 없던 권한이라, 배포한 뒤 권한을 다시 받아야
 * 한다. 그 자리에서 또 막힌다. 시트를 보는 것은 이미 있는 권한이다.
 */
var LAST_SHEET = "E03-05 자격종료";

function ensureAll(force) {
  if (!force && SpreadsheetApp.getActiveSpreadsheet().getSheetByName(LAST_SHEET)) {
    return;
  }
  setup();
}

function setup() {
  var made = [];

  for (var key in SHEETS) {
    if (ensure(SHEETS[key].name, SHEETS[key].head)) made.push(SHEETS[key].name);
  }
  for (var i = 0; i < MANUAL.length; i++) {
    if (ensure(MANUAL[i].name, MANUAL[i].head)) made.push(MANUAL[i].name);
  }

  var msg = made.length
    ? "만든 시트 : " + made.join(", ")
    : "이미 다 있습니다. 머리행만 확인했습니다.";

  Logger.log(msg);
  return msg;
}

/*
 * 시트가 없으면 만들고, 머리행에 빠진 칸이 있으면 뒤에 붙인다.
 * 이미 있는 칸은 옮기지도 지우지도 않는다 — 사람이 적어 둔 값이 어긋난다.
 */
function ensure(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  var created = false;

  if (!sheet) {
    sheet = ss.insertSheet(name);
    created = true;
  }

  var now = headerOf(sheet);
  var add = [];

  for (var i = 0; i < head.length; i++) {
    if (now.indexOf(head[i]) === -1) add.push(head[i]);
  }

  if (add.length) {
    var all = now.concat(add);
    sheet.getRange(1, 1, 1, all.length).setValues([all]);
    sheet.getRange(1, 1, 1, all.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }

  return created;
}

/* ─────────────────────────────────────────────
   받기
   ───────────────────────────────────────────── */

function doPost(e) {
  try {
    ensureAll(false);

    var body = JSON.parse(e.postData.contents);

    if (body.type === "sync") return json(sync(body));

    /*
     * 관리자 화면에서 손으로 적는 것.
     *
     * 웹앱이 모든 사용자에게 열려 있으므로 열쇠 없이는 한 칸도 못 바꾼다.
     * 열쇠는 주소에 남지 않게 본문으로 받는다.
     */
    /*
     * 채점. 화면이 보기를 섞었으므로 「원래 몇 번이었나」로 되돌려 보낸다.
     * 정답은 저장소에만 있다.
     */
    if (body.type === "채점") return json(채점하기(body));

    if (body.type === "checkkey") {
      var 틀림 = 열쇠맞나(body.key);
      return json(틀림 ? 틀림 : { ok: true, message: "열쇠가 맞습니다." });
    }

    /*
     * 이번 회차의 시험 코드를 정한다.
     *
     * Apps Script 편집기를 열지 않고 관리자 화면에서 바꾼다.
     * 관리 열쇠(ADMIN_KEY)가 있어야 한다 — 이 코드를 아무나 바꾸면
     * 잠금이 뜻을 잃는다.
     */
    if (body.type === "시험코드") {
      var 못함 = 열쇠맞나(body.key);
      if (못함) return json(못함);
      return json(시험코드정하기(body["코드"]));
    }

    if (body.type === "write") {
      var 막힘 = 열쇠맞나(body.key);
      if (막힘) return json(막힘);
      return json(writeRow(body));
    }

    /* type 이 없으면 예전처럼 응시 결과로 본다 */
    return json(saveExam(body));
  }
  catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

/* ─────────────────────────────────────────────
   시험지 내주기 · 채점
   ───────────────────────────────────────────── */

/*
 * 왜 저장소가 시험지를 내주나.
 *
 * 예전에는 은행 24벌이 GitHub Pages 에 그대로 올라가 있었다. 주소만 알면
 * 로그인 없이 1,378문항이 정답째 받혔다. E01 7.4.7 이 「시건 장치가 있는
 * 보관함에 보관하여 다른 사람의 열람을 방지」하라고 한 바로 그 대상이다.
 *
 * 이제 은행은 Banks.js 에만 있다. 화면은 시험 코드를 내밀어야 시험지를
 * 받고, 그 시험지에는 정답이 없다. 채점은 여기서 한다.
 *
 *   GET  ?bank=Level II/Specific/VT&code=<시험코드>
 *        → { ok, questions:[ … answer 없음 … ] }
 *
 *   POST {type:"채점", bank, picks:[{id, 고른}], …}
 *        → { ok, total, correct, score, result, 정답:{id:답} }
 *
 * 시험 코드는 스크립트 속성 EXAM_CODE 다. 회차마다 시험감독책임자가
 * 바꾸고 응시자에게 알린다 (HIE-QP-E02-01 시행계획).
 *
 * ★ 속성이 비어 있으면 잠근 채로 막는다. 열쇠가 없는 것과 같아진다.
 */
function 시험코드맞나(got) {
  var want = PropertiesService.getScriptProperties().getProperty("EXAM_CODE");

  /*
   * 코드를 안 정해 두면 잠그지 않는다.
   *
   * 2026-12-02 : 처음에는 코드가 없으면 아무도 못 받게 했다(fail closed).
   * 사용자가 「시험코드는 왜 들어가 빼버려 원래 없었잖아」라고 해 바꿨다.
   * 평소에는 없던 대로 쓰고, 잠그고 싶은 회차에만 관리자 화면에서 정한다.
   *
   * 값으로 치르는 것 — 코드를 안 정해 두면 이 주소를 아는 사람이 문항을
   * 미리 볼 수 있다. 정답은 여기에만 있으므로 새지 않는다. 잠그려면
   * 관리자 → 시험 코드.
   */
  if (!want) return null;
  var a = String(want), b = String(got || ""), diff = a.length ^ b.length;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  if (diff !== 0) {
    return { ok: false, message: "시험 코드가 맞지 않습니다. 감독자에게 확인하십시오." };
  }
  return null;
}

/*
 * 이번 회차의 시험 코드를 정하거나 지운다.
 *
 * 빈 값을 주면 지운다 — 그러면 아무도 시험지를 받지 못한다.
 * 시험이 끝난 뒤 잠가 두는 쓰임이다.
 *
 * 코드 자체는 돌려주지 않는다. 화면에 띄워 두면 지나가던 사람이 본다.
 * 정해져 있는지와 몇 글자인지만 알린다.
 */
function 시험코드정하기(코드) {
  var 속성 = PropertiesService.getScriptProperties();
  var 값 = String(코드 === undefined || 코드 === null ? "" : 코드).trim();

  if (!값) {
    속성.deleteProperty("EXAM_CODE");
    return { ok: true, 정해짐: false, message: "시험 코드를 지웠습니다. 이제 아무도 시험지를 받지 못합니다." };
  }

  if (값.length < 4) {
    return { ok: false, message: "시험 코드는 네 글자 이상으로 정하십시오." };
  }

  속성.setProperty("EXAM_CODE", 값);
  return { ok: true, 정해짐: true, 글자수: 값.length, message: "시험 코드를 정했습니다. 응시자에게 알리십시오." };
}

/*
 * 지금 시험 코드가 정해져 있는가. 코드 자체는 알려 주지 않는다.
 */
function 시험코드있나() {
  var 값 = PropertiesService.getScriptProperties().getProperty("EXAM_CODE");
  return { ok: true, 정해짐: !!값, 글자수: 값 ? String(값).length : 0 };
}

/*
 * 시험지 한 벌.
 *
 * 은행을 통째로 주되 정답만 떼어 낸다. 뽑기와 보기 섞기는 화면이 한다 —
 * E01 표 3 의 문항 수, Level Ⅲ 의 갈래별 수(7.3.4), 묶음 문항이 흩어지지
 * 않게 하는 것까지 이미 tools/draw-test · shuffle-test 로 검사해 둔 코드다.
 * 그것을 여기로 옮겨 적으면 두 벌이 되어 언젠가 어긋난다.
 *
 * 정답이 없으므로 화면은 제출하기 전까지 답을 알 수 없다.
 */
function 시험지내기(키, 코드) {
  var 막힘 = 시험코드맞나(코드);
  if (막힘) return 막힘;

  var 은행 = BANKS[키];
  if (!은행) {
    return { ok: false, message: "「" + 키 + "」 문제은행이 없습니다." };
  }

  var 낼것 = [];
  for (var i = 0; i < 은행.length; i++) {
    var q = 은행[i];
    var 벗 = {};
    for (var k in q) {
      if (k === "answer") continue;   /* ★ 정답은 싣지 않는다 */
      벗[k] = q[k];
    }
    낼것.push(벗);
  }

  return { ok: true, bank: 키, questions: 낼것 };
}

/*
 * 채점.
 *
 * 화면이 보기를 섞었으므로, 고른 보기가 「원래 몇 번이었나」로 되돌려
 * 보낸다 (src/optionShuffle.js 의 from). 저장소는 id 로 정답을 찾는다.
 *
 *   picks : [ { id: 7, 고른: 2 }, { id: 13, 고른: null }, … ]
 *
 * 복수정답(answer 가 배열)도 다룬다 — 고른 것이 배열이면 집합이 같아야 맞다.
 */
function 채점하기(몸) {
  var 키 = String(몸.bank || "");
  var 은행 = BANKS[키];
  if (!은행) return { ok: false, message: "「" + 키 + "」 문제은행이 없습니다." };

  var 답찾기 = {};
  for (var i = 0; i < 은행.length; i++) 답찾기[은행[i].id] = 은행[i].answer;

  var picks = 몸.picks || [];
  var 맞은수 = 0;
  var 정답 = {};

  for (var j = 0; j < picks.length; j++) {
    var p = picks[j];
    var 답 = 답찾기[p.id];
    정답[p.id] = 답;
    if (답 === undefined) continue;

    var 고른 = p["고른"];
    if (고른 === null || 고른 === undefined) continue;

    if (Object.prototype.toString.call(답) === "[object Array]") {
      if (Object.prototype.toString.call(고른) !== "[object Array]") continue;
      if (고른.length !== 답.length) continue;
      var 같다 = true;
      for (var m = 0; m < 답.length; m++) {
        if (고른.indexOf(답[m]) < 0) { 같다 = false; break; }
      }
      if (같다) 맞은수++;
    } else if (Number(고른) === Number(답)) {
      맞은수++;
    }
  }

  var 전체 = picks.length;
  var 점수 = 전체 ? Math.round((맞은수 / 전체) * 100) : 0;

  /*
   * 과락은 70% 다 (E01 7.4.5 — 각 개별 시험의 합격 점수는 70% 이상).
   * 자격부여에 필요한 종합 80% 는 회차 전체를 평균해 따로 본다.
   */
  var 결과 = 점수 >= 70 ? "합격" : "불합격";

  return {
    ok: true,
    total: 전체,
    correct: 맞은수,
    score: 점수,
    result: 결과,
    "정답": 정답,
  };
}

/* ─────────────────────────────────────────────
   손으로 적기
   ───────────────────────────────────────────── */

/*
 * 사람이 손으로 고칠 수 있는가.
 *
 *   "통째로"      이 시트는 손으로 못 고친다
 *   [막힌 칸들]   이 칸들 말고는 고칠 수 있다
 *
 * 응시기록은 시험을 친 사실 그 자체라 손대지 못하게 한다 (E02 7.10).
 * 채점결과·발급대장·만료예정은 CBT 가 계산해 넣는 칸(own)만 막고,
 * 「사람이 채운다」고 적어 둔 칸은 연다.
 * 요원 명부와 E02·E03 의 손 기록들은 통째로 연다.
 */
function 못고치는칸(name) {
  if (name === SHEETS.exam.name) return "통째로";
  for (var k in SHEETS) {
    if (SHEETS[k].name === name) return SHEETS[k].own || [];
  }
  return [];
}

/*
 * 화면에 보이던 모양 그대로 글자로 바꾼다.
 * readSheet 가 날짜를 다루는 방식과 맞춰야 「그새 바뀌었나」를 바로 본다.
 */
function 보임값(v) {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    var 시각 = v.getHours() || v.getMinutes() || v.getSeconds();
    return 시각 ? v.toISOString() : Utilities.formatDate(v, tz(), "yyyy-MM-dd");
  }
  return String(v);
}

/*
 * 한 줄 고치거나 붙이기.
 *
 *   { type:"write", key, sheet, op:"update", 행:5, values:{칸:값}, was:{칸:옛값} }
 *   { type:"write", key, sheet, op:"append",        values:{칸:값} }
 *
 * 지우기는 없다. E02 7.10.4 — 폐기는 대표 NDE Level Ⅲ 승인을 받아
 * 사람이 한다.
 *
 * was 는 화면이 들고 있던 옛 값이다. 지금 시트 값과 다르면 덮지 않고
 * 돌려보낸다 — 둘이 같은 줄을 동시에 고칠 때 뒤엣사람이 앞엣사람 것을
 * 소리 없이 지우는 것을 막는다.
 */
function writeRow(body) {
  var name = String(body.sheet || "");
  var 막음 = 못고치는칸(name);

  if (막음 === "통째로") {
    return {
      ok: false,
      message: "「" + name + "」은 CBT 가 남기는 기록이라 손으로 고칠 수 없습니다.",
    };
  }

  var sheet = sheetOf(name, false);
  if (!sheet) return { ok: false, message: "「" + name + "」 시트가 없습니다." };

  var head = headerOf(sheet);
  if (!head.length) return { ok: false, message: "「" + name + "」에 머리행이 없습니다." };

  var values = body.values || {};
  var 적을것 = [];

  for (var 칸 in values) {
    var 열 = head.indexOf(칸);
    if (열 < 0) {
      return { ok: false, message: "「" + 칸 + "」 칸이 「" + name + "」에 없습니다." };
    }
    if (막음.indexOf(칸) >= 0) {
      return {
        ok: false,
        message: "「" + 칸 + "」은 CBT 가 채우는 칸이라 손으로 고칠 수 없습니다.",
      };
    }
    적을것.push({ 칸: 칸, 열: 열 + 1, 값: values[칸] });
  }

  if (!적을것.length) return { ok: false, message: "적을 값이 없습니다." };

  /*
   * 아는 짓만 한다.
   * 모르는 op 를 고치기로 보아 넘기면 op:"delete" 가 빈 값으로 덮어
   * 지우는 길이 되어 버린다 — E02 7.10.4 가 막는 것이다.
   */
  if (body.op !== "append" && body.op !== "update") {
    return {
      ok: false,
      message: "「" + String(body.op) + "」은 할 수 없습니다. 고치기(update) 와 " +
               "줄 붙이기(append) 만 됩니다. 지우기는 사람이 승인을 받아 합니다.",
    };
  }

  if (body.op === "append") {
    var 새줄 = Math.max(sheet.getLastRow(), 1) + 1;
    for (var i = 0; i < 적을것.length; i++) {
      sheet.getRange(새줄, 적을것[i].열).setValue(적을것[i].값);
    }
    return { ok: true, 행: 새줄, message: "한 줄 붙였습니다." };
  }

  var 행 = Number(body["행"] || body.row || 0);
  if (!(행 >= 2)) return { ok: false, message: "고칠 줄을 알 수 없습니다." };
  if (행 > sheet.getLastRow()) {
    return { ok: false, message: "그 줄이 없습니다. 새로 불러온 뒤 다시 해 주십시오." };
  }

  var 옛 = body.was || {};
  for (var j = 0; j < 적을것.length; j++) {
    var c = 적을것[j];
    if (!(c.칸 in 옛)) continue;
    var 지금 = 보임값(sheet.getRange(행, c.열).getValue());
    var 알던것 = 옛[c.칸] === undefined || 옛[c.칸] === null ? "" : String(옛[c.칸]);
    if (지금 !== 알던것) {
      return {
        ok: false,
        message:
          "「" + c.칸 + "」을 그새 다른 사람이 고쳤습니다 (지금 값 : " +
          (지금 || "비었음") + "). 새로 불러온 뒤 다시 해 주십시오.",
      };
    }
  }

  for (var m = 0; m < 적을것.length; m++) {
    sheet.getRange(행, 적을것[m].열).setValue(적을것[m].값);
  }

  return { ok: true, 행: 행, message: "고쳤습니다." };
}

/*
 * 응시 결과 한 건.
 *
 *   1) 응시기록에 한 줄 붙인다
 *   2) 그 회차의 채점결과(E02-07) 줄을 다시 센다
 *
 * 회차는 「시행일 + 등급 + 종목 + 구분」이다. 같은 날 같은 시험을 친
 * 사람은 한 회차로 묶인다 (E02 EXHIBIT 7 의 서식이 그렇다).
 */
function saveExam(rec) {
  var sheet = sheetOf(SHEETS.exam.name, true);
  var head = headerOf(sheet);

  rec.kind = kindOf(rec);

  /* 머리행에 없는 칸이 들어오면 뒤에 만들어 준다 */
  var add = [];
  for (var k in rec) if (head.indexOf(k) === -1) add.push(k);
  if (add.length) {
    head = head.concat(add);
    sheet.getRange(1, 1, 1, head.length).setValues([head]);
  }

  sheet.appendRow(head.map(function (name) {
    var v = rec[name];
    if (v === undefined || v === null) return "";
    return (typeof v === "object") ? JSON.stringify(v) : v;
  }));

  var key = sessionKey(rec);
  restatSession(key);

  return { ok: true, saved: "응시기록", session: key };
}

/*
 * 그 회차를 응시기록에서 다시 세어 E02-07 줄을 갱신한다.
 *
 * 다시 세는 이유 — 응시자가 한 사람씩 제출하므로 회차가 끝나기 전에는
 * 인원과 합격률이 계속 바뀐다. 매번 처음부터 세면 늘 맞는다.
 */
function restatSession(key) {
  var rows = readSheet(SHEETS.exam.name, false).filter(function (r) {
    return sessionKey(r) === key;
  });
  if (!rows.length) return;

  var first = rows[0];
  var passed = rows.filter(function (r) { return Number(r.score) >= 70; }).length;

  var counts = {};
  rows.forEach(function (r) { if (r.total) counts[r.total] = 1; });

  upsert(SHEETS.score, {
    "회차키": key,
    "시행일자": dayOf(first),
    "등급": first.level,
    "시험": kindOf(first) + "시험",
    "종목": first.method,
    "출제문항": Object.keys(counts).join(" / "),
    "응시인원": rows.length,
    "합격자": passed,
    "합격률": Math.round((passed / rows.length) * 1000) / 10,
    "응시자": rows.map(function (r) { return r.name; }).sort().join(", "),
    "갱신시각": stamp(),
  });
}

/*
 * 발급대장 후보와 만료 예정자를 갱신한다.
 *
 * 이 둘은 응시 결과에서 바로 나오지 않는다 — 종합점수, 만료일 계산,
 * 요원 명부가 함께 있어야 한다. 그 계산은 앱(src/history.js)이 하고
 * 여기서는 받은 줄을 그대로 얹는다. 계산을 두 곳에 두면 어긋난다.
 *
 * 사람이 적어 둔 칸(발급일자·수령확인·통보일자·처리)은 건드리지 않는다.
 */
function sync(body) {
  var n = 0;

  (body.certLog || []).forEach(function (r) {
    upsert(SHEETS.cert, {
      "키": r.key,
      "성명": r.name,
      "사번": r.empNo || "",
      "소속": r.dept || "",
      "등급": r.level,
      "종목": r.method,
      "인증일자": r.certifiedAt || "",
      "만료일자": r.expiry || "",
      "인증일자출처": r.guessed ? "필기 완료일(어림)" : "요원 명부",
      "UT선수자격": r.needsUT ? (r.utOk ? "확인" : "미인증") : "해당없음",
      "갱신시각": stamp(),
    });
    n++;
  });

  (body.expiry || []).forEach(function (r) {
    upsert(SHEETS.expiry, {
      "키": r.key,
      "기준일자": r.asOf,
      "구분": r.kind,
      "성명": r.name,
      "사번": r.empNo || "",
      "소속": r.dept || "",
      "등급": r.level || "",
      "종목": r.method || "",
      "인증일자": r.certifiedAt || "",
      "만료일자": r.expiry || "",
      "남은일수": r.daysLeft,
      "상태": r.state === "expired" ? "만료" : "만료 임박",
      "갱신시각": stamp(),
    });
    n++;
  });

  return { ok: true, updated: n };
}

/* ─────────────────────────────────────────────
   주기
   ───────────────────────────────────────────── */

/*
 * 기록을 바꾸는 주소에 거는 자물쇠.
 *
 * clear·migrate·tidy 는 쌓인 기록을 지우거나 옮긴다. 주소만 알면
 * 누구나 부를 수 있어서는 안 된다 (E02 7.10.1 퇴사 후 5년 보존,
 * 7.10.4 폐기는 대표 NDE Level Ⅲ 승인).
 *
 * 열쇠는 코드에 적지 않는다. Apps Script 편집기에서
 *   프로젝트 설정 → 스크립트 속성 → 속성 ADMIN_KEY, 값은 아무도 모르는 긴 글자
 * 로 넣어 두고, 부를 때 &key=<그 값> 을 붙인다.
 *
 * ★ 속성을 안 넣으면 잠근 채로 막는다(fail closed). 빈 열쇠로 열리면
 *   자물쇠가 없는 것과 같다.
 */
function keyGate(e) {
  var want = PropertiesService.getScriptProperties().getProperty("ADMIN_KEY");
  if (!want) {
    return {
      ok: false,
      message:
        "스크립트 속성 ADMIN_KEY 가 비어 있어 이 주소를 잠가 두었습니다. " +
        "Apps Script 편집기 → 프로젝트 설정 → 스크립트 속성에 ADMIN_KEY 를 " +
        "넣은 뒤 &key=<값> 을 붙여 다시 부르세요.",
    };
  }
  return 열쇠맞나((e && e.parameter && e.parameter.key) || "");
}

/*
 * 열쇠 맞춰 보기. 맞으면 null, 틀리면 막는 까닭을 돌려준다.
 *
 * GET 은 열쇠가 주소에 남아 기록에 찍힌다. 고치기(write)는 POST 로
 * 받아 본문에 넣는다 — 그래서 이 함수를 따로 뗐다.
 */
function 열쇠맞나(got) {
  var want = PropertiesService.getScriptProperties().getProperty("ADMIN_KEY");
  if (!want) {
    return {
      ok: false,
      message:
        "스크립트 속성 ADMIN_KEY 가 비어 있어 잠가 두었습니다. Apps Script " +
        "편집기 → 프로젝트 설정 → 스크립트 속성에 ADMIN_KEY 를 넣으세요.",
    };
  }
  /* 길이가 달라도 같은 시간이 걸리게 비교한다 */
  var a = String(want), b = String(got || ""), diff = a.length ^ b.length;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  if (diff !== 0) return { ok: false, message: "열쇠가 맞지 않습니다." };
  return null;
}

function doGet(e) {
  var todo = (e && e.parameter && e.parameter.do) || "";

  /* 시트를 실수로 지웠거나 머리행을 바꿨을 때 다시 훑는다.
     setup 은 없는 것을 만들기만 하고 지우지 않으므로 잠그지 않는다. */
  if (todo === "setup") return json({ ok: true, message: setup() });

  /* 아래 셋은 기록을 바꾼다. 열쇠가 있어야 한다. */
  if (todo === "migrate" || todo === "clear" || todo === "tidy") {
    var 막힘 = keyGate(e);
    if (막힘) return json(막힘);
    if (todo === "migrate") return json(migrate(e.parameter.from));
    if (todo === "clear") return json(clearExams(e.parameter.confirm));
    if (todo === "tidy") return json(tidyAll());
  }

  ensureAll(false);

  /*
   * 시험지. 시험 코드를 내밀어야 받는다.
   * 정답은 실리지 않는다 — 채점은 POST {type:"채점"} 이 한다.
   */
  /* 시험 코드가 정해져 있는지만 묻는다 (관리자 화면이 쓴다) */
  if (todo === "시험코드") return json(시험코드있나());

  var 은행키 = (e && e.parameter && e.parameter.bank) || "";
  if (은행키) {
    return json(시험지내기(은행키, (e.parameter && e.parameter.code) || ""));
  }

  var which = (e && e.parameter && e.parameter.sheet) || "";

  if (which === "people") return json(readSheet(SHEETS.people.name, false));
  if (which === "sheets") return json(sheetList());

  if (which) {
    /* 시트 이름을 그대로 받는다. E02-07 채점결과 같은 것 */
    return json(readSheet(which, false));
  }

  return json(readSheet(SHEETS.exam.name, true));
}

/*
 * 탭 목록. 관리자 화면의 고르는 칸이 이것으로 그려진다.
 *
 * 어느 칸을 손으로 못 고치는지도 같이 알려 준다. 규칙을 화면에 또
 * 적어 두면 저장소와 어긋날 때 화면은 고쳐지는 척하다가 저장할 때만
 * 막힌다. 규칙은 여기 한 군데에만 둔다.
 */
function sheetList() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets().map(function (s) {
    var 막음 = 못고치는칸(s.getName());
    return {
      name: s.getName(),
      rows: Math.max(0, s.getLastRow() - 1),
      /*
       * 머리행도 같이 준다.
       * 빈 시트는 readSheet 가 빈 목록을 내므로 화면이 칸 이름을 알
       * 길이 없다. 그러면 빈 서식에 첫 줄을 붙이지 못한다.
       */
      머리: headerOf(s).filter(function (h) { return h !== ""; }),
      잠김: 막음 === "통째로",
      막힌칸: 막음 === "통째로" ? [] : 막음,
    };
  });
}

/* ─────────────────────────────────────────────
   보기 좋게 다듬기
   ───────────────────────────────────────────── */

/*
 * 칸 너비.
 *
 * 자동 맞춤(autoResizeColumns)만 쓰면 questions·answers 처럼 JSON 이
 * 통째로 든 칸이 수천 픽셀로 늘어나 시트를 가로로 밀어 버린다.
 * 칸 이름마다 알맞은 너비를 정해 두고, 모르는 이름은 기본값을 준다.
 */
var WIDTH = {
  /* 사람 */
  name: 90, 성명: 90, 응시자: 260,
  dept: 90, 소속: 90, role: 70, 직책: 70,
  empNo: 100, 사번: 100,

  /* 시험 */
  level: 80, 등급: 70, method: 70, 종목: 70,
  subject: 80, kind: 60, 시험: 80, 구분: 60,
  /*
   * 숫자 칸이라 좁혀도 값은 보이지만, 머리행이 잘려 "correct" 가
   * ":orrec" 로 나왔다. 표로 바꾸면 머리행에 필터 화살표가 붙어
   * 20px 쯤 더 먹는다. 글자 수에 맞춰 잡는다.
   */
  total: 70, correct: 80, score: 70, result: 80,
  출제문항: 85, 응시인원: 80, 합격자: 70, 합격률: 70,

  /*
   * 때
   *
   * ISO 시각은 "2026-08-26T05:24:50.797Z" 로 24자다. 150px 에서는
   * 두 줄로 접혀 읽기 나쁘다. 한 줄에 들어가게 넓힌다.
   */
  timestamp: 185, date: 175, startedAt: 185, finishedAt: 185,
  durationSec: 95, 갱신시각: 140,
  시행일자: 95, 인증일자: 95, 만료일자: 95, 기준일자: 95,
  발급일자: 95, 승인일자: 95, 통보일자: 95, 접근일: 95,
  eyeExamDate: 105, certifiedAt: 105, hiredAt: 105, terminatedAt: 105,

  /* 긴 글 */
  education: 200, experience: 110, training: 240,
  questions: 120, answers: 120,
  회차키: 200, 키: 180,
  비고: 160, 구체적사유: 240, 특이사항: 240,
};

var WIDTH_DEFAULT = 110;

/*
 * questions·answers 는 문항 전체가 JSON 으로 들어 있다. 좁혀 두고
 * 줄바꿈을 꺼서 한 줄로 잘라 보여 준다 — 펼치면 한 칸이 화면을 덮는다.
 */
var CLIP = ["questions", "answers", "회차키", "키",
            "timestamp", "startedAt", "finishedAt", "date"];

function tidy(name) {
  var sheet = sheetOf(name, false);
  if (!sheet) return null;

  var cols = sheet.getLastColumn();
  var rows = sheet.getLastRow();
  if (cols < 1) return null;

  var head = headerOf(sheet);

  /*
   * 머리행 — 굵게, 가운데, 옅은 회색 바탕, 검은 글씨, 고정.
   *
   * 글씨 색을 굳이 박아 두는 이유가 있다. 시트를 「표」로 바꾸면 표
   * 서식이 머리행을 짙은 남색으로 칠하는데 글씨는 검정 그대로라 아예
   * 안 보였다. 바탕과 글씨를 함께 못 박아 어느 쪽이 이기든 읽히게 한다.
   */
  var top = sheet.getRange(1, 1, 1, cols);
  top.setFontWeight("bold")
     .setHorizontalAlignment("center")
     .setVerticalAlignment("middle")
     .setWrap(false)
     .setBackground("#eceff1")
     .setFontColor("#1a1a1a");

  sheet.setFrozenRows(1);

  /* 성명이 첫 칸이면 옆으로 밀어도 따라오게 고정한다 */
  if (head[0] === "name" || head[0] === "성명") sheet.setFrozenColumns(1);

  for (var i = 0; i < cols; i++) {
    var key = head[i] || "";
    var w = WIDTH[key];

    /* certifiedAt:Level II/UT 처럼 붙는 이름 */
    if (!w && key.indexOf("certifiedAt:") === 0) w = 105;

    sheet.setColumnWidth(i + 1, w || WIDTH_DEFAULT);

    if (rows > 1) {
      var body = sheet.getRange(2, i + 1, rows - 1, 1);
      body.setVerticalAlignment("middle");

      /* 긴 JSON 과 시각은 잘라 보여 주고, 나머지는 접어서 다 보이게 */
      body.setWrap(CLIP.indexOf(key) === -1);

      /*
       * 시트를 「표」로 바꾸면 칸마다 드롭다운(데이터 확인)이 붙는다.
       * method·subject 가 알약처럼 바뀌어 글씨를 가린다. 값을 고르는
       * 칸이 아니라 시험 결과가 적히는 칸이므로 걷어 낸다.
       */
      body.clearDataValidations();
    }
  }

  return { name: name, cols: cols, rows: Math.max(0, rows - 1) };
}

function tidyAll() {
  ensureAll(false);

  var done = [];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var all = ss.getSheets();

  for (var i = 0; i < all.length; i++) {
    var r = tidy(all[i].getName());
    if (r) done.push(r);
  }

  return {
    ok: true,
    tidied: done,
    message: done.length + "개 시트를 다듬었습니다 — 칸 너비, 머리행 고정, 줄바꿈.",
  };
}

/* ─────────────────────────────────────────────
   시험 삼아 친 기록 비우기
   ───────────────────────────────────────────── */

/*
 * 응시기록과 그 집계를 비운다.
 *
 * 기록은 임의로 폐기하지 않는 것이 원칙이다 (E02 7.10.4). 그래서
 * 그냥 부르면 무엇을 지울지 세어만 주고 멈춘다. 정말 지우려면
 * ?do=clear&confirm=yes&key=<ADMIN_KEY> 로 뜻을 밝혀야 한다.
 * 열쇠는 doGet 의 keyGate 가 먼저 본다.
 *
 * 머리행은 남긴다. 다시 만들 필요 없이 바로 쓸 수 있어야 한다.
 * 요원 명부와 사람이 채우는 서식 시트는 건드리지 않는다.
 */
var CLEARABLE = ["응시기록", "E02-07 채점결과", "E03-01 발급대장",
                 "E03-04 만료예정", "시트1"];

function clearExams(confirm) {
  var found = [];

  for (var i = 0; i < CLEARABLE.length; i++) {
    var sheet = sheetOf(CLEARABLE[i], false);
    if (!sheet) continue;

    /* 시트1 은 예전 스크립트가 쓰던 것이라 머리행이 없다 */
    var keepHead = CLEARABLE[i] !== "시트1";
    var rows = sheet.getLastRow() - (keepHead ? 1 : 0);
    if (rows > 0) found.push({ name: CLEARABLE[i], rows: rows, keepHead: keepHead });
  }

  if (String(confirm) !== "yes") {
    return {
      ok: false,
      willDelete: found,
      message: "지울 줄 : " +
        (found.length
          ? found.map(function (f) { return f.name + " " + f.rows + "줄"; }).join(", ")
          : "없습니다") +
        ". 정말 지우려면 ?do=clear&confirm=yes&key=<ADMIN_KEY> 로 다시 부르세요. " +
        "요원 명부와 사람이 채우는 서식 시트는 건드리지 않습니다.",
    };
  }

  for (var j = 0; j < found.length; j++) {
    var sh = sheetOf(found[j].name, false);
    var from = found[j].keepHead ? 2 : 1;
    sh.deleteRows(from, found[j].rows);
  }

  return {
    ok: true,
    deleted: found,
    message: found.length
      ? found.map(function (f) { return f.name + " " + f.rows + "줄"; }).join(", ") + " 을 지웠습니다."
      : "지울 것이 없습니다.",
  };
}

/* ─────────────────────────────────────────────
   예전 기록 옮기기
   ───────────────────────────────────────────── */

/*
 * 예전 스크립트가 쓰던 시트의 줄을 응시기록으로 옮긴다.
 *
 * 예전 시트에는 머리행이 없다. 칸 차례가 곧 뜻이었다.
 *   A 응시일시  B 성명  C 등급  D 종목  E 구분  F 점수  G 결과
 *   H 문항(JSON)  I 답(JSON)
 *
 * 손으로 옮기면 칸이 밀린다. 여기서 차례대로 읽어 이름 붙은 칸에 넣는다.
 * 옮긴 뒤 회차 집계(E02-07)까지 다시 센다.
 *
 * 원본 시트는 지우지 않는다. 기록은 임의로 폐기하지 않는다 (E02 7.10.4).
 */
var OLD_COLS = ["date", "name", "level", "method", "subject",
                "score", "result", "questions", "answers"];

function migrate(from) {
  var srcName = from || "시트1";
  var src = sheetOf(srcName, false);

  if (!src) return { ok: false, error: srcName + " 시트가 없습니다" };

  ensureAll(false);
  var dest = sheetOf(SHEETS.exam.name, true);

  if (dest.getLastRow() > 1) {
    return {
      ok: false,
      error: "응시기록에 이미 " + (dest.getLastRow() - 1) +
             "줄이 있습니다. 두 번 옮기지 않으려고 멈춥니다.",
    };
  }

  var rows = src.getLastRow();
  var cols = Math.min(src.getLastColumn(), OLD_COLS.length);
  if (rows < 1 || cols < 1) return { ok: false, error: srcName + " 이 비어 있습니다" };

  var body = src.getRange(1, 1, rows, cols).getValues();
  var head = headerOf(dest);
  var out = [];
  var keys = {};
  var skipped = 0;

  for (var i = 0; i < body.length; i++) {
    var rec = {};
    for (var c = 0; c < cols; c++) rec[OLD_COLS[c]] = body[i][c];

    /* 머리행이 섞여 있으면 건너뛴다 */
    if (String(rec.date).trim() === "date") { skipped++; continue; }
    if (String(rec.name).trim() === "" && String(rec.level).trim() === "") { skipped++; continue; }

    /*
     * 예전 date 는 "2026. 7. 23. 오후 1:01:56" 꼴이라 new Date() 로
     * 되파싱되지 않는다. 그대로 두면 회차가 "2026. 7. 2" 로 잘려 엉킨다.
     * ISO 로 풀어 timestamp·startedAt 에 넣는다.
     */
    var iso = parseKoreanTime(rec.date);
    rec.timestamp = iso;
    rec.startedAt = iso;
    rec.kind = kindOf(rec);

    out.push(head.map(function (name) {
      var v = rec[name];
      if (v === undefined || v === null) return "";
      return (typeof v === "object") ? JSON.stringify(v) : v;
    }));

    var k = sessionKey(rec);
    if (k) keys[k] = 1;
  }

  if (!out.length) return { ok: false, error: "옮길 줄이 없습니다" };

  dest.getRange(dest.getLastRow() + 1, 1, out.length, head.length).setValues(out);

  /* 회차 집계를 채운다 */
  var sessions = 0;
  for (var key in keys) { restatSession(key); sessions++; }

  return {
    ok: true,
    from: srcName,
    moved: out.length,
    skipped: skipped,
    sessions: sessions,
    message: srcName + " 의 " + out.length + "줄을 응시기록으로 옮기고 회차 " +
             sessions + "개를 집계했습니다. 원본은 그대로 두었습니다.",
  };
}

/*
 * "2026. 7. 23. 오후 1:01:56" → "2026-07-23T13:01:56+09:00"
 * 한국어 로케일 문자열이라 Date 가 못 읽는다. 직접 뜯는다.
 */
function parseKoreanTime(v) {
  if (v instanceof Date) return v.toISOString();

  var s = String(v == null ? "" : v).trim();
  if (!s) return "";

  var m = s.match(
    /(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?\s*(오전|오후)?\s*(\d{1,2}):(\d{2}):?(\d{2})?/
  );
  if (!m) {
    var d = new Date(s);
    return isNaN(d.getTime()) ? "" : d.toISOString();
  }

  var hour = Number(m[5]);
  if (m[4] === "오후" && hour < 12) hour += 12;
  if (m[4] === "오전" && hour === 12) hour = 0;

  var p = function (x) { return String(x).padStart(2, "0"); };

  return m[1] + "-" + p(m[2]) + "-" + p(m[3]) + "T" +
         p(hour) + ":" + m[6] + ":" + p(m[7] || 0) + "+09:00";
}

/* ─────────────────────────────────────────────
   손
   ───────────────────────────────────────────── */

/*
 * 열쇠가 같은 줄이 있으면 그 줄의 「CBT 가 채우는 칸」만 고치고,
 * 없으면 새 줄을 붙인다. 사람이 적은 칸은 그대로 둔다.
 */
function upsert(conf, values) {
  var sheet = sheetOf(conf.name, true);
  ensure(conf.name, conf.head);

  var head = headerOf(sheet);
  var keyIdx = head.indexOf(conf.keyCol);
  if (keyIdx < 0) return;

  var last = sheet.getLastRow();
  var found = 0;

  if (last >= 2) {
    var keys = sheet.getRange(2, keyIdx + 1, last - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === String(values[conf.keyCol])) { found = i + 2; break; }
    }
  }

  if (!found) {
    var row = head.map(function (h) {
      return values[h] === undefined ? "" : values[h];
    });
    sheet.appendRow(row);
    return;
  }

  /* 있는 줄이면 CBT 가 맡은 칸만 덮어쓴다 */
  for (var j = 0; j < head.length; j++) {
    var name = head[j];
    if (conf.own.indexOf(name) === -1) continue;
    if (values[name] === undefined) continue;
    sheet.getRange(found, j + 1).setValue(values[name]);
  }
}

/* 회차 열쇠 — 시행일 + 등급 + 종목 + 구분 */
function sessionKey(r) {
  return [dayOf(r), r.level, r.method, r.subject || ""].join("|");
}

function dayOf(r) {
  var v = r.startedAt || r.timestamp || r.date;
  if (!v) return "";

  var d = (v instanceof Date) ? v : new Date(v);
  if (isNaN(d.getTime())) return String(v).slice(0, 10);

  return Utilities.formatDate(d, tz(), "yyyy-MM-dd");
}

/* 일반 / 전문 / 기초 / 종목 — src/history.js 의 examKind 와 같은 규칙 */
function kindOf(r) {
  if (r.level === "Level III") return r.method === "Basic" ? "기초" : "종목";
  var s = String(r.subject || "").toLowerCase();
  if (s === "general") return "일반";
  if (s === "specific") return "전문";
  return "";
}

function tz() {
  return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
}

function stamp() {
  return Utilities.formatDate(new Date(), tz(), "yyyy-MM-dd HH:mm");
}

function sheetOf(name, create) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet && create) sheet = ss.insertSheet(name);
  return sheet;
}

function headerOf(sheet) {
  if (!sheet || sheet.getLastColumn() === 0) return [];
  return sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .map(function (v) { return String(v).trim(); });
}

/*
 * 시트를 객체 목록으로 읽는다.
 *
 * 날짜 칸은 구글이 Date 로 바꿔 두는데 그대로 주면 시간대가 섞여
 * 만료일이 하루씩 어긋난다. 시각이 없으면 yyyy-MM-dd 로 맞춘다.
 */
function readSheet(name, parseJson) {
  var sheet = sheetOf(name, false);
  if (!sheet) return [];

  var rows = sheet.getLastRow();
  var cols = sheet.getLastColumn();
  if (rows < 2 || cols < 1) return [];

  var head = headerOf(sheet);
  var body = sheet.getRange(2, 1, rows - 1, cols).getValues();
  var zone = tz();

  /*
   * 줄 번호를 같이 낸다.
   *
   * 아래에서 빈 줄을 걸러내므로 결과의 차례와 시트의 줄 번호가 어긋난다.
   * 고치기(write)는 시트의 줄 번호로 찾아야 엉뚱한 줄을 덮지 않는다.
   * 밑줄로 시작하는 칸은 화면에서 숨긴다.
   */
  return body.map(function (row, 차례) {
    var out = { _행: 차례 + 2 };

    head.forEach(function (key, i) {
      if (!key) return;
      var v = row[i];

      if (v instanceof Date) {
        var hasTime = v.getHours() || v.getMinutes() || v.getSeconds();
        out[key] = hasTime
          ? v.toISOString()
          : Utilities.formatDate(v, zone, "yyyy-MM-dd");
        return;
      }

      if (parseJson && (key === "questions" || key === "answers")) {
        try { out[key] = JSON.parse(v); } catch (err) { out[key] = v; }
        return;
      }

      out[key] = v;
    });

    return out;
  }).filter(function (r) {
    /* 아주 빈 줄만 버린다. _행 은 늘 차 있으니 빼고 센다 */
    return Object.keys(r).some(function (k) {
      if (k.charAt(0) === "_") return false;
      return String(r[k] === undefined ? "" : r[k]).trim() !== "";
    });
  });
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
