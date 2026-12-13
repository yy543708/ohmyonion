/**
 * 애너그램 배치 계산
 * 첫 화면 문구(titleLines)의 각 글자가 최종 단어(resolvedWord)의 몇 번째 자리로 이동할지 정합니다.
 */

/** 이동하는 글자로 취급할 문자 (영문·한글 등 모든 문자) */
const MOVABLE_CHARACTER_PATTERN = /\p{L}/u;

export interface AnagramSourceCharacter {
  character: string;
  /** 강조(기울임꼴·강조색)로 표시할지 여부 */
  isEmphasized: boolean;
  /** 이동하는 글자의 고유 번호. 문장부호·공백이면 null */
  movableIndex: number | null;
}

export interface AnagramTargetLetter {
  character: string;
  /** 이 자리로 이동해 오는 글자의 고유 번호 */
  movableIndex: number;
  isEmphasized: boolean;
}

export interface AnagramLayout {
  /** 첫 화면 문구를 줄 단위로 나눈 글자 목록 */
  sourceLines: AnagramSourceCharacter[][];
  /** 최종 단어의 글자 목록 (순서대로) */
  targetLetters: AnagramTargetLetter[];
}

export function buildAnagramLayout(titleLines: string[], resolvedWord: string): AnagramLayout {
  const movableCharacters: AnagramSourceCharacter[] = [];

  const sourceLines = titleLines.map((titleLine, lineIndex) => {
    const isEmphasized = lineIndex % 2 === 1;

    return Array.from(titleLine).map((character) => {
      const isMovable = MOVABLE_CHARACTER_PATTERN.test(character);
      const sourceCharacter: AnagramSourceCharacter = {
        character,
        isEmphasized,
        movableIndex: isMovable ? movableCharacters.length : null,
      };
      if (isMovable) movableCharacters.push(sourceCharacter);
      return sourceCharacter;
    });
  });

  const usedMovableIndexes = new Set<number>();

  const targetLetters = Array.from(resolvedWord).map((character) => {
    const matchingCharacter = movableCharacters.find(
      (movableCharacter) =>
        !usedMovableIndexes.has(movableCharacter.movableIndex!) &&
        movableCharacter.character.toLowerCase() === character.toLowerCase(),
    );

    if (!matchingCharacter) {
      throw new Error(
        `애너그램 오류: "${titleLines.join(" ")}" 에 "${resolvedWord}" 의 글자 "${character}" 가 부족합니다.`,
      );
    }

    usedMovableIndexes.add(matchingCharacter.movableIndex!);
    return {
      character,
      movableIndex: matchingCharacter.movableIndex!,
      isEmphasized: matchingCharacter.isEmphasized,
    };
  });

  if (usedMovableIndexes.size !== movableCharacters.length) {
    throw new Error(
      `애너그램 오류: "${titleLines.join(" ")}" 에 "${resolvedWord}" 에 없는 글자가 남습니다.`,
    );
  }

  return { sourceLines, targetLetters };
}

export interface EmphasisMarkedLetter {
  character: string;
  isEmphasized: boolean;
}

/**
 * 단어(예: 사이트 이름 "ohmyonion")를 첫 화면 문구와 같은 강조 규칙으로 나눕니다.
 * 첫 화면 문구의 글자만 이어 붙인 것과 단어가 같으면, 강조 줄("my")에 속한 글자를 강조로 표시합니다.
 * 다르면 모든 글자를 강조 없이 돌려줍니다.
 */
export function markEmphasizedLetters(word: string, sourceLines: AnagramSourceCharacter[][]): EmphasisMarkedLetter[] {
  const movableCharacters = sourceLines.flat().filter((sourceCharacter) => sourceCharacter.movableIndex !== null);
  const joinedMovableText = movableCharacters.map((sourceCharacter) => sourceCharacter.character).join("");
  const isSameLetters = joinedMovableText.toLowerCase() === word.toLowerCase();

  return Array.from(word).map((character, letterIndex) => ({
    character,
    isEmphasized: isSameLetters && movableCharacters[letterIndex].isEmphasized,
  }));
}
