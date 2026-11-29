import {findGrit,isRuffianFeature} from './identity.mjs';
import {ruffianLevel} from './grit.mjs';
import {gritMaximum} from './rules.mjs';
export function gritState(actor) {
    const level = ruffianLevel(actor), item = findGrit(actor);
    if (!item || !Number.isInteger(level) || level < 1 || level > 20 || !isRuffianFeature(item)) return;
    const max = Number(item.system.uses.max), spent = Number(item.system.uses.spent);
    if (max !== gritMaximum(level) || !Number.isInteger(spent) || spent < 0 || spent > max) return;
    return {item, level, max, spent, available: max-spent};
}
const locks = new Set();
export async function spendGrit(actor, amount) {
    if (!Number.isInteger(amount) || amount < 1 || locks.has(actor.uuid)) return false;
    locks.add(actor.uuid);
    try {
        const state = gritState(actor);
        if (!state || state.available < amount) return false;
        const updated = await cat.utils.documentUtils.update(state.item, {'system.uses.spent': state.spent + amount});
        if(updated) Hooks.callAll('hoohoo5eGritSpent', actor, amount);
        return !!updated;
    } finally { locks.delete(actor.uuid); }
}
export function restGrit(level, max) { return level >= 5 ? Math.ceil(max/3) : 0; }
export function isFixatedOn(actor, source) {
    return actor?.effects?.some(e => !e.disabled && !e.isSuppressed &&
        e.getFlag('hoohoo-5e-automation','fixated')?.sourceActorUuid === source.uuid) ?? false;
}
