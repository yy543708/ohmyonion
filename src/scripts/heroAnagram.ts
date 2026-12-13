/**
 * 첫 화면 애너그램 스크롤 효과
 * 스크롤에 맞춰 큰 문구의 글자들이 날아올라, 헤더의 작은 최종 단어 자리로 재배열됩니다.
 *
 * 연결 방식 (data 속성):
 *   [data-hero]                 스크롤 구간 전체
 *   [data-hero-stage]           첫 화면 문구가 놓인 무대 (스크롤과 함께 위로 올라감)
 *   [data-anagram-source="n"]   첫 화면 문구 속 n번 글자의 자리 (보이지 않음)
 *   [data-anagram-target="n"]   헤더 단어 속 n번 글자의 자리 (보이지 않음)
 *   [data-anagram-flying="n"]   실제로 움직이며 보이는 n번 글자
 */
import { clamp, easeInOutCubic, getHeroScrollProgress, lerp } from "./scrollProgress";

/** 글자들이 순서대로 출발하도록 벌리는 시간 차이 (전체 진행도 대비) */
const LETTER_STAGGER_SPREAD = 0.3;
/** 이동 중 글자가 그리는 곡선의 높이 (화면 높이 대비) */
const FLIGHT_ARC_HEIGHT_RATIO = 0.12;
/** 이동 중 글자가 기울어지는 최대 각도 */
const FLIGHT_MAX_ROTATION_DEGREES = 14;

interface LetterFlightPath {
  flyingElement: HTMLElement;
  /** 무대 왼쪽 위 기준 출발 위치 */
  startOffsetX: number;
  startOffsetY: number;
  startHeight: number;
  /** 화면 기준 도착 위치 (헤더는 화면에 고정이므로 변하지 않음) */
  endX: number;
  endY: number;
  endHeight: number;
  departureDelay: number;
  /** 곡선·기울기 방향 (글자마다 번갈아 달라 유기적으로 보이게 함) */
  swayDirection: number;
}

export function startHeroAnagram(): void {
  const heroElement = document.querySelector<HTMLElement>("[data-hero]");
  const stageElement = heroElement?.querySelector<HTMLElement>("[data-hero-stage]");
  if (!heroElement || !stageElement) return;

  const sourceElements = Array.from(document.querySelectorAll<HTMLElement>("[data-anagram-source]"));
  const targetElements = Array.from(document.querySelectorAll<HTMLElement>("[data-anagram-target]"));
  const flyingElements = Array.from(document.querySelectorAll<HTMLElement>("[data-anagram-flying]"));
  const headerElement = document.querySelector<HTMLElement>("[data-site-header]");

  let letterFlightPaths: LetterFlightPath[] = [];
  let isFrameScheduled = false;
  /** 마지막으로 그린 진행도. 애너그램이 완성된 뒤 같은 상태를 다시 그리지 않는 데 씁니다. */
  let lastRenderedProgress = Number.NaN;

  function measureLetterFlightPaths(): void {
    const stageRect = stageElement!.getBoundingClientRect();
    const lastTargetPosition = Math.max(targetElements.length - 1, 1);

    letterFlightPaths = flyingElements.flatMap((flyingElement) => {
      const movableIndex = flyingElement.dataset.anagramFlying;
      const sourceElement = sourceElements.find((element) => element.dataset.anagramSource === movableIndex);
      const targetPosition = targetElements.findIndex((element) => element.dataset.anagramTarget === movableIndex);
      if (!sourceElement || targetPosition === -1) return [];

      const sourceRect = sourceElement.getBoundingClientRect();
      const targetRect = targetElements[targetPosition].getBoundingClientRect();

      return {
        flyingElement,
        startOffsetX: sourceRect.left - stageRect.left,
        startOffsetY: sourceRect.top - stageRect.top,
        startHeight: sourceRect.height,
        endX: targetRect.left,
        endY: targetRect.top,
        endHeight: targetRect.height,
        departureDelay: (targetPosition / lastTargetPosition) * LETTER_STAGGER_SPREAD,
        swayDirection: Number(movableIndex) % 2 === 0 ? 1 : -0.7,
      };
    });
  }

  function renderFrame(): void {
    isFrameScheduled = false;

    // 위치를 먼저 모두 읽고 나서 스타일을 씁니다. (쓰고 바로 읽으면 브라우저가 레이아웃을 즉시 다시 계산합니다)
    const heroProgress = getHeroScrollProgress(heroElement!);
    // 애너그램이 완성된 뒤에는 글자가 헤더에 머무르므로 다시 그릴 필요가 없습니다.
    if (heroProgress >= 1 && lastRenderedProgress >= 1) return;
    lastRenderedProgress = heroProgress;

    const stageRect = stageElement!.getBoundingClientRect();
    const arcHeight = window.innerHeight * FLIGHT_ARC_HEIGHT_RATIO;

    const progressValue = heroProgress.toFixed(4);
    heroElement!.style.setProperty("--hero-progress", progressValue);
    headerElement?.style.setProperty("--anagram-progress", progressValue);

    for (const flightPath of letterFlightPaths) {
      const letterProgress = clamp(
        (heroProgress - flightPath.departureDelay) / (1 - LETTER_STAGGER_SPREAD),
      );
      const easedProgress = easeInOutCubic(letterProgress);
      const midFlightAmount = Math.sin(easedProgress * Math.PI);

      const positionX = lerp(stageRect.left + flightPath.startOffsetX, flightPath.endX, easedProgress);
      const positionY =
        lerp(stageRect.top + flightPath.startOffsetY, flightPath.endY, easedProgress) -
        midFlightAmount * arcHeight * flightPath.swayDirection;
      const scale = lerp(1, flightPath.endHeight / flightPath.startHeight, easedProgress);
      const rotation = midFlightAmount * FLIGHT_MAX_ROTATION_DEGREES * flightPath.swayDirection;

      flightPath.flyingElement.style.transform =
        `translate3d(${positionX}px, ${positionY}px, 0) rotate(${rotation}deg) scale(${scale})`;
    }
  }

  function scheduleFrame(): void {
    if (isFrameScheduled) return;
    isFrameScheduled = true;
    requestAnimationFrame(renderFrame);
  }

  function remeasureAndRender(): void {
    measureLetterFlightPaths();
    lastRenderedProgress = Number.NaN;
    scheduleFrame();
  }

  measureLetterFlightPaths();
  renderFrame();
  document.documentElement.classList.add("is-anagram-ready");

  // 웹 글꼴이 늦게 적용되면 글자 크기가 바뀌므로 다시 측정합니다.
  document.fonts.ready.then(remeasureAndRender);
  window.addEventListener("resize", remeasureAndRender);
  window.addEventListener("scroll", scheduleFrame, { passive: true });
}
