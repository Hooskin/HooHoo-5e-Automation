import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBAT_MIMICRIES,attuned,isWounded,splitDamage,weaponDieAverage,isUnarmed,combatMimicryMacros} from '../scripts/automations/classes/blue-mage/combat-mimicries.mjs';
import {readFileSync} from 'node:fs';
test('Attunement and class gates apply to combat mimicries',()=>{
    globalThis.CONFIG={DND5E:{spellPreparationStates:{prepared:{value:1},always:{value:2}}}};
    const cls={type:'class',system:{identifier:'blue-mage',levels:7}};
    const actor={items:[cls],type:'character'};
    const item={type:'spell',actor,system:{sourceItem:'class:blue-mage',identifier:'wolfs-tactics',prepared:1}};
    assert.equal(attuned(item,'wolfs-tactics'),true);
    item.system.prepared=0;assert.equal(attuned(item,'wolfs-tactics'),false);
    item.system.prepared=1;cls.system.levels=6;assert.equal(attuned(item,'wolfs-tactics'),false);
});
test('Wounded condition, die average and split',()=>{
    assert.equal(isWounded({value:5,max:10}),true);assert.equal(isWounded({value:10,max:10}),false);
    assert.equal(isWounded({value:10,max:10,effectiveMax:12}),true);
    assert.equal(weaponDieAverage(8),4);
    assert.deepEqual(splitDamage(21),{self:10,partner:11});
    for(let i=0;i<101;i++){const s=splitDamage(i);assert.equal(s.self+s.partner,i);}
    assert.equal(isUnarmed({system:{identifier:'unarmed-strike'}}),true);
});
test('Seven distinct CAT entries, no changes to the manual mimicries',()=>{
    const ids=new Set(combatMimicryMacros.map(m=>m.identifier));assert.equal(ids.size,8);
    assert.equal(Object.keys(COMBAT_MIMICRIES).length,7);
    for(const id of Object.keys(COMBAT_MIMICRIES)){
        const i=JSON.parse(readFileSync('packData/blue-mage/'+id+'.json','utf8'));
        assert.equal(i._key,'!items!'+i._id);assert.equal(i._id.length,16);
        for(const refs of Object.values(i.flags.cat.macros))for(const ref of refs)assert.ok(ids.has(ref.identifier));
    }
});
