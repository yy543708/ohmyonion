/**
 * 프로젝트 목록
 * 새 프로젝트를 연결하려면 아래 projects 배열에 항목 하나를 추가하세요.
 * 배열에 적은 순서대로 화면에 표시됩니다.
 */

export type ProjectStatus = "live" | "in-progress" | "archived";

export interface Project {
  /** 프로젝트 이름 */
  title: string;
  /** 한두 문장 설명 */
  description: string;
  /**
   * 연결 주소
   * - 외부 사이트: "https://..." (새 탭에서 열림)
   * - 이 홈페이지 안의 경로: "/projects/my-app" (같은 탭에서 열림)
   * - 아직 공개 전이면 생략
   */
  url?: string;
  /** 진행 상태 */
  status: ProjectStatus;
  /** 사용 기술·분류 태그 (선택) */
  tags?: string[];
}

/** 상태 값을 화면에 표시할 한글 이름 */
export const projectStatusLabels: Record<ProjectStatus, string> = {
  live: "운영 중",
  "in-progress": "준비 중",
  archived: "보관됨",
};

export const projects: Project[] = [
  // 아래는 예시입니다. 실제 프로젝트로 바꾸거나 지워 주세요.
  {
    title: "YSnote",
    description: "일일, 캘린더 메모 기능이 있는 웹사이트 입니다.",
    url: "https://note.yiyeseul.com",
    status: "live",
    tags: ["Web"],
  },
  {
    title: "GRAYBORE",
    description: "수동 장전을 가미한 던전형 2D 탑다운 웹게임 입니다.",
    url: "https://game.yiyeseul.com",
    status: "live",
    tags: ["Web", "Game", "PC-ONLY"],
  },
  {
    title: "goVLOG",
    description: "여러 사건들을 정리한 연혁 웹사이트 입니다.",
    url: "https://govlog.yiyeseul.com",
    status: "live",
    tags: ["Web"],
  },
  {
    title: "-",
    description: "여러 프로젝트를 준비중에 있습니다.",
    status: "in-progress",
  },
];
