import {MODULE_ID} from '../../../core/constants.mjs';
import {gritMacro, GRIT_ID, ruffianLevel} from './grit.mjs';
import {gritMaximum} from './rules.mjs';
export {gritMacro};

const entry = {source: MODULE_ID, identifier: GRIT_ID, rules: 'all'};
const events = ['roll', 'combat', 'rest'];
const own = v => v.source === MODULE_ID && v.identifier === GRIT_ID;

export async function applyRuffian(actor, {gritItemId} = {}) {
    if (!game.user.isGM) throw new Error('GM only');
    if (!actor) throw new Error('Select a Ruffian token first.');
    const level = ruffianLevel(actor);
    if (!level) throw new Error('No class with identifier ruffian found.');
    const candidates = actor.items.filter(i => i.type === 'feat' &&
        (gritItemId ? i.id === gritItemId : i.system.identifier === 'grit' || i.name.trim().toLowerCase() === 'grit'));
    if (candidates.length !== 1) throw new Error('Expected exactly one Grit feature. Specify gritItemId if necessary.');
    const item = candidates[0];
    if (Number(item.system.uses?.max) !== gritMaximum(level)) {
        throw new Error('Grit must have a maximum of ' + gritMaximum(level) + ' uses. Configure the existing resource first.');
    }
    const spent = Number(item.system.uses?.spent);
    if (!Number.isInteger(spent) || spent < 0 || spent > gritMaximum(level)) throw new Error('Invalid Grit resource.');
    const updates = {};
    for (const event of events) {
        const list = item.flags.cat?.macros?.[event] ?? [];
        if (!Array.isArray(list)) throw new Error('Unexpected CAT macro flags.');
        updates['flags.cat.macros.' + event] = [...list.filter(v => !own(v)), entry];
    }
    await item.update(updates);
    ui.notifications.info('HooHoo: Ruffian Grit attached to ' + actor.name);
    return item;
}

export async function removeRuffian(actor) {
    if (!game.user.isGM) throw new Error('GM only');
    if (!actor) throw new Error('Select a token first.');
    for (const item of actor.items) {
        const updates = {};
        for (const event of events) {
            const list = item.flags.cat?.macros?.[event];
            if (Array.isArray(list) && list.some(own)) updates['flags.cat.macros.' + event] = list.filter(v => !own(v));
        }
        if (Object.keys(updates).length) await item.update(updates);
    }
}
