# Giftale development and release workflow

- `develop` is the source of truth for all normal code, asset, and database migration changes. Do not independently edit or cherry-pick the same changes into `main`.
- `main` is the production release branch. Promote tested changes through a `develop` → `main` pull request using a history-preserving merge (not squash or rebase). After deployment, merge `main` back into `develop` or fast-forward `develop` to the released merge commit. Verify neither branch has unreconciled production-only commits. Never force-push either branch.
- Emergency fixes should start from the appropriate branch, then be merged back into the other branch before further development; never leave a production-only hotfix untracked.
- Track every database migration in `supabase/migrations/` before release. Apply and test it in the development project first, then apply the identical reviewed SQL in production as part of the release. Keep environment-specific credentials out of Git.
- Release gate: verify code and DB compatibility, existing save preservation, backup/restore, real OAuth link/switch/cancel/rebind, actual deployed preview and production smoke checks. Do not deploy if unresolved data-loss risk or untested required migrations remain. See `operations/release-reports/` for release-specific checks.
- No production writes or release until the user explicitly authorizes production promotion. Do not confuse GitHub merge success with successful Cloudflare deployment.

## Mandatory external-player analytics exclusions (Giftale production)

- Before every access, acquisition, level/progression, ranking, playtime, retention, funnel, spell-use or other player analysis, consult this rule and exclude the owner's/developer's test accounts. Never classify these as external players. This applies to both historical and current metrics, including anonymous/direct traffic and joined tables.
- Two confirmed owner accounts must ALWAYS be excluded by immutable user ID, regardless of future level, name or login changes. As of 2026-12-17 they were Lv36 (formerly Lv35) and Lv17. Prior reports describing the Lv35/36 owner account as external are incorrect.
- This repository is public, so the exclusion list uses SHA-256 of the canonical lowercase UUID string, not raw account IDs. In Supabase/Postgres queries, filter the base user set before aggregation, using the appropriate `user_id` (or `auth.users.id`) column:

```sql
where encode(sha256(convert_to(user_id::text, 'UTF8')), 'hex') not in (
  '408a500ccbec161ea49fd492e66a0c1713135283712ebc80611adef5486b50e0',
  '47dfaec2eff20b193656f0f066af5dcc2aa4ff51b0e9d2a6e748a9d703255221'
)
```

- Also exclude any other confirmed developer/test accounts from the same base set; preserve existing exclusions. Do not infer developer status from level alone. If other suspected developer IDs cannot be resolved, disclose that limitation rather than labeling unfiltered totals as external-player data.
- Verify that neither of the two confirmed owner accounts occurs in the resulting external-player dataset before reporting. Never output them in external-player lists or counts, even if their level changes. This is a mandatory analysis rule, not a game feature or release change.
