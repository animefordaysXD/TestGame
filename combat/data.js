/* Combat / dueling content and tuning. This is data, not logic. Edit these values to change
   the basic formulas. The combat module reads CombatData.actions and the attack/block/dex/
   dodge blocks, plus the trained `skills` list.

   Attack damage = max(minDamage, round(STR * multiplier) + weapon.damage).
   A weapon only contributes when the attacker's STR meets weapon.strength.
   Armor reduces every incoming hit: effectiveArmor = armor * (1 - armorPiercing / 100),
   then the hit loses round(effectiveArmor * armorMultiplier). armorMultiplier is 1 for a
   normal hit and block.armorMultiplier (2) while the defender blocks.

   DEX scales speed, crit and passive dodge. Only points above `dex.baseline` count, so a
   starting human (DEX 5) has no crit or passive dodge. Higher DEX also acts first.

   The Dodge move is a deliberate stance: chance = dodge.baseChance + points above the
   baseline * dodge.dexPerPoint, capped by dodge.cap. It avoids the next enemy attack.

   Skills: a skill is usable when the actor's hidden skill value reaches minSkill and its
   cooldown is ready. multiplier scales STR damage; armorPiercing shrinks effective armor;
   cooldown is measured in combat rounds.

   Edited by editor.html. */
window.CombatData = {
  "actions": [
    { "id": "attack", "name": "Attack", "description": "Strike with your equipped weapon. You must be within its reach." },
    { "id": "weapon", "name": "Weapon arts", "description": "Use a technique for your weapon type. Some have cooldowns or extra armor piercing." },
    { "id": "advance", "name": "Advance", "description": "Close one step. This uses your action." },
    { "id": "retreat", "name": "Retreat", "description": "Open one step. This uses your action and is limited by the arena." },
    { "id": "skills", "name": "Skills", "description": "Use a trained combat skill. Untrained skills are unavailable." },
    { "id": "dodge", "name": "Dodge", "description": "Try to evade the next attack. Chance scales with Dexterity." },
    { "id": "block", "name": "Block", "description": "Brace. Incoming damage is reduced by armor x 2; armor piercing still applies." },
    { "id": "wait", "name": "Wait", "description": "Hold your ground and let the enemy act. Always available, even when wounded." },
    { "id": "items", "name": "Items", "description": "Use a carried battle item from your pack." }
  ],
  "attack": { "stat": "str", "multiplier": 1, "minDamage": 1 },
  "block": { "armorMultiplier": 2 },
  "dex": {
    "baseline": 5,
    "critPerPoint": 2,
    "critCap": 60,
    "critMultiplier": 1.5,
    "dodgePerPoint": 1.5,
    "dodgeCap": 45
  },
  "dodge": { "baseChance": 45, "dexPerPoint": 2, "cap": 90 },
  "range": {
    "startDistance": 3,
    "maxDistance": 6,
    "maxRetreats": 3,
    "unarmedRange": 1,
    "defaultWeaponRange": 2,
    "weaponRanges": {
      "dagger": 1,
      "sword": 2,
      "axe": 2,
      "mace": 2,
      "spear": 3,
      "polearm": 3,
      "staff": 3,
      "bow": 5,
      "crossbow": 5,
      "magic": 5
    }
  },
  "targeting": {
    "playerDefault": "torso",
    "calledShotPenalty": {
      "head": 20, "neck": 22, "leftArm": 10, "rightArm": 10,
      "leftHand": 12, "rightHand": 12, "leftLeg": 10, "rightLeg": 10,
      "leftFoot": 12, "rightFoot": 12, "torso": 0
    },
    "profiles": {
      "beast": { "neck": 4, "head": 3, "torso": 2, "leftLeg": 1, "rightLeg": 1 },
      "outlaw": { "neck": 3, "head": 3, "torso": 2, "leftArm": 1, "rightArm": 1 },
      "guard": { "leftArm": 3, "rightArm": 3, "leftLeg": 3, "rightLeg": 3, "torso": 1 },
      "knight": { "leftArm": 3, "rightArm": 3, "leftLeg": 3, "rightLeg": 3, "torso": 1 },
      "default": { "torso": 4, "leftArm": 1, "rightArm": 1, "leftLeg": 1, "rightLeg": 1 }
    }
  },
  "statuses": {
    "bleed": { "damage": 2, "turns": 3, "chance": 0.22 },
    "stun": { "turns": 1, "chance": 0.18 },
    "poison": { "turns": 3, "potency": 0.2, "chance": 0.25 }
  },
  "weaponAttacks": {
    "sword": [
      { "id": "slash", "name": "Slash", "multiplier": 1.0, "armorPiercing": 0, "cooldown": 0, "description": "A clean cut across the guard." , "bodyPart": "rightArm" },
      { "id": "thrust", "name": "Thrust", "multiplier": 1.15, "armorPiercing": 10, "cooldown": 2, "description": "Drive the point through a gap." , "bodyPart": "rightArm" }
    ],
    "axe": [
      { "id": "chop", "name": "Chop", "multiplier": 1.1, "armorPiercing": 5, "cooldown": 1, "description": "A heavy downward blow." , "bodyPart": "bothArms" },
      { "id": "cleave", "name": "Cleave", "multiplier": 0.9, "armorPiercing": 0, "cooldown": 2, "description": "A wide swing that keeps them back." , "bodyPart": "bothArms" }
    ],
    "mace": [
      { "id": "crush", "name": "Crush", "multiplier": 1.15, "armorPiercing": 20, "cooldown": 2, "description": "Let the weight do the work." , "bodyPart": "bothArms" },
      { "id": "sweep", "name": "Sweep", "multiplier": 0.8, "armorPiercing": 0, "cooldown": 1, "description": "A low sweep to break their footing." , "bodyPart": "bothArms" }
    ],
    "spear": [
      { "id": "spear_thrust", "name": "Spear Thrust", "multiplier": 1.1, "armorPiercing": 10, "cooldown": 0, "description": "Keep them at the end of your reach." , "bodyPart": "bothArms" },
      { "id": "brace", "name": "Brace", "multiplier": 0.8, "armorPiercing": 0, "cooldown": 2, "description": "Set the butt and take their charge." , "bodyPart": "bothArms" }
    ],
    "polearm": [
      { "id": "reach", "name": "Reach", "multiplier": 1.2, "armorPiercing": 10, "cooldown": 2, "description": "A long strike from outside their guard." , "bodyPart": "bothArms" },
      { "id": "hook", "name": "Hook", "multiplier": 0.9, "armorPiercing": 0, "cooldown": 1, "description": "Pull at a limb or shield." , "bodyPart": "bothArms" }
    ],
    "dagger": [
      { "id": "stab", "name": "Stab", "multiplier": 0.9, "armorPiercing": 15, "cooldown": 0, "description": "A short, fast point." , "bodyPart": "rightArm" },
      { "id": "quick_cut", "name": "Quick Cut", "multiplier": 0.7, "armorPiercing": 0, "cooldown": 0, "description": "A shallow cut that keeps you moving." , "bodyPart": "rightArm" }
    ],
    "bow": [
      { "id": "shot", "name": "Shot", "multiplier": 1.0, "armorPiercing": 5, "cooldown": 0, "description": "A steady shot from range." , "bodyPart": "bothArms" },
      { "id": "aimed_shot", "name": "Aimed Shot", "multiplier": 1.25, "armorPiercing": 25, "cooldown": 2, "description": "A careful shot that finds the gaps." , "bodyPart": "bothArms" }
    ],
    "crossbow": [
      { "id": "bolt", "name": "Bolt", "multiplier": 1.1, "armorPiercing": 20, "cooldown": 0, "description": "A heavy bolt from a braced stock." , "bodyPart": "bothArms" }
    ],
    "staff": [
      { "id": "staff_sweep", "name": "Staff Sweep", "multiplier": 0.9, "armorPiercing": 0, "cooldown": 1, "description": "A long sweep to make space." , "bodyPart": "bothArms" }
    ],
    "magic": [
      { "id": "spark", "name": "Spark", "multiplier": 1.0, "armorPiercing": 30, "cooldown": 1, "description": "A burst of raw power." , "bodyPart": "bothArms" }
    ],
    "unarmed": [
      { "id": "punch", "name": "Punch", "multiplier": 0.8, "armorPiercing": 0, "cooldown": 0, "description": "A bare-knuckle blow." , "bodyPart": "rightArm" }
    ]
  },
  "events": [
    { "id": "dust", "name": "Dust in the Eyes", "weight": 3, "text": "Dust kicks up between you. The next enemy strike is likely to miss.", "effect": { "enemyMiss": true } },
    { "id": "opening", "name": "An Opening", "weight": 3, "text": "You see an opening in their guard. Your next strike will hit harder.", "effect": { "playerAttackBonus": 3 } },
    { "id": "loose_stone", "name": "Loose Stone", "weight": 2, "text": "A loose stone shifts the ground between you.", "effect": { "distance": 1 } },
    { "id": "rain", "name": "Rain-slick Ground", "weight": 2, "text": "The ground turns slick. Both of you move more carefully.", "effect": { "playerDodgeBonus": 8, "enemyDodgeBonus": 8 } },
    { "id": "crowd", "name": "The Crowd Surges", "weight": 2, "text": "The crowd presses in. You catch your breath.", "effect": { "healPlayer": 2 } },
    { "id": "bind", "name": "Weapon Bind", "weight": 2, "text": "Steel binds against steel. Neither of you gets a clean line.", "effect": { "playerAttackBonus": -2, "enemyAttackBonus": -2 } },
    { "id": "beast_lunge", "name": "The Beast Lunges", "weight": 2, "text": "Your enemy lunges before you are ready.", "effect": { "enemyAttackBonus": 2 } },
    { "id": "breath", "name": "A Moment to Breathe", "weight": 2, "text": "You steal a breath and steady your hands.", "effect": { "healPlayer": 3, "playerAttackBonus": 1 } }
  ],
  "settings": { "randomEventChancePercent": 15, "statusEffects": true, "baseAccuracy": 0.9 },
  "defeatPolicies": {
    "beast": "kill",
    "bandit": "kill",
    "raider": "kill",
    "knight": "capture",
    "guard": "capture",
    "merchant": "knockout",
    "peasant": "knockout",
    "default": "kill"
  },
  "skills": [
    { "id": "power_strike", "name": "Power Strike", "skill": "swords", "minSkill": 10, "multiplier": 1.5, "armorPiercing": 0, "cooldown": 2, "description": "A heavy sword blow." , "bodyPart": "rightArm" },
    { "id": "shield_bash", "name": "Shield Bash", "skill": "shield", "minSkill": 10, "multiplier": 0.8, "armorPiercing": 10, "cooldown": 2, "description": "Drive your shield into the enemy." , "bodyPart": "leftArm" },
    { "id": "aimed_shot", "name": "Aimed Shot", "skill": "bow", "minSkill": 10, "multiplier": 1.2, "armorPiercing": 25, "cooldown": 2, "description": "A careful shot that finds the gaps in armor." },
    { "id": "spear_thrust_skill", "name": "Spear Thrust", "skill": "spears", "minSkill": 10, "multiplier": 1.3, "armorPiercing": 10, "cooldown": 2, "description": "Keep them at the end of your spear." , "bodyPart": "bothArms" }
  ],
  "enemyAction": "attack",
  "logLimit": 24
};
