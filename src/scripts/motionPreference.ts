/**
 * 움직임 줄이기 설정
 * - 처음에는 운영체제의 "동작 줄이기" 설정을 따릅니다.
 * - 헤더의 토글 버튼으로 직접 고르면 그 선택을 브라우저에 저장해 다음 방문에도 유지합니다.
 * - 현재 상태는 <html> 의 is-motion-reduced 클래스로 표시되고, CSS 와 스크립트가 모두 이 클래스를 기준으로 삼습니다.
 *
 * 첫 화면이 그려지기 전에 같은 규칙으로 클래스를 붙이는 짧은 스크립트가 BaseLayout.astro 의 <head> 에 있습니다.
 * 저장 키나 클래스 이름을 바꾸면 그곳도 함께 바꿔 주세요.
 */

export const MOTION_REDUCED_CLASS = "is-motion-reduced";
export const MOTION_PREFERENCE_STORAGE_KEY = "ohmyonion:motion";
const MOTION_PREFERENCE_CHANGE_EVENT = "motion-preference-change";

type StoredMotionPreference = "reduced" | "full";

function readStoredPreference(): StoredMotionPreference | null {
  try {
    const storedValue = localStorage.getItem(MOTION_PREFERENCE_STORAGE_KEY);
    return storedValue === "reduced" || storedValue === "full" ? storedValue : null;
  } catch {
    // 저장소를 쓸 수 없는 환경(일부 사생활 보호 모드 등)에서는 운영체제 설정만 따릅니다.
    return null;
  }
}

function writeStoredPreference(preference: StoredMotionPreference): void {
  try {
    localStorage.setItem(MOTION_PREFERENCE_STORAGE_KEY, preference);
  } catch {
    // 저장하지 못해도 이번 방문 동안에는 선택이 유지됩니다.
  }
}

function applyMotionReduced(isReduced: boolean): void {
  const rootElement = document.documentElement;
  if (rootElement.classList.contains(MOTION_REDUCED_CLASS) === isReduced) return;
  rootElement.classList.toggle(MOTION_REDUCED_CLASS, isReduced);
  window.dispatchEvent(new CustomEvent(MOTION_PREFERENCE_CHANGE_EVENT));
}

/** 지금 움직임 줄이기 모드인지 */
export function isMotionReduced(): boolean {
  return document.documentElement.classList.contains(MOTION_REDUCED_CLASS);
}

/** 사용자가 직접 고른 설정을 적용하고 저장합니다. */
export function setMotionReduced(isReduced: boolean): void {
  writeStoredPreference(isReduced ? "reduced" : "full");
  applyMotionReduced(isReduced);
}

/** 설정이 바뀔 때마다 실행할 함수를 등록합니다. */
export function onMotionPreferenceChange(listener: () => void): void {
  window.addEventListener(MOTION_PREFERENCE_CHANGE_EVENT, listener);
}

let isSystemPreferenceWatched = false;

/** 사용자가 직접 고른 적이 없으면, 방문 중에 바뀐 운영체제 설정도 따라갑니다. */
export function watchSystemMotionPreference(): void {
  if (isSystemPreferenceWatched) return;
  isSystemPreferenceWatched = true;

  const systemQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  systemQuery.addEventListener("change", () => {
    if (readStoredPreference() === null) applyMotionReduced(systemQuery.matches);
  });
}
