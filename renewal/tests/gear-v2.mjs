// The compact inventory icon intentionally frames one bright bird. Compare
// the full aura against its real layer, while checking the icon separately.
export function gearFixture(code){
 const hook="const shared=k==='outfit'?'':svg.replace";
 if(!code.includes(hook))throw Error('Unexpected gear fixture');
 return code.replace(hook,`if(k==='aura'&&v===9201){
    const flock=vm.runInContext("giftaleCostume.part(hero,'aura',9201).svg",runtime);
    assert.ok(flock.includes('pixel-aura-float')&&flock.includes('pixel-aura-spark'));
    assert.ok(!svg.includes('pixel-aura-')&&svg.includes('#fffef1')&&svg.includes('#20c7c1'));
    assert.ok(+svg.match(/viewBox="[^ ]+ [^ ]+ ([0-9.]+)/)[1]<=24);
    character({...hero,aura:v},[k],name,flock);
    continue;
  }
  `+hook);
}
