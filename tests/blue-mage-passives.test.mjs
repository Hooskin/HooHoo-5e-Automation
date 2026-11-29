import test from 'node:test';
import assert from 'node:assert/strict';
import {PASSIVES,passiveChanges,passiveData,desiredPassives,syncPassives} from '../scripts/automations/classes/blue-mage/passives.mjs';
const M='hoohoo-5e-automation';
const collection=entries=>Object.assign(entries,{get(id){return this.find(x=>x.id===id);}});
const effect=d=>({...d,id:d._id,getFlag(scope,key){return this.flags?.[scope]?.[key];},toObject(){return this;},async update(data){Object.assign(this,data);}});
const item=(id,prepared=1)=>({type:'spell',uuid:'Actor.a.Item.'+id,system:{identifier:id,sourceItem:'class:blue-mage',prepared}});
const cls=level=>({type:'class',system:{identifier:'blue-mage',levels:level}});
globalThis.CONFIG={DND5E:{spellPreparationStates:{prepared:{value:1},always:{value:2}}}};
test('Passive mechanics use native D&D 5e fields, minimum proficiencies and fixed AC',()=>{
    assert.equal(Object.keys(PASSIVES).length,6);
    assert.deepEqual(passiveChanges('goblins-operations').map(c=>[c.key,c.type,c.value]),[['system.skills.slt.value','upgrade',1],['system.skills.ste.value','upgrade',1]]);
    assert.equal(passiveChanges('adamantoise-shell')[0].value,17);
    assert.equal(passiveChanges('gremlins-tongue')[0].key,'system.skills.dec.value');
    const a={system:{attributes:{senses:{units:'ft'}}}};
    const c=passiveChanges('bats-echolocation',a)[0];assert.equal(c.value,30);assert.equal(JSON.parse(c.conditions).v.k,'statuses.deafened');
    assert.equal(passiveChanges('antlions-antennae',a)[0].value,30);
    assert.equal(passiveChanges('sahagins-gills')[0].value,'@attributes.movement.speed');
    assert.ok(Object.values(PASSIVES).every(s=>s.effectId.length===16));
});
test('Only eligible and attuned mimicries grant passive effects; sync is idempotent',async()=>{
    const g=item('goblins-operations'),t=item('gremlins-tongue'),b=item('bats-echolocation');
    const c=cls(3);
    const a={uuid:'Actor.a',type:'character',isOwner:true,items:[c,g,t,b],effects:collection([]),
        async createEmbeddedDocuments(type,entries){this.effects.push(...entries.map(effect));},
        async deleteEmbeddedDocuments(type,ids){this.effects=collection(this.effects.filter(e=>!ids.includes(e.id)));}};
    assert.deepEqual([...desiredPassives(a).keys()],['goblins-operations','gremlins-tongue']);
    await Promise.all([syncPassives(a),syncPassives(a)]);
    assert.equal(a.effects.length,2);
    assert.ok(a.effects.every(e=>e.duration.expiry===null&&e.getFlag(M,'azurePassive')));
    g.system.prepared=0;await syncPassives(a);assert.equal(a.effects.length,1);
    a.items=[g,b,t];await syncPassives(a);assert.equal(a.effects.length,0);
});
