import test from 'node:test';
import assert from 'node:assert/strict';
import {isOpportunityAttack} from '../scripts/automations/classes/ruffian/intimidating-physique.mjs';
import {barrageCost} from '../scripts/automations/classes/ruffian/barrage.mjs';

test('Only explicitly identified opportunity attacks grant advantage', () => {
    assert.equal(isOpportunityAttack({AoO: true}), true);
    assert.equal(isOpportunityAttack({workflowOptions: {'gambits-premades': {opportunityAttack: true}}}), true);
    assert.equal(isOpportunityAttack({activity: {activation: {type: 'reaction'}}}), false);
    assert.equal(isOpportunityAttack({AoO: false}), false);
});
test('Barrage scales according to class level', () => {
    assert.equal(barrageCost(1, 2), 2);
    assert.equal(barrageCost(2, 2), null);
    assert.equal(barrageCost(2, 9), 4);
    assert.equal(barrageCost(3, 17), 6);
    assert.equal(barrageCost(1, 1), null);
});
