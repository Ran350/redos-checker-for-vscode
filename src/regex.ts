import { checkSync } from "recheck/lib/browser";

export type RegexInput = { source: string; flags: string };

const VALID_FLAGS = /^[dgimsuvy]*$/;

/**
 * 選択文字列を source と flags に分解する。
 * `/pattern/flags` 形式ならリテラルとして扱い、それ以外は全体をパターンとみなす。
 */
export const parseRegex = (text: string): RegexInput => {
  const raw = { source: text, flags: "" };
  const literal = text.trim();
  const end = literal.lastIndexOf("/");
  if (!literal.startsWith("/") || end <= 1) {
    return raw;
  }

  const flags = literal.slice(end + 1);
  const isValidFlags =
    VALID_FLAGS.test(flags) && new Set(flags).size === flags.length;
  return isValidFlags ? { source: literal.slice(1, end), flags } : raw;
};

export const checkRegex = (text: string) => {
  const { source, flags } = parseRegex(text);
  // d はマッチ位置を返すだけで計算量に影響せず、recheck が未対応のため除く
  return checkSync(source, flags.replace("d", ""));
};
