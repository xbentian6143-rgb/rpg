# Giftale redesign prototype v5.1 — はじまりの冒険

Isolated ten-minute adventure prototype. No production services, Supabase, network saves, or production files changed. Existing Giftale artwork and audio are reused in the standalone build. Open dist/index.html from a static server, or use the existing private Site. Save key giftale-redesign-preview-v5 is separate from all previous prototypes.

## Flow
Awakening (one of four randomly assigned elements; sword or bow), rescue skirmish with an injured autonomous ally, recruit ally, meet a different-element rival, learn one of three innate options, choose rescue or hunt, cave skirmish, guardian boss, personalized result card. No time limit; 10 minutes is a target. Rescue requires releasing the captive and eliminating enemies; hunt has an extra ranged enemy and higher boss HP. Once enemies are defeated, walk freely to the captive. Each battle restores HP/MP. Failure retries the same encounter. After the first ending, a single spell may be strengthened and the same character can accept a new quest in the existing dungeon. No full RPG continuation yet.

## Combat
- C model: spells never directly inflict HP damage. Damage comes from sword (30, range 1), bow (19, range 4), or ally physical attacks. Enchantment applies alongside the first weapon attack and enhances three attacks total, paying MP just once.
- Four initial spells: plant bind (18 MP, strength 60), thunder charge (18 MP, 50% for two attacks), wind gust (16 MP, strength 75, pushes up to 3), earth guard (18 MP, 50% for two incoming hits). Each element has four derived spells; three offered (one guaranteed coat, two randomized).
- Ally acts after hero: choose reachable firing/attacking position, prioritize kills, avoid boss warnings when feasible. Job, name, appearance, personality randomized within compatibility constraints. Shield protects adjacent hero. AI is heuristic, not guaranteed optimal. Control resistance is deterministic, with discovered resistance preview and temporary resistance after full incapacitation.
- Victory statistics track actual HP damage, actual extra weapon/ally damage, control, displacement, actual HP healing and magic prevention, walls, and turns. Results are not rarity or rank. Statistics include retry activity.
- PNG card drawn with canvas; X intent opens a text draft, copy writes text to clipboard, image save downloads PNG, optional native file sharing when supported. The private prototype does not include any public URL in shared text. No social posting performed.
- v5.1 reuses procedural Giftale avatar, monster and terrain artwork from auto-learning/game.js, magic artwork from auto-learning/core/presentation.js, the rock guardian from auto-learning/core/boss-art.js, and synthesized BGM/SFX from auto-learning/core/audio.js. Standalone adapters live in dist/giftale-art.js and dist/giftale-audio.js; no production API is called.
- Action-by-action playback separates immutable presentation frames from the authoritative combat state. Includes source/target highlights, animated movement and attack traces, damage/effect numbers, boss warnings, defeat animations, HP bars, chronological recap, mute/volume controls, 1x/2x and skip. Final combat state is saved before playback to avoid duplicate actions on a reload. The same v5 save key is retained.

## Tests
Run `node tests/redesign.test.cjs` in this directory. Checks 400 generated characters, 48 deterministic adventure routes (4 elements × 2 weapons × 2 objectives × 3 training-option pools), individual casts of all 20 spells, 4 simultaneous coats, effect resistance/discovery and charge-buff behavior. Scripted tactics are not human timing or enjoyment testing.

Run node tests/presentation.test.cjs for artwork coverage, timeline ordering, presentation/state equivalence, and victory ordering. Desktop browser smoke test: awakening → thunder support → ally bonus damage → physical attacks → recruit; no human timing or physical mobile-device validation yet.
