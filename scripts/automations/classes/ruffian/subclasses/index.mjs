import {bodyguardMacros} from './bodyguard.mjs';
import {brawlerMacros} from './brawler.mjs';
import {opportunistMacros} from './opportunist.mjs';
import {sentryMacros,encourage} from './sentry.mjs';
export {specs,eligible} from './common.mjs';
export const subclassMacros=[...bodyguardMacros,...brawlerMacros,...opportunistMacros,...sentryMacros];
// The shared spendGrit helper uses this hook only for explicit resource expenditures.
// Native activity consumption still has the manual Inspiring Toughness activity.
export function registerSentryHook(){Hooks.on('hoohoo5eGritSpent',(actor)=>{encourage(actor).catch(error=>console.error('HooHoo: Encouragement',error));});}
