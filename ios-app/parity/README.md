# Pinned common game content: 2027-01-03
The observed production Web release ID was ee07902182754571. The manifest
captures its active hashed JS/CSS references in the root, chapter6-battle and
sparring HTML (188 + 126 references). The iOS builder reconstructs the reviewed
Web-shaped staging tree, verifies actual file SHA-256 prefixes and release ID,
then applies native-only adapters. No hosted live executable runs inside the
app. The builder uses the same source pipeline, not a separate game fork.
The later campaign rule guide is the exact observed public Web content with
the default-rule lookup and campaign-specific automatic-defense explanation
corrected. The final iOS assets receive their own cache hashes.

Native exclusions are intentional: production origin/keys, web callback and
checkout clients, seasonal sale/trial/Stripe, web-only analytics, and live
campaign endpoints. The isolated dev endpoint is not a claim of production
server readiness. QA retains the existing sandbox save namespace and Apple
receipt gate, plus development-only practice. Game Center and new subscription
transactions are deferred; historical entitlement state is not deleted.

For the next update, first review the live Web release ID and all intervening
common sources; regenerate the manifest from actual active HTML, compare the
staging tree, and rerun both offline and Sandbox test matrices. An unchanged
release ID with changed references is a build error. Never update the manifest
merely to hide a failed hash check. Do not automatically publish or deploy.
