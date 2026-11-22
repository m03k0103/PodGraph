import type { Podcaster } from '../types/schema';

/**
 * クロール時のゲスト候補判定（純粋関数）。
 * scripts/crawl.ts から利用し、判定基準をここに一元化する。
 */

export type MatchConfidence = 'high' | 'medium' | 'low';

export interface MatchRules {
  /** どの人物の検索語としても使わない語（番組名・一般名詞など） */
  skipTerms?: string[];
  /** 文字数に関係なく「短い語」扱いにする曖昧な愛称（カルロス、サンキュー等） */
  weakTerms?: string[];
  /** 人物ごとに検索語から外す語（personId → 語） */
  exclude?: Record<string, string[]>;
}

export interface PersonMatch {
  personId: string;
  term: string;
  confidence: MatchConfidence;
  /** 根拠となった本文の抜粋 */
  evidence: string;
}

export interface MatchInput {
  title: string;
  description?: string;
}

/** ゲスト出演を示唆する語 */
export const GUEST_CUE_PATTERN =
  /ゲスト|guest|をお?迎え|お招き|招いて|迎えして|feat\.?|ft\.|出演|登場|対談|コラボ|お越し|来てくれ|来ていただ|呼んで|お呼び/i;

/** 強い検索語とみなす最小文字数（空白除去・NFKC 後） */
const STRONG_TERM_MIN_LENGTH = 4;

export function normalizeTerm(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[\s\u3000]+/g, '');
}

function escapeRegExp(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 文字間の空白揺れを許容し、英数字のみの語は単語境界を要求する正規表現 */
export function buildTermPattern(term: string): RegExp {
  const chars = [...normalizeTerm(term)];
  const body = chars.map(escapeRegExp).join('[\\s\\u3000]*');
  const isAsciiWord = /^[a-z0-9]+$/.test(chars.join(''));
  return isAsciiWord ? new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, 'i') : new RegExp(body, 'i');
}

interface Term {
  personId: string;
  term: string;
  pattern: RegExp;
  strong: boolean;
}

export function buildTermIndex(people: Podcaster[], rules: MatchRules = {}): Term[] {
  const skip = new Set((rules.skipTerms ?? []).map(normalizeTerm));
  const weak = new Set((rules.weakTerms ?? []).map(normalizeTerm));
  const terms: Term[] = [];
  for (const person of people) {
    const excluded = new Set((rules.exclude?.[person.id] ?? []).map(normalizeTerm));
    const seen = new Set<string>();
    for (const raw of [person.name, ...(person.aliases ?? [])]) {
      const key = normalizeTerm(raw);
      if (key.length < 2 || seen.has(key) || skip.has(key) || excluded.has(key)) continue;
      seen.add(key);
      terms.push({
        personId: person.id,
        term: raw,
        pattern: buildTermPattern(raw),
        strong: !weak.has(key) && (key.length >= STRONG_TERM_MIN_LENGTH || /\s/.test(raw.trim())),
      });
    }
  }
  return terms;
}

function snippet(text: string, index: number, length: number, radius = 40): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + length + radius);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ')}${end < text.length ? '…' : ''}`;
}

const RANK: Record<MatchConfidence, number> = { high: 3, medium: 2, low: 1 };

/** 同一箇所（±35文字以内）にゲスト示唆語が近接しているか */
function hasNearbyCue(text: string, index: number, length: number, windowRadius = 35): boolean {
  const start = Math.max(0, index - windowRadius);
  const end = Math.min(text.length, index + length + windowRadius);
  return GUEST_CUE_PATTERN.test(text.slice(start, end));
}

/**
 * 確度の基準
 * - high  : 強い語（4文字以上 or 姓名）がタイトルにある / 説明文にあり、その一致箇所の近傍（±35文字以内）にゲスト示唆語がある
 * - medium: 強い語が説明文にある（近傍にゲスト示唆語なし） / 短い語がタイトルにあり、ゲスト示唆語も伴う
 * - low   : 短い語だけの一致（既定では候補から除外）
 */
export function matchPeople(input: MatchInput, index: Term[], excludePersonIds: Iterable<string> = []): PersonMatch[] {
  const excluded = new Set(excludePersonIds);
  const title = input.title.normalize('NFKC');
  const description = (input.description ?? '').normalize('NFKC');
  const titleHasCue = GUEST_CUE_PATTERN.test(title);
  const best = new Map<string, PersonMatch>();

  for (const t of index) {
    if (excluded.has(t.personId)) continue;
    const inTitle = t.pattern.exec(title);
    const inDesc = inTitle ? null : t.pattern.exec(description);
    if (!inTitle && !inDesc) continue;

    let confidence: MatchConfidence;
    if (t.strong) {
      const nearCue = inTitle ? true : hasNearbyCue(description, inDesc!.index, inDesc![0].length);
      confidence = inTitle || nearCue ? 'high' : 'medium';
    } else {
      confidence = inTitle && titleHasCue ? 'medium' : 'low';
    }

    const source = inTitle ? title : description;
    const hit = (inTitle ?? inDesc)!;
    const match: PersonMatch = {
      personId: t.personId,
      term: t.term,
      confidence,
      evidence: snippet(source, hit.index, hit[0].length),
    };
    const prev = best.get(t.personId);
    if (!prev || RANK[confidence] > RANK[prev.confidence]) best.set(t.personId, match);
  }
  return [...best.values()];
}

export function overallConfidence(matches: PersonMatch[]): MatchConfidence | null {
  if (matches.length === 0) return null;
  return matches.reduce<MatchConfidence>((acc, m) => (RANK[m.confidence] > RANK[acc] ? m.confidence : acc), 'low');
}
