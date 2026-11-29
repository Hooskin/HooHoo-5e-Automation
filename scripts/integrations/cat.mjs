import {MODULE_ID,TITLE} from '../core/constants.mjs';
import {gritMacro,physiqueMacro,applyRuffian,removeRuffian} from '../automations/classes/ruffian/index.mjs';
import {dauntingMacro,fixatedMacro} from '../automations/classes/ruffian/daunting-presence.mjs';
import {barrageMacro} from '../automations/classes/ruffian/barrage-cat.mjs';
import {isRuffianFeature} from '../automations/classes/ruffian/identity.mjs';
import {ruffianLevel} from '../automations/classes/ruffian/grit.mjs';
import {gritMaximum} from '../automations/classes/ruffian/rules.mjs';

// CAT performs full Item replacements. Guard ambiguous source matches and preserve the live Grit resource.
function preserveGrit(item,changes) {
    if (!item.actor || changes.flags?.cat?.automation?.source !== MODULE_ID || !changes.system?.identifier) return;
    const id = changes.system.identifier;
    if (!['grit','intimidating-physique','barrage','daunting-presence'].includes(id)) return;
    if (!isRuffianFeature(item,['barrage','daunting-presence'].includes(id)?2:1)) {
        ui.notifications.warn('HooHoo: this automation requires a Ruffian feature.');
        return false;
    }
    if (id !== 'grit') return;
    const old = item.toObject();
    const max = gritMaximum(ruffianLevel(item.actor));
    const spent = Number(item.system.uses?.spent);
    if (Number(item.system.uses?.max) === max && Number.isInteger(spent) && spent>=0 && spent<=max) {
        changes.system.uses = old.system.uses;
    }
    if (Object.keys(old.system.activities ?? {}).length) changes.system.activities = old.system.activities;
    const ownFlags = old.flags?.[MODULE_ID];
    if (ownFlags) changes.flags[MODULE_ID] = ownFlags;
}
export async function registerCAT() {
    const api = globalThis.cat?.api;
    if (!api?.registerFnMacro || !api?.registerAutomationModule) {
        console.error(TITLE+': CAT API unavailable.');
        return;
    }
    api.registerSourceName(MODULE_ID,TITLE);
    for (const macro of [gritMacro,physiqueMacro,dauntingMacro,fixatedMacro,barrageMacro]) {
        if (api.registerFnMacro(macro)===false) console.error(TITLE+': registration failed: '+macro.identifier);
    }
    Hooks.on('preUpdateItem',preserveGrit);
    game.modules.get(MODULE_ID).api = {applyRuffian,removeRuffian};
    await api.registerAutomationModule(MODULE_ID);
}
