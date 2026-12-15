# v183-dev
- Incident: distinct linked accounts A and B had the same character after account switch; A's previous snapshot also overwritten. Added DB binding guard in dev, tested rejected A wrong character and accepted B legacy save in rollback. No repair performed.
- Durable switch pending flag, block local/cloud saves during switching, bind local payload to verified owner, check current auth and marker before flush, check remote character binding before claiming normal play session, archive local before restore; guard against known duplicate A/B restore. Read-only recovery export page.
- Four syntax checks and eight helper/static assertions passed. Actual OAuth browser switch and data recovery remain unverified; production unchanged.
