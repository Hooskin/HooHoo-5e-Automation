import test from 'node:test';
import assert from 'node:assert/strict';
import {gritMaximum, reductionsPerTurn, recoveryHP, nextSpent} from '../scripts/automations/classes/ruffian/rules.mjs';
test('Grit progression matches Ruffian v1.0', () => {
    assert.deepEqual(Array.from({length: 20}, (_, i) => gritMaximum(i+1)), [4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,12,12]);
    assert.deepEqual(Array.from({length: 20}, (_, i) => reductionsPerTurn(i+1)), [1,1,1,1,2,2,2,2,2,3,3,3,3,3,4,4,4,4,4,5]);
});
test('Gain one point only when damage remains', () => {
    assert.equal(nextSpent(4,4,1),3);
    assert.equal(nextSpent(4,4,0),4);
    assert.equal(nextSpent(0,4,2),0);
});
test('Recovery scales with points and proficiency', () => {
    assert.equal(recoveryHP(4,2),8);
    assert.equal(recoveryHP(0,2),0);
});
