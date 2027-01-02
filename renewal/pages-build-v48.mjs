import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const sha=process.env.CF_PAGES_COMMIT_SHA;
if(process.env.CF_PAGES_BRANCH!=='giftale-release-v48-candidate-20261223'||!sha||!(/^[a-f0-9]{40}$/.test(sha))||sha!==process.env.GIFTALE_RELEASE_SHA)throw Error('Release branch or approved SHA mismatch');
if(process.env.GIFTALE_RELEASE_PHASE!=='live')throw Error('Release explicitly not enabled');
const out=resolve(here,'../release-v48-dist');
const env={...process.env,GIFTALE_V48_OUTPUT:out,GIFTALE_RELEASE_PUBLIC_KEY:process.env.GIFTALE_V2_PUBLISHABLE_KEY};
delete env.GIFTALE_V48_SOURCE;
execFileSync(process.execPath,[resolve(here,'build-v48.mjs')],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'test-v48-release.cjs'),out],{env:{...env,FULL_RELEASE:'1'},stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tests/sync-load.cjs'),out],{env,stdio:'inherit'});



for(const test of ['title-entry','early-battle-help','first-cave-objective','first-cave-stairs','slime-battle-intro','stairs-cinema','tutorial-aim-copy'])execFileSync(process.execPath,[resolve(here,'tests/onboarding-ux',test+'.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'notice-delivery.test.cjs')],{env,stdio:'inherit'});

for(const test of ['detail-analysis','feature-announcements','guild-ranking','honor-share','production'])execFileSync(process.execPath,[resolve(here,'tests/adventure-features',test+'.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tests/custom-dialogs.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'monetization-funnel.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tutorial-compact.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'battle-awakening-viewport.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'guild-ranking-loading.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tower-drop.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'x-viewport-safe.test.cjs'),out],{env,stdio:'inherit'});

// Apply the scoped revival overlay only after every existing production check.
const {applyStoryRevival}=await import('./story-revival-overlay.mjs');applyStoryRevival(out);
execFileSync(process.execPath,[resolve(here,'story-revival.test.cjs'),out],{env,stdio:'inherit'});

// Only after all existing release checks: validate then apply the scoped tower encounter overlay.
execFileSync(process.execPath,[resolve(here,'tower-boss-balance.test.mjs'),out],{env,stdio:'inherit'});
const {applyTowerBossBalance}=await import('./tower-boss-balance.mjs');applyTowerBossBalance(out);

// Preserve every previous release check and apply only the verified UI overlay.
const {applyHomeLayout}=await import('./home-layout-20261228/apply.mjs');applyHomeLayout(out);
for(const test of ['test-home.cjs','test-workshop.cjs','test-refresh.cjs','test-contract.cjs'])execFileSync(process.execPath,[resolve(here,'home-layout-20261228',test),out],{env,stdio:'inherit'});

// Notice popup telemetry only; apply after the frozen home layout patches.
const {applyNoticePopupTracking}=await import('./notice-popup-tracking/apply.mjs');applyNoticePopupTracking(out);
execFileSync(process.execPath,[resolve(here,'notice-popup-tracking/test.cjs'),out],{env,stdio:'inherit'});

// Only after all earlier release checks: change raid/story drops and the raid copy equip limit.
const {applyWardrobeDrops}=await import('./wardrobe-drop-20261228.mjs');applyWardrobeDrops(out);
execFileSync(process.execPath,[resolve(here,'wardrobe-drop-20261228.test.cjs'),out],{env,stdio:'inherit'});

// Targeted raid tiers and symmetric emission-ray fix; all existing release tests run first.
const {applyRaidLevels}=await import('./raid-levels-20261229/apply.mjs');applyRaidLevels(out);
execFileSync(process.execPath,[resolve(here,'raid-levels-20261229/test.cjs'),out],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'raid-levels-20261229/sparring.test.cjs')],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'raid-levels-20261229/sparring-turn-order.test.cjs')],{env,stdio:'inherit'});

// Preserve the independent deployed hotfix contracts, then integrate both
// the previous history entry and checkout preparation with the new shop.
execFileSync(process.execPath,[resolve(here,'hotfix-20261230/test.mjs')],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'checkout-preparation/test.mjs')],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'live-checkout/checkout-hotfix.test.mjs')],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'release-20261229/test.cjs'),out],{env,stdio:'inherit'});
const {applyReleaseComponents}=await import('./release-20261229/apply.mjs');
// Freeze the date of the already published 2026-12-30 hotfix and telemetry.
const publishedAt='2026-12-30';
applyReleaseComponents(out,{publishedAt});
const {applySparringLive}=await import('./sparring-live-20261229/apply.mjs');applySparringLive(out);
execFileSync(process.execPath,[resolve(here,'sparring-live-20261229/receipt.test.cjs')],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'sparring-live-20261229/integration.test.cjs'),out],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'sparring-live-20261229/visit-prep.test.cjs')],{env,stdio:'inherit'});
const {applyCombinedCheckoutAndHistory,finalizeCombinedEntry}=await import('./combined-release-20261230/apply.mjs');
applyCombinedCheckoutAndHistory(out);

// Final UI overlay: apply after all game-script overlays, including live sparring.
const {applyHomeOnboarding}=await import('./home-onboarding-20261230/apply.mjs');applyHomeOnboarding(out);
execFileSync(process.execPath,[resolve(here,'home-onboarding-20261230/test.cjs'),out],{env,stdio:'inherit'});

finalizeCombinedEntry(out);
execFileSync(process.execPath,[resolve(here,'combined-release-20261230/test.cjs'),out],{env,stdio:'inherit'});

// Add separate, non-blocking checkout diagnostics after the frozen release contracts.
const {applyCheckoutTelemetry}=await import('./checkout-telemetry/apply.mjs');
applyCheckoutTelemetry(out,{publishedAt});
execFileSync(process.execPath,[resolve(here,'checkout-telemetry/test.mjs'),out,'--final'],{env,stdio:'inherit'});


// Add guest-link purchase CTA only after all checkout diagnostic regression checks.
const {applyShopGoogleLink}=await import('./shop-google-link/apply.mjs');applyShopGoogleLink(out);
execFileSync(process.execPath,[resolve(here,'shop-google-link/test.mjs'),out],{env,stdio:'inherit'});

// Stage 1 only, after all existing production gates. Run the overlay contract on a copy first.
execFileSync(process.execPath,[resolve(here,'territory-stage1/overlay.test.mjs'),out],{env,stdio:'inherit'});
const {applyTerritoryStage1}=await import('./territory-stage1/apply.mjs');
applyTerritoryStage1(out,{publishedAt:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'})});
execFileSync(process.execPath,[resolve(here,'territory-stage1/training.test.cjs'),out],{env,stdio:'inherit'});

// Theme artwork only, with a pre-overlay baseline to protect every commerce and save path.
const {mkdtempSync,cpSync,rmSync}=await import('node:fs');
const {tmpdir}=await import('node:os');
const baseline=mkdtempSync(resolve(tmpdir(),'giftale-theme-baseline-'));
try{
 cpSync(out,baseline,{recursive:true});
 const {applyThemeFeedback}=await import('./theme-background-feedback/apply.mjs');
 applyThemeFeedback(out);
 execFileSync(process.execPath,[resolve(here,'theme-background-feedback/test.mjs'),out,baseline],{env,stdio:'inherit'});
}finally{rmSync(baseline,{recursive:true,force:true})}

// Refresh only public brand artwork after every preceding release check.
const brandBaseline=mkdtempSync(resolve(tmpdir(),'giftale-brand-baseline-'));
try{
 cpSync(out,brandBaseline,{recursive:true});
 const {applyBrandRefresh}=await import('./brand-refresh-20261231/apply.mjs');
 applyBrandRefresh(out);
 execFileSync(process.execPath,[resolve(here,'brand-refresh-20261231/test.mjs'),out,brandBaseline],{stdio:'inherit'});
}finally{rmSync(brandBaseline,{recursive:true,force:true})}

// Final production overlays, verified independently and together before release.
execFileSync(process.execPath,[resolve(here,'newyear-20270101/test.mjs')],{env,stdio:'inherit'});
const {applyNewYear}=await import('./newyear-20270101/apply.mjs');applyNewYear(out);
const {applyTerritoryBeta}=await import('./territory-beta-20270101/apply.mjs');applyTerritoryBeta(out);
for(const script of ['newyear/client.js','core/store-newyear-20270101.js','ui/home-layout-newyear-20270101.js','territory/live.js','chapter6-battle/engine.js','chapter6-battle/ui.js'])execFileSync(process.execPath,['--check',resolve(out,script)],{stdio:'inherit'});
console.log('Final New Year and closed Territory beta integration checks OK');

// Scoped time-attribute slot restoration and native mobile spellbook scrolling.
const {applyTimeExtraAndMagicScroll}=await import('./time-extra-20270101/apply.mjs');
applyTimeExtraAndMagicScroll(out);
for(const test of ['time.test.cjs','scroll.test.cjs'])execFileSync(process.execPath,[resolve(here,'time-extra-20270101',test),out],{env,stdio:'inherit'});

// Recover interrupted current-account links without consuming a different tab's
// OAuth credentials; spell details are read-only and share the current book model.
const {applyAccountMagic}=await import('./account-magic-20270102/apply.mjs');
applyAccountMagic(out);
execFileSync(process.execPath,[resolve(here,'account-magic-20270102/test.cjs'),out],{env,stdio:'inherit'});

// Single Google-link entry with isolated PKCE and the existing immutable-owner transfer RPC.
const {applyUnifiedGoogleLink}=await import('./unified-google-link-20270102/apply.mjs');
applyUnifiedGoogleLink(out);
execFileSync(process.execPath,[resolve(here,'unified-google-link-20270102/test.cjs'),out],{env,stdio:'inherit'});

// Keep the home tutorial's required Next button visible even with campaign banners.
const {applyOnboardingFinish}=await import('./onboarding-finish-20270102/apply.mjs');
applyOnboardingFinish(out);
execFileSync(process.execPath,[resolve(here,'onboarding-finish-20270102/test.cjs'),out],{env,stdio:'inherit'});

// Verify the result screen against the final compiled territory assets.
execFileSync(process.execPath,[resolve(here,'territory-beta-20270101/result.test.mjs'),out],{env,stdio:'inherit'});

// Second territory campaign: apply only after all existing release checks pass.
// The DB and Edge function must be independently approved and prepared first.
const {applyCampaignRelease}=await import('./territory-campaign-v2/apply-release.mjs');
applyCampaignRelease(out);
for(const test of ['campaign.test.cjs','auto-guard.test.cjs','battle-history.test.cjs','handler.test.mjs','campaign-2-qa.test.mjs'])execFileSync(process.execPath,[resolve(here,'territory-campaign-v2',test)],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'territory-campaign-v2/result.test.mjs'),out],{env,stdio:'inherit'});
