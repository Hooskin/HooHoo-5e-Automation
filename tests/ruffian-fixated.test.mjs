import test from 'node:test';
import assert from 'node:assert/strict';
import {nextTurnAfter,countOtherDamaged} from '../scripts/automations/classes/ruffian/identity.mjs';
import {readFileSync} from 'node:fs';
test('Fixated ends on a subsequent target turn, not the applying turn',()=>{
    const applied={round:2,turn:3};
    assert.equal(nextTurnAfter(applied,2,3),false);
    assert.equal(nextTurnAfter(applied,2,4),true);
    assert.equal(nextTurnAfter(applied,3,0),true);
});
test('Grit counts distinct other creatures actually damaged',()=>{
    assert.equal(countOtherDamaged([{actorUuid:'a',hpDamage:2},{actorUuid:'b',tempDamage:2},{actorUuid:'b',hpDamage:3},{actorUuid:'c',hpDamage:0}], 'a'),1);
});
test('Native CAT pack uses original identifiers and Ruffian provenance',()=>{
    for(const identifier of ['grit','intimidating-physique','barrage','daunting-presence']){
        const item=JSON.parse(readFileSync('packData/ruffian/'+identifier+'.json','utf8'));
        assert.equal(item.system.identifier,identifier);
        assert.equal(item.flags.cat.automation.sourceType,'class:ruffian');
        assert.equal(item._id.length,16);
        assert.equal(item._key,'!items!'+item._id);
        for(const effect of item.effects ?? []) assert.equal(effect._key,'!items.effects!'+item._id+'.'+effect._id);
        for(const a of Object.values(item.system.activities??{})) assert.equal(a._id.length,16);
    }
});
