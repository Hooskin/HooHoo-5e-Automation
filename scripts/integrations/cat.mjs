import {calligrapheMacros,isCalligraphe,initialize,chooseSigils,chooseTechniques,absorbSlot,migrateLegacy,legacyClass} from '../homebrew/calligraphe/core.mjs';
import {dragonMacros,isChangeShape,changeForm,configureDragon} from '../homebrew/dragon/shape.mjs';
import {itemMacros} from '../automations/items/index.mjs';
import {subclassMacros,specs,eligible,registerSentryHook} from '../automations/classes/ruffian/subclasses/index.mjs';
import {blueMageMacros} from '../automations/classes/blue-mage/mimicries.mjs';
import {COMBAT_MIMICRIES} from '../automations/classes/blue-mage/combat-mimicries.mjs';
import {PASSIVES} from '../automations/classes/blue-mage/passives.mjs';
import {blueClass,isPrepared} from '../automations/classes/blue-mage/journal.mjs';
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
    if(id.startsWith('calligraphe-')){
        if(legacyClass(item.actor)){ui.notifications.warn('Utilisez Rattacher / actualiser les automatisations dans Calligraphie pour conserver les IDs d’origine.');return false;}
        if(!isCalligraphe(item.actor)){ui.notifications.warn('Calligraphe requis.');return false;}
        if(item.flags.cat?.automation?.source===MODULE_ID&&changes.system.uses)changes.system.uses.spent=item.system.uses.spent;
        return;
    }
    if(id==='change-shape'){
        if(!isChangeShape(item)){ui.notifications.warn('HooHoo: requires Monster Classes II Dragon Change Shape.');return false;}
        return;
    }
    if (id === 'collier-du-molosse') {
        if (item.flags.cat?.automation?.source===MODULE_ID && changes.system.uses) changes.system.uses.spent=item.system.uses.spent;
        return;
    }
    const levels = {grit:1,'intimidating-physique':1,barrage:2,'daunting-presence':2,cooperation:3,'combat-readiness':5,counter:5,'pressure-forms-diamonds':7,resistance:7,'find-weakness':9,'brute-force':11,'grand-entrance':13,'last-stand':15,'bloodcurdling-cry':17,unyielding:20};
    const blueIds=['azure-lore','libra','moogles-pom-cure','zus-sonic-boom','opo-opos-agility','mandragoras-shriek'];
    if(blueIds.includes(id)||Object.hasOwn(PASSIVES,id)||Object.hasOwn(COMBAT_MIMICRIES,id)){
        if(!blueClass(item.actor)){ui.notifications.warn('This automation requires Blue Mage.');return false;}
        if(item.type==='spell'){
            changes.system.prepared=item.system.prepared;
            changes.system.sourceItem='class:blue-mage';
            if(id==='moogles-pom-cure'&&changes.system.uses)changes.system.uses.spent=item.system.uses.spent;

        }
        return;
    }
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
    for (const macro of [gritMacro,physiqueMacro,dauntingMacro,fixatedMacro,barrageMacro,...advancedMacros,...subclassMacros,...blueMageMacros,...itemMacros,...dragonMacros,...calligrapheMacros]) {
        if (api.registerFnMacro(macro)===false) console.error(TITLE+': registration failed: '+macro.identifier);
    }
    Hooks.on('preUpdateItem',preserveGrit);
    registerSentryHook();
    game.modules.get(MODULE_ID).api = {applyRuffian,removeRuffian,changeDragonForm:changeForm,configureDragon,initializeCalligraphe:initialize,chooseSigils,chooseTechniques,absorbSlot,migrateLegacyCalligraphe:migrateLegacy};
    await api.registerAutomationModule(MODULE_ID);
}
