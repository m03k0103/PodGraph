export interface SisterTool {
  id: string;
  name: string;
  description: string;
  /** 独自ドメイン取得後に公開URLを設定する（未設定時はツールチップ付きの非リンク表記）。 */
  url?: string;
}

export const CREATOR_PROFILE = {
  handle: 'm03k0103',
  url: 'https://github.com/m03k0103',
} as const;

export const SISTER_TOOLS: readonly SisterTool[] = [
  {
    id: 'giin',
    name: 'Giin',
    description: '国会議員 属性データ可視化ダッシュボード',
  },
  {
    id: 'pmhub',
    name: 'PMHub',
    description: '政策会議ウォッチ',
  },
  {
    id: 'world-blocs',
    name: 'World Blocs',
    description: '国際枠組み・条約・同盟の可視化比較プラットフォーム',
  },
];
