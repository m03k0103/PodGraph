# PodGraph Agent Guidelines

本リポジトリは `C:\Users\m03k0\.gemini\antigravity\rules\GLOBAL_RULES.md` および `D:\dev\Orchestration\Design.md` に準拠する。

## 1. プロジェクト概要 & ポート設定
- **概要**: ポッドキャスター・番組の共演相関図可視化アプリ（React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `react-force-graph-2d`）
- **専用ポート**: プライマリ `8010` / フォールバック `8060`（`D:\dev\Orchestration\ports.json` 登録済み）
- **起動 / 停止**: `start.bat`（二重起動時は既存サーバー再利用、`.server_port` / `.server_pid` を管理）、`stop.bat`（自プロセスのみ停止）

## 2. デザイン・テーマ規約 (`Design.md` 準拠)
- **デフォルトテーマ**: Light テーマ（`:root, [data-theme="light"]`, `#f8fafc` ベース）。`localStorage` キー `podgraph_theme` で永続化（初期値フォールバック `'light'`）。
- **ドメイン識別色（固定）**:
  - 人物モード / メインMC: エメラルド `#10b981`
  - 番組モード: インディゴ `#6366f1`
  - ゲスト出演: アンバー `#f59e0b`
  - 元MC: スレート `#94a3b8`
  - Spotify: `#1DB954` / Pocket Casts: ローズ (`rose-*`)
- **UI/UX 規約**:
  - ポップアップ・検索ドロップダウンの 3 経路閉鎖保証（`×` ボタン / Canvas 背景クリック / `Escape` キー）
  - 配信日 (`publishedAt`)・件数・ノード/エッジ集計への `tabular-nums` 適用
  - 外部再生リンク順序固定（① Spotify → ② Pocket Casts）
  - 0 件のオプションセクション（元MC等）は非表示維持

## 3. 検証コマンド
- 単体テスト & Design Quality Gate: `npm test`
- 型チェック & 本番ビルド: `npm run build` (`tsc -b && vite build`)

## 4. データ追加・クロール規約
1. **クロールの定義**
   以下の **3 点すべて** を調査し、結果を `src/data/`（`podcasters.json` / `podcasts.json` / `episodes.json`）に反映することを「**クロール**」と呼ぶ。
   - そのポッドキャストのポッドキャスターが他のポッドキャストを運営している確認
   - そのポッドキャストのポッドキャスターのゲスト出演したほかのポッドキャストの確認
   - そのポッドキャストに他のポッドキャストのポッドキャスターがゲスト出演したエピソードの確認

2. **ポッドキャスト追加時のルール**
   - 新規追加されたポッドキャストには、初期状態として `"lastCrawledAt": null` を設定し、無条件にクロール日（`YYYY-MM-DD`）を付与しないこと。
   - 指示がなくとも、追加対象ポッドキャストに対して上記 3 点セットの**クロール**を実施し、**3 点すべてを確認した場合に限り** `lastCrawledAt` に日付（`YYYY-MM-DD` 形式）を記録すること。1 項目でも未確認が残る場合は `lastCrawledAt: null` のままにする。
   - リンクは Spotify (`links.spotify`) に加えて、**Pocket Casts (`links.pocketCasts`)**、**Apple Podcasts (`links.applePodcasts`)**、**Pody (`links.pody`)**、および **番組公式X（旧 Twitter）アカウント (`links.x`)** の有無を確認し、存在する場合は追加すること。

3. **人物（ポッドキャスター）追加時のルール**
   - 人物を追加する際は、**X（旧 Twitter）アカウント（`links.x`）** の有無を確認し、存在する場合は追加すること。

4. **既存番組のクロール記録**
   - 上記 3 点セットのクロールを完了したポッドキャストについてのみ、`podcasts.json` の `lastCrawledAt`（`YYYY-MM-DD` 形式）に最終クロール日を記録すること（未クロール番組は `null`）。

## 5. SpannerCG コードグラフ活用規約
- **`spannercg_explore` の優先利用**: コード構造・シンボル依存・変更影響範囲を調べる際は、`spannercg.json` の `repoId`（`m03k0103/PodGraph`）を前提に、`projectPath`（`D:\dev\PodGraph`）または `repo`（`m03k0103/PodGraph`）を指定して MCP ツール `spannercg_explore`（英語のシンボル名またはファイル名クエリ）を優先的に利用すること。
- **差分同期 (`spannercg sync`)**: ファイルの追加・移動・大幅なリファクタリングを行った後は、リポジトリルートで `spannercg sync` を実行してコードグラフを最新化すること。
- **共有 `spannercg-omni` コンテナの保護と復旧**: WSL2 `Ubuntu` 上の共有コンテナ `spannercg-omni`（`localhost:15000`）は絶対に停止・削除・再作成しないこと。`ECONNREFUSED` が発生した場合は WSL2 のアイドル停止が原因のため、以下の PowerShell コマンドで起動し直すこと：
  ```powershell
  Start-Process wsl -ArgumentList "-d Ubuntu -- sleep infinity" -WindowStyle Hidden
  ```
