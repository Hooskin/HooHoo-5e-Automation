import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hurlement,itemMacros} from '../scripts/automations/items/index.mjs';
test('Collier compendium configuration',()=>{
    const i=JSON.parse(readFileSync('packData/items/collier-du-molosse.json','utf8'));
    assert.equal(i._id.length,16); assert.equal(i._key,'!items!'+i._id);
    const a=Object.values(i.system.activities)[0];
    assert.equal(a._id.length,16); assert.equal(a.type,'save');
    assert.equal(a.activation.type,'bonus'); assert.equal(a.target.template.type,'cone');
    assert.equal(a.target.template.size,'15'); assert.deepEqual(a.save.ability,['str']);
    assert.deepEqual(a.save.dc,{calculation:'',formula:'13'});
    assert.equal(i.system.uses.max,'1'); assert.deepEqual(i.system.uses.recovery,[]);
    assert.deepEqual(a.consumption.targets,[{type:'itemUses',target:'',value:'1'}]);
    assert.equal(i.flags.cat.macros.roll[0].identifier,itemMacros[0].identifier);
});
test('Hurlement pushes only failed targets, once per token, excluding source and other scenes',async()=>{
    const scene={id:'scene'},source={uuid:'source',actor:{},parent:scene},a={uuid:'a',actor:{},parent:scene},b={uuid:'b',actor:{},parent:scene},other={uuid:'other',actor:{},parent:{id:'other'}};
    const calls=[];globalThis.cat={utils:{tokenUtils:{slideToken:async(t,o)=>calls.push([t.uuid,o])}}};
    const item={uuid:'item',actor:{},system:{identifier:'collier-du-molosse'}};
    const workflow={item,activity:{identifier:'hurlement'},token:{document:source},targets:{documents:[a,b]},failedSaves:{documents:[source,a,a,other]}};
    await hurlement({document:item,workflow});
    assert.deepEqual(calls,[['a',{sourceToken:source,distance:10}]]);
    await hurlement({document:item,workflow:{...workflow,activity:{identifier:'wrong'}}});
    await hurlement({document:item,workflow:{...workflow,failedSaves:undefined}});
    assert.equal(calls.length,1);
});
