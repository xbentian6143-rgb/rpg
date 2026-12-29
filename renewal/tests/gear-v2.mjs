// The compact inventory icon intentionally frames a single letter. Compare
// the full aura against its real layer, while checking the icon separately.
export function gearFixture(code){
 const hook="const shared=k==='outfit'?'':svg.replace";
 if(!code.includes(hook))throw Error('Unexpected gear fixture');
 return code.replace(hook,`if(k==='aura'&&v===9201){
    const letters=vm.runInContext("giftaleCostume.part(hero,'aura',9201).svg",runtime);
    assert.ok(letters.includes('pixel-aura-float')&&!/pixel-aura-(spark|flicker)|opacity=/.test(letters));
    assert.ok(!svg.includes('pixel-aura-')&&svg.includes('#f3e6ca')&&svg.includes('#a54d38'));
    assert.ok(+svg.match(/viewBox="[^ ]+ [^ ]+ ([0-9.]+)/)[1]<=24);
    character({...hero,aura:v},[k],name,letters);
    continue;
  }
  `+hook);
}
