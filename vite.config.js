import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/HIENDT-CBT/',

  /*
   * 빌드마다 바뀌는 값.
   *
   * JS·CSS 는 파일명에 해시가 붙어 배포하면 알아서 새로 받아간다.
   * 그런데 문항 JSON(public/data/…)은 파일명이 고정이라, 브라우저가
   * 예전 것을 계속 들고 있으면 문제를 고쳐 배포해도 옛 문제가 나온다.
   * 주소 뒤에 이 값을 붙여 배포할 때마다 새로 받게 한다.
   */
  define: {
    __BUILD_ID__: JSON.stringify(Date.now().toString(36)),
  },

  plugins: [
    react(),

    /*
     * 문제은행은 배포하지 않는다.
     *
     * public/data/Level*  는 도구 스무 가지가 읽는 원본이라 그대로 두되,
     * 빌드 결과(dist)에서는 걷어낸다. 예전에는 그대로 올라가 있어
     * 주소만 알면 로그인 없이 1,378문항이 정답째 받혔다. E01 7.4.7 이
     * 「시건 장치가 있는 보관함에 보관하여 다른 사람의 열람을 방지」하라고
     * 한 바로 그 대상이다.
     *
     * 이제 시험지는 기록 저장소가 시험 코드를 받고 내준다
     * (apps-script/Code.js 의 시험지내기). 절차서(data/procedures)는
     * 시험 중에 열어 보는 것이라 그대로 둔다 — E01 7.4.3 이 참고자료를
     * 줄 수 있다고 정한다.
     */
    {
      name: "문제은행-빼기",
      apply: "build",
      closeBundle() {
        const fs = require("node:fs");
        let 뺀것 = 0;
        for (const 등급 of ["Level II", "Level III"]) {
          const 길 = "dist/data/" + 등급;
          if (!fs.existsSync(길)) continue;
          뺀것 += 세기(길, fs);
          fs.rmSync(길, { recursive: true, force: true });
        }
        console.log("  문제은행 " + 뺀것 + "벌을 배포에서 걷어냈다");
      },
    },
  ],
})

/* 몇 벌이나 걷어내는지 세어 알린다 — 조용히 사라지면 알아채지 못한다 */
function 세기(길, fs) {
  let n = 0;
  for (const f of fs.readdirSync(길)) {
    const p = 길 + "/" + f;
    if (fs.statSync(p).isDirectory()) n += 세기(p, fs);
    else if (f.endsWith(".json")) n++;
  }
  return n;
}
