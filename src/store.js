/*
 * 기록 저장소 주소.
 *
 * Apps Script 웹앱 하나가 CBT 의 뒷단이다. 시험지를 내주고, 채점하고,
 * 응시기록과 E02·E03 서식을 들고 있다. 원본 코드는 apps-script/Code.js 다.
 *
 * 예전에는 이 주소가 Admin.jsx 와 Result.jsx 에 따로 적혀 있었다. 배포를
 * 새로 해서 주소가 바뀌면 한 곳만 고치고 다른 곳을 잊기 쉽다. 한 군데에 둔다.
 *
 * ★ 주소를 바꿀 일이 생기면 여기만 고친다. 그리고 Apps Script 편집기에서
 *   「배포 관리 → 연필 → 새 버전」으로 갱신해야 주소가 유지된다. 새 배포를
 *   만들면 주소가 바뀌어 CBT 가 뒷단을 못 찾는다.
 */
export const STORE_URL =
  "https://script.google.com/macros/s/AKfycbxos_9mG8dlc9a6ccSDZJr8O8vrxuAxITYa8VNX8jJmiNld8jJ-FYBtfUaPJU3EGlL1/exec";

export default STORE_URL;
