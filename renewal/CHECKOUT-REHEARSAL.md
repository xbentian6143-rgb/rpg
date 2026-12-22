# Giftale 新版 決済の開発検証（2026-12-22）

## 対象と安全条件

- 分岐元: `giftale-coop-dev-v77` (0af29ee4)。試遊版 `trial/` と既存のビルド・公開ガードは編集しない。
- 旧βの注文、購入特典、商品および決済関数を利用しない。新設の `giftale_v2.checkout_*` と `giftale-v2-checkout` だけを使用。
- 開発DBとStripeサンドボックス限定。新版の本番環境では動かない。通常ビルドでは引き続き決済無効。
- 既存テーマ「星詠み」（仮の検証対象・旧版の予定価格500円）のみ。衣装枠と商品一覧はデザイン完了後に確定する。月額特典・実販売価格・返金ルールは未確定。
- 開発用の同意とGoogle連携・同期が済んだ本人だけ購入できる。テスト用アカウントを使用する。テストで得た品は正式版には引き継がない。

## 検証済み

- SQL: 新規のテーブル定義＋`renewal/tests/checkout.sql` を開発DBの単一BEGIN/ROLLBACKで実行。架空アカウントのみを使用。
- Edge側のモック検証 `node renewal/tests/checkout-handler.mjs`。
- ブラウザ側のモック検証 `node renewal/tests/checkout-client.cjs <out>`。
- 開発ビルドへの組み込み、既存のクラウドセーブ・Google連携・特典・共闘の回帰試験を実施。
- 注文金額はサーバーのカタログと照合。支払いの開始・復帰だけでは付与せず、署名検証済みWebhookから支払済み状態を記録。再送は同じイベントIDを記録し、重複付与を防ぐ。返金・異議申立てはreviewとして保持し、再審査が必要。元セーブを書き換えない。

## 実決済サンドボックスの設定と試験（残り）

1. 開発DBだけに移行SQLを適用し、カタログと権限を検査。ヘルパーの直接呼び出しはサービスロールだけ。
2. 開発DBに新しい Edge Function `giftale-v2-checkout` を配備（Webhookにも同じURLを使うため、プラットフォームのJWT検証は無効。利用者操作は関数内でSupabase AuthのgetUserとGoogle identityを検証、Webhookは署名を検証）。
3. Stripeのテスト環境でCheckout Sessions（作成・取得・期限切れ）、PaymentIntents取得に必要な最小権限の制限付きキーを設定。SupabaseのEdge Function Secretsに `GIFTALE_V2_STRIPE_TEST_RESTRICTED_KEY`（rk_test_）、`GIFTALE_V2_STRIPE_TEST_WEBHOOK_SECRET` を登録。キーをチャットやGitに貼らない。旧βの関数の設定は変更しない。
4. テストWebhook送信先は `https://nzwlwmeqlpbqkkadvuua.supabase.co/functions/v1/giftale-v2-checkout`。対象イベントは checkout.session.completed、checkout.session.async_payment_succeeded、checkout.session.async_payment_failed、checkout.session.expired、charge.refunded、charge.dispute.created、charge.dispute.closed。
5. `node renewal/checkout-build.mjs <空の出力先> < "$DEV_SETTINGS_FILE"` でのみテストショップを組み込む。正式版構築と別にし、統合前の配信は他作業と競合しないと確認した場合のみ。
6. Googleテスト用アカウントで「星詠み」の試着→決済→戻る→入手確認→再読込→テーマ装着→購入履歴を確認。キャンセル、別アカウント、通信切断、決済完了後に戻らなかったケースも確認する。Webhook未着なら決済待ちのまま、イベント再送で解決する。
7. テスト後に実販売のカタログ、価格、利用規約、返金対応、アカウント削除時の購入記録保持方針、公開用キー・Webhook、運用監視を確定してから別途本番実装を行う。

サンドボックスで実際のStripe Checkoutを通したE2Eは未完了。テストキーや署名シークレットの設定を行っていない場合はready=falseで購入できない。購入テストと公開承認が終わるまで本番への適用は禁止。

### 2026-12-22 開発適用記録

`giftale-dev` にだけ新規SQLを適用。適用後に同じSQLテストをROLLBACK付きで再実行して成功。開発用Edge Function `giftale-v2-checkout` v1 を配備した。本番側には同名テーブル・RPCが存在しないことを確認。実HTTPで未認証401、本番originから403、テスト設定未完了の署名ルート503を確認。Stripeへの実リクエストはまだ行っていない。通常の開発サイトおよび試遊版の配信は変更していない。GA4変更後の開発用決済ビルドでもクラウド・Googleフロー・ショップのモック検証に成功した。

### 開発プレビュー反映（2026-12-22）

本人限定の既存サイト `giftale-v2-check` を Sites v10（source commit `3751d64650793467cae0eb06ba07fc79a34dd4e7`）に更新し配備成功。v9との差は `dist/core/store.js`、`dist/core/ga4.js`、`dist/index.html` の3ファイルのみ。ゲーム本体、保存スロット、Google設定、素材、旧βと本番の配信は変更していない。Stripe未設定時は購入不可。実Googleアカウントでの動作およびテスト決済の通し確認は残る。


### 2026-12-22 Stripeサンドボックス接続

- Stripeサンドボックスに新版専用の制限付きテストキーを作成。Checkout Sessions 作成・取得・失効と Payment Intents 読み取りに限る。旧キーは変更しない。
- 新版専用の送信先 `Giftale-v2-dev` を作成、スナップショット形式・API version 2026-11-18.endive・指定7イベントで有効化し、アクティブ表示を確認。既存の旧版Webhookは変更しない。
- 開発プロジェクトのEdge Function Secretsに上記2つの専用変数を保存し、一覧で登録済みと確認。値は記録・コミットしない。
- 実HTTPで署名のない正規の通知を装った不正リクエストを拒否（無効な署名を指定したPOSTにHTTP 400 signature）。設定未完了の503ではなく検証処理に到達したことを確認。ハンドラーモック試験も成功。
- 残り: 開発用Google連携アカウントで星詠みの500円テスト購入、Stripe配信成功、所有権・購入履歴・再起動復元を確認。実販売は無効のまま。本番・ユーザーの進行セーブ・試遊版コードには変更なし。
