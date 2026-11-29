# Ruffian base class — 0.4.0
Source: The Ruffian Revised (2024), alterNERDtive v1.0; CAT workflow, combat, roll and effect APIs. All new feats are CAT compendium records with sourceType class:ruffian. ASIs, epic boons, weapon mastery and subclass choice remain native.
- Cooperation: a single targeted creature with the source-specific Fixated effect; CHA check/skill/tool. For narrative checks without target, select advantage manually.
- Combat Readiness: short or long rest sets points to ceil(max/3), including if previously higher. Grit implements the change automatically by Ruffian level.
- Counter: detected damaging hit; prompt and chat reminder; player must choose valid opportunity attack, check reach and consume reaction through normal workflow. Barrage consumption native; extra attacks manual. Imported class must have barrage-attacks scale.
- Pressure Forms Diamonds: failure against known DC, STR/DEX checks only; reroll plus CON modifier. Unknown DC or ambiguous ability requires manual use.
- Resistance: explicit condition-only save, opt-in auto-success. Other checks, mixed damage/conditions, action-to-bonus-action and specific effects require GM adjudication. Manual activity spends 2 Grit and can remove selected eligible effect; do not use to remove effects that cannot be ended this way.
- Find Weakness: target damage replacement on qualifying hit; CON save vs attack total. One per turn in combat, AC reduction until source's next turn end. Verify against resistance, multiple targets and damage riders.
- Brute Force: spend 6 Grit after damaging hit, CON save based on attack ability, source-specific Unconscious; effect expires after one minute or when damaged. Shake awake manually; zero-damage hits not automatically offered.
- Grand Entrance: first turn in combat, target selection and CHA saves; source-specific fixation. GM adjudicates sight/hearing.
- Last Stand: intercept dropping from positive HP to zero, not massive damage death. Choose hit dice, spend 8 Grit, roll dice without CON, restore HP + class level capped at max. Validate hit dice, temp HP, concurrent updates, instant-death exceptions and damage application.
- Bloodcurdling Cry: native resource consumption, CHA-based DC, WIS save with disadvantage for Fixated, speed zero and attack/save disadvantage. Sight/hearing and target selection manual.
- Unyielding: start-of-turn prompt, native use recovery, resistance to listed damage types, immunity to ordinary conditions and melee advantage. Mixed effects, exhaustion, movement restrictions and exceptional condition sources require adjudication; not fully automatic.
No subclasses in this release. No Foundry runtime validation. Unit tests cover pure rules and pack/macro registration metadata only.
