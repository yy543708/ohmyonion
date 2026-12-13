/**
 * 양파 배경 움직임
 * - 평소에는 제자리에서 천천히 돌며 고리가 꿈틀거립니다.
 * - 스크롤로 애너그램이 만들어지는 동안, 가장 바깥 고리부터 하나씩 화면 위로 떠올라 사라집니다.
 * - 스크롤 속도가 빠를수록 고리가 더 크게 일렁입니다.
 *
 * 성능을 위해
 * - 고리 모양은 화면 주사율과 관계없이 초당 최대 MAX_SHAPE_UPDATES_PER_SECOND 번만 다시 계산합니다.
 * - 첫 화면을 지나 양파가 모두 사라지면 반복을 멈추고, 다시 위로 스크롤하면 이어서 움직입니다.
 * - 움직임 줄이기 모드에서는 스스로 움직이지 않고, 스크롤로 모양이 바뀔 때만 다시 그립니다.
 *   모드를 켜고 끄면 그 자리에서 멈추거나 이어서 움직입니다. (튀지 않도록 움직인 시간만 따로 셉니다)
 */
import {
  ONION_LAYER_COUNT,
  ONION_VIEWBOX_HEIGHT,
  buildOnionLayerPaths,
  getOnionLayerOpacity,
} from "./onionGeometry";
import { isMotionReduced, onMotionPreferenceChange, watchSystemMotionPreference } from "./motionPreference";
import { clamp, getHeroScrollProgress, lerp } from "./scrollProgress";

/** 고리들이 순서대로 떠나도록 벌리는 시간 차이 (애너그램 진행도 대비) */
const LAYER_LIFT_STAGGER = 0.55;
/** 회전 속도 (도/초) */
const ROTATION_DEGREES_PER_SECOND = 9;
/** 떠오르는 동안 고리가 옅어지는 정도 */
const LIFT_FADE_AMOUNT = 0.6;
/** 고리 모양을 다시 계산하는 최대 횟수 (초당). 고주사율 화면에서 같은 모양을 여러 번 그리지 않게 합니다. */
const MAX_SHAPE_UPDATES_PER_SECOND = 60;
const MIN_SHAPE_UPDATE_INTERVAL_MS = 1000 / MAX_SHAPE_UPDATES_PER_SECOND;
/** 프레임 시간 오차로 갱신을 한 번 건너뛰지 않도록 두는 여유 (ms) */
const FRAME_TIMING_TOLERANCE_MS = 2;
/** 반복이 멈춰 있던 시간(탭 전환, 첫 화면을 지난 뒤 등)이 한꺼번에 움직임으로 반영되지 않게 하는 한도 (ms) */
const MAX_MOTION_STEP_MS = 100;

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
  /** 스스로 움직인 누적 시간(초). 움직임 줄이기 모드에서는 멈춥니다. */
  let motionSeconds = 0;
  let lastMotionTickTime: number | null = null;

  let distanceFromScreenTop = ONION_VIEWBOX_HEIGHT / 2;
  let previousScrollY = window.scrollY;
  let smoothedScrollVelocity = 0;
  let isLoopRunning = false;
  let lastShapeUpdateTime = -Infinity;
  /** 움직임 줄이기 모드에서 마지막으로 그린 진행도 (같으면 다시 그리지 않음) */
  let lastRenderedHeroProgress = Number.NaN;

  function measureOnionPlacement(): void {
    const onionRect = onionElement!.getBoundingClientRect();
    const viewBoxUnitsPerPixel = ONION_VIEWBOX_HEIGHT / onionRect.height;
    distanceFromScreenTop = (onionRect.top + onionRect.height / 2) * viewBoxUnitsPerPixel;
  }

  function renderShape(now: number, heroProgress: number, isReduced: boolean): void {
    if (isReduced) {
      lastMotionTickTime = null;
    } else {
      if (lastMotionTickTime !== null) motionSeconds += Math.min(now - lastMotionTickTime, MAX_MOTION_STEP_MS) / 1000;
      lastMotionTickTime = now;
    }
    const elapsedSeconds = motionSeconds;

    // 마지막으로 그린 뒤의 스크롤 이동량으로 속도를 구하므로, 화면 주사율이 달라도 같은 느낌으로 일렁입니다.
    const scrollDelta = window.scrollY - previousScrollY;
    previousScrollY = window.scrollY;
    smoothedScrollVelocity = isReduced ? 0 : lerp(smoothedScrollVelocity, scrollDelta, 0.1);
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
    glowElement!.style.transform = `translateY(${(-heroProgress * 60).toFixed(2)}%)`;

    lastShapeUpdateTime = now;
    lastRenderedHeroProgress = heroProgress;
  }

  function renderFrame(now: number): void {
    const heroProgress = getHeroScrollProgress(heroElement!);
    const isFullyGone = heroProgress >= 1;
    const isReduced = isMotionReduced();
    onionElement!.style.visibility = isFullyGone ? "hidden" : "visible";

    // 양파가 모두 사라졌거나, 움직임 줄이기 모드라면 반복을 멈추고 스크롤을 기다립니다.
    if (isFullyGone || isReduced) {
      if (!isFullyGone && heroProgress !== lastRenderedHeroProgress) renderShape(now, heroProgress, isReduced);
      isLoopRunning = false;
      lastMotionTickTime = null;
      return;
    }

    requestAnimationFrame(renderFrame);
    if (now - lastShapeUpdateTime < MIN_SHAPE_UPDATE_INTERVAL_MS - FRAME_TIMING_TOLERANCE_MS) return;
    renderShape(now, heroProgress, isReduced);
  }

  function startLoop(): void {
    if (isLoopRunning) return;
    isLoopRunning = true;
    // 멈춰 있던 동안의 스크롤 이동량이 한꺼번에 속도로 잡히지 않게 기준 위치를 새로 잡습니다.
    previousScrollY = window.scrollY;
    requestAnimationFrame(renderFrame);
  }

  /** 모양을 한 번 새로 그리게 하고, 필요하면 반복을 다시 시작합니다. */
  function redrawAndResume(): void {
    lastRenderedHeroProgress = Number.NaN;
    startLoop();
  }

  function handleResize(): void {
    measureOnionPlacement();
    redrawAndResume();
  }

  measureOnionPlacement();
  watchSystemMotionPreference();
  onMotionPreferenceChange(redrawAndResume);
  window.addEventListener("resize", handleResize);
  window.addEventListener("scroll", startLoop, { passive: true });
  startLoop();
}
