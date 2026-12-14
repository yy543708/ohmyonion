/**
 * 첫 화면 애너그램 스크롤 효과
 * 스크롤에 맞춰 큰 문구의 글자들이 날아올라, 헤더의 작은 최종 단어 자리로 재배열됩니다.
 *
 * 연결 방식 (data 속성):
 *   [data-hero]                 스크롤 구간 전체
 *   [data-hero-stage]           첫 화면 문구가 놓인 무대 (스크롤과 함께 위로 올라감)
 *   [data-hero-timeline]        애너그램이 완성되기까지의 스크롤 구간을 나타내는 보이지 않는 막대
 *   [data-anagram-source="n"]   첫 화면 문구 속 n번 글자의 자리 (보이지 않음)
 *   [data-anagram-target="n"]   헤더 단어 속 n번 글자의 자리 (보이지 않음)
 *   [data-anagram-flying="n"]   실제로 움직이며 보이는 n번 글자
 *
 * 움직이는 방식:
 *   스크롤 연동 애니메이션(ViewTimeline)을 지원하는 브라우저에서는, 글자의 이동 경로를 미리 키프레임으로 만들어
 *   브라우저가 스크롤과 같은 박자로 직접 움직이게 합니다. 자바스크립트가 스크롤을 뒤따라가지 않으므로
 *   모바일에서도 글자가 끊기지 않습니다.
 *   지원하지 않는 브라우저에서는 스크롤할 때마다 자바스크립트가 위치를 계산합니다.
 *   두 방식은 같은 계산(getLetterTransform)을 씁니다.
 */
import { HERO_COMPLETION_RATIO, clamp, easeInOutCubic, getHeroScrollProgress, lerp } from "./scrollProgress";

/** 글자들이 순서대로 출발하도록 벌리는 시간 차이 (전체 진행도 대비) */
const LETTER_STAGGER_SPREAD = 0.3;
/** 이동 중 글자가 그리는 곡선의 높이 (첫 화면 높이 대비) */
const FLIGHT_ARC_HEIGHT_RATIO = 0.12;
/** 이동 중 글자가 기울어지는 최대 각도 */
const FLIGHT_MAX_ROTATION_DEGREES = 14;
/** 스크롤 연동 애니메이션에서 이동 경로를 나누는 구간 수 (많을수록 곡선이 정확함) */
const FLIGHT_KEYFRAME_STEPS = 60;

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

type ViewTimelineConstructor = new (options: { subject: Element; axis?: "block" | "inline" }) => AnimationTimeline;

/** 스크롤 연동 애니메이션을 지원하면 ViewTimeline 생성자를, 아니면 null 을 돌려줍니다. */
function getViewTimelineConstructor(): ViewTimelineConstructor | null {
  const ViewTimelineClass = (window as unknown as { ViewTimeline?: ViewTimelineConstructor }).ViewTimeline;
  return typeof ViewTimelineClass === "function" ? ViewTimelineClass : null;
}

/**
 * 진행도(0~1)에서 글자 하나의 화면 위치를 계산합니다.
 * stageLeft, stageTop 은 그 순간 무대의 화면 기준 위치입니다.
 */
function getLetterTransform(
  flightPath: LetterFlightPath,
  heroProgress: number,
  stageLeft: number,
  stageTop: number,
  arcHeight: number,
): string {
  const letterProgress = clamp((heroProgress - flightPath.departureDelay) / (1 - LETTER_STAGGER_SPREAD));
  const easedProgress = easeInOutCubic(letterProgress);
  const midFlightAmount = Math.sin(easedProgress * Math.PI);

  const positionX = lerp(stageLeft + flightPath.startOffsetX, flightPath.endX, easedProgress);
  const positionY =
    lerp(stageTop + flightPath.startOffsetY, flightPath.endY, easedProgress) -
    midFlightAmount * arcHeight * flightPath.swayDirection;
  const scale = lerp(1, flightPath.endHeight / flightPath.startHeight, easedProgress);
  const rotation = midFlightAmount * FLIGHT_MAX_ROTATION_DEGREES * flightPath.swayDirection;

  return (
    `translate3d(${positionX.toFixed(2)}px, ${positionY.toFixed(2)}px, 0) ` +
    `rotate(${rotation.toFixed(3)}deg) scale(${scale.toFixed(4)})`
  );
}

export function startHeroAnagram(): void {
  const heroElement = document.querySelector<HTMLElement>("[data-hero]");
  const stageElement = heroElement?.querySelector<HTMLElement>("[data-hero-stage]");
  if (!heroElement || !stageElement) return;

  const timelineElement = heroElement.querySelector<HTMLElement>("[data-hero-timeline]");
  const sourceElements = Array.from(document.querySelectorAll<HTMLElement>("[data-anagram-source]"));
  const targetElements = Array.from(document.querySelectorAll<HTMLElement>("[data-anagram-target]"));
  const flyingElements = Array.from(document.querySelectorAll<HTMLElement>("[data-anagram-flying]"));
  const headerElement = document.querySelector<HTMLElement>("[data-site-header]");

  const ViewTimelineClass = timelineElement ? getViewTimelineConstructor() : null;
  const isScrollDriven = ViewTimelineClass !== null;

  let letterFlightPaths: LetterFlightPath[] = [];
  /** 첫 화면 높이 기준 곡선 높이. (모바일 주소창이 접혀도 변하지 않도록 창 높이 대신 씁니다) */
  let arcHeight = 0;
  let isFrameScheduled = false;
  /** 마지막으로 그린 진행도. 애너그램이 완성된 뒤 같은 상태를 다시 그리지 않는 데 씁니다. */
  let lastRenderedProgress = Number.NaN;
  let flightAnimations: Animation[] = [];
  /** 마지막으로 만든 키프레임의 기준값. 같으면 애니메이션을 다시 만들지 않습니다. */
  let flightAnimationSignature = "";

  function measureLetterFlightPaths(): void {
    const stageRect = stageElement!.getBoundingClientRect();
    const lastTargetPosition = Math.max(targetElements.length - 1, 1);
    arcHeight = heroElement!.offsetHeight * FLIGHT_ARC_HEIGHT_RATIO;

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

  /**
   * 스크롤 연동 애니메이션을 만듭니다.
   * [data-hero-timeline] 막대는 첫 화면 맨 위에서 시작해 애너그램이 완성되는 스크롤 거리만큼의 높이를 가집니다.
   * 이 막대가 화면 위쪽 끝을 빠져나가는 구간(exit 0% → 100%)이 곧 진행도 0 → 1 이 됩니다.
   * 이 구간은 화면 위쪽 끝만 기준으로 하므로, 모바일 주소창이 접혀 화면 높이가 바뀌어도 어긋나지 않습니다.
   */
  function buildFlightAnimations(): void {
    const completionDistance = heroElement!.offsetHeight * HERO_COMPLETION_RATIO;
    const stageRect = stageElement!.getBoundingClientRect();
    const stageDocumentTop = stageRect.top + window.scrollY;
    const heroDocumentTop = heroElement!.getBoundingClientRect().top + window.scrollY;

    const signature = JSON.stringify([
      completionDistance,
      stageRect.left,
      stageDocumentTop - heroDocumentTop,
      arcHeight,
      letterFlightPaths.map((flightPath) => [
        flightPath.startOffsetX,
        flightPath.startOffsetY,
        flightPath.startHeight,
        flightPath.endX,
        flightPath.endY,
        flightPath.endHeight,
      ]),
    ]);
    if (signature === flightAnimationSignature) return;
    flightAnimationSignature = signature;

    timelineElement!.style.height = `${completionDistance}px`;
    for (const flightAnimation of flightAnimations) flightAnimation.cancel();

    const timeline = new ViewTimelineClass!({ subject: timelineElement!, axis: "block" });

    flightAnimations = letterFlightPaths.map((flightPath) => {
      const keyframes: Keyframe[] = Array.from({ length: FLIGHT_KEYFRAME_STEPS + 1 }, (_, stepIndex) => {
        const heroProgress = stepIndex / FLIGHT_KEYFRAME_STEPS;
        // 이 진행도일 때의 스크롤 위치에서 무대가 화면에 놓이는 위치
        const scrollY = heroDocumentTop + heroProgress * completionDistance;
        const stageTop = stageDocumentTop - scrollY;
        return {
          offset: heroProgress,
          transform: getLetterTransform(flightPath, heroProgress, stageRect.left, stageTop, arcHeight),
        };
      });

      return flightPath.flyingElement.animate(keyframes, {
        timeline,
        rangeStart: "exit 0%",
        rangeEnd: "exit 100%",
        fill: "both",
        easing: "linear",
      } as KeyframeAnimationOptions);
    });
  }

  function renderFrame(): void {
    isFrameScheduled = false;

    // 위치를 먼저 모두 읽고 나서 스타일을 씁니다. (쓰고 바로 읽으면 브라우저가 레이아웃을 즉시 다시 계산합니다)
    const heroProgress = getHeroScrollProgress(heroElement!);
    // 애너그램이 완성된 뒤에는 글자가 헤더에 머무르므로 다시 그릴 필요가 없습니다.
    if (heroProgress >= 1 && lastRenderedProgress >= 1) return;
    lastRenderedProgress = heroProgress;

    const stageRect = isScrollDriven ? null : stageElement!.getBoundingClientRect();

    // 문구·구분선이 서서히 사라지고 나타나는 효과는 투명도만 바뀌므로 자바스크립트로 충분합니다.
    const progressValue = heroProgress.toFixed(4);
    heroElement!.style.setProperty("--hero-progress", progressValue);
    headerElement?.style.setProperty("--anagram-progress", progressValue);

    // 스크롤 연동 애니메이션이 글자를 움직이는 경우에는 여기서 할 일이 없습니다.
    if (!stageRect) return;

    for (const flightPath of letterFlightPaths) {
      flightPath.flyingElement.style.transform = getLetterTransform(
        flightPath,
        heroProgress,
        stageRect.left,
        stageRect.top,
        arcHeight,
      );
    }
  }

  function scheduleFrame(): void {
    if (isFrameScheduled) return;
    isFrameScheduled = true;
    requestAnimationFrame(renderFrame);
  }

  function remeasureAndRender(): void {
    measureLetterFlightPaths();
    if (isScrollDriven) buildFlightAnimations();
    lastRenderedProgress = Number.NaN;
    scheduleFrame();
  }

  measureLetterFlightPaths();
  if (isScrollDriven) buildFlightAnimations();
  renderFrame();
  document.documentElement.classList.add("is-anagram-ready");

  // 웹 글꼴이 늦게 적용되면 글자 크기가 바뀌므로 다시 측정합니다.
  document.fonts.ready.then(remeasureAndRender);
  window.addEventListener("resize", remeasureAndRender);
  window.addEventListener("scroll", scheduleFrame, { passive: true });
}
