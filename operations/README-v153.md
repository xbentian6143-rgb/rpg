# Giftale v153 release operations

## Dashboard (administrator only)
1. Open development Supabase SQL Editor. Run `play-analytics-v153.sql` (SELECT only).
2. Copy the result's report JSON into `dashboard-v153.html` opened locally. No network request, token or persistence is required. Do not publish this file with actual report data.
3. Read feedback and error counts alongside the play metrics. Counts are cumulative from latest cloud saves, not server-verified events. Feedback is limited to 30 reports/account and may disappear after account reset or overwritten saves. Before public beta, move feedback to a dedicated authenticated inbox and establish retention/deletion rules.

## Release checks
- Mocked local storage: round trip, previous backup, corruption rejection and recovery, retained damaged data, bounded feedback.
- Mocked cloud adapter: optimistic revision compare, offline retry, local data preservation, update during write, competing revision pause, busy/reset guards, permission errors.
- Real-device checks still required: iOS native image sharing, X intent, PNG saving, offline/reconnect, Safari storage quota, OAuth switching, two-device conflict, interrupted battle resume, reduced motion, Cloudflare deployment.
- No production writes or gameplay balance changes. Do not merge to main before QA.
