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
    { "id": "attack", "name": "Attack", "description": "Deal damage based on your Strength plus your weapon." },
    { "id": "skills", "name": "Skills", "description": "Use a trained combat skill. Untrained skills are unavailable." },
    { "id": "dodge", "name": "Dodge", "description": "Try to evade the next attack. Chance scales with Dexterity." },
    { "id": "block", "name": "Block", "description": "Brace. Incoming damage is reduced by armor x 2; armor piercing still applies." },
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
  "skills": [
    { "id": "power_strike", "name": "Power Strike", "skill": "swords", "minSkill": 10, "multiplier": 1.5, "armorPiercing": 0, "cooldown": 2, "description": "A heavy sword blow." },
    { "id": "shield_bash", "name": "Shield Bash", "skill": "shield", "minSkill": 10, "multiplier": 0.8, "armorPiercing": 10, "cooldown": 2, "description": "Drive your shield into the enemy." },
    { "id": "aimed_shot", "name": "Aimed Shot", "skill": "bow", "minSkill": 10, "multiplier": 1.2, "armorPiercing": 25, "cooldown": 2, "description": "A careful shot that finds the gaps in armor." },
    { "id": "spear_thrust", "name": "Spear Thrust", "skill": "spears", "minSkill": 10, "multiplier": 1.3, "armorPiercing": 10, "cooldown": 2, "description": "Keep them at the end of your spear." }
  ],
  "enemyAction": "attack",
  "logLimit": 24
};
