import test from 'node:test';
import assert from 'node:assert/strict';
import {restGrit} from '../scripts/automations/classes/ruffian/resources.mjs';
import {advancedMacros} from '../scripts/automations/classes/ruffian/advanced.mjs';
import {readdirSync,readFileSync} from 'node:fs';
test('Combat Readiness retains exactly one third rounded up from level 5',()=>{
    assert.equal(restGrit(4,5),0);
    assert.equal(restGrit(5,6),2);
    assert.equal(restGrit(9,8),3);
    assert.equal(restGrit(20,12),4);
});
test('all advanced CAT macros and compendium keys are unique and valid',()=>{
    const identifiers=advancedMacros.map(m=>m.identifier);
    assert.equal(new Set(identifiers).size,identifiers.length);
    const keys=[];
    for(const file of readdirSync('packData/ruffian').filter(n=>n.endsWith('.json'))){
        const item=JSON.parse(readFileSync('packData/ruffian/'+file,'utf8'));
        assert.equal(item._id.length,16);
        assert.equal(item._key,'!items!'+item._id);
        keys.push(item._key);
        for(const a of Object.values(item.system.activities??{}))assert.equal(a._id.length,16);
        if(item.flags.cat.automation.version==='0.4.0'&&!['grit','barrage'].includes(item.system.identifier)){
            for(const macros of Object.values(item.flags.cat.macros))for(const m of macros)assert.ok(identifiers.includes(m.identifier));
        }
    }
    assert.equal(new Set(keys).size,keys.length);
    assert.equal(keys.length,15);
});
