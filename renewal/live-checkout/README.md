# Giftale v2 production payment preparation (not activated)

Isolated production handler for existing giftale-v2-checkout Supabase Edge Function and existing v2 DB RPCs. API/SDK pinned to the sandbox-validated versions. Never deploy this handler into development. Sales default to OFF; signed existing live events and ticket redemptions can continue when sales are paused. Production catalogue remains disabled until release approval. No credentials are committed here.

## Before enabling sales
1. Confirm actual Stripe live account, charges/payouts enabled and required verification complete.
2. Create or verify one active recurring price for Giftale Subscription Pass: JPY 500/month, quantity one. Confirm display price/tax configuration and receipts; do not turn on automatic tax without reviewing registration and applicable tax handling.
3. Configure a live customer portal (cancel at period end, payment method changes, invoice history; no plan switches).
4. Configure minimum-permission live restricted key for Checkout Sessions read/write, Prices read, Subscriptions read, Invoices read, Invoice Payments read, Payment Intents read, Charges read, Customer Portal Sessions write. Verify against actual runtime requirements.
5. Configure a live signed webhook for checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, checkout.session.expired, invoice.paid, invoice.payment_failed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, charge.refunded, charge.dispute.created, charge.dispute.closed, radar.early_fraud_warning.created. Pin event/API version consistently. Confirm endpoint points only to production project.
6. Set only in production secret store: GIFTALE_V2_STRIPE_LIVE_RESTRICTED_KEY, GIFTALE_V2_STRIPE_LIVE_WEBHOOK_SECRET, GIFTALE_V2_STRIPE_LIVE_MEMBERSHIP_PRICE_ID, GIFTALE_V2_STRIPE_LIVE_PORTAL_CONFIGURATION_ID. Keep GIFTALE_V2_STRIPE_LIVE_SALES_ENABLED=false. Deploy only when these are configured. Verify webhook signature handling and no public sale.
7. Coordinate an explicitly authorized live smoke purchase with a controlled access mechanism before general availability. Check exact total, checkout return, signed webhook, idempotent credit and membership grant, portal, and ownership. Verify production client paywall and live catalogue separately; do not enable them before verification. Save rollback instructions and monitor errors. A real purchase is not a sandbox test.
8. Only after approval enable the live sales secret, DB catalogue and public UI consistently. To stop new sales, disable sales gate and catalogue; preserve webhook processing and existing entitlements.

Local mock test: node live-checkout.test.mjs. This does not prove Stripe API calls or Deno bundling/deployment work, nor replace real end-to-end verification.
