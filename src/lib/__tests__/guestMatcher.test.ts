import { describe, expect, it } from 'vitest';
import type { Podcaster } from '../../types/schema';
import { buildTermIndex, matchPeople, overallConfidence } from '../guestMatcher';

const people: Podcaster[] = [
  { id: 'sakatani', name: '坂谷 充彦', aliases: ['坂谷充彦'] },
  { id: 'aya', name: 'あや' },
  { id: 'kon', name: 'KON' },
  { id: 'listen', name: 'LISTEN' },
];

describe('guestMatcher', () => {
  const index = buildTermIndex(people, { skipTerms: ['LISTEN'] });

  it('姓名がタイトルにあれば high、空白の揺れも吸収する', () => {
    const [m] = matchPeople({ title: '#12 ゲスト：坂谷充彦さん' }, index);
    expect(m).toMatchObject({ personId: 'sakatani', confidence: 'high' });
  });

  it('強い語が説明文のみでゲスト示唆語がなければ medium', () => {
    const [m] = matchPeople({ title: '雑談回', description: '先日 坂谷 充彦 さんの番組を聴きました' }, index);
    expect(m.confidence).toBe('medium');
    expect(m.evidence).toContain('坂谷 充彦');
  });

  it('短い語だけの一致は low、タイトル＋示唆語なら medium', () => {
    expect(matchPeople({ title: '雑談', description: 'あやしい話' }, index)[0].confidence).toBe('low');
    expect(matchPeople({ title: 'ゲストはあやさん' }, index)[0].confidence).toBe('medium');
  });

  it('英字の短い語は単語境界を要求する（KONAMI に KON は一致しない）', () => {
    expect(matchPeople({ title: 'KONAMIの話' }, index)).toEqual([]);
    expect(matchPeople({ title: 'ゲスト KON' }, index)[0].personId).toBe('kon');
  });

  it('skipTerms と除外ID（番組ホスト）は候補にしない', () => {
    expect(matchPeople({ title: 'LISTEN で配信開始' }, index)).toEqual([]);
    expect(matchPeople({ title: 'ゲスト：坂谷充彦' }, index, ['sakatani'])).toEqual([]);
  });

  it('overallConfidence は最も高い確度を返す', () => {
    const ms = matchPeople({ title: 'ゲスト 坂谷充彦', description: 'あやも参加' }, index);
    expect(overallConfidence(ms)).toBe('high');
    expect(overallConfidence([])).toBeNull();
  });
});
