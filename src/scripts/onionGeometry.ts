/**
 * 양파 단면 모양 계산
 * 겹겹의 고리를 부드러운 곡선(SVG path)으로 만듭니다. 서버(첫 렌더링)와 브라우저(애니메이션)가 함께 씁니다.
 */
import { easeInCubic } from "./scrollProgress";

export const ONION_LAYER_COUNT = 11;
export const ONION_VIEWBOX_HEIGHT = 840;
export const ONION_VIEWBOX = `-400 -420 800 ${ONION_VIEWBOX_HEIGHT}`;

const POINTS_PER_LAYER = 48;
/** 떠오르는 고리가 화면 위로 완전히 사라지도록 더하는 여유 거리 (viewBox 단위) */
const LIFT_EXIT_MARGIN = 80;
/** 떠오르는 동안 고리가 세로로 늘어나는 최대 비율 */
const LIFT_MAX_STRETCH = 0.35;

export interface OnionShapeOptions {
  /** 시간(초). 고리가 스스로 꿈틀거리는 데 쓰입니다. */
  elapsedSeconds: number;
  /** 고리가 일그러지는 정도 (0 = 완전한 타원) */
  wobbleAmount: number;
  /** 양파 전체의 회전 각도 (라디안) */
  rotationRadians: number;
  /** 고리별 떠오름 정도 (0 = 제자리, 1 = 화면 위로 완전히 사라짐). 생략하면 모두 0 */
  layerLiftProgresses?: number[];
  /** 화면 맨 위에서 양파 중심까지의 거리 (viewBox 단위) */
  distanceFromScreenTop?: number;
}

type Point = [number, number];

/** 각 고리의 기본 투명도: 안쪽 고리일수록 진하게 */
export function getOnionLayerOpacity(layerIndex: number): number {
  const layerRatio = (layerIndex + 1) / ONION_LAYER_COUNT;
  return 0.25 + (1 - layerRatio) * 0.6;
}

export function buildOnionLayerPaths(shapeOptions: OnionShapeOptions): string[] {
  const {
    elapsedSeconds,
    wobbleAmount,
    rotationRadians,
    layerLiftProgresses = [],
    distanceFromScreenTop = ONION_VIEWBOX_HEIGHT / 2,
  } = shapeOptions;

  const rotationCos = Math.cos(rotationRadians);
  const rotationSin = Math.sin(rotationRadians);

  return Array.from({ length: ONION_LAYER_COUNT }, (_, layerIndex) => {
    const layerRatio = (layerIndex + 1) / ONION_LAYER_COUNT;
    const liftProgress = layerLiftProgresses[layerIndex] ?? 0;

    // 떠오르는 동안 고리가 위아래로 늘어나며 더 크게 일렁입니다.
    const verticalStretch = 1 + Math.sin(liftProgress * Math.PI * 0.5) * LIFT_MAX_STRETCH;
    const radiusX = 40 + layerRatio * 250;
    const radiusY = (46 + layerRatio * 270) * verticalStretch;
    // 안쪽 고리일수록 아래로 내려가 실제 양파 단면처럼 보입니다.
    const centerY = (1 - layerRatio) * 40;
    const layerWobble = wobbleAmount * (0.35 + layerRatio * 0.65) + liftProgress * 0.08;

    // 고리의 아래쪽 끝까지 화면 위로 빠져나가는 데 필요한 거리
    const exitDistance = distanceFromScreenTop + centerY + radiusY * (1 + layerWobble) + LIFT_EXIT_MARGIN;
    const liftOffsetY = -exitDistance * easeInCubic(liftProgress);

    const layerPoints = Array.from({ length: POINTS_PER_LAYER }, (_, pointIndex): Point => {
      const angle = (pointIndex / POINTS_PER_LAYER) * Math.PI * 2;
      const deformation =
        layerWobble *
        (0.6 * Math.sin(3 * angle + elapsedSeconds * 0.7 + layerIndex * 0.45) +
          0.4 * Math.sin(5 * angle - elapsedSeconds * 0.5 + layerIndex * 0.9));
      const localX = radiusX * (1 + deformation) * Math.cos(angle);
      const localY = centerY + radiusY * (1 + deformation) * Math.sin(angle);

      return [
        localX * rotationCos - localY * rotationSin,
        localX * rotationSin + localY * rotationCos + liftOffsetY,
      ];
    });

    return buildSmoothClosedPath(layerPoints);
  });
}

/** 점들을 지나는 매끄러운 닫힌 곡선 (Catmull-Rom → 3차 베지어) */
function buildSmoothClosedPath(points: Point[]): string {
  const pointCount = points.length;
  const getPoint = (index: number): Point => points[(index + pointCount) % pointCount];
  const formatNumber = (value: number): string => value.toFixed(1);

  let pathData = `M${formatNumber(points[0][0])},${formatNumber(points[0][1])}`;

  for (let index = 0; index < pointCount; index++) {
    const [previousX, previousY] = getPoint(index - 1);
    const [currentX, currentY] = getPoint(index);
    const [nextX, nextY] = getPoint(index + 1);
    const [afterNextX, afterNextY] = getPoint(index + 2);

    const firstControlX = currentX + (nextX - previousX) / 6;
    const firstControlY = currentY + (nextY - previousY) / 6;
    const secondControlX = nextX - (afterNextX - currentX) / 6;
    const secondControlY = nextY - (afterNextY - currentY) / 6;

    pathData +=
      `C${formatNumber(firstControlX)},${formatNumber(firstControlY)} ` +
      `${formatNumber(secondControlX)},${formatNumber(secondControlY)} ` +
      `${formatNumber(nextX)},${formatNumber(nextY)}`;
  }

  return `${pathData}Z`;
}
