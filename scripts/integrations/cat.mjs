import {subclassMacros,specs,eligible,registerSentryHook} from '../automations/classes/ruffian/subclasses/index.mjs';
import {advancedMacros} from '../automations/classes/ruffian/advanced.mjs';
import {MODULE_ID,TITLE} from '../core/constants.mjs';
import {gritMacro,physiqueMacro,applyRuffian,removeRuffian} from '../automations/classes/ruffian/index.mjs';
import {dauntingMacro,fixatedMacro} from '../automations/classes/ruffian/daunting-presence.mjs';
import {barrageMacro} from '../automations/classes/ruffian/barrage-cat.mjs';
import {isRuffianFeature} from '../automations/classes/ruffian/identity.mjs';
import {ruffianLevel} from '../automations/classes/ruffian/grit.mjs';
import {gritMaximum} from '../automations/classes/ruffian/rules.mjs';

// CAT performs full Item replacements. Guard ambiguous source matches and preserve the live Grit resource.
function dataRetain(actor,max) { return ruffianLevel(actor)>=5?Math.ceil(max/3):0; }
function preserveGrit(item,changes) {
    if (!item.actor || changes.flags?.cat?.automation?.source !== MODULE_ID || !changes.system?.identifier) return;
    const id = changes.system.identifier;
    const levels = {grit:1,'intimidating-physique':1,barrage:2,'daunting-presence':2,cooperation:3,'combat-readiness':5,counter:5,'pressure-forms-diamonds':7,resistance:7,'find-weakness':9,'brute-force':11,'grand-entrance':13,'last-stand':15,'bloodcurdling-cry':17,unyielding:20};
    if (!levels[id] && !specs[id]) return;
    if (specs[id] ? !eligible(item,id) : !isRuffianFeature(item,levels[id])) {
        ui.notifications.warn('HooHoo: this automation requires a Ruffian feature.');
        return false;
    }
    if (id !== 'grit') {
        if (['bloodcurdling-cry','unyielding','get-behind-me','sacrifice','unbreakable-allies'].includes(id) && item.flags.cat?.automation?.source===MODULE_ID && changes.system.uses) changes.system.uses.spent=item.system.uses.spent;
        return;
    }
    const old = item.toObject();
    const max = gritMaximum(ruffianLevel(item.actor));
    const spent = Number(item.system.uses?.spent);
    if (Number(item.system.uses?.max) === max && Number.isInteger(spent) && spent>=0 && spent<=max) {
        changes.system.uses = old.system.uses;
    }
    else if (changes.system.uses) changes.system.uses.spent=max-(dataRetain(item.actor,max));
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
    for (const macro of [gritMacro,physiqueMacro,dauntingMacro,fixatedMacro,barrageMacro,...advancedMacros,...subclassMacros]) {
        if (api.registerFnMacro(macro)===false) console.error(TITLE+': registration failed: '+macro.identifier);
    }
    Hooks.on('preUpdateItem',preserveGrit);
    registerSentryHook();
    game.modules.get(MODULE_ID).api = {applyRuffian,removeRuffian};
    await api.registerAutomationModule(MODULE_ID);
}
