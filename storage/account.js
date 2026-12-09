// Local prototype only. Entitlements are not proof of purchase.
const LEGACY_SAVE_KEY='magic-rpg-grid-v1', ACCOUNT_SAVE_KEY='magic-rpg-account-v1';
function validCharacter(p){return !!p&&Number.isInteger(p.level)&&p.level>=1&&['xp','hp','mp','power'].every(k=>Number.isFinite(p[k]))&&Array.isArray(p.g)&&p.g.length===3&&p.g.every(x=>Number.isFinite(x)&&x>0)&&p.t&&Array.isArray(p.active)&&Array.isArray(p.spells)&&Array.isArray(p.history)&&p.uses&&p.records&&p.seen}
function characterId(){return 'char-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
function newAccount(p,id=characterId()){return {schemaVersion:1,account:{id:null},entitlements:{extraCharacterSlots:0,cosmetics:[]},settings:{theme:'default'},activeCharacterId:id,characters:{[id]:{id,appearance:{},progress:p}}}}
function readAccount(store,create=fresh){let raw=store.getItem(ACCOUNT_SAVE_KEY);if(raw!==null){let a=JSON.parse(raw);if(a.schemaVersion!==1||!a.characters||!validCharacter(a.characters[a.activeCharacterId]?.progress))throw Error('Invalid or unsupported account save');return a}let old=store.getItem(LEGACY_SAVE_KEY),p=old===null?create():JSON.parse(old);if(!validCharacter(p))throw Error('Invalid legacy save');let a=newAccount(p);writeAccount(store,a);return a}
function writeAccount(store,a){store.setItem(ACCOUNT_SAVE_KEY,JSON.stringify(a))}
function characterLimit(a){return 1+Math.max(0,Number.isInteger(a.entitlements.extraCharacterSlots)?a.entitlements.extraCharacterSlots:0)}
function addCharacter(a,create=fresh,id=characterId()){if(Object.keys(a.characters).length>=characterLimit(a)||Object.hasOwn(a.characters,id))return false;a.characters[id]={id,appearance:{},progress:create()};return true}
function selectCharacter(a,id){if(!Object.hasOwn(a.characters,id))return false;a.activeCharacterId=id;return true}
function replaceActiveCharacter(a,create=fresh,id=characterId()){if(Object.hasOwn(a.characters,id))throw Error('Duplicate character ID');let old=a.activeCharacterId;a.characters[id]={id,appearance:{},progress:create()};a.activeCharacterId=id;delete a.characters[old];return a}
