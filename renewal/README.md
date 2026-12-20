# Giftale 新版の開発テスト

GitHub の giftale-v2-dev ブランチで開発する。元の試遊版は trial-spellbook の trial/（取り込み時点 6602f804）。このブランチの auto-learning/ は新版の公開対象には含めない。旧β版、既存の開発版、魔法陣ゲームと試遊版をそのまま運用する。

## 配布対象とビルド

- 専用の開発用プレビューは https://giftale-v2-check.poeticanvil18.chatgpt.site/ 。GitHub の開発用クライアントは 2579af84。初回配布物の dist ツリーは 3dfd49d195e98c37b3003eddcfe9ae89617c7c5d。
- Node 22 以降でリポジトリ直下から `node renewal/build.mjs <空の出力先>` を実行する。標準入力で JSON の url（giftale-dev の Project URL）、key（同プロジェクトの publishable キー）を渡す。管理用キーや個人の認証情報は使わない。ブラウザに渡すキーは公開用だけに制限している。
- Google は開発プロジェクトの Auth で戻り先の URL を登録・確認後、同じ JSON の googleOrigin に https で始まる正確なオリジンを末尾のスラッシュなしで指定して再ビルドする。既存の Site URL は変更しない。未設定の間はゲスト同期のみを表示する。ログイン時はβ版の冒険を取り込まず、新版にセーブがある場合だけ復元対象にする。既存のログイン連携を解除する機能は新版では使用しない。
- ビルドは trial/dist を入力とし、元のファイルは変更しない。試遊版の更新を取り込む場合は trial/ の差分を確認し、ビルド時の置換とテストを更新する。変更単位で GitHub にコミットし、出力先の dist/ のみを配布する。GitHub へのコミットだけではこのプレビューは更新されない。

## データ

- 開発用 Supabase の giftale-dev にだけ新版の SQL を適用した。20261220140000_giftale_v2.sql は SQL 実行で適用したため、CLI の履歴に記載されていない環境で再実行しない。リリース前に実際の定義と履歴の対応を確認する。
- 公開スキーマの giftale_v2_saves、giftale_v2_play_sessions、giftale_v2_funnel は認証した本人だけが読み書きする。セーブには版、所有者、キャラクター、才能のシード、更新番号の照合がある。直前の1件は非公開の giftale_v2.previous_save に保存する。端末キーは giftale-v2-save-v1。旧版や試遊版のスロットを参照しない。
- giftale_v2_perks は同じ開発プロジェクト内で認証した本人のβ特典だけを参照する。受取済み衣装・オーラと獲得済み称号の対象を限定している。ゲストに特典は表示されない。旧β版の冒険の進行度は移さない。テスト環境から本番のβ特典は取得しない。
- フレンド申請・承認・解除は新版内で完結する。貸し出しと共闘、決済は未接続。初期才能の抽選は試遊版の端末内処理を使う。開発環境のデータは正式版には転用しない。
- ゲスト同期には開発環境の匿名認証が必要。URL だけを変更して本番へ配布しない。本番への SQL 適用、認証設定、初期抽選のサーバー側検証、旧β版との相互確認、復旧手順と公開先の設定はリリース前に別途行う。

## 確認方法

リポジトリ直下から次を実行する。

```sh
node renewal/tests/cloud.cjs <出力先>
node renewal/tests/identity.cjs
node renewal/tests/friends.cjs
node renewal/tests/perks.cjs
```

出力先を dist/ とする作業ディレクトリで、renewal/tests/workshop-v2.cjs と trial/tests/ 内の first-light、first-cave-input、cave-dialog、combat、effect-turns、party-journey、road-flow、road-honors、cast-gallery、glow61、reader、status-marks、awake-journey、gear-light、mage-card、monsters を実行する。新版ではチュートリアルの完了だけでβ限定称号を付与しない。

開発 DB で renewal/tests/isolation.sql と renewal/tests/perks.sql はそれぞれ全体を BEGIN と ROLLBACK で挟み、一度の実行で検証する。架空の UID と一時テーブルのみを使う。実際の Google 認証では新規、同じアカウントでの復元、キャンセル、競合、アカウント切り替え、旧β側の進行・ログインの維持を確認する。
