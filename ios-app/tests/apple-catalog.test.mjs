import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../billing/apple-catalog-draft.json',import.meta.url)));
test('Apple app and monthly pass match the actual registered record, but are not live',()=>{
  assert.equal(d.bundleId,'games.giftale.app');assert.equal(d.appleAppId,'6852923416');
  assert.equal(d.subscription.productId,'games.giftale.app.pass.monthly');
  assert.equal(d.subscription.appleProductId,'6852924067');
  assert.equal(d.subscription.targetPriceJPY,500);assert.equal(d.subscription.duration,'P1M');
  assert.equal(d.subscription.status,'registered-draft');
});
test('one-to-one draft SKU mapping: no shared generic currency or missing items',()=>{
  const seen=new Set(), game=new Set(),counts={};
  for(const p of d.oneTimeProducts){
    assert.equal(p.status,['theme-abyss','star-held','set-star','theme-stars'].includes(p.gameProductId)?'registered-draft':'unregistered');
    assert.equal(p.productId,`${d.bundleId}.item.${p.gameProductId.replaceAll('-','_')}`);
    assert.match(p.productId,/^[A-Za-z0-9._]{1,100}$/);
    assert.ok(p.referenceName.length<=64 && p.displayName.length<=30);
    assert.ok(!seen.has(p.productId)&&!game.has(p.gameProductId));
    seen.add(p.productId);game.add(p.gameProductId);
    counts[p.kind+':'+p.targetPriceJPY]=(counts[p.kind+':'+p.targetPriceJPY]||0)+1;
    assert.equal(p.type,p.kind==='theme'?'nonConsumable':'consumable');
    if(p.kind==='part')assert.deepEqual(Object.keys(p.wardrobeParts),[p.gameProductId]);
    if(p.kind==='bundle')assert.ok(Object.keys(p.wardrobeParts).length>1);
  }
  assert.equal(seen.size,279);
  assert.deepEqual(counts,{'part:100':129,'part:200':102,'bundle:600':22,'bundle:500':24,'theme:500':2});
});

test('abyss is a registered draft permanent 500 yen theme, not live',()=>{
  const p=d.oneTimeProducts.find(x=>x.gameProductId==='theme-abyss');
  assert.equal(p.displayName,'深淵');assert.equal(p.targetPriceJPY,500);assert.equal(p.type,'nonConsumable');assert.equal(p.status,'registered-draft');assert.equal(p.appleProductId,'6853280709');assert.deepEqual(p.wardrobeParts,{});
});
