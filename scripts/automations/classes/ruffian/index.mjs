import {MODULE_ID} from '../../../core/constants.mjs';
import {gritMacro, GRIT_ID, ruffianLevel} from './grit.mjs';
import {gritMaximum} from './rules.mjs';
import {physiqueMacro, PHYSIQUE_ID, configurePhysique, removePhysique} from './intimidating-physique.mjs';
import {configureBarrage, removeBarrage} from './barrage.mjs';
export {gritMacro, physiqueMacro};

const own = v => v.source === MODULE_ID && [GRIT_ID, PHYSIQUE_ID].includes(v.identifier);
function findFeat(actor, identifier, id) {
    const candidates = actor.items.filter(i => i.type === 'feat' &&
        (id ? i.id === id : i.system.identifier === identifier || i.name.trim().toLowerCase() === identifier.replaceAll('-', ' ')));
    if (candidates.length !== 1) throw new Error('Expected exactly one ' + identifier + ' feature.');
    return candidates[0];
}
async function attach(item, macro, events) {
    const entry = {source: MODULE_ID, identifier: macro, rules: 'all'};
    const updates = {};
    for (const event of events) {
        const list = item.flags.cat?.macros?.[event] ?? [];
        if (!Array.isArray(list)) throw new Error('Unexpected CAT macro flags.');
        updates['flags.cat.macros.' + event] = [...list.filter(v => !(v.source === MODULE_ID && v.identifier === macro)), entry];
    }
    await item.update(updates);
}

export async function applyRuffian(actor, {gritItemId, physiqueItemId, barrageItemId, barrageActivityId} = {}) {
    if (!game.user.isGM) throw new Error('GM only');
    if (!actor) throw new Error('Select a Ruffian token first.');
    const level = ruffianLevel(actor);
    if (!level) throw new Error('No class with identifier ruffian found.');
    const item = findFeat(actor, 'grit', gritItemId);
    if (Number(item.system.uses?.max) !== gritMaximum(level)) {
        throw new Error('Grit must have a maximum of ' + gritMaximum(level) + ' uses. Configure the existing resource first.');
    }
    const spent = Number(item.system.uses?.spent);
    if (!Number.isInteger(spent) || spent < 0 || spent > gritMaximum(level)) throw new Error('Invalid Grit resource.');
    await attach(item, GRIT_ID, ['roll', 'combat', 'rest']);
    const results = ['Grit'];
    const skipped = [];
    try {
        const physique = findFeat(actor, 'intimidating-physique', physiqueItemId);
        await configurePhysique(physique);
        await attach(physique, PHYSIQUE_ID, ['roll']);
        results.push('Intimidating Physique');
    } catch (err) { skipped.push('Intimidating Physique: ' + err.message); }
    if (level >= 2) {
        try {
            const barrage = findFeat(actor, 'barrage', barrageItemId);
            await configureBarrage(barrage, item, level, {activityId: barrageActivityId});
            results.push('Barrage');
        } catch (err) { skipped.push('Barrage: ' + err.message); }
    }
    ui.notifications.info('HooHoo: applied ' + results.join(', ') + ' to ' + actor.name);
    for (const message of skipped) ui.notifications.warn('HooHoo: ' + message);
    return {applied: results, skipped};
}

export async function removeRuffian(actor) {
    if (!game.user.isGM) throw new Error('GM only');
    if (!actor) throw new Error('Select a token first.');
    for (const item of actor.items) {
        const updates = {};
        for (const event of ['roll', 'combat', 'rest']) {
            const list = item.flags.cat?.macros?.[event];
            if (Array.isArray(list) && list.some(own)) updates['flags.cat.macros.' + event] = list.filter(v => !own(v));
        }
        if (Object.keys(updates).length) await item.update(updates);
        await removePhysique(item);
        await removeBarrage(item);
    }
}
