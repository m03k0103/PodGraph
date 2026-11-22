# PodGraph — Drops & Progress

## 1. Tracks ロードマップ

| Track | 名称 | 状態 | 概要 |
| :--- | :--- | :--- | :--- |
| Track A | コア相関図・データ拡充 | 完了 | 人物/番組モード切替、力学グラフ、検索、詳細ポップアップ、ポッドキャスター/番組/共演エピソードデータの拡充・リファクタリング |
| Track B | Design.md 準拠 & Orchestration 連携 | 完了 | デフォルト Light テーマ化、標準 CSS トークン、Canvas 描画連動、Escape 閉鎖、`tabular-nums`、ポート 8010/8060 登録、Design Quality Gate テスト追加 |
| Track C | セキュリティ強化・ZAP DAST 対応 | 完了 | ハードニング静的配信サーバー (`scripts/serve_dist.py`)・ビルド時 `<meta>` CSP 注入（`style-src 'self'`）・各種セキュリティヘッダー付与・テスト追加 |
| Track D | 全番組クロール・外部リンク拡充・省トークンクロール CLI 基盤・管理ダッシュボード | 完了 | 全176番組のクロール完了（214人物 / 176番組 / 617共演回・仮置きホスト0件）、番組公式X・Podyリンク対応、検索候補 z-index・ノードドラッグ固定解除、Spotify API 非依存の共通クロール CLI (`npm run crawl`)・近傍判定マッチャー・データ整合性ガード・スキル化、管理ダッシュボード (`?admin` / `#admin`) 追加 |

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

## 4. アーカイブ詳細

- **Drop 1**: コミット `0d08259` までに、`DetailPopup.tsx` の `src/components/detail/*` への分割、データ整合性テスト、多数のポッドキャスト番組・パーソナリティ・共演エピソードの追加を実施。
- **Drop 2**: `Design.md` および `GLOBAL_RULES.md` (§3-7, §5, §6) に基づき、UI トークン化・テーマ連動・起動/停止スクリプト・自動品質検証テストを導入。
