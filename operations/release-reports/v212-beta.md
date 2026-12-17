# v212 beta release

- v211 Stripe sandbox implementation preserved at commit 9f0aafadedbc8629e3ed208ef9389993d5604d00; development test purchases remain enabled.
- Production: shop browsing, previews, existing ownership only; giftaleBetaProduction blocks purchases and storeStripeDev allows only the development host. Production giftale_store.api rejects buy_test. Do not deploy giftale-checkout to production or install live credentials during beta. Payment ledger migrations are inert, service-role only.
- To resume sandbox testing, simply use the development host; no revert or database migration is needed. To launch actual payments, separately approve live onboarding, production-only configuration, webhook and fulfillment validation, and legal disclosures; do not merely remove the beta gate.
- Original Traveler beta campaign enabled on hosted environments; campaign migrations applied first. Production save/ownership snapshot: giftale_ops.release_v212_saves and release_v212_ownership, with access restricted.
- Save format and battle/wardrobe logic otherwise unchanged from tested development commits. Full payment tests remain sandbox-only.
