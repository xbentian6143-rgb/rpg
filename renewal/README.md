# Giftale 新版

専用ブランチ `giftale-v2-dev` で管理する。試遊版 v43 の `trial/` は `trial-spellbook` の ae0bfd55 と同一。既存の `auto-learning/`、旧開発、redesign-v2、魔法陣ゲーム、試遊版は変更しない。旧βの復旧用クライアントは本番で使っていたソースを `beta-origin/` に固定して組み立てる。変更はこのブランチで機能ごとにコミットする。

- [非公開の開発テスト](https://giftale-v2-check.poeticanvil18.chatgpt.site/) は giftale-dev に接続。通常はゲスト同期を使う。[Google連携の確認](https://giftale-v2-check.poeticanvil18.chatgpt.site/google-check.html)で開発環境の設定確認後に、該当タブだけ有効化する。
- [β版救済の表示例](https://giftale-v2-check.poeticanvil18.chatgpt.site/beta-rescue/) は4種類。実データへのアクセス、実際の復元、認証は行わない。
- [β特典の表示例](https://giftale-v2-check.poeticanvil18.chatgpt.site/perks-check.html) は架空のプレイヤーで5パターンを切り替える。ゲーム本体や認証を起動せず、セーブを読まず、通信もしない。正式版には同梱しない。
- 正式版は `giftale.games`、β版は `beta.giftale.games` を予定。元ドメインに `/beta-rescue/` を残す。本番 DB に新版の領域を追加済み。一般公開と独自ドメインの切り替えは未実施。[公開準備・復旧手順](RELEASE.md)を参照。

## β特典

β版の進行状況はそのまま残る。正式版では、最初にタイトルから同じ Google アカウントでログインする。新版のセーブがなければ確認後にレベル1から開始し、保存済みなら復元の確認を出す。現在のゲスト冒険を別のユーザーの初回データとして取り込まない。β版ゲストは先にβ版で Google 連携を済ませる。

- `giftale_v2_perks()` は本人の認証情報だけを使い、β版の現在のキャラクターの称号「原初の旅人」「黎明の開拓者」と、後者と同時に得る主人公のオーラ「始まりの星光」を判定する。
- キャンペーンの受取記録から、帽子、旅装、脚衣と革靴、マント、ランタン、限定オーラ「原初の灯火」の6枠を照合する。条件達成後に未受取の品は付与しない。ホームの「βテスター特典」から再確認できる。
- 開発環境からβ本番の特典は取得できない。専用のテスト画面に実アカウントの保有状況は表示しない。ゲスト、通信エラー、未確認、特典なしを区別し、取得失敗やアカウント切替中に装備を消さない。
- ローカルの保存先は `giftale-v2-save-v1`。試遊中の `giftale-map-save-v1` やβ版の保存先には書き込まない。クラウドは本人の新版データに限り、更新番号、所有者、キャラクター、初期シード、プレイセッションを照合する。直前の1件を非公開の `giftale_v2.previous_save` に保持する。

## 開発と検証

Node 22 以降でリポジトリ直下から実行する。出力先は空ディレクトリに限る。標準入力は JSON で、開発用の `url` と同じプロジェクトの公開用 `key` を指定。任意の `googleOrigin` は開発用に許可された正確なオリジンのみ。鍵の値、認証トークン、個人のセーブ、ビルド出力はリポジトリに保存しない。

```sh
node renewal/build.mjs out/dist < "$DEV_SETTINGS_FILE"
node renewal/tests/cloud.cjs out/dist giftale-v2-check.poeticanvil18.chatgpt.site
node renewal/tests/rescue.cjs out/dist --preview
# googleOrigin が https://giftale-v2-check.poeticanvil18.chatgpt.site の開発ビルド
node renewal/tests/google-check.cjs out/dist
node renewal/tests/google-flow.cjs out/dist
node renewal/tests/google-recovery.cjs out/dist
node renewal/tests/identity.cjs
node renewal/tests/friends.cjs
node renewal/tests/perks.cjs
node renewal/tests/perks-check.cjs out/dist
node renewal/tests/targets.mjs
node renewal/tests/regression.mjs out/dist
```

`regression.mjs` は一時コピーに比較用サンプルを足し、工房・物語・戦闘・演出・才能など20本を実行する。配信するファイルは変更しない。DB では `tests/preflight.sql` がカタログだけを参照する。開発 DB でのみ `tests/isolation.sql` と `tests/perks.sql` をそれぞれ BEGIN と ROLLBACK で挟んで一括実行する。架空の UID を使い、既存プレイヤーで試さない。

開発テストの更新は上記の出力先のみを同じ非公開 Sites プロジェクトに配布する。GitHub の更新だけでこのプレビューは更新されない。試遊版を取り込む際は元のコミット、置換箇所、検証結果を確認する。
