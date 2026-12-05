---
name: podgraph-crawl
description: PodGraph のポッドキャスト・ポッドキャスター追加およびクロール作業の標準手順。Spotify Web API を使わずに、共通 CLI (`npm run crawl`)・RSS・iTunes API・Spotify oEmbed を組み合わせ、最小のトークン消費と高い正確性でクロールを完結させる。ポッドキャストの追加・クロール・客演調査を求められたときに必ず使用する。
---

# PodGraph クロール標準手順（Spotify API 非依存・省トークン版）

`AGENTS.md` の「4. データ追加・クロール規約」を満たしつつ、トークン消費を最小化するための標準ワークフロー。

## 絶対ルール（やってはいけないこと）

1. **`scratch/` に使い捨ての Python / JS スクリプトを新規作成しない**。すべて `npm run crawl -- <command>` で実行する。
2. **`src/data/podcasts.json` / `podcasters.json` / `episodes.json` を丸ごと `read_file` で読まない**。ID 検索は `npm run crawl -- find <キーワード>` を使う。
3. **ゲスト探索や逆引きのために `browser` サブエージェントを起動しない**。
   - 番組内のゲスト検出は `npm run crawl -- scan <podcastId...>`（iTunes Lookup → RSS 全件スキャン）で行う。
   - MC の他番組への客演探しは `npm run crawl -- reverse <podcasterId...>`（iTunes Episode Search API）で行う。
   - 例外：Apple Podcasts に未配信（RSS が存在しない Spotify 独占番組）の場合のみ `browser` を使ってよい。
4. **Spotify エピソード URL の取得で `browser` を番組ごと・候補ごとに小分け起動しない**。
   - 承認済み候補が出揃った後、`npm run crawl -- links` が出力した「Spotify 未解決リスト」を **1回の `browser`（`Model: "flash"`）呼び出しでまとめて解決**する。

---

## 標準ワークフロー

### Step 1: 既存の登録確認・新規番組の雛形取得

```powershell
# 既存の人物・番組 ID を検索（JSON を直接開かない）
npm run -s crawl -- find <番組名または人物名>

# 新規番組を追加する場合：Apple Podcasts / Pocket Casts / Pody リンクと画像 URL を一括解決
npm run -s crawl -- show-meta <番組名またはAppleID>
```

- 新規番組・人物を `src/data/podcasts.json` / `src/data/podcasters.json` に追加する際は、公式 X（`links.x`）と Spotify Show URL（`links.spotify`, `spotifyShowId`）も確認して追記する。
- 新規番組の初期状態では `"lastCrawledAt": null` を設定し、3 点セット確認前には日付を入れない。

### Step 2: クロール（番組内ゲストスキャン & MC の逆引き）

```powershell
# セッション初期化
npm run -s crawl -- reset

# 1. 対象番組の RSS から登録済みポッドキャスターのゲスト出演を検出
npm run -s crawl -- scan <podcastId...>

# 2. 対象番組のメイン MC が他番組にゲスト出演しているエピソードを逆引き
npm run -s crawl -- reverse <podcasterId...>
```

- `scan` で確度 `high`（タイトル一致、または説明文の一致箇所±35文字以内にゲスト示唆語あり）と判定された候補は自動承認（`approved`）になる。
- `reverse` で見つかった未登録番組の一覧が出力された場合、ユーザーの指示範囲（1-hop 追加対象か）に応じて新規番組追加またはスキップを判断する。

### Step 3: 要確認候補（`pending`）の選別

```powershell
npm run -s crawl -- review
```

- エージェントが読むのはこの数十行の出力のみ。
- `evidence`（一致箇所の前後40文字の抜粋）を見て、実際のゲスト出演か（単なる話題・ニュース言及・別人ではないか）を判定する。

```powershell
# ゲスト出演と確認できた候補を承認
npm run -s crawl -- approve #1 #3

# 単なる言及・誤検出を却下
npm run -s crawl -- reject #2 #4

# 誤爆しやすい一般語・別人が見つかった場合は scripts/crawl/match-rules.json の
# skipTerms / weakTerms / exclude に追記して再発を防ぐ
```

### Step 4: リンク解決と Spotify URL の一括取得・oEmbed 検証

```powershell
# Apple Podcasts のエピソード URL を自動解決し、Spotify 未解決リストを出力
npm run -s crawl -- links
```

- Spotify エピソード URL が必要な候補が残った場合、出力された未解決リストを **1回の `browser` サブエージェント（`Model: "flash"`）** に渡し、以下の形式でテキストのみ返させる（スクリーンショット不要）：
  - `#<idx> https://open.spotify.com/episode/<id>`
- 返ってきた URL を一括登録し、Spotify oEmbed（認証不要）でタイトル一致を機械検証する：

```powershell
# 複数件を1コマンドで一括登録
npm run -s crawl -- set-link #0 https://open.spotify.com/episode/xxx #1 https://open.spotify.com/episode/yyy

# Spotify oEmbed で実在・タイトル類似度を機械照合（不一致は自動で pending に戻る）
npm run -s crawl -- verify
```

### Step 5: データ反映と品質ゲート検証

```powershell
# dry-run で追加内容を確認
npm run -s crawl -- apply --dry-run

# （任意）以下 3 点セットをすべて完了した番組のみ lastCrawledAt 更新対象として明示登録
#   1) MC が他のポッドキャストを運営している確認
#   2) MC が他のポッドキャストにゲスト出演している確認（reverse）
#   3) 当該番組に他番組のポッドキャスターがゲスト出演している確認（scan + 未登録対応判断）
# 1項目でも未確認の場合は実行しない（lastCrawledAt は null のまま維持）
npm run -s crawl -- mark-crawled <podcastId...> --verified

# episodes.json へ反映（mark-crawled 指定番組のみ lastCrawledAt を当日日付に更新）
npm run -s crawl -- apply

# 新規追加・修正した番組の Spotify Show URL が別番組を指していないか embed 照合（必須）
npm run -s crawl -- audit-shows <podcastId...>

# 単体テスト（dataIntegrity の重複URL・形式・仮置きホスト回帰ガード含む）と本番ビルドを実行
npm test; if ($LASTEXITCODE -eq 0) { npm run build }
```
