# Giftale development and release workflow

- `develop` is the source of truth for all normal code, asset, and database migration changes. Do not independently edit or cherry-pick the same changes into `main`.
- `main` is the production release branch. Promote tested changes through a `develop` → `main` pull request using a history-preserving merge (not squash or rebase). After deployment, merge `main` back into `develop` or fast-forward `develop` to the released merge commit. Verify neither branch has unreconciled production-only commits. Never force-push either branch.
- Emergency fixes should start from the appropriate branch, then be merged back into the other branch before further development; never leave a production-only hotfix untracked.
- Track every database migration in `supabase/migrations/` before release. Apply and test it in the development project first, then apply the identical reviewed SQL in production as part of the release. Keep environment-specific credentials out of Git.
- Release gate: verify code and DB compatibility, existing save preservation, backup/restore, real OAuth link/switch/cancel/rebind, actual deployed preview and production smoke checks. Do not deploy if unresolved data-loss risk or untested required migrations remain. See `operations/release-reports/` for release-specific checks.
- No production writes or release until the user explicitly authorizes production promotion. Do not confuse GitHub merge success with successful Cloudflare deployment.
