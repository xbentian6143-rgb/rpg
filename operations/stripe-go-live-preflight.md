# Stripe 決済公開前チェック（2026-12-23）
正式版は試着専用のまま。以下は決済開始前の作業計画であり、完了報告ではない。

## 開発・テスト
- 本ブランチには既存サンドボックス決済の不正利用早期警告の処理と、JSON入力チェック、オフライン回帰テストを追加。
- `node operations/tests/stripe-security-preflight.cjs` をNode 24で実行。実際のStripe通信、DB更新、カード決済は発生しない。
- サンドボックスの既存Webhookを確認し、処理するイベントを登録する: checkout.session.completed / checkout.session.async_payment_succeeded / checkout.session.async_payment_failed / checkout.session.expired / charge.refunded / charge.dispute.created / charge.dispute.closed / radar.early_fraud_warning.created。
- 早期警告でPaymentIntentが直接取得できない場合、Chargeを参照するためStripe制限付きキーでChargesの読み取り権限が必要か検証する。署名鍵は環境別に保管する。
- 早期警告・返金・異議申立ては注文をreviewにする。所有権の剥奪や返金自動実行は行わない。運用担当者の通知・レビュー画面・判断ルールを決済開始前に整備する。
- 実際のテストイベントと決済成功/失敗、再送、期限切れ、価格改ざん、他人の注文へのアクセス、重複付与、遅延決済を検証する。

## 本番決済開始条件（未実施）
- ライブアカウントの審査・セキュリティ申告、3DS/Radar、有効な決済手段を確認。
- 本番とテストの鍵・Webhook・データベースを分離。カード番号を保持しない。デフォルト停止、サーバー側で許可された環境/商品/認証を検証。
- 本番用の注文台帳とWebhookを構築し、署名・金額・通貨・注文者・セッションID・重複イベントを検証。公開前のセキュリティ診断とRLS/特権関数を点検。
- 商品価格や返金、利用規約、特商法表記、契約更新・解約条件を確定。税の取扱いは登録状況と販売地域に合わせて確認し、自動税計算を無条件に有効化しない。
- サブスクは別途、Stripe Billing・Customer Portal・invoice.paidを基準とした月1回チケット付与の冪等処理、契約終了・返金・異議申し立て・不正警告に伴う権限管理を設計、検証。
- 本番決済は上記完了後に明示的に解放する。

公式資料: https://docs.stripe.com/checkout/fulfillment / https://docs.stripe.com/webhooks / https://docs.stripe.com/keys-best-practices / https://support.stripe.com/questions/japan-security-checklist?locale=ja-JP

## 2026-12-23 追記: v2月額サービス
- 開発環境の実稼働v2決済機能が既に存在することを確認。旧世代の giftale-checkout 変更をそのまま最新版に適用しない。最新版と照合して統合すること。
- 交換チケットは翌月繰越・解約後も利用可能と確定。開発DBの条件を確認し、特商法草案を更新。
- `operations/drafts/v2-checkout/` に実稼働の開発用v2を基にした非デプロイ修正草案を保存。オフライン15項目合格。SQL草案は未適用。開発・本番の実稼働環境は一切変更していない。
- 実際の開発環境に統合する前に README の未完了事項と最新版との差分を確認する。
