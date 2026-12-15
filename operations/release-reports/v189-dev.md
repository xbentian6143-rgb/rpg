# v189 release candidate (2026-12-16 JST)

- Based on develop v187 plus reconciled production v188 acquisition funnel. No new game logic in this release-candidate commit. Version and offline-cache ID updated together.
- Production read-only preflight: 8 saves, zero malformed structures. Prior current-branch preflight reported no owner mismatch or duplicate character IDs.
- Production DB transaction temporarily applied the four outstanding reviewed save-guard migrations (the funnel already exists), then ran `operations/tests/db-guard-funnel-v176.sql`. All DB assertions passed; transaction rolled back. Follow-up confirmed 8 saves, no synthetic users, no new backup table. No production migration committed.
- JS syntax parsed for game, account, release, funnel, service worker; local-save mock backup assertions (2) passed. Static script/stylesheet and SW cache manifest match. Funnel mock rerun not completed because the tool environment lacks URL globals.
- BLOCKED: no verified off-site backup/restore drill, live Cloudflare preview unavailable to this session, and real OAuth switch/cancel/rebind and save preservation not all verified. Do not mark ready or merge until these release gates pass. No production code or persistent DB changes made.
