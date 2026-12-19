# PodGraph — Drops & Progress

## 1. Tracks ロードマップ

| Track | 名称 | 状態 | 概要 |
| :--- | :--- | :--- | :--- |
| Track A | コア相関図・データ拡充 | 完了 | 人物/番組モード切替、力学グラフ、検索、詳細ポップアップ、ポッドキャスター/番組/共演エピソードデータの拡充・リファクタリング |
| Track B | Design.md 準拠 & Orchestration 連携 | 完了 | デフォルト Light テーマ化、標準 CSS トークン、Canvas 描画連動、Escape 閉鎖、`tabular-nums`、ポート 8010/8060 登録、Design Quality Gate テスト追加 |
| Track C | セキュリティ強化・ZAP DAST 対応 | 完了 | ハードニング静的配信サーバー (`scripts/serve_dist.py`)・ビルド時 `<meta>` CSP 注入（`style-src 'self'`）・各種セキュリティヘッダー付与・テスト追加 |
| Track D | 全番組クロール・外部リンク拡充・省トークンクロール CLI 基盤・管理ダッシュボード | 完了 | 全176番組のクロール完了（214人物 / 176番組 / 617共演回・仮置きホスト0件）、番組公式X・Podyリンク対応、検索候補 z-index・ノードドラッグ固定解除、Spotify API 非依存の共通クロール CLI (`npm run crawl`)・近傍判定マッチャー・データ整合性ガード・スキル化、管理ダッシュボード (`?admin` / `#admin`) 追加 |
| Track E | コンプライアンス & OSSライセンス監査対応 | 未着手 | 2026-12-19 監査で検出したライセンス表記・サードパーティ帰属表示・外部アセット/スクレイピング規約確認・プライバシー/削除窓口整備・`.gitignore`/ローカルパス整理（高3 / 中6 / 低3） |
| Track F | リファクタリング・パフォーマンス最適化 | 完了 | 優先度：高（バンドル分割・AdminDashboard分割・JST/UTC日時統一）、中（Appフック抽出・GraphCanvas隣接マップ化・crawl CLI分割＆旧スクリプト整理）、低（_ogpIndex運用整理） |

## 2. Track 詳細

### Track A: コア相関図・データ拡充
- `react-force-graph-2d` による人物・番組 2 モードの相関図描画とポインター判定 (`hitTest.ts`, `graphRenderer.ts`)
- `DetailPopup` のコンポーネント分割 (`src/components/detail/*`)
- 名寄せ・番組/エピソードデータ拡充 (`src/data/*.json`)

### Track B: Design.md 準拠 & Orchestration 連携
- `src/index.css` への標準 Slate & Blue カラートークン定義（`:root, [data-theme="light"]` / `[data-theme="dark"]`）
- `HeaderBar` への Light/Dark テーマ切替トグル追加（`podgraph_theme` で永続化）および `GraphCanvas` / `graphRenderer` のテーマ連動
- `DetailPopup` / 検索候補の `Escape` キー閉鎖、`tabular-nums` 適用、リンク順固定（Spotify → Pocket Casts）
- `D:\dev\Orchestration` ポート登録 (`8010` / `8060`) および `start.bat` / `stop.bat` / `AGENTS.md` / `Drops.md` 整備
- Design Quality Gate テスト追加 (`src/lib/__tests__/designCompliance.test.ts`)

### Track C: セキュリティ強化・ZAP DAST 対応（完了）
OWASP ZAP DAST 初回ベースラインスキャン（2026-11-18, Run ID `44312816864`: `PASS / High 0`）で検出された Medium (2) / Low (6) のアラートに対し、以下を実装：
- **単一ポリシー定義 (`scripts/security-headers.json`)**: `Content-Security-Policy`（`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https:; ...`）、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy`、`Permissions-Policy`、`Cross-Origin-Opener-Policy: same-origin`、`Cross-Origin-Embedder-Policy: credentialless`、`Cross-Origin-Resource-Policy: same-origin`、`Cache-Control` を一元管理
- **ビルド時 `<meta>` CSP 注入 & CSS 外出し (`vite.config.ts` / `src/index.css`)**: `react-force-graph-2d` / `float-tooltip` の CSS を `src/index.css` へ外出しし、本番ビルド時 (`apply: 'build'`) のみ `styleInject` 除去および `<meta http-equiv="Content-Security-Policy">` 注入を行うことで `'unsafe-inline'`・ハッシュ不要の `style-src 'self'` を実現（GitHub Pages 対応・Vite HMR 非干渉）
- **ハードニング静的配信サーバー (`scripts/serve_dist.py`)**: `start.bat` および `.github/workflows/zap-dast.yml` で共通利用し、200/404 全レスポンスへの全セキュリティヘッダー付与、`Server` ヘッダー隠蔽、ディレクトリ一覧抑止（404 返却）を実施
- **品質ゲート & ドキュメント (`src/lib/__tests__/securityCompliance.test.ts` / `.zap/rules.tsv` / `docs/security-scan.md`)**: セキュリティポリシーと連携設定を検証する単体テストを追加（注: ローカル環境では Docker 未導入のため ZAP コンテナ再スキャンは GitHub Actions 上での次回実行対象）

### Track D: 全番組クロール・外部リンク拡充・省トークンクロール CLI 基盤・管理ダッシュボード（完了）
- **全番組クロール・番組/人物データの拡充・仮置きホスト解消 (`src/data/*.json`)**:
  - 未クロールだった114番組の一括クロールに加え、『速報！ポッドキャストイベントへの道！　弱小ラジオ赤字orDie』『バイリンガルニュース』『Rebuild』『Podcast by Yuka Studio // ユカスタポッドキャスト』『世界システムラジオ』『企業犯罪研究所』『コウ・仕事術ラジオ』『Job Session』『野上英文の「日本全国やぶから訪」』等の追加・クロールを実施
  - 仮置きホスト全10番組（『おしゃべりな理科』『UNPLUGGED PODCAST』『令和の成功者図鑑 by ど素人ホテル再建計画』『Investor's Sunday』『ワインの輪』『SBCast.』『LISTEN NEWS』『日本ポッドキャスト協会 ニュースレター』『「まず、ちゃんと聴く。」ラジオ』『Changer Story』）の実在パーソナリティ特定・反映を完了（仮置きホスト残り0件）し、**214ポッドキャスター / 176番組 / 617共演エピソード**（全番組 `lastCrawledAt` 記録済み）に拡充
- **管理ダッシュボード (`src/components/AdminDashboard.tsx` / `src/lib/adminStats.ts`)**:
  - メインページからの導線を持たず、`/?admin`（または `/#admin`）で直接アクセス可能な管理用ページを実装（統計サマリー・外部リンク充足率・番組一覧・ポッドキャスター一覧・ソート・クイックフィルタ・相関図へのダイレクトジャンプ）
- **外部リンク対応の拡充 (`src/types/schema.ts` / `src/components/detail/*`)**:
  - 番組公式X（`links.x`）および Pody（`links.pody`, `https://pody.jp/`）リンクの表示・データ整合性検証に対応し、既存番組へ一括反映
- **UI/UX 改善 (`src/components/HeaderBar.tsx` / `src/components/GraphCanvas.tsx`)**:
  - 詳細ポップアップ（`z-30`）表示中に検索サジェストが背面に隠れる問題を `HeaderBar` の `z-40` / ドロップダウン `z-50` 化で修正し、回帰テストを追加
  - 一度ドラッグしたノードが `fx` / `fy` で座標固定（ピン留め）されないよう `GraphCanvas.tsx` の `onNodeDragEnd` 固定処理を解除
- **Spotify API 非依存の省トークンクロール CLI & 品質ガード (`scripts/crawl.ts` / `src/lib/guestMatcher.ts` / `.agents/skills/podgraph-crawl/SKILL.md`)**:
  - 認証不要の公開ソース（iTunes Lookup/Search API・RSS 24hキャッシュ・`pca.st`・Pody・Spotify oEmbed API）を組み合わせた共通 CLI `npm run crawl`（`find`, `show-meta`, `scan`, `reverse`, `review`, `approve`, `reject`, `set-guests`, `links`, `set-link`, `verify`, `apply`, `reset`）を構築
  - 一致箇所の前後35文字以内にゲスト示唆語があるかを判定する近傍キーワード判定 (`src/lib/guestMatcher.ts`) と共通辞書 (`scripts/crawl/match-rules.json`) により誤検出を抑止
  - `src/data/__tests__/dataIntegrity.test.ts` にクロール回帰ガード7項目（Spotify エピソード重複禁止、ホスト本人のゲスト混入禁止、番組名をそのまま人物名にした仮置きホストの新規混入防止、名前・別名の衝突禁止、未参照ポッドキャスター禁止、日付形式・未来日チェック）を追加

### Track E: コンプライアンス & OSSライセンス監査対応（未着手）
2026-12-19 実施のコンプライアンス・OSSライセンス監査で確認された課題（重大度：高 3 件 / 中 6 件 / 低 3 件）：
- **[高] `LICENSE` ファイルおよび `package.json` の `license` 定義欠如**: ルートに `LICENSE` が未配置で権利帰属・利用条件が不明確。公開形態（All Rights Reserved または MIT 等）を決定して `LICENSE` を追加し、`README.md` と整合させる。
- **[高] 本番ビルド成果物 (`dist/`) のサードパーティ OSS 帰属表示漏れ**: 本番依存 45 パッケージ（MIT 27 / ISC 17 / BSD-3-Clause 1：`d3-ease`）のうち、`dist/assets/graph-vendor-*.js` はライセンスコメント 0 件、`react` / `react-dom` / `lucide-react` も短縮コメントのみ。`THIRD_PARTY_LICENSES.txt`（`public/` 配置またはビルド時自動生成）とフッター導線を追加する。
- **[高] 外部ポッドキャスト公式アートワーク画像（281 番組）のホットリンク・権利帰属表記欠如**: `src/data/podcasts.json` の `imageUrl` が Apple / Spotify / CloudFront / LISTEN / Pocket Casts 等の外部 CDN を直接参照。各プラットフォーム利用規約の一次確認および権利帰属・削除依頼窓口の明記を行う。
- **[中] Python 依存（`Pillow`）の未管理**: `scripts/generate_ogp.py` で `PIL` を使用しているが `pyproject.toml` / `requirements.txt` がなくバージョン・ライセンス管理が漏れている。
- **[中] 外部サイト自動取得・非公式エンドポイントの規約確認 (`scripts/crawl/lib.ts`)**: `pody.jp` / `pca.st` / `open.spotify.com/embed/show/...` への HTML 取得について、各サービスの利用規約・`robots.txt` の一次確認を行う。
- **[中] 番組説明文 (`podcasts.json` `description`) の転載・出典表記**: 281 番組の説明文について、引用・要約方針の整理と出典明記を行う。
- **[中] 番組説明文内のメールアドレス残存 (`src/data/podcasts.json`)**: `tokyo-business-hub`（`tbh@tbs.co.jp`）、`gekkan-tabishiro`（`tabishiro@shiro-shiro.jp`）、`sakura-inoue-cabbage`（`cabbsakura@gmail.com`）、`interview-zatsudan`（`interviewpodcast2020@gmail.com`）の 4 件を説明文から除去する。
- **[中] 実在人物情報（325 名）掲載に対するプライバシー・免責・削除/訂正窓口の未整備**: `src/data/podcasters.json`（氏名・`bio` 319 件・X 88 件）の掲載ポリシーおよび本人からの訂正・削除請求窓口を `SiteFooter.tsx` 等から案内する。
- **[中] `README.md` のライセンス・免責表記欠如**: `README.md` にライセンスセクションおよび権利帰属・免責事項を追記する。
- **[低] OGP 静的画像 (`public/ogp.png`) の Windows システムフォント依存 (`scripts/generate_ogp.py`)**: `YuGothB.ttc` / `meiryo.ttc` 等の OS 同梱フォントではなく SIL OFL 等の OSS フォント（例: `Noto Sans JP`）へ切替を検討する。
- **[低] `AGENTS.md` のローカル絶対パス・ユーザー名露出**: `C:\Users\m03k0\...` 等の環境固有パスを相対表現・環境変数表現へ整理する。
- **[低] `.gitignore` の設定不足**: 追跡中の `tsconfig.tsbuildinfo` を管理対象外にし、`.env.*`（`!.env.example`）・`*.pem`・`*.key` を追加する。

### Track F: リファクタリング・パフォーマンス最適化（完了）
保守性・パフォーマンス・不具合予防のための段階的リファクタリング項目：
- **[高] #1 初期バンドルサイズ削減（`AdminDashboard` 遅延読み込み & データチャンク分離） [完了]**: `AdminDashboard` を `React.lazy` + `Suspense` 化し、`vite.config.ts` の `manualChunks` で `podcasts.json` / `podcasters.json` / `episodes.json` を専用チャンクへ分離（`index-*.js`: 1,182.78 kB → 272.17 kB）。
- **[高] #2 `AdminDashboard.tsx`（926 行）の責務分割 [完了]**: `src/components/admin/` 配下へサマリーカード (`AdminSummarySection.tsx`)・番組テーブル (`PodcastsTable.tsx`)・ポッドキャスターテーブル (`PodcastersTable.tsx`)・共通ソートフック (`useTableSort.ts`) を切り出し、`AdminDashboard.tsx` をシェル化。
- **[高] #3 クロール日時（JST）とテスト検証（UTC）の不整合解消 [完了]**: `src/lib/date.ts`（`getTodayJst()`）および単体テスト (`date.test.ts`) を新設し、`scripts/crawl.ts` と `src/data/__tests__/dataIntegrity.test.ts` の基準日付を JST に統一。
- **[中] #4 `App.tsx` のフック抽出とデータ参照層の共通化 [完了]**: `src/hooks/` 配下に `useTheme.ts` / `useToast.ts` / `useUrlSync.ts` を抽出し、`src/data/index.ts` に事前構築済み Map（`podcasterMap` / `hostedPodcasterMap` / `podcastMap` / `episodeMap` / `podcasterPrimaryShowIdMap`）を集約。`DetailPopup.tsx` でも外部 Map を再利用可能に改善。
- **[中] #5 `GraphCanvas.tsx` のホバー時隣接ノード計算を `O(1)` 化 [完了]**: `src/lib/graphBuilder.ts` に `buildAdjacencyMap` と単体テストを追加し、`GraphCanvas.tsx` で隣接リスト (`Map<string, Set<string>>`) を `useMemo` で事前構築。
- **[中] #6 クロール CLI (`scripts/crawl.ts`) の分割とレガシーコード整理 [完了]**: コマンド群を `scripts/crawl/commands/`（`shared.ts` / `discover.ts` / `curate.ts` / `apply.ts`）へ分割し、旧 `sync:spotify` 系（`fetch-spotify.ts` / `approve-candidates.ts` / `guestExtractor.ts` / `guestExtractor.test.ts` / `CandidateEpisode` / `.env.example` 旧変数 / `package.json` 旧スクリプト）を削除して `README.md` を現行 `npm run crawl` 手順に統一。
- **[低] #7 自動生成ファイル (`functions/_ogpIndex.ts`) の差分ノイズ軽減 [完了]**: `scripts/generate-ogp-index.ts` を `O(N)` 事前集計・ID 辞書順ソート・コンパクト JSON 出力（2,411 行 / 158.5 KB → 12 行 / 147.4 KB）・無変更時スキップ書き込みへ改善し、`.gitignore` 登録および `package.json` の `pretest` 自動生成を設定。

## 3. 完了済み Drops 一覧

| Drop | 内容 | 検証結果 |
| :--- | :--- | :--- |
| Drop 1 | 初期相関図アプリ構築・データ追加・詳細ポップアップ分割リファクタリング | `npm test` / `npm run build` PASS |
| Drop 2 | `Design.md` 準拠（Light テーマ標準化・Canvas 連動・Escape 閉鎖・`tabular-nums`）＆ Orchestration ポート 8010/8060 連携 | `npm test` (6 files / 18 tests PASS) / `npm run build` PASS |
| Drop 3 | 朝日新聞ポッドキャスト『MEDIA TALK メディアトーク』追加および共演エピソード登録 | `npm test` (6 files / 18 tests PASS) / `npm run build` PASS |
| Drop 4 | 番組モードにおける公式アートワーク画像の完全対応＆番組タイトルラベルの非表示化 | `npm test` (6 files / 18 tests PASS) / `npm run build` PASS |
| Drop 5 | トリカゴ放送（Spotify showリンク・公式アートワーク）＆さばラジオ（Pocket Castsアートワーク・Spotifyなし対応）反映 | `npm test` (6 files / 18 tests PASS) / `npm run build` PASS |
| Drop 6 | ゆる言語学ラジオ・ちりぬる・海外ブラックロードおよび既存番組（MEDIA TALK・トリカゴ放送）へのゲスト共演回追加 | `npm test` (6 files / 18 tests PASS) / `npm run build` PASS |
| Drop 7 | OWASP ZAP DAST ワークフロー導入 & 初回ベースラインスキャン実施（コミット `243ef13`） | `OWASP ZAP DAST Scan` (Run `44312816864`) PASS (High 0 / Medium 2 / Low 6) |
| Drop 8 | Track C セキュリティ強化（`scripts/serve_dist.py`・`vite.config.ts` `<meta>` CSP 注入・`style-src 'self'`・HTTP セキュリティヘッダー付与・`Server` ヘッダー隠蔽） | `npm test` (7 files / 26 tests PASS) / `npm run build` PASS / HTTP 200・404 ヘッダー検証 PASS / ブラウザ検証 PASS (CSP・COEP コンソールエラー 0 件、ネットワーク失敗 0 件) |
| Drop 9 | 未クロール114番組の一括クロール完了・番組公式X (`links.x`) 対応・『弱小ラジオ赤字orDie』クロール・検索候補ドロップダウンの z-index 修正（コミット `aac97f5`） | `npm test` (7 files / 27 tests PASS) / `npm run build` PASS |
| Drop 10 | Pody (`links.pody`) リンク対応（37番組反映）・『バイリンガルニュース』『Rebuild』『ユカスタポッドキャスト』追加＆クロール・『ポッドキャスト現場録』『アップデート 〜しぶさわくんFM〜』MC 修正・ノードドラッグ後のピン留め解除 | `npm test` (7 files / 27 tests PASS) / `npm run build` PASS |
| Drop 11 | Track D 省トークン・高精度クロール基盤（Spotify API 非依存の共通 CLI `npm run crawl`・近傍判定 `guestMatcher.ts`・`dataIntegrity.test.ts` 回帰ガード7項目・`.agents/skills/podgraph-crawl/SKILL.md`） | `npm test` (8 files / 40 tests PASS) / `npm run build` PASS |
| Drop 12 | 管理用ページ (`/?admin` / `/#admin`) 実装・仮置きホスト全10番組の実在パーソナリティ特定＆解消・『世界システムラジオ』『企業犯罪研究所』『コウ・仕事術ラジオ』『Job Session』『野上英文の「日本全国やぶから訪」』追加＆クロール（214人物 / 176番組 / 617共演回） | `npm test` (9 files / 43 tests PASS) / `npm run build` PASS |
| Drop 13 | Track F 優先度：高（#1 `AdminDashboard` `React.lazy` 化＆データチャンク分離、`#2` `AdminDashboard.tsx` の `src/components/admin/*` 分割、`#3` `getTodayJst()` による JST/UTC 日時統一＋境界テスト追加） | `npm test` (12 files / 57 tests PASS) / `npm run build` PASS (`index`: 1,182.78 kB → 272.17 kB) |
| Drop 14 | Track F 優先度：中（#4 `App.tsx` フック抽出＆`src/data/index.ts` Map 集約、`#5` `buildAdjacencyMap` による隣接ノード `O(1)` 参照化、`#6` `scripts/crawl.ts` 分割＆旧 `sync:spotify` 系レガシー整理＋`README.md` 更新） | `crawl` CLI 動作確認 PASS / `npm test` (11 files / 57 tests PASS) / `npm run build` PASS |
| Drop 15 | Track F 優先度：低（#7 `generate-ogp-index.ts` の `O(N)` 事前集計・コンパクト化・無変更時スキップ書き込み、`.gitignore` 除外、`pretest` 自動生成） | クリーン状態から `npm test` (11 files / 57 tests PASS) / `npm run build` PASS (`_ogpIndex.ts`: 2,411行 → 12行) |

## 4. アーカイブ詳細

- **Drop 1**: コミット `0d08259` までに、`DetailPopup.tsx` の `src/components/detail/*` への分割、データ整合性テスト、多数のポッドキャスト番組・パーソナリティ・共演エピソードの追加を実施。
- **Drop 2**: `Design.md` および `GLOBAL_RULES.md` (§3-7, §5, §6) に基づき、UI トークン化・テーマ連動・起動/停止スクリプト・自動品質検証テストを導入。
