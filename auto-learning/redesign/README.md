# Giftale 序盤再設計・テスト版

独立したプレイテスト用の序盤。既存 Giftale 本番／develop／Supabase とは接続しない。公開プレビューは owner-only Site を利用する。セーブは browser localStorage の専用キー `giftale-redesign-preview-v1` のみ。

## 体験範囲
- 1種類の固有魔法。現行 talents / growth / learningPerformance / learningApplyEffect / learningTunePreview を元コードから同梱し、初期魔法のみ使用可能性を検査して生成。
- HP・MP・魔力・防御の合計400（85+60×成長配分を端数調整）。無属性魔力弾、威力20×魔力/100・MP0・射程2、改良不可。
- 相性を実性能で評価した仲間。異属性＋片方にダメージ60以上を保証し、上位候補から確定。1,000名称/性別の元カタログを使用。
- 初期構築コスト10〜13、希少14、消費MP<=最大MPの40%、射程・威力をチェック（例外の希少魔法等は威力基準を緩和）。単点・直線・扇・十字・四角・ひし形。初回は空間、設置・オーラを対象外にする。
- 7×7ターン制、移動2マス、魔力生成20%/階層3回、休息10%/階層3回。初期耐性100/125/150%、ボス予告攻撃。2Fクリア後に現行の改良計算による選択、3Fクリア後Lv2・非重複属性の魔法習得。
- 既存ゲームと同じ計算式を使うが、序盤検証用の独立UI・簡略化した敵AI・戦闘操作。既存の本編、OAuth、マネタイズ、魔法陣ミニゲーム、既存セーブ移行は未接続。後続実装はユーザーによる序盤評価の後に行う。

## 検証
`node tests/redesign.test.cjs`（Site checkout）または `node auto-learning/redesign/tests/redesign.test.cjs`（GitHub checkout）。
現行計算式による100シードの初期生成、24パーティーの自動戦闘、改良、Lv2・2つ目の魔法習得を確認。
