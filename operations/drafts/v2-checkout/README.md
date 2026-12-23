# Giftale v2 Stripe review (2026-12-23)
非デプロイのレビュー草案。Supabase 開発環境の実稼働 giftale-v2-checkout version 6 のソースおよび membership_action を取得して比較・修正した。GitHub の候補ブランチに同じ membership.mjs が見つからなかったため、既存のデプロイ対象には上書きしない。統合時は最新ソースと差分をレビューすること。

## 決定済みの仕様
- 月額500円、決済確認ごとに月1枚の衣装シリーズ交換チケット。未使用分は翌月以降に持ち越し、解約後も使用可能。
- 解約は契約終了時、支払済み期間の特典維持、日割り返金なし（法定の権利は除く）。
- 開発DBの summary/redeem に期限・closed によるチケット除外がないため、上記持ち越し条件に適合。払い戻し等の不正レビューでは revoked/blocked で制限。
- 開発DBに invoice_id、checkout_id+period_start、redemption_request の一意制約あり。
- 本番の課金は無効のまま。

## レビュー草案の修正
- invoice.paid を実際の月額購読アイテム・価格・数量・請求理由と照合。手動請求や不一致、部分請求を拒否。
- 23時間以上前で Stripe セッション未紐付けの同一申込に対する重複作成を抑止。
- 単品購入の早期不正警告に対応、JSON配列を拒否。
- SQL草案は別のリクエストIDでも既に所有するシリーズを交換できてしまう分岐を修正。未適用。
- node --test operations/drafts/v2-checkout/review.test.mjs: 15/15 pass（モック。実Stripe/DB通信なし）。

## 統合と販売前に確認・対応
- 最新のコードに取り込み、development限定で実Checkout、invoice.paidの初回・次回請求、失敗、再送、並行交換、持ち越し、解約後交換、返金・不正警告、サーバー認可を再現テストする。
- Stripeの実イベントに含まれる新APIの pricing/parent と billing_reason を確認。既存または将来の請求書形式が異なる場合は調整する。
- Checkout作成後にDB書き込みが失敗し、Webhookも失われた場合の手動照合。25時間で自動閉鎖するDB現行処理を再検討。
- 本番用Customer Portal設定で契約末解約、プラン変更無効化、適切な支払情報管理を確認。テスト用Portalも確認する。
- Stripe Webhook通知・権限、実際の価格・税・返品/解約・購入最終確認画面、特商法ページの公開先と導線、問い合わせ窓口、利用規約を確定。
- 本番ではカード情報を保持せず、開発環境のキーや固定URLを利用しない。明示承認まで本番は変更しない。

公式資料: https://docs.stripe.com/api/invoices/line_item / https://docs.stripe.com/customer-management/configure-portal / https://docs.stripe.com/billing/subscriptions/webhooks
