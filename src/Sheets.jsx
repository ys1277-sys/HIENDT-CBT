import React, { useEffect, useMemo, useRef, useState } from "react";

/*
 * 기록 시트 보기 · 고치기.
 *
 * 구글 스프레드시트를 열지 않고도 모든 탭을 여기서 본다.
 * 저장소(apps-script/Code.js 의 doGet)가 ?sheet=<탭이름> 으로
 * 아무 탭이나 그대로 내 주므로, 탭이 늘어도 이 화면은 그대로 쓴다.
 *
 *   ?sheet=sheets        탭 목록  [{ name, rows, 잠김, 막힌칸 }]
 *   ?sheet=E02-02 감독   그 탭의 줄들 [{ _행, 머리칸: 값, ... }]
 *
 * 고치는 것은 열쇠가 있어야 한다. 웹앱이 모든 사용자에게 열려 있어
 * 주소만 알면 누구나 부를 수 있기 때문이다. 열쇠는 Apps Script 의
 * 스크립트 속성 ADMIN_KEY 다 — 코드에 넣지 않는다. 관리자가 한 번
 * 넣으면 그 브라우저만 기억한다.
 *
 *   POST {type:"checkkey", key}
 *   POST {type:"write", key, sheet, op:"update", 행, values, was}
 *   POST {type:"write", key, sheet, op:"append", values}
 *
 * 지우는 길은 없다. E02 7.10.4 — 폐기는 대표 NDE Level Ⅲ 승인을 받아
 * 사람이 한다.
 */

/* 열쇠를 두는 자리. 이 브라우저에만 남는다 */
const 열쇠칸 = "hiendt.cbt.열쇠";

/* 시트 이름 앞머리로 어느 규칙의 서식인지 가른다 */
function 갈래(name) {
  if (/^E02/.test(name)) return "E02";
  if (/^E03/.test(name)) return "E03";
  return "기타";
}

/* questions·answers 처럼 JSON 이 통째로 든 칸은 접어 둔다 */
const 긴칸 = 60;

function 글자(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function Sheets({ url, onBack }) {
  const [tabs, setTabs] = useState(null);
  const [탭오류, set탭오류] = useState("");

  const [고른탭, set고른탭] = useState("");
  const [rows, setRows] = useState(null);
  const [줄오류, set줄오류] = useState("");
  const [다시, set다시] = useState(0);

  const [찾기, set찾기] = useState("");
  const [정렬, set정렬] = useState({ 칸: "", 거꾸로: false });
  const [펼친칸, set펼친칸] = useState(null);

  /* ── 고치기 ───────────────────────────── */
  const [열쇠, set열쇠] = useState(
    () => window.localStorage.getItem(열쇠칸) || ""
  );
  const [열쇠넣기, set열쇠넣기] = useState(false);
  const [넣는열쇠, set넣는열쇠] = useState("");
  const [열쇠말, set열쇠말] = useState("");
  const [고치기, set고치기] = useState(false);

  /* 지금 고치고 있는 칸 { 행, 칸, 값, 옛값 } */
  const [고치는칸, set고치는칸] = useState(null);
  /* 새로 붙일 줄 { 칸: 값 } 또는 null */
  const [새줄, set새줄] = useState(null);
  const [적는중, set적는중] = useState(false);
  const [알림, set알림] = useState(null); /* { 좋음, 말 } */

  const 고치는입력 = useRef(null);

  /* 탭 목록 */
  useEffect(() => {
    let 살아있나 = true;

    fetch(url + "?sheet=sheets")
      .then((r) => r.json())
      .then((data) => {
        if (!살아있나) return;
        const 목록 = Array.isArray(data) ? data : [];
        setTabs(목록);

        /*
         * 처음 보일 탭.
         *
         * 스프레드시트 맨 앞에는 구글이 만들어 둔 빈 "시트1" 이 남아 있다.
         * 그냥 첫 탭을 잡으면 빈 화면으로 열린다. 응시기록을 먼저 찾고,
         * 없으면 줄이 든 첫 탭, 그것도 없으면 첫 탭을 잡는다.
         */
        const 처음 =
          목록.find((t) => t.name === "응시기록") ||
          목록.find((t) => t.rows > 0) ||
          목록[0];
        if (처음) set고른탭(처음.name);
      })
      .catch((err) => 살아있나 && set탭오류(String(err)));

    return () => {
      살아있나 = false;
    };
  }, [url]);

  /* 고른 탭의 줄들 */
  useEffect(() => {
    if (!고른탭) return;
    let 살아있나 = true;

    setRows(null);
    set줄오류("");
    set고치는칸(null);
    set펼친칸(null);

    fetch(url + "?sheet=" + encodeURIComponent(고른탭))
      .then((r) => r.json())
      .then((data) => 살아있나 && setRows(Array.isArray(data) ? data : []))
      .catch((err) => 살아있나 && set줄오류(String(err)));

    return () => {
      살아있나 = false;
    };
  }, [url, 고른탭, 다시]);

  /*
   * 탭을 바꾸면 처음으로.
   *
   * 알림을 줄 읽기 쪽에서 지우면 「붙였습니다」가 바로 다시 읽히면서
   * 눈에 띄기도 전에 사라진다. 탭을 옮길 때만 치운다.
   */
  useEffect(() => {
    set찾기("");
    set정렬({ 칸: "", 거꾸로: false });
    set새줄(null);
    set알림(null);
  }, [고른탭]);

  /* 고치는 칸이 생기면 바로 손이 가게 */
  useEffect(() => {
    if (고치는칸 && 고치는입력.current) 고치는입력.current.focus();
  }, [고치는칸]);

  const 이탭 = useMemo(
    () => (tabs || []).find((t) => t.name === 고른탭) || null,
    [tabs, 고른탭]
  );

  /*
   * 저장소가 고치기를 아는가.
   *
   * clasp push 는 편집기 코드만 바꾼다. 사람이 배포를 눌러야 운영에
   * 반영된다. 그 사이에 고치기를 쓰면 옛 doPost 가 write·checkkey 를
   * 응시 결과로 알아들어 응시기록에 쓰레기 줄을 붙이고, saveExam 이
   * ok:true 를 내므로 아무 열쇠나 통과해 버린다.
   *
   * 옛 저장소는 탭 목록에 이름과 줄 수만 싣는다. 막힌칸이 실려 오는지로
   * 가른다 — 모르면 단추를 아예 내지 않는다.
   */
  const 고칠수있는저장소 =
    !!tabs &&
    tabs.length > 0 &&
    Object.prototype.hasOwnProperty.call(tabs[0], "막힌칸");

  const 잠김 = !!(이탭 && 이탭.잠김);

  const 막힌칸 = useMemo(
    () => (이탭 && 이탭.막힌칸) || [],
    [이탭]
  );

  /*
   * 머리칸.
   *
   * 저장소는 머리행 차례대로 칸을 넣어 준다. 줄마다 칸이 다를 수
   * 있으니 모든 줄을 훑어 모은다. _행 처럼 밑줄로 시작하는 것은
   * 저장소가 쓰는 속칸이라 보이지 않게 한다.
   */
  const 머리 = useMemo(() => {
    /*
     * 줄이 하나도 없으면 칸 이름을 뽑을 데가 없다. 그때는 저장소가
     * 탭 목록에 같이 실어 준 머리행을 쓴다 — 빈 서식에 첫 줄을
     * 붙이려면 칸 이름이 있어야 한다.
     */
    if (!rows || !rows.length) return (이탭 && 이탭.머리) || [];
    const 본것 = [];
    rows.forEach((r) =>
      Object.keys(r).forEach((k) => {
        if (k.charAt(0) === "_") return;
        if (!본것.includes(k)) 본것.push(k);
      })
    );
    return 본것;
  }, [rows, 이탭]);

  const 적을수있는칸 = useMemo(
    () => (잠김 ? [] : 머리.filter((k) => !막힌칸.includes(k))),
    [머리, 막힌칸, 잠김]
  );

  const 보일줄 = useMemo(() => {
    if (!rows) return [];
    let 것 = rows;

    const 말 = 찾기.trim().toLowerCase();
    if (말) {
      것 = 것.filter((r) =>
        머리.some((k) => 글자(r[k]).toLowerCase().includes(말))
      );
    }

    if (정렬.칸) {
      것 = 것.slice().sort((a, b) => {
        const x = 글자(a[정렬.칸]);
        const y = 글자(b[정렬.칸]);
        const 수x = Number(x);
        const 수y = Number(y);
        const 둘다수 = x !== "" && y !== "" && !isNaN(수x) && !isNaN(수y);
        const 값 = 둘다수 ? 수x - 수y : x.localeCompare(y, "ko");
        return 정렬.거꾸로 ? -값 : 값;
      });
    }

    return 것;
  }, [rows, 머리, 찾기, 정렬]);

  function 칸누름(k) {
    set정렬((앞) =>
      앞.칸 === k ? { 칸: k, 거꾸로: !앞.거꾸로 } : { 칸: k, 거꾸로: false }
    );
  }

  /* ── 열쇠 ─────────────────────────────── */

  function 열쇠맞춰보기(값) {
    set열쇠말("확인하는 중…");

    fetch(url, {
      method: "POST",
      body: JSON.stringify({ type: "checkkey", key: 값 }),
    })
      .then((r) => r.json())
      .then((r) => {
        if (r && r.ok) {
          window.localStorage.setItem(열쇠칸, 값);
          set열쇠(값);
          set열쇠넣기(false);
          set넣는열쇠("");
          set열쇠말("");
          set고치기(true);
          return;
        }
        set열쇠말((r && r.message) || "열쇠가 맞지 않습니다.");
      })
      .catch((err) => set열쇠말(String(err)));
  }

  function 열쇠버리기() {
    window.localStorage.removeItem(열쇠칸);
    set열쇠("");
    set고치기(false);
    set고치는칸(null);
    set새줄(null);
    set알림({ 좋음: true, 말: "이 브라우저에서 열쇠를 지웠습니다." });
  }

  function 고치기누름() {
    if (고치기) {
      set고치기(false);
      set고치는칸(null);
      set새줄(null);
      set알림(null);
      return;
    }
    if (열쇠) {
      set고치기(true);
      return;
    }
    set열쇠넣기(true);
  }

  /* ── 적기 ─────────────────────────────── */

  function 저장소에적기(짐) {
    set적는중(true);
    set알림(null);

    return fetch(url, {
      method: "POST",
      body: JSON.stringify(Object.assign({ type: "write", key: 열쇠 }, 짐)),
    })
      .then((r) => r.json())
      .catch((err) => ({ ok: false, message: String(err) }))
      .then((r) => {
        set적는중(false);
        set알림({ 좋음: !!(r && r.ok), 말: (r && r.message) || "알 수 없음" });
        return r || { ok: false };
      });
  }

  function 칸저장() {
    if (!고치는칸) return;

    const { 행, 칸, 값, 옛값 } = 고치는칸;

    /* 안 바꿨으면 그냥 닫는다 */
    if (값 === 옛값) {
      set고치는칸(null);
      return;
    }

    저장소에적기({
      sheet: 고른탭,
      op: "update",
      행: 행,
      values: { [칸]: 값 },
      was: { [칸]: 옛값 },
    }).then((r) => {
      /* 막혔으면 칸을 열어 둔다 — 적어 둔 것을 잃지 않게 */
      if (!r.ok) return;
      setRows((앞) =>
        (앞 || []).map((줄) => (줄._행 === 행 ? { ...줄, [칸]: 값 } : 줄))
      );
      set고치는칸(null);
    });
  }

  function 새줄저장() {
    if (!새줄) return;

    const 값들 = {};
    Object.keys(새줄).forEach((k) => {
      if (글자(새줄[k]).trim() !== "") 값들[k] = 새줄[k];
    });

    if (!Object.keys(값들).length) {
      set알림({ 좋음: false, 말: "적은 값이 없습니다." });
      return;
    }

    저장소에적기({ sheet: 고른탭, op: "append", values: 값들 }).then((r) => {
      if (!r.ok) return;
      set새줄(null);
      /* 붙인 줄의 _행 은 저장소가 안다. 다시 읽는 편이 틀림없다 */
      set다시((n) => n + 1);
    });
  }

  /* 보고 있는 것을 쉼표표(CSV)로 내린다 — 엑셀로 열린다 */
  function 내려받기() {
    const 따옴 = (v) => {
      const s = 글자(v);
      if (!/[",\r\n]/.test(s)) return s;
      return JSON.stringify(s).replace(/\\n/g, "\n").replace(/\\r/g, "\r");
    };

    const 본문 = [머리.map(따옴).join(",")]
      .concat(보일줄.map((r) => 머리.map((k) => 따옴(r[k])).join(",")))
      .join("\r\n");

    /* 엑셀이 한글을 깨뜨리지 않게 BOM 을 앞에 둔다 */
    const 짐 = new Blob(["﻿" + 본문], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(짐);
    a.download = 고른탭 + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const 묶음 = useMemo(() => {
    const 통 = { E02: [], E03: [], 기타: [] };
    (tabs || []).forEach((t) => 통[갈래(t.name)].push(t));
    return 통;
  }, [tabs]);

  /* 한 칸 그리기 */
  function 칸그리기(r, k, 줄차례) {
    const s = 글자(r[k]);
    const 고치는중 = 고치는칸 && 고치는칸.행 === r._행 && 고치는칸.칸 === k;

    if (고치는중) {
      return (
        <td key={k} className="고치는중">
          <input
            ref={고치는입력}
            type="text"
            value={고치는칸.값}
            disabled={적는중}
            onChange={(e) =>
              set고치는칸((앞) => ({ ...앞, 값: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") 칸저장();
              if (e.key === "Escape") set고치는칸(null);
            }}
          />
          <button type="button" onClick={칸저장} disabled={적는중}>
            {적는중 ? "…" : "저장"}
          </button>
          <button
            type="button"
            onClick={() => set고치는칸(null)}
            disabled={적는중}
          >
            그만
          </button>
        </td>
      );
    }

    if (고치기 && 적을수있는칸.includes(k)) {
      return (
        <td
          key={k}
          className="고칠수있음"
          title="눌러서 고치기"
          onClick={() => set고치는칸({ 행: r._행, 칸: k, 값: s, 옛값: s })}
        >
          {s || <span className="빈칸">비었음</span>}
        </td>
      );
    }

    if (s.length > 긴칸) {
      const 열쇠 = 줄차례 + "/" + k;
      const 폄 = 펼친칸 === 열쇠;
      return (
        <td
          key={k}
          className="long"
          onClick={() => set펼친칸(폄 ? null : 열쇠)}
          title={폄 ? "눌러서 접기" : "눌러서 펼치기"}
        >
          {폄 ? s : s.slice(0, 긴칸) + " … (더 보기)"}
        </td>
      );
    }

    const 숫자 = s !== "" && !isNaN(Number(s));
    return (
      <td key={k} className={(숫자 ? "num" : "") + (고치기 ? " 잠긴칸" : "")}>
        {s}
      </td>
    );
  }

  return (
    <div className="sheets-wrap">
      <style>{`
        .sheets-wrap {
          max-width: 1100px;
          margin: 0 auto;
          padding: 24px 16px;
          box-sizing: border-box;
        }

        .sheets-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          padding: 14px 16px;
          background: #f7f8fa;
          border: 1px solid #e2e4e8;
          border-radius: 10px;
          margin-bottom: 12px;
        }

        .sheets-bar input,
        .sheets-bar select {
          padding: 8px 10px;
          border: 1px solid #d0d3d8;
          border-radius: 6px;
          font-size: 14px;
          font-family: inherit;
        }

        .sheets-bar input[type="text"],
        .sheets-bar input[type="password"] { min-width: 170px; }
        .sheets-bar select { max-width: 280px; }

        /*
         * style.css 의 button 은 글자색을 흰색으로 잡는다 (파란 단추용).
         * 여기 단추는 흰 바탕이라 글자색을 다시 정해야 보인다.
         */
        .sheets-bar button,
        .sheets-table button {
          padding: 8px 14px;
          margin: 0;
          border: 1px solid #d0d3d8;
          background: #fff;
          color: #374151;
          border-radius: 6px;
          font-size: 14px;
          font-family: inherit;
          cursor: pointer;
        }

        .sheets-bar button:hover:not(:disabled),
        .sheets-table button:hover:not(:disabled) { background: #eef1f5; }

        .sheets-bar button:disabled,
        .sheets-table button:disabled {
          background: #f3f4f6;
          color: #9ca3af;
          cursor: default;
        }

        .sheets-bar button.켜짐 {
          background: #2563eb;
          border-color: #2563eb;
          color: #fff;
        }

        .sheets-bar button.켜짐:hover:not(:disabled) { background: #1d4ed8; }

        .sheets-count {
          margin-left: auto;
          font-size: 13px;
          color: #6b7280;
          font-variant-numeric: tabular-nums;
        }

        .sheets-말 {
          padding: 10px 14px;
          border-radius: 8px;
          font-size: 13px;
          line-height: 1.6;
          margin-bottom: 12px;
          border: 1px solid transparent;
        }

        .sheets-말.좋음 {
          background: #ecfdf5;
          border-color: #a7f3d0;
          color: #065f46;
        }

        .sheets-말.나쁨 {
          background: #fef2f2;
          border-color: #fecaca;
          color: #991b1b;
        }

        .sheets-말.알림 {
          background: #f3f4f6;
          border-color: #e2e4e8;
          color: #4b5563;
        }

        .sheets-box {
          border: 1px solid #e2e4e8;
          border-radius: 10px;
          overflow: auto;
          max-height: 70vh;
          background: #fff;
        }

        .sheets-table {
          border-collapse: collapse;
          font-size: 13px;
          width: 100%;
        }

        .sheets-table th,
        .sheets-table td {
          border-bottom: 1px solid #eceef1;
          padding: 7px 10px;
          text-align: left;
          white-space: nowrap;
          vertical-align: top;
        }

        .sheets-table th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #f2f4f7;
          cursor: pointer;
          user-select: none;
          font-weight: 600;
          color: #374151;
          box-shadow: inset 0 -1px 0 #dfe2e7;
        }

        .sheets-table th:hover { background: #e8ebf0; }
        .sheets-table th.막힘 { color: #9ca3af; }
        .sheets-table tbody tr:hover { background: #f9fafb; }

        .sheets-table td.num {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .sheets-table td.long {
          white-space: normal;
          max-width: 420px;
          cursor: pointer;
          color: #2563eb;
        }

        .sheets-arrow {
          color: #9ca3af;
          font-size: 11px;
          margin-left: 4px;
        }

        /* 고치기를 켰을 때 */
        .sheets-table td.고칠수있음 {
          cursor: text;
          box-shadow: inset 0 -1px 0 #c7d2fe;
        }

        .sheets-table td.고칠수있음:hover { background: #eef2ff; }
        .sheets-table td.잠긴칸 { color: #9ca3af; }

        .sheets-table td.고치는중 { background: #eef2ff; }

        .sheets-table td.고치는중 input {
          padding: 5px 8px;
          border: 1px solid #6366f1;
          border-radius: 5px;
          font-size: 13px;
          font-family: inherit;
          min-width: 160px;
        }

        .sheets-table td.고치는중 button {
          padding: 5px 10px;
          font-size: 12px;
          margin-left: 5px;
        }

        .sheets-table .빈칸 { color: #c3c8d0; }

        .sheets-table tr.새줄 { background: #fffbeb; }
        .sheets-table tr.새줄:hover { background: #fffbeb; }
        .sheets-table tr.새줄 td { border-bottom: 1px solid #fde68a; }

        .sheets-table tr.새줄 input {
          padding: 5px 8px;
          border: 1px solid #d0d3d8;
          border-radius: 5px;
          font-size: 13px;
          font-family: inherit;
          width: 100%;
          min-width: 90px;
          box-sizing: border-box;
        }

        .sheets-msg {
          padding: 28px 4px;
          color: #6b7280;
          font-size: 14px;
        }

        .sheets-msg.bad { color: #b91c1c; }

        @media (max-width: 640px) {
          .sheets-wrap { padding: 16px 10px; }
          .sheets-bar { padding: 12px; }
          .sheets-count { margin-left: 0; width: 100%; }
          .sheets-bar select { max-width: 100%; flex: 1 1 100%; }
        }
      `}</style>

      <div className="sheets-bar">
        {onBack && (
          <button type="button" onClick={onBack}>
            돌아가기
          </button>
        )}

        <select value={고른탭} onChange={(e) => set고른탭(e.target.value)}>
          {!tabs && <option value="">불러오는 중…</option>}

          {묶음.기타.length > 0 && (
            <optgroup label="기록">
              {묶음.기타.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.rows})
                </option>
              ))}
            </optgroup>
          )}

          {묶음.E02.length > 0 && (
            <optgroup label="E02 필기시험 시행 규칙">
              {묶음.E02.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.rows})
                </option>
              ))}
            </optgroup>
          )}

          {묶음.E03.length > 0 && (
            <optgroup label="E03 자격인정">
              {묶음.E03.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.rows})
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <input
          type="text"
          placeholder="이 탭에서 찾기"
          value={찾기}
          onChange={(e) => set찾기(e.target.value)}
        />

        {정렬.칸 && (
          <button
            type="button"
            onClick={() => set정렬({ 칸: "", 거꾸로: false })}
          >
            정렬 풀기
          </button>
        )}

        <button type="button" onClick={내려받기} disabled={!보일줄.length}>
          엑셀로 내려받기
        </button>

        {!잠김 && 고칠수있는저장소 && (
          <button
            type="button"
            className={고치기 ? "켜짐" : ""}
            onClick={고치기누름}
          >
            {고치기 ? "고치기 끄기" : "고치기"}
          </button>
        )}

        {고치기 && 적을수있는칸.length > 0 && (
          <button
            type="button"
            onClick={() =>
              set새줄(
                새줄
                  ? null
                  : 적을수있는칸.reduce((통, k) => ({ ...통, [k]: "" }), {})
              )
            }
          >
            {새줄 ? "줄 더하기 그만" : "줄 더하기"}
          </button>
        )}

        {고치기 && (
          <button
            type="button"
            onClick={열쇠버리기}
            title="이 브라우저에 기억해 둔 열쇠를 지운다"
          >
            열쇠 지우기
          </button>
        )}

        <span className="sheets-count">
          {rows ? `${보일줄.length} / ${rows.length} 줄` : ""}
        </span>
      </div>

      {/* 열쇠 넣기 */}
      {열쇠넣기 && (
        <div className="sheets-bar">
          <input
            type="password"
            placeholder="관리 열쇠 (ADMIN_KEY)"
            value={넣는열쇠}
            autoFocus
            onChange={(e) => set넣는열쇠(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && 넣는열쇠) 열쇠맞춰보기(넣는열쇠);
              if (e.key === "Escape") set열쇠넣기(false);
            }}
          />
          <button
            type="button"
            className="켜짐"
            disabled={!넣는열쇠}
            onClick={() => 열쇠맞춰보기(넣는열쇠)}
          >
            넣기
          </button>
          <button
            type="button"
            onClick={() => {
              set열쇠넣기(false);
              set열쇠말("");
            }}
          >
            그만
          </button>
          <span className="sheets-count">
            {열쇠말 || "Apps Script 스크립트 속성의 ADMIN_KEY 입니다."}
          </span>
        </div>
      )}

      {알림 && (
        <div className={"sheets-말 " + (알림.좋음 ? "좋음" : "나쁨")}>
          {알림.말}
        </div>
      )}

      {tabs && !고칠수있는저장소 && (
        <div className="sheets-말 알림">
          이 기록 저장소는 아직 고치기를 모릅니다 — 보기만 됩니다. Apps
          Script 편집기에서 「배포 → 배포 관리 → 연필 → 새 버전 → 배포」를
          누르면 고칠 수 있습니다.
        </div>
      )}

      {잠김 && (
        <div className="sheets-말 알림">
          「{고른탭}」은 시험을 친 사실 그 자체라 손으로 고칠 수 없습니다
          (E02 7.10).
        </div>
      )}

      {고치기 && 막힌칸.length > 0 && (
        <div className="sheets-말 알림">
          옅은 글씨 칸({막힌칸.join(" · ")})은 CBT 가 채우는 값이라 손으로
          고칠 수 없습니다. 지우는 길은 없습니다 — 폐기는 승인을 받아 사람이
          합니다 (E02 7.10.4).
        </div>
      )}

      {탭오류 && (
        <div className="sheets-msg bad">탭 목록을 못 읽었습니다 — {탭오류}</div>
      )}

      {줄오류 && (
        <div className="sheets-msg bad">이 탭을 못 읽었습니다 — {줄오류}</div>
      )}

      {!탭오류 && !줄오류 && !rows && (
        <div className="sheets-msg">불러오는 중입니다…</div>
      )}

      {rows && rows.length === 0 && !새줄 && (
        <div className="sheets-msg">
          「{고른탭}」은 아직 빈 탭입니다.
          {!잠김 && 고칠수있는저장소 && " 「고치기」를 켜면 줄을 붙일 수 있습니다."}
        </div>
      )}

      {rows && (rows.length > 0 || 새줄) && (
        <div className="sheets-box">
          <table className="sheets-table">
            <thead>
              <tr>
                {(머리.length ? 머리 : Object.keys(새줄 || {})).map((k) => (
                  <th
                    key={k}
                    className={막힌칸.includes(k) ? "막힘" : ""}
                    onClick={() => 칸누름(k)}
                    title={
                      막힌칸.includes(k)
                        ? "CBT 가 채우는 칸입니다"
                        : "눌러서 정렬"
                    }
                  >
                    {k}
                    {정렬.칸 === k && (
                      <span className="sheets-arrow">
                        {정렬.거꾸로 ? "▼" : "▲"}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {새줄 && (
                <tr className="새줄">
                  {(머리.length ? 머리 : Object.keys(새줄)).map((k) =>
                    적을수있는칸.includes(k) || !머리.length ? (
                      <td key={k}>
                        <input
                          type="text"
                          value={새줄[k] || ""}
                          disabled={적는중}
                          placeholder={k}
                          onChange={(e) =>
                            set새줄((앞) => ({ ...앞, [k]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") 새줄저장();
                            if (e.key === "Escape") set새줄(null);
                          }}
                        />
                      </td>
                    ) : (
                      <td key={k} className="잠긴칸">
                        —
                      </td>
                    )
                  )}
                </tr>
              )}

              {새줄 && (
                <tr className="새줄">
                  <td colSpan={머리.length || Object.keys(새줄).length}>
                    <button type="button" onClick={새줄저장} disabled={적는중}>
                      {적는중 ? "붙이는 중…" : "이 줄 붙이기"}
                    </button>{" "}
                    <button
                      type="button"
                      onClick={() => set새줄(null)}
                      disabled={적는중}
                    >
                      그만
                    </button>
                  </td>
                </tr>
              )}

              {보일줄.map((r, i) => (
                <tr key={r._행 || i}>{머리.map((k) => 칸그리기(r, k, i))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Sheets;
