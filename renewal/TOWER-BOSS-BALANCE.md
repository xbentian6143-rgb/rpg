# Tower boss balance (10–60F)
Development-only change. No production deployment authorized.
The develop branch pre-dates the actual V48 release builder, so this branch carries a guarded overlay and test for integration into the active development release build after branch reconciliation. Do not release the older develop tree as-is.

After all earlier overlays, append to the current renewal/build-v48.mjs:
```js
const {applyTowerBossBalance}=await import('./tower-boss-balance.mjs');
applyTowerBossBalance(out);
```
Before applying, run `node renewal/tower-boss-balance.test.mjs /path/to/unpatched/dist`.
The overlay intentionally fails if the encounter function or entrypoint references differ; rebase the small change rather than replacing current UI, save, or payment code wholesale. Test against the current dev deployment, then confirm production release explicitly before deployment.

Only 12 boss encounters change. Same 5/6 total enemies; weakest two generated adds replaced with distinct ordinary enemies from the preceding nine floors; prefer a void dragon at 40F–60F, with 1000 minimum HP for that dragon only. Bosses, rewards, IDs, normal floors, 70F+ and raid encounters are unchanged. Existing in-progress battles retain their serialized enemy list.

Verified against the 2026-12-27 tower-drop build and later story-revival entrypoint HTML; actual device playtesting and Cloudflare deployment still pending.
