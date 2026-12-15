# v178-dev
- User reported real-device offline wardrobe change, dungeon clear/reload and mid-battle restore succeeded. Server confirmed revision advancement and previous snapshot after wardrobe change. Exact dungeon-clear record not isolated.
- Header reordered; status distinguishes confirmed cloud sync, pending, local-only and failure/conflict. No data migrations.
- Suppress cloud/funnel/store/session requests while navigator reports offline; retry initial cloud connection on reconnect/foreground, with backoff (3–60 seconds) for online failures. Existing optimistic revision and session checks retained.
- Static offline shell caches exact public script/style URLs from v178, no API responses or player data. No forced activation of updates. OAuth callback navigation bypasses fallback. First online load must finish caching; browser may evict cache; new draw/online features still need network.
- JS syntax and mocked behavior tests only. Verify Cloudflare deployment, service worker install and actual offline reload on iOS/Android, status transitions and server revision before release. Production unchanged.
