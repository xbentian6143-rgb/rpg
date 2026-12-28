# Personal notice popup telemetry (2026-12-28)

The existing popup says 「新しいお知らせ」 and offers 「お知らせを確認する」 and 「あとで」. The new tracking is distinct from opening a notice's detail in the inbox. It applies to all personal notices, including story-clear illustrations.

- `shown`: recorded only on the visible dialog's first animation frame. A button action also implies a display and creates the same unique popup row if necessary.
- `dismiss`: explicit 「あとで」 click only; automatic dismissal (account switch, refresh, etc.) is not recorded as a click.
- `open`: explicit 「お知らせを確認する」 click; this does not mark any notice as read.
- Each popup instance has a random UUID and an exact snapshot of unread personal notice IDs. Multiple notices in one popup are attributed individually; retrying the same popup does not inflate counts.
- Older clients and network interruptions can undercount; no retrospective backfill, no changes to the UI, reads, save, purchases or login. If the new summary RPC is unavailable, the existing summary continues to work.

Migration: `supabase/migrations/20261228003000_giftale_notice_popup_tracking.sql`.
Report: `operations/story-clear-notice-popup-report.sql`.
Release pipeline applies the overlay after the checks for the existing home layout, keeping the pinned baseline files intact.

## Development verification

- `node renewal/notice-popup-tracking/test.cjs` verifies actual notification script logic in a mock browser environment.
- Built the latest complete release candidate locally without deploying or accessing player saves. Applied the existing home layout then the new tracking overlay; verified both active HTML references and ran the same test against the generated script.
- Ran the SQL migration on **giftale-dev** only. `test-db.sql` used fake users/notices in a rollback transaction; verified ownership, duplicate suppression, dismiss/open distinction, no implicit read, no direct table access. Verified RLS enabled, anonymous RPC denied, authenticated wrapper allowed, zero test rows and users remaining.
- Development DB still has the old mailbox (no recipient_id or personal API). The test temporarily creates the missing column inside its rolled-back transaction. No change to the legacy mailbox was retained: RPC returns unsupported until the personal notice schema is available. The hosted development site was not replaced; the current release candidate was tested locally only.
- Do not promote to production until explicitly approved, then apply identical migration before releasing the frontend. No production writes or rollout performed.
