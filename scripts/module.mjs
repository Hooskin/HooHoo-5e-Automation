import {registerCAT} from './integrations/cat.mjs';
Hooks.once('catReady', registerCAT);
import './integrations/tidy.mjs';

import {registerOpoHooks} from './automations/classes/blue-mage/opo-passive.mjs';
registerOpoHooks();

import {registerPassiveHooks} from './automations/classes/blue-mage/passives.mjs';
registerPassiveHooks();

import {registerDragonHooks} from './homebrew/dragon/shape.mjs';
registerDragonHooks();

import {registerCalligrapheHooks} from './homebrew/calligraphe/core.mjs';
import './homebrew/calligraphe/tidy.mjs';
registerCalligrapheHooks();
