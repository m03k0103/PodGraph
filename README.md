# PodGraph - ポッドキャスター＆番組 共演相関図

ポッドキャスター同士や番組間のレギュラー・ゲスト共演関係をインタラクティブなネットワークグラフで可視化するWebアプリケーションです。

## 主な機能
- **2つのグラフ表示モード切替**:
  - **👤 人物モード（デフォルト）**: ポッドキャスターをノードとして表示。同じ番組のメインMC同士は「太い実線」、ゲスト共演は「点線・回数に応じた実線」で接続。
  - **🎙️ 番組モード**: ポッドキャスト番組をノードとして表示。MC兼任番組や、MCが他番組にゲスト出演した関係を線で接続。
- **1ページ完結型ポップアップUI**:
  - ノード（人物・番組）やエッジ（線）をクリックすると画面右側に詳細ドロワーが開き、**メイン出演番組一覧**・**ゲスト出演エピソード一覧**・**Spotify / Pocket Casts の再生リンク**を表示。
  - ポップアップ内の共演者や番組をクリックすると、背後のグラフが該当ノードにスムーズにフォーカス移動。
- **インクリメンタル検索 & タレコミ連携**:
  - 名前（別名含む）・番組名からのリアルタイム検索と、GitHub Issue テンプレートを利用した共演情報のタレコミ起票に対応。
- **Spotify API 非依存の共通クロール CLI**:
  - 公開ソース（iTunes Lookup/Search API・RSS・Pocket Casts・Pody・Spotify oEmbed API）を組み合わせた共通 CLI (`npm run crawl`) で、新規番組の調査・ゲスト出演候補の抽出・逆引き・リンク検証・データ反映を実施。

## セットアップと起動

```bash
# パッケージのインストール
npm install

# 開発サーバーの起動
npm run dev

# 単体テストの実行
npm run test

# 本番用ビルドの生成
npm run build
```

## データ収集・クロール CLI の使い方

Spotify Web API の認証情報なしで動作する共通 CLI（`npm run crawl`）を使用します。詳細手順は `.agents/skills/podgraph-crawl/SKILL.md` を参照してください。

```bash
# 登録済み人物・番組の ID を検索
npm run crawl -- find <キーワード>

# 新規番組の podcasts.json 雛形を生成
npm run crawl -- show-meta <appleId または 番組名>

# RSS からゲスト出演候補を抽出 / 人物の他番組出演を逆引き
npm run crawl -- scan <podcastId...>
npm run crawl -- reverse <podcasterId...>

# 候補の確認・承認・却下
npm run crawl -- review
npm run crawl -- approve "#0" "#1"
npm run crawl -- reject "#2"

# Apple / Spotify エピソード URL の解決・oEmbed 照合・反映
npm run crawl -- links
npm run crawl -- verify
npm run crawl -- mark-crawled <podcastId...> --verified
npm run crawl -- apply
```

## セキュリティスキャン (OWASP ZAP DAST)

GitHub Actions (`.github/workflows/zap-dast.yml`) により、PR / `main` プッシュ時のベースラインスキャンおよび定期フルスキャンを実施します。ローカル再現手順・`.zap/rules.tsv` の調整方法は [docs/security-scan.md](docs/security-scan.md) を参照してください。
