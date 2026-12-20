# Giftale 試遊版の更新

このディレクトリは `xbentian6143-rgb/rpg` の専用ブランチ `trial-spellbook` にある `trial/` に対応する。GitHub 側の `auto-learning/` は分岐元の旧コード。試遊版の編集には使わない。

## 修正ごとの手順

1. 現在の Sites ソースと GitHub の `trial-spellbook` の先端を確認する。前回の GitHub コミットの `Sites-Source` に対応する試遊版と見比べる。GitHub に独自の変更があるときは、上書きせず差分を確認する。
2. 変更をテストする。試遊版のルートで `node tests/<名前>.cjs` を実行できる。全件検証では `migration.cjs` 用に、同リポジトリの `08c2b5110d24a0bbf4c8e09aa770551cb80b02aa` の `auto-learning/` を `GIFTALE_V5_DIR` に指定する。
3. 修正単位で Sites のソースをコミットし、**同じ修正を必ず GitHub にもコミットする**。GitHub のコミットメッセージには変更内容と、末尾の独立した行に `Sites-Source: <Sites の40桁のコミットSHA>` を記す。複数の変更を後でまとめて同期しない。
4. Sites の作業ディレクトリで `node trial-sync.mjs plan <前回のSites-Source>` を実行する。出力した変更を確認し、GitHub 連携で差分を `trial/` 配下に反映する。新しいファイルは公開可能なものに限る。必要な Git blob を作成し、現在の GitHub ツリーを基に変更と削除を反映する。変更前のブランチ先端を親とし、同じ先端を expected_sha に指定して通常更新する。強制更新しない。
5. GitHub の更新後のコミットから `trial` の tree SHA を読み直し、Sites 側で `node trial-sync.mjs verify <GitHubのtrialのtree SHA>` を実行する。未同期や不一致があれば解決するか、未完了の点を報告する。反映後は GitHub のコミットと、試遊用リンクを案内する。

## 保存と公開範囲

- 配信は既存の非公開 Sites プロジェクトで行う。URL・公開範囲・保存キーを維持する。既存の `?save=map` は `giftale-map-save-v1` を使う。実プレイ中のデータをテストに使わない。
- 専用ブランチは公開。GitHub に含めるのは `dist/`、`tests/`、この手順と検証スクリプト。Sites 固有の設定、認証情報、個人のセーブ、ローカル作業ファイルは含めない。
- 明示的な指示がない限り `main`、`develop`、`redesign-v2` への反映や本番リリースを行わない。
