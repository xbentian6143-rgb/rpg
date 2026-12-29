-- Run only AFTER the tracking migration has been deployed to the target DB.
-- One row per external recipient's story-clear notice. Counts are actual logged
-- impressions; zero never proves that a pre-release popup was not displayed.
with external_notices as (
 select n.id,n.recipient_id,n.published_at,n.title
 from giftale_store.notices n
 where n.title='ストーリークリア記念イラストを贈ります！'
   and n.recipient_id is not null
   and encode(sha256(convert_to(n.recipient_id::text,'UTF8')),'hex') not in (
    '408a500ccbec161ea49fd492e66a0c1713135283712ebc80611adef5486b50e0',
    '47dfaec2eff20b193656f0f066af5dcc2aa4ff51b0e9d2a6e748a9d703255221'
   )
   and not exists(select 1 from giftale_ops.analytics_account_classification c
    where c.user_id=n.recipient_id and c.account_type='developer')
), popups as (
 select e.uid,e.notice_id,count(*) as shown_count,min(e.shown_at) as first_shown_at,
 max(e.shown_at) as last_shown_at,
 count(*) filter(where e.response='dismiss') as dismiss_count,
 count(*) filter(where e.response='open') as confirm_count,
 max(e.responded_at) filter(where e.response='dismiss') as last_dismiss_at
 from giftale_store.notice_popup_events e
 join external_notices n on n.id=e.notice_id and n.recipient_id=e.uid
 group by e.uid,e.notice_id
)
select n.id as notice_id,n.published_at,
 coalesce(p.shown_count,0) as popup_shown_count,p.first_shown_at,p.last_shown_at,
 coalesce(p.dismiss_count,0) as popup_dismiss_count,p.last_dismiss_at,
 coalesce(p.confirm_count,0) as popup_confirm_count,
 r.read_at,r.image_save_count,r.x_share_count
from external_notices n
left join popups p on p.notice_id=n.id and p.uid=n.recipient_id
left join giftale_store.personal_notice_report r on r.notice_id=n.id and r.recipient_id=n.recipient_id
order by n.published_at,n.id;
