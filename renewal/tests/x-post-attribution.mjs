import assert from 'node:assert/strict';
import {parseXAttribution,applyXAdAttribution} from '../x-ad-attribution.mjs';
import {mkdtempSync,mkdirSync,copyFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import vm from 'node:vm';
for(const c of ['ad-pay','ad-frontier']) assert.equal(parseXAttribution('?utm_source=x&utm_medium=cpc&utm_campaign='+c+'&twclid=private').utm_campaign,c);
const q='?utm_source=twitter&utm_medium=social&utm_campaign=giftale_post&utm_content=20261225_2100&utm_id=post-123';
assert.deepEqual(parseXAttribution(q),{utm_source:'x',utm_medium:'social',utm_campaign:'giftale_post',utm_content:'20261225_2100',utm_id:'post-123'});
for(const t of [q+'&code=secret',q+'&utm_content=other',q.replace('20261225_2100','a%40b.com'),q.replace('20261225_2100','a'.repeat(65))]) assert.equal(parseXAttribution(t).utm_source,null,t);
assert.equal(parseXAttribution(q,'#access_token=test').utm_source,null);

console.log('X campaign and per-post attribution passed');

for(const date of ['20261225','20261226'])assert.equal(parseXAttribution('?v='+date+'&utm_source=x&utm_medium=social&utm_campaign=official').utm_content,'date-'+date);
assert.equal(parseXAttribution('?v=20261225&utm_source=x&utm_medium=social&utm_campaign=official&utm_content=post-a').utm_content,'post-a');
assert.equal(parseXAttribution('?v=invalid&utm_source=x&utm_medium=social&utm_campaign=official').utm_source,null);
