# Checkout diagnostic telemetry

This is an additive final frontend overlay and an isolated database migration. It makes no writes to player saves, ownership, membership, Stripe sessions, or orders. Deployment requires applying the matching migration first. It is intentionally not a new payment flow or a claim that Stripe's hosted page was displayed.

Recorded events are grouped by a random attempt ID and canonical authenticated player:

- `confirm_shown`: confirmation modal opened.
- `confirm_click`: the actual "決済ページへ進む" button was pressed.
- `confirm_cancel`: cancel button, Escape/native dismissal, or external close (reason distinguishes them).
- `prepare_start`: request to create/reuse a checkout session.
- `prepare_error`: preparation failure (dialog, validation guard, API, redirect, or unexpected); fixed safe reason codes only.
- `session_ready`: checkout URL returned, not a page impression.
- `redirect_requested`: validated navigation requested, not proof of page display.
- `no_redirect`: already paid; no new redirect required.

Covers new shop purchases, both monthly-pass join entry points, and the history resume dialog. Guard errors before confirmation have no `confirm_click` event. No raw error messages, card or credential information, and no external URL are recorded. Authenticated canonical owner is resolved server-side, private table has RLS and no client read/write grants, and retries are idempotent. Independent RPC failures do not block payment; a bounded device-local queue retries for up to 7 days for the same authenticated account. Device offline/cleared storage, analytics opt-out, or old client versions may still result in missing events.

Operator queries, exclusively with the analytics exclusion rules in AGENTS.md:

```sql
select owner, attempt_id, min(client_at) as first_at,
       max(product) as product, max(kind) as kind,
       array_agg(event order by client_at) as events,
       array_agg(reason order by client_at) filter(where reason is not null) as reasons
from giftale_v2.checkout_telemetry
where client_at >= now()-interval '1 day'
  and encode(sha256(convert_to(owner::text,'UTF8')),'hex') not in (
    '408a500ccbec161ea49fd492e66a0c1713135283712ebc80611adef5486b50e0',
    '47dfaec2eff20b193656f0f066af5dcc2aa4ff51b0e9d2a6e748a9d703255221')
  and not exists(select 1 from giftale_ops.analytics_account_classification c where c.user_id=owner and c.account_type in ('developer','test'))
group by owner,attempt_id
order by first_at desc;
```

Always also exclude any other confirmed owner/test accounts. Match `order_id` against checkout_orders and Stripe, and distinguish `redirect_requested` from actual Stripe page display. Never use this diagnostic log as the authority for granting a product.
