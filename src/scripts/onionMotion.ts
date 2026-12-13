/**
 * 양파 배경 움직임
 * - 평소에는 제자리에서 천천히 돌며 고리가 꿈틀거립니다.
 * - 스크롤로 애너그램이 만들어지는 동안, 가장 바깥 고리부터 하나씩 화면 위로 떠올라 사라집니다.
 * - 스크롤 속도가 빠를수록 고리가 더 크게 일렁입니다.
 */
import {
  ONION_LAYER_COUNT,
  ONION_VIEWBOX_HEIGHT,
  buildOnionLayerPaths,
  getOnionLayerOpacity,
} from "./onionGeometry";
import { clamp, getHeroScrollProgress, lerp, prefersReducedMotion } from "./scrollProgress";

/** 고리들이 순서대로 떠나도록 벌리는 시간 차이 (애너그램 진행도 대비) */
const LAYER_LIFT_STAGGER = 0.55;
/** 회전 속도 (도/초) */
const ROTATION_DEGREES_PER_SECOND = 9;
/** 떠오르는 동안 고리가 옅어지는 정도 */
const LIFT_FADE_AMOUNT = 0.6;

/** 바깥 고리(번호가 큰 고리)부터 떠오르도록 고리별 진행도를 계산합니다. */
function getLayerLiftProgresses(heroProgress: number): number[] {
  return Array.from({ length: ONION_LAYER_COUNT }, (_, layerIndex) => {
    const distanceFromOutside = (ONION_LAYER_COUNT - 1 - layerIndex) / (ONION_LAYER_COUNT - 1);
    const departureDelay = distanceFromOutside * LAYER_LIFT_STAGGER;
    return clamp((heroProgress - departureDelay) / (1 - LAYER_LIFT_STAGGER));
  });
}

export function startOnionMotion(): void {
  const onionElement = document.querySelector<HTMLElement>("[data-onion]");
  const glowElement = onionElement?.querySelector<HTMLElement>("[data-onion-glow]");
  const heroElement = document.querySelector<HTMLElement>("[data-hero]");
  if (!onionElement || !glowElement || !heroElement) return;

  const layerPathElements = Array.from(onionElement.querySelectorAll<SVGPathElement>("[data-onion-layer]"));
  const isMotionReduced = prefersReducedMotion();
  const startTime = performance.now();

  let distanceFromScreenTop = ONION_VIEWBOX_HEIGHT / 2;
  let previousScrollY = window.scrollY;
  let smoothedScrollVelocity = 0;

  function measureOnionPlacement(): void {
    const onionRect = onionElement!.getBoundingClientRect();
    const viewBoxUnitsPerPixel = ONION_VIEWBOX_HEIGHT / onionRect.height;
    distanceFromScreenTop = (onionRect.top + onionRect.height / 2) * viewBoxUnitsPerPixel;
  }

  function renderFrame(now: number): void {
    requestAnimationFrame(renderFrame);

    const heroProgress = getHeroScrollProgress(heroElement!);
    const isFullyGone = heroProgress >= 1;
    onionElement!.style.visibility = isFullyGone ? "hidden" : "visible";
    if (isFullyGone) return;

    const elapsedSeconds = isMotionReduced ? 0 : (now - startTime) / 1000;

    const scrollDelta = window.scrollY - previousScrollY;
    previousScrollY = window.scrollY;
    smoothedScrollVelocity = lerp(smoothedScrollVelocity, isMotionReduced ? 0 : scrollDelta, 0.1);
    const wobbleAmount = 0.018 + clamp(Math.abs(smoothedScrollVelocity) * 0.0015, 0, 0.08);

    const layerLiftProgresses = getLayerLiftProgresses(heroProgress);
    const layerPaths = buildOnionLayerPaths({
      elapsedSeconds,
      wobbleAmount,
      rotationRadians: (elapsedSeconds * ROTATION_DEGREES_PER_SECOND * Math.PI) / 180,
      layerLiftProgresses,
      distanceFromScreenTop,
    });

    layerPathElements.forEach((layerPathElement, layerIndex) => {
      const layerOpacity =
        getOnionLayerOpacity(layerIndex) * (1 - layerLiftProgresses[layerIndex] * LIFT_FADE_AMOUNT);
      layerPathElement.setAttribute("d", layerPaths[layerIndex]);
      layerPathElement.setAttribute("opacity", layerOpacity.toFixed(3));
    });

    // 빛 번짐도 고리를 따라 위로 옅어지며 사라집니다.
    glowElement!.style.opacity = (1 - heroProgress).toFixed(3);
    glowElement!.style.transform = `translateY(${-heroProgress * 60}%)`;
  }

  measureOnionPlacement();
  window.addEventListener("resize", measureOnionPlacement);
  requestAnimationFrame(renderFrame);
}
