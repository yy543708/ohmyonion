/**
 * 스크롤 진행도 계산과 보간 도우미 함수
 * 첫 화면 애너그램과 양파 배경이 같은 기준으로 움직이도록 공유합니다.
 */

/** 첫 화면 높이의 이 비율만큼 스크롤하면 애너그램이 완성됩니다. */
const HERO_COMPLETION_RATIO = 0.7;

export function clamp(value: number, minimum = 0, maximum = 1): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function lerp(startValue: number, endValue: number, progress: number): number {
  return startValue + (endValue - startValue) * progress;
}

export function easeInOutCubic(progress: number): number {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
}

export function easeInCubic(progress: number): number {
  return progress ** 3;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 첫 화면에서 스크롤한 정도: 0(맨 위) ~ 1(애너그램 완성) */
export function getHeroScrollProgress(heroElement: HTMLElement): number {
  const completionDistance = heroElement.offsetHeight * HERO_COMPLETION_RATIO;
  if (completionDistance <= 0) return 1;
  return clamp((window.scrollY - heroElement.offsetTop) / completionDistance);
}
