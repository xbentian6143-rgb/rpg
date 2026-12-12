# Giftale 開発版：運営配信・ショップ

対象は開発用 Supabase `nzwlwmeqlpbqkkadvuua` のみ。本番へテスト購入 API やサンプル通知を適用しない。

## 運営のお知らせ配信
管理者権限の Supabase SQL 接続から `giftale_store.notices` に1行登録する。公開時刻以降、ログイン済みの全プレイヤー（匿名プレイを含む）の受信箱に表示される。プレイヤーが配信を作成できる RPC は設けていない。公開中の通知は新規ユーザーにも表示される。期限を設定すれば終了後に非表示になる。

例（実行するのは運営が配信を指示した場合だけ）:
```sql
insert into giftale_store.notices(title,body,category,gift_id,published_at,expires_at)
values ('新しい衣装のお知らせ','本文をここに記載','costume','outfit-star',now(),now()+interval '7 days')
returning id,title,published_at,expires_at;
```
gift_id はプレゼントなしの場合 NULL。category: info/dungeon/event/costume。取り下げ: `update giftale_store.notices set active=false where id=...;`。
受取済みの所有権は通知の取り下げでは消えない。公開前・公開済み・期限切れの確認も SQL で行う。

## 商品
- outfit-star: 星詠みのローブ（配布限定）
- outfit-rose: 薔薇の魔道士服（仮価格300円）
- outfit-moon: 月影の旅装（仮価格300円）
- theme-aurora: 極光の夜（仮価格500円）

既存の衣装とテーマは無料のまま。所有権は `giftale_store.ownership` に保管し、通常のセーブとは分離する。テスト購入・プレゼント受取はGoogle等の連携済みアカウントのみ。キャラクター初期化でも所有権は残る。

## 本番化の条件
- buy_test とテスト通知は本番に移さない。
- 実決済のサーバー検証後のみ paid 所有権を付与する。返金、購入復元、価格変更、税務なども設計する。
- セーブ側の外見・テーマと貸出外見について、サーバーで所有権を検証する。現時点の装備制限はクライアント側であり、不正改変防止の完成版ではない。
- Web Push は未実装。購読・同意管理、サーバー配信、失効処理、iOSホーム画面Webアプリでの検証が必要。
