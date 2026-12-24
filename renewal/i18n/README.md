# Giftale localization preview (JA / EN)

Branch: feature/i18n-en-20261225. Updated to the release candidate at e04cb72b357e6fe6d4e17cfbd6ab53ae0db98f7f, including the approved boss encounter and victory slash presentation and sound overlay. This branch is intentionally not merged into any release or active development branch.

## Build and test
1. Prepare an isolated **development** distribution from the v48 source archive or the development build, and apply the existing sound-release overlay first (once). Do not use a production build for public testing.
2. Run `node renewal/i18n/apply.mjs /absolute/path/to/dev/dist`.
3. Run `node renewal/i18n/test.cjs /absolute/path/to/dev/dist`.
4. Serve the isolated distribution on a dedicated dev origin. Google OAuth is not enabled on the new origin; do not add it until reviewed.

The overlay is opt-in; it does **not** change the production build pipeline. When ready for later rollout, integrate applyI18n after the current release overlays, recalculate script hashes, review runtime CSP, and run the full release gate in AGENTS.md before merging.

## Behavior
- Language switch in the persistent header; default browser language (Japanese for ja, otherwise English); preference stored locally as giftale-display-language-v1.
- The existing game state, Japanese canonical names, seeded spell IDs, battle calculations, local/cloud save keys and account identities are unchanged. Original DOM text is retained in weak maps so the same screen can switch back without a rerender, save, reset, or reroll.
- English spell search includes localized labels without replacing canonical Japanese names in storage.
- Approximately 3,100 hand-localized entries plus 1,998 generated romanizations of the existing name pool. Transliteration is provisional, not final naming.
- The presentation layer translates newly inserted UI and selected accessibility attributes. Unknown prose is kept in Japanese, not silently removed or invented. `GiftaleI18n.missing()` reports observed residual strings in development; runtime text-node translation is an interim approach, and long-term localization should move to explicit rendering keys, variable-aware templates, and language-specific content tables.
- Current phase: expanded localization throughout the five story chapters, tutorials, spellbook and talents, combat, towers and elite expeditions, friends and co-op, achievements, wardrobe and shop, notifications, account messages, audio and installation settings. Native dialogs and share-card canvas output are localized. Full end-to-end QA (especially external authentication/checkout and rare generated messages) remains necessary.
- Review custom names, foreign-language input, narrow mobile layout, story dialogue grammar, and title/wardrobe name consistency before release. No database migration is required for this initial overlay.

## Localization pass 2
- Rewrite the opening as natural English, consistent Bestiary button and guide wording, damage/element terminology, singular/plural, and dynamic opening battle log and second awakening.
- Boss presentation comes from the release sound overlay; names and victory captions follow the display language. Other generated logs still require review.

## Localization pass 3 — full-game sweep
- Prefer natural, concise game English; use Bestiary, Spellbook, Gift, Spell Refinement, Co-op, consistent element/area names and readable damage logs.
- Audit extracted Japanese strings from source literals, template fragments, and visible HTML attributes and tested them through the translation runtime. There were 2,474 distinct unresolved candidates before this pass, 596 after it. This is **not** a count of visible untranslated lines: residuals include concatenation fragments, internal logic, and rare generated messages. The audit intentionally preserves unknown text rather than deleting it.
- Added variable-aware combat, story journal, awakening dialog, talent, title and store patterns. The raw save and game rules remain unchanged.
- Includes 57 automated translation cases and language switching assertions. Browser testing should cover later chapter playthroughs, unusual enemy effects, all spell configurations, payment/authentication and external localized notices before production release.
- Keep separate from production; the private preview is a snapshot and not the live service.

Audit command (Node with bundled Acorn): `node renewal/i18n/audit.cjs /absolute/path/to/dev/dist /tmp/giftale-audit.json`.

Browser QA found isolated spell-stat text nodes (HP cost and poison duration). Added explicit translation rules and regression cases; verified language toggling on a live spellbook.
