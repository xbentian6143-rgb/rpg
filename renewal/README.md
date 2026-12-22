# Giftale 新版

## 統合開発版（2026-12-22）

[開発テスト](https://giftale-v2-check.poeticanvil18.chatgpt.site/) をプレイ確認の共通URLとする。
試遊版 v83（trial-spellbook 846959e9、trialツリー 91ede7f5）のデザインを取り込んだ。元の試遊版や現行βのURL・データには変更なし。
`trial/` はデザイン元と一致させ、認証、セーブ、β特典、共闘、決済、GA4、リセットは `renewal/` で統合する。
今回の配信物は `node renewal/checkout-build.mjs out/dist < "$DEV_SETTINGS_FILE"` で生成。通常ビルドでは決済無効。開発用リセットで検証セーブを作成できる。元の開発セーブも保持する。
共闘のDBには共闘本体、`20261222023000_giftale_v2_coop_wardrobe.sql`、`20261222065853_giftale_v2_auto_lending.sql`、`20261222073245_giftale_v2_guest_coop.sql`、`20261222081335_giftale_v2_companion_attribution.sql` の順に適用する。旧スナップショットはそのまま読み込める。
主人公の初期名は仲間と同じ男女別の候補から選び、「はじまりの夜」で表示する。未命名セーブにも初期名を補い、改名済みの名前や改名権は保持する。
1-1後の魔法書では装備中の魔法、検索、習得一覧、第二属性の順に画面を移動し、各対象を強調して吹き出しを表示する。

```sh
node renewal/tests/design-v83.mjs out/dist
node renewal/tests/upgrade-wardrobe.cjs previous-v77/dist out/dist
node renewal/tests/upgrade-v77.cjs previous-v77/dist out/dist
node renewal/tests/friends.cjs out/dist
node renewal/tests/book-improvements.cjs out/dist
node renewal/tests/loan-actors.cjs out/dist
node renewal/tests/loan-flow.cjs out/dist
node renewal/tests/perks.cjs out/dist
node renewal/tests/checkout-client.cjs out/dist
node renewal/tests/regression.mjs out/dist
```

dev専用URLと公開範囲は維持。本番環境の切り替えは未実施。詳細は [リリース確認表](GO-LIVE-CHECKLIST.md) を参照。

## 共闘の開発テスト（分岐時の記録）

`giftale-v2-dev` を分岐元とし、`trial/` に試遊版 v77（trial-spellbook b0e4587a）を取り込んで共闘を検証する。この構成では `renewal/build.mjs` が正式版向けのビルドを拒否する。既存の開発サイトにも自動反映されない。旧βの復旧用クライアントは引き続き `beta-origin/` のソースを使う。

- 2-2のクリア後、無限の塔・共闘でギルド冒険者を誘える。高難易度ダンジョンは5-3クリア後。どの共闘対象でも主人公必須の3人編成で、初めての共闘時だけ案内を表示する。「共闘の試練」は新規挑戦不可。非公開・オフラインでもNPCで参加できる。
- Google未連携のプレイヤーも、2-2クリアと同期がそろうとホーム・探索・共闘の編成画面で自動貸出の案内を表示。編成中は貸出人数を確認でき、「候補を更新」で再取得できる。「冒険を続ける」で主人公と仲間を今の設定で貸し出す。新規の初期値は全体公開。初回案内とホームの「フレンド」→「共闘の貸出設定」から、各キャラ・今後の仲間を全体公開、フレンドのみ、非公開から選べる。全員をまとめて非公開にすることもできる。
- 共闘の編成では貸す側も借りる側も2-2クリアが必要。フレンド以外は最大4アカウントからランダムに1人ずつ表示する。借りられるアカウント数（フレンドを含む）が0ならNPCを4人、1なら2人、2以上なら0人表示する。編成済みのNPCは維持する。主人公の貸出が相手に公開されている場合、仲間の候補と詳細に「〇〇の仲間」と添える。Google連携が必要なのはフレンド申請と登録。同じプレイヤーから一度に誘えるのは1人。仲間と共闘した後の申請先はその仲間を育てたプレイヤー。
- フレンドの登録と承認は従来の `giftale_v2_friend`、共闘の貸出・出発・結果・共闘後の申請は開発 DB の `giftale_v2_coop` を使う。旧βの貸出処理は使用しない。
- 下の `cloud.cjs` ではテスト用の冒険者で貸出設定の表示条件、候補取得、出発、クリア後の申請、試遊版スロットの保護を確認する。実際のログインや通信は行わない。

### v77 の統合結果（2026-12-22）

- v62 と異なる塔の公開条件をサーバーにも反映。廃止済み試練での新規貸出を拒否し、2-2クリアで塔の最初の区間を許可する。以降は直前区間のクリアが必要。高難易度は5-3クリアが必要。
- 希少属性「空間」を持つ冒険者の貸出も許可する。
- 開発DBと本番DBの両方で旧共闘SQLが未適用であることをカタログ参照で確認したため、未適用の追加定義を修正した。開発DB内で最新SQLとテストを単一のロールバックトランザクションで実行し成功。
- 通信を模擬したオンラインビルドで、塔の編成から貸出・戦闘再開・クリア・申請まで確認。新版の実データに接続しない32本の回帰テストと、認証・特典の検証を実施。正式版ビルドの共闘禁止ガードは維持。
- 残り：デザイン確定後の最新試遊版の再取り込み、配信した開発版＋実Googleアカウント2件でのE2E、本番への反映承認。ショップ・決済とGA4の接続も別作業。

### 共闘のデータベース検証

対象は開発環境のみ。初回設定後はクラウド保存の成功時に、公開範囲に応じて装備中の魔法や外見などの貸出情報を更新する。貸出によって本人の進行や装備は変わらない。公開範囲はサーバーで管理し、自動同期では変更しない。フレンド関係は既存の承認処理に従う。

- `node renewal/tests/loan-db.cjs out/dist` が生成するSQLを開発DBで実行すると、テスト用の利用者で公開範囲・同期・候補取得・共闘申請を検証し、最後にロールバックする。

- 追加定義は `supabase/migrations/20261221000000_giftale_v2_coop.sql` にある。既存の新版セーブとフレンド用のテーブルと関数が必要。
- `renewal/tests/coop.sql` はデータのない貸出テーブルを前提に、テスト用の利用者を3人だけ作り、検証後にロールバックする。適用前の検証では `begin;` の直後に追加定義を挿入して一括実行する。
- 検証項目は公開範囲、装備魔法、未公開の情報の除外、同一人物の二重参加、成否の再送、申請先の制限、フレンド承認、貸出停止と元セーブの保持を含む。

## 分岐元の環境

- [非公開の開発テスト](https://giftale-v2-check.poeticanvil18.chatgpt.site/) は giftale-dev に接続。通常はゲスト同期を使う。[Google連携の確認](https://giftale-v2-check.poeticanvil18.chatgpt.site/google-check.html)で開発環境の設定確認後に、該当タブだけ有効化する。
- [β版救済の表示例](https://giftale-v2-check.poeticanvil18.chatgpt.site/beta-rescue/) は7種類。[移設時の設定と救済テスト](RELEASE.md)を参照。実データへのアクセス、実際の復元、認証は行わない。
- [β特典の表示例](https://giftale-v2-check.poeticanvil18.chatgpt.site/perks-check.html) は架空のプレイヤーで5パターンを切り替える。ゲーム本体や認証を起動せず、セーブを読まず、通信もしない。正式版には同梱しない。
- 正式版は `giftale.games`、β版は `beta.giftale.games` を予定。元ドメインに `/beta-rescue/` を残す。本番 DB に新版の領域を追加済み。一般公開と独自ドメインの切り替えは未実施。[公開準備・復旧手順](RELEASE.md)を参照。

## β特典

β版の進行状況はそのまま残る。正式版では、最初にタイトルから同じ Google アカウントでログインする。新版のセーブがなければ確認後にレベル1から開始し、保存済みなら復元の確認を出す。現在のゲスト冒険を別のユーザーの初回データとして取り込まない。β版ゲストは先にβ版で Google 連携を済ませる。

- `giftale_v2_perks()` は本人の認証情報だけを使い、β版の現在のキャラクターの称号「原初の旅人」「黎明の開拓者」と、後者と同時に得る主人公のオーラ「始まりの星光」を判定する。
- キャンペーンの受取記録から、帽子、旅装、足元（旧脚衣と革靴）、マント、ランタン、限定オーラ「原初の灯火」の6枠を照合する。条件達成後に未受取の品は付与しない。ホームの「お知らせ」→「βテストに参加してくださった皆さまへ」→「引き継ぎ状況を確認」から再確認できる。案内はゲストを含む全員に1通ずつ表示し、既読状態は新版のセーブに保持する。開封による特典付与はない。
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

`regression.mjs` は一時コピーに比較用サンプルを足し、工房・物語・戦闘・演出・才能など32本を実行する。配信するファイルは変更しない。DB では `tests/preflight.sql` がカタログだけを参照する。開発 DB でのみ `tests/isolation.sql` と `tests/perks.sql` をそれぞれ BEGIN と ROLLBACK で挟んで一括実行する。架空の UID を使い、既存プレイヤーで試さない。

### v47 の統合

新しい冒険では、主人公と仲間に方式別の属性・術式の才能を抽選する。既存の新版の冒険は従来の才能ルールを維持し、戦闘の効果表示と移動処理の更新を受け取る。試遊版のスロットと旧β版の進行は取り込まない。

同じ開発用の設定で、統合前（6f5b21dc）と現在のコミットを別々にビルドして次を実行する。実際のアカウントには接続しない。

```sh
node renewal/tests/upgrade-v47.cjs old/dist out/dist
```

ゲストの戦闘途中からの再開、Google連携済みの3人の才能・魔法・改良・デッキ・使用回数、β特典、保存先が維持されることを検証する。新規の3人についても保存・再開後に才能が変化しないことを検証する。

開発テストの更新は上記の出力先のみを同じ非公開 Sites プロジェクトに配布する。GitHub の更新だけでこのプレビューは更新されない。試遊版を取り込む際は元のコミット、置換箇所、検証結果を確認する。

### v77 開発プレビューの検証（2026-12-22）

- 試遊版 v77 を固定した `giftale-coop-dev-v77` の開発ビルドを既存の本人限定プレビューへ配信した。試遊版・β版・本番は更新していない。
- 開発 DB のみに `giftale_v2_coop_v77` を適用し、適用後の `tests/coop.sql` を実行して成功を確認。架空ユーザーのデータはロールバック済み。
- 前回開発版（Sites commit `868f5b7536cbf547d37814085ebfd965e206794f`）から今回の開発版（Sites commit `8ba466bfb35dc435d21e925c73b483bc9df5342c`）への移行試験：

```sh
node renewal/tests/upgrade-v77.cjs old/dist out/dist
```

旧試験の架空パーティに新仕様の装備・改良解放済み攻略記録を追加し、旧魔法の再抽選防止用の移行境界だけを許容する。実際のユーザーセーブは使用していない。ゲストの戦闘再開、連携済み3人の既存魔法・改良・デッキ・使用回数・β特典、2回のクラウド再保存、新規才能の再開を確認。
- 実端末・実アカウントによるオンライン共闘の確認およびデザイン最新版の取り込みは未実施。本番ビルドの共闘ガードは解除していない。
