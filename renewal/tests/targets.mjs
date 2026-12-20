import {strict as assert} from 'node:assert';
import {settings} from '../targets.mjs';
const [prodKey,devKey]=[process.env.GIFTALE_V2_PUBLISHABLE_KEY,process.env.GIFTALE_DEV_PUBLISHABLE_KEY];
const dev={url:'https://nzwlwmeqlpbqkkadvuua.supabase.co',key:devKey};
const prod={url:'https://hyofjttopgcaroabclpt.supabase.co',key:prodKey,
 target:'release',googleOrigin:'https://giftale.games'};
for(const input of [
 {...dev,key:'sb_secret_invalid'}, {...prod,key:'sb_secret_invalid'}, {...prod,googleOrigin:''}, {...prod,googleOrigin:'https://play.giftale.games'},
 {...prod,googleOrigin:prod.googleOrigin+'/'}, {...prod,googleOrigin:'https://beta.giftale.games'},
 {...prod,googleOrigin:'https://giftale.games.evil.invalid'},
 {...dev,googleOrigin:prod.googleOrigin}, {...prod,target:'development'},
 {...dev,target:'release'}, {...dev,target:'unknown'}, {...dev,key:'sb_publishable_fake'},
 {...prod,key:devKey},{...dev,key:prodKey}
])assert.throws(()=>settings(input));
if(prodKey&&devKey){
 assert.equal(settings(prod).release,true);
 assert.equal(settings(dev).release,false);
 assert.equal(settings({...dev,googleOrigin:'https://giftale-v2-check.poeticanvil18.chatgpt.site'}).release,false);
}
console.log('Deployment target guards passed');
