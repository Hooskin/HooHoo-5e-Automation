import test from 'node:test';
import assert from 'node:assert/strict';
import {subclassMacros,specs} from '../scripts/automations/classes/ruffian/subclasses/index.mjs';
import {beltDice,barrageLimit} from '../scripts/automations/classes/ruffian/subclasses/opportunist.mjs';
import {encouragementBonus} from '../scripts/automations/classes/ruffian/subclasses/sentry.mjs';
import {readFileSync} from 'node:fs';
test('Below the Belt dice follow the published progression',()=>{assert.deepEqual([3,6,9,12,15,18,20].map(beltDice),[1,2,3,4,5,6,6]);assert.deepEqual([6,9,17].map(barrageLimit),[2,4,6]);});
test('Encouragement rounds up half CHA until 10, minimum one',()=>{assert.equal(encouragementBonus(3,3),2);assert.equal(encouragementBonus(3,10),3);assert.equal(encouragementBonus(-2,10),1);});
test('all subclass automation records have correct CAT provenance and macro references',()=>{
    assert.equal(Object.keys(specs).length,25);
    const identifiers=subclassMacros.map(m=>m.identifier);
    assert.equal(new Set(identifiers).size,identifiers.length);
    for(const [id,s] of Object.entries(specs)){
        const item=JSON.parse(readFileSync('packData/ruffian/'+id+'.json','utf8'));
        assert.equal(item.flags.cat.automation.sourceType,'subclass:ruffian-creed-'+s.subclass);
        assert.equal(item.system.identifier,id);
        assert.equal(item._key,'!items!'+item._id);
        for(const refs of Object.values(item.flags.cat.macros))for(const r of refs)assert.ok(identifiers.includes(r.identifier),id);
    }
});
