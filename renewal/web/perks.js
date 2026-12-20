// V2 reads the beta reward flags for the active session only. No beta save,
// registration, referral, survey or claim operations are available here.
const pioneerID=9001;
const pioneerParts=[
 ['hat',pioneerID,'原初の旅人の帽子','hat'],['outfit',pioneerID,'原初の旅人の旅装','outfit'],
 ['legColor','#48433e','原初の旅人の脚衣','lower'],['shoeColor','#524136','原初の旅人の革靴','lower'],
 ['cape',pioneerID,'原初の旅人のマント','cape'],['held',pioneerID,'原初の旅人のランタン','held'],['aura',pioneerID,'原初の灯火','aura']
];
const pioneerRewards=['hat','outfit','lower','cape','held','aura'];
function pioneerPart(k,v){return pioneerParts.find(x=>x[0]===k&&x[1]===v)}
function pioneerOwned(k,v){let x=pioneerPart(k,v);return !!x&&pioneerState()?.claimed?.includes(x[3])===true}
function pioneerOwnedParts(k){return pioneerParts.filter(x=>x[0]===k&&pioneerOwned(k,x[1])).map(x=>({v:x[1],name:x[2]}))}
function pioneerOutfits(items){items[pioneerID]=['原初の旅人の旅装',0,'#726d67','#69635e'];return items}
function pioneerPreview(a){return {...a,...Object.fromEntries(pioneerParts.map(x=>[x[0],x[1]])),accessory:0,topColor:undefined}}

let pioneerRequest = null;
let pioneerResult = null;

function pioneerEnabled() { return true }
function pioneerMugenHome() { return '' }
function pioneerReviewPromptCheck() {}
function pioneerReviewDialog() { showNextGuide() }

function pioneerActive(ctx) {
  return !!ctx && !!ctx.uid && giftaleCloudReady && !giftaleCloudConflict &&
    !giftaleResetting && !giftaleRestorePending() && ctx.client === giftaleCloudClient &&
    ctx.uid === giftaleCloudUser && ctx.owner === accountSave &&
    ctx.uid === giftaleAccountOwner(accountSave) && ctx.character === p &&
    accountSave.characters?.[accountSave.activeCharacterId]?.progress === p;
}
function pioneerVerified() { return !!pioneerResult?.perks && pioneerActive(pioneerResult) }
function pioneerState() { return pioneerVerified() ? pioneerResult.perks : null }
function pioneerCount() { return pioneerState()?.claimed.length ?? 0 }

function pioneerSyncTitles({ traveler, dawn }) {
  // These two title IDs and the dawn glow are projections of the response.
  // Do not copy an old character or use local reward flags as credentials.
  const beta = ['tutorial-original-traveler', 'beta-dawn-pioneer'];
  const wanted = beta.filter((_, index) => index ? dawn : traveler);
  const owned = p.titleUnlocked ?? [];
  if (!wanted.length && !owned.some(id => beta.includes(id)) &&
      !beta.includes(p.titleEquipped) && !p.dawnRewardV1) return;
  let changed = titleMigrate(p);
  const kept = (p.titleUnlocked ?? []).filter(id => !beta.includes(id) || wanted.includes(id));
  for (const id of wanted) if (!kept.includes(id)) kept.push(id);
  if (kept.length !== p.titleUnlocked?.length || kept.some((id, i) => p.titleUnlocked[i] !== id)) {
    p.titleUnlocked = kept;
    changed = true;
  }
  if (beta.includes(p.titleEquipped) && !wanted.includes(p.titleEquipped)) {
    p.titleEquipped = '';
    changed = true;
  }
  if (dawn && (!p.dawnRewardV1?.earned || !p.dawnRewardV1.presented)) {
    p.dawnRewardV1 = { earned: true, presented: true };
    changed = true;
  } else if (!dawn && p.dawnRewardV1) {
    delete p.dawnRewardV1;
    changed = true;
  }
  if (changed) save();
}

async function pioneerRefresh() {
  if (pioneerActive(pioneerRequest)) return;
  const ctx = { uid: giftaleCloudUser, client: giftaleCloudClient, owner: accountSave, character: p };
  if (!pioneerActive(ctx)) return;
  pioneerRequest = ctx;
  if (screen === 'pioneer') render();
  try {
    const sameSession = async () => {
      const { data, error } = await ctx.client.auth.getSession();
      return !error && data?.session?.user?.id === ctx.uid &&
        pioneerRequest === ctx && pioneerActive(ctx);
    };
    if (!await sameSession()) throw Error('session changed');
    const { data, error } = await ctx.client.rpc('giftale_v2_perks');
    if (error || !Array.isArray(data?.claimed) || typeof data.traveler !== 'boolean' ||
        typeof data.dawn !== 'boolean' || !await sameSession()) throw Error('unavailable');
    const perks = Object.freeze({
      claimed: Object.freeze(pioneerRewards.filter(key => data.claimed.includes(key))),
      traveler: data.traveler,
      dawn: data.dawn
    });
    pioneerResult = { ...ctx, perks };
    pioneerSyncTitles(perks);
  } catch {
    // Do not revoke or grant anything on an interrupted request.
    if (pioneerRequest === ctx && pioneerActive(ctx)) {
      pioneerResult = { ...ctx, perks: pioneerState(), failed: true };
    }
  } finally {
    if (pioneerRequest === ctx) {
      pioneerRequest = null;
      if (pioneerActive(ctx) && ['pioneer', 'home', 'appearance', 'companionAppearance'].includes(screen)) render();
    }
  }
}
function pioneerOnCloudReady() { return pioneerRefresh() }
function pioneerOpen() {
  go('pioneer');
  if (screen === 'pioneer') void pioneerRefresh();
}
function pioneerHomeCard() {
  const s = pioneerState();
  const total = s ? s.claimed.length + Number(s.traveler) + Number(s.dawn) : 0;
  return '<section class="pioneer-banner"><div><strong>βテスター特典</strong><small>' +
    (total ? '引き継ぎ済み ' + total + ' 件' : '原初の旅人・黎明の開拓者') +
    '</small></div><button onclick="pioneerOpen()">特典を見る</button></section>';
}
function pioneerPage() {
  const s = pioneerState(), busy = pioneerActive(pioneerRequest);
  const failed = pioneerActive(pioneerResult) && pioneerResult.failed;
  const row = (name, detail) => '<article class="pioneer-task"><div><strong>' + name +
    '</strong><span class="pioneer-status">引き継ぎ済み</span></div><small>' + detail + '</small></article>';
  const items = [];
  if (s?.traveler) items.push(row('原初の旅人', '称号'));
  if (s?.dawn) items.push(row('黎明の開拓者', '称号と限定オーラ「始まりの星光」'));
  for (const reward of s?.claimed ?? []) {
    const parts = pioneerParts.filter(x => x[3] === reward);
    items.push(row(parts.map(x => x[2]).join('・'), reward === 'aura' ? '限定オーラ' : '限定衣装'));
  }
  return '<section class="pioneer-page"><button onclick="go(\'home\')">← ホーム</button>' +
    '<h2>βテスター特典</h2><p>β版と同じアカウントで獲得した称号・衣装・オーラを使えます。冒険の進み具合は別々に保存されます。</p>' +
    (busy ? '<p role="status">特典を確認中…</p>' :
     failed ? '<p role="alert">確認できませんでした。通信状況を確認してから再度お試しください。</p>' :
     !s ? '<p role="status">クラウドに接続すると特典を確認できます。</p>' :
     !items.length ? '<p>このアカウントに引き継げる特典はありません。</p>' : '') +
    (items.length ? '<p class="muted">ホームの「称号を選ぶ」「着せ替え」から装備できます。</p>' + items.join('') : '') +
    '<button onclick="pioneerRefresh()"' + (busy ? ' disabled' : '') + '>もう一度確認する</button></section>';
}

function pioneerEquipSet(){if(!pioneerRewards.every(r=>pioneerState()?.claimed?.includes(r)))return;if(screen==='appearance'){let a=pioneerPreview(playerAvatar());if(!wardrobeTransfer(a,p))return;p.avatarAppearance=a;p.auraAuto=false;save();render()}else if(screen==='companionAppearance'&&companionAppearanceDraft){companionAppearanceDraft.next=pioneerPreview(companionAppearanceDraft.next);companionAppearanceDraft.auraAuto=false;render()}}
function pioneerSetRow(a){return pioneerCount()===6&&['appearance','companionAppearance'].includes(screen)?'<h3>βテスター限定</h3><div class="pioneer-hero">'+avatarSVG(pioneerPreview(a),true)+'<div><strong>原初の旅人</strong><button onclick="pioneerEquipSet()">セット装備</button></div></div>':''}
const pioneerDesign={cape:'#5c4c55',hat:'#59524b',lantern:'#8e7040',leather:'#82624a',scarf:'#957865'};
function pioneerCape(a,R,P){if(!pioneerPart("cape",a.cape))return false;
 const o='#292631',c=pioneerDesign.cape,shadow=avatarShade(c,.72),hi=avatarShade(c,1.17);
 P('12,25 36,25 43,30 47,52 43,55 40,53 37,56 33,54 25,56 19,54 15,57 11,54 6,55 1,51 5,30',o);
 P('13,27 35,27 41,31 45,51 43,53 40,51 37,54 33,52 25,54 19,52 15,55 11,52 6,53 3,50 7,31',c);
 P('8,30 13,27 16,29 10,39 7,51 4,49',hi);
 P('32,29 35,27 41,31 45,51 43,53 40,51 35,44',shadow);
 P('4,43 9,41 8,47 5,49',shadow);
 R(4,44,1,2,hi);R(6,45,1,2,hi);R(4,49,2,1,shadow);
 R(42,35,2,4,hi);R(42,36,1,1,shadow);return true;
}
function pioneerBody(a,R,P,c,t,p,s){
 if(a.outfit===pioneerID){const o='#322c29',dark=avatarShade(c,.72),light=avatarShade(c,1.18),leather=pioneerDesign.leather,scarf=pioneerDesign.scarf;
 // Replace the original tidy front detailing with a worn jacket and practical straps.
 P('14,29 34,29 36,34 33,45 26,46 24,44 21,47 14,46 12,34',c);
 P('15,32 22,30 23,39 19,43 14,41',light);
 P('25,31 32,30 34,37 31,43 26,44',dark);
 P('13,28 19,27 26,29 35,28 35,31 28,34 24,32 18,34 12,31',o);
 P('14,28 19,28 26,30 34,29 34,31 28,33 24,31 18,33 13,31',scarf);
 P('27,32 30,31 31,40 28,42 26,40',scarf);
 R(29,34,1,4,avatarShade(scarf,.72));
 // A diagonal carry strap and leather pouch.
 P('14,28 17,28 34,43 32,45 29,43 13,30',o);
 P('15,29 17,29 33,43 31,43',leather);
 R(21,35,3,3,'#756c53');R(22,36,1,1,o);
 R(13,42,21,2,o);R(14,42,19,1,leather);R(24,41,4,3,'#8d7752');R(25,42,2,1,o);
 R(12,41,7,7,o);R(13,42,5,5,leather);R(13,42,5,1,avatarShade(leather,1.3));R(15,44,1,2,'#8d7752');
 // Patched sleeves, fabric creases and mud scuffs.
 R(9,35,3,4,dark);R(9,36,3,1,light);R(35,36,3,4,dark);R(35,37,3,1,light);
 R(15,37,3,2,dark);R(16,37,1,1,light);R(31,39,2,2,light);R(32,40,1,1,dark);
 }if(pioneerPart("legColor",a.legColor)){R(17,48,3,2,avatarShade(p,1.22));R(17,49,1,1,avatarShade(p,.7));R(28,50,2,1,'#77634a');
 }if(pioneerPart('shoeColor',a.shoeColor)){R(12,52,4,1,'#847058');R(30,53,5,1,'#847058');}
}
function pioneerAura(i,R,P,v){if(i!==pioneerID)return false;
 const pts=[[4,18],[43,12],[2,38],[47,51]];
 v.push('<g opacity=".85">');
 for(const [x,y] of pts){R(x-1,y,3,1,'#c0a169');R(x,y-1,1,3,'#e7cb8b');R(x,y,1,1,'#f6e3b7')}
 v.push('</g>');return true;
}
function pioneerHeld(i,R,P,skin){if(i!==pioneerID)return false;
 const o='#292631',m=pioneerDesign.lantern;
 // Grip and carry handle, then lantern housing.
 R(37,40,3,2,o);R(39,38,5,2,o);R(38,39,2,4,o);R(43,39,2,4,o);R(39,39,4,1,m);
 P('39,42 44,42 47,45 47,52 45,54 38,54 36,52 36,45',o);
 P('40,44 43,44 45,46 45,51 44,52 39,52 38,51 38,46','#edc77c');
 R(39,46,5,5,'#ffdd84');R(40,47,3,4,'#fff1b0');R(41,48,2,3,'#fffbd9');
 R(37,44,9,1,m);R(37,52,9,1,m);R(38,45,1,7,m);R(44,45,1,7,m);R(41,45,1,7,avatarShade(m,.75));
 R(37,40,2,2,skin||'#e0ac82');return true;
}
function pioneerHat(a,R,P){if(a.hat!==pioneerID)return;
 const o='#302a2a',c=pioneerDesign.hat,t=pioneerDesign.leather,hi=avatarShade(c,1.22),dark=avatarShade(c,.73);
  P('5,12 9,7 16,4 22,1 29,2 35,5 40,10 42,13 37,15 11,14 7,15',o);
 P('8,12 12,8 17,6 22,3 28,4 34,7 38,11 39,13 37,13 10,12',c);
 P('12,9 17,6 22,3 27,4 23,6 17,7',hi);
 P('9,11 22,10 38,12 37,14 10,13',t);
 R(15,10,3,2,'#7c7058');R(16,10,1,1,c);R(27,5,3,2,dark);R(28,6,1,1,hi);
}
