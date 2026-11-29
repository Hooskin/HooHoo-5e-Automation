import {MODULE_ID} from '../../../core/constants.mjs';
import {isRuffianFeature} from './identity.mjs';

export const PHYSIQUE_ID = 'ruffian-intimidating-physique';
const effectKey = 'intimidatingPhysique';
const skill = 'system.skills.itm';
const bonusKey = skill + '.bonuses.check';
const profKey = skill + '.value';

export function isOpportunityAttack(workflow) {
    return workflow?.AoO === true ||
        workflow?.workflowOptions?.['gambits-premades']?.opportunityAttack === true;
}
function attack({document: item, workflow}) {
    if (!isRuffianFeature(item) || !isOpportunityAttack(workflow) || !workflow.tracker?.advantage) return;
    if (workflow.actor?.uuid !== item.actor?.uuid) return;
    workflow.tracker.advantage.add(PHYSIQUE_ID, item.name);
}
export const physiqueMacro = {
    source: MODULE_ID, identifier: PHYSIQUE_ID, rules: 'all',
    generic: true, label: 'Ruffian — Quick Reflexes (Opportunity Attacks)',
    documents: ['item'],
    roll: [{pass: 'actorAttackRollConfig', macro: attack, priority: 50}]
};

function owned(effect) {
    return effect.getFlag(MODULE_ID, effectKey) === true;
}
function activeEffects(actor, item) {
    const effects = actor.allApplicableEffects ? [...actor.allApplicableEffects()] : [...actor.effects];
    return [...new Set([...effects, ...item.effects])].filter(e =>
        !e.disabled && !e.isSuppressed && !owned(e) &&
        (e.parent?.documentName !== 'Item' || e.transfer));
}
function includesStrength(value) {
    return String(value ?? '').includes('@abilities.str.mod');
}

export async function configurePhysique(item) {
    const actor = item.actor;
    const effects = activeEffects(actor, item);
    const changes = [];
    const modes = CONST.ACTIVE_EFFECT_MODES;
    // UPGRADE preserves expertise and other higher proficiency multipliers.
    changes.push({key: profKey, mode: modes.UPGRADE, value: '1', priority: 40});
    const existingBonus = effects.some(e => e.changes.some(c =>
        c.key === bonusKey && includesStrength(c.value))) ||
        includesStrength(actor.system.skills?.itm?.bonuses?.check);
    // The derived actor value can contain our existing effect, so inspect source too.
    const previous = item.effects.find(owned);
    const sourceBonus = foundry.utils.getProperty(actor._source, bonusKey);
    const otherBonus = effects.some(e => e.changes.some(c =>
        c.key === bonusKey && includesStrength(c.value))) || includesStrength(sourceBonus);
    if (!(previous ? otherBonus : existingBonus)) {
        changes.push({key: bonusKey, mode: modes.ADD, value: '@abilities.str.mod', priority: 20});
    }
    const data = {name: 'HooHoo — Intimidating Presence', img: 'icons/svg/aura.svg',
        transfer: true, disabled: false, changes, flags: {[MODULE_ID]: {[effectKey]: true}}};
    if (previous) await previous.update(data);
    else await item.createEmbeddedDocuments('ActiveEffect', [data]);
    if (effects.some(e => e.changes.some(c => c.key === 'flags.ac5e.attack.advantage' &&
        String(c.value).includes('isOpponentTurn')))) {
        ui.notifications.warn('HooHoo: existing Quick Reflexes AC5e effect may grant advantage too broadly. Review/disable it manually.');
    }
}

export async function removePhysique(item) {
    const ids = item.effects.filter(owned).map(e => e.id);
    if (ids.length) await item.deleteEmbeddedDocuments('ActiveEffect', ids);
}
