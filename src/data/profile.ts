/**
 * 홈페이지에 표시되는 개인 정보는 이 파일만 수정
 */

export interface ContactLink {
  /** 화면에 표시될 이름 (예: "GitHub") */
  label: string;
  /** 연결 주소 (메일은 "mailto:주소" 형식) */
  url: string;
}

export interface Profile {
  /** 헤더와 브라우저 탭에 표시되는 사이트 이름 */
  siteName: string;
  /**
   * 첫 화면 애너그램.
   * titleLines 가 화면에 크게 보이고, 스크롤하면 글자들이 resolvedWord 로 재배열되며 헤더로 올라갑니다.
   * 두 값은 문장부호·공백을 뺀 글자 구성이 같아야 합니다. (다르면 빌드 오류로 알려 줍니다)
   * titleLines 의 짝수 번째 줄(2, 4, ...)은 기울임꼴 강조색으로 표시됩니다.
   */
  heroAnagram: {
    titleLines: string[];
    resolvedWord: string;
  };
  /** 이름 */
  name: string;
  /** 한 줄 소개 (직함, 관심 분야 등) */
  headline: string;
  /** 자기소개 문단. 배열의 항목 하나가 문단 하나가 됩니다. */
  introductionParagraphs: string[];
  /** 연락처·SNS 링크 */
  contactLinks: ContactLink[];
}

export const profile: Profile = {
  siteName: "ohmyonion",
  heroAnagram: {
    titleLines: ["oh,", "my", "onion."],
    resolvedWord: "yoonminho",
  },
  name: "윤민호",
  headline: "minho@ohmyonion.com",
  introductionParagraphs: [
    "여러 개발과 IT 분야에 관심이 있어 이와 관련해 소규모 프로젝트를 만들어보고 있습니다.",
    "이 페이지는 앞으로 만들 프로젝트들을 모아 두는 곳이기도 합니다.",
  ],
  contactLinks: [
    { label: "GitHub", url: "https://github.com/yy543708" },
    { label: "Email", url: "mailto:minho@ohmyonion.com" },
  ],
};
