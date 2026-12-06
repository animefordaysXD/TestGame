/* Combat / dueling content and tuning. This is data, not logic. Edit these values to change
   the basic formulas. The combat module reads CombatData.actions and the attack/defend/dex/
   dodge blocks.

   Attack damage = max(minDamage, round(STR * multiplier) + weapon.damage).
   A weapon only contributes when the attacker's STR meets weapon.strength.
   Armor reduces every incoming hit: effectiveArmor = armor * (1 - armorPiercing / 100),
   then the hit loses round(effectiveArmor * armorMultiplier). armorMultiplier is 1 for a
   normal hit and block.armorMultiplier (2) while the defender blocks.

   DEX scales speed, crit and passive dodge. Only points above `dex.baseline` count, so a
   starting human (DEX 5) has no crit or passive dodge. Higher DEX also acts first.

   The Dodge move is a deliberate stance: chance = dodge.baseChance + points above the
   baseline * dodge.dexPerPoint, capped by dodge.cap. It avoids the next enemy attack. */
window.CombatData = {
  actions: [
    { id: "attack", name: "Attack", description: "Deal damage based on your Strength plus your weapon." },
    { id: "skills", name: "Skills", description: "Use a trained combat skill. No duel skills are wired yet." },
    { id: "dodge", name: "Dodge", description: "Try to evade the next attack. Chance scales with Dexterity." },
    { id: "block", name: "Block", description: "Brace. Incoming damage is reduced by armor x 2; armor piercing still applies." },
    { id: "items", name: "Items", description: "Use an item. The inventory is not wired into duels yet." }
  ],

  // Attack damage = max(minDamage, round(attacker[stat] * multiplier) + weaponDamage).
  attack: { stat: "str", multiplier: 1, minDamage: 1 },

  // Every hit loses round(effectiveArmor * armorMultiplier) damage.
  // Blocking raises armorMultiplier; a normal hit uses 1.
  block: { armorMultiplier: 2 },

  // DEX is a scaling factor, not a flat bonus. Values are percentages per point.
  dex: {
    baseline: 5,
    critPerPoint: 2,
    critCap: 60,
    critMultiplier: 1.5,
    dodgePerPoint: 1.5,
    dodgeCap: 45
  },

  // The deliberate Dodge move. This is separate from passive DEX dodge.
  dodge: { baseChance: 45, dexPerPoint: 2, cap: 90 },

  // The enemy currently always attacks. This field is the hook for a future AI.
  enemyAction: "attack",

  logLimit: 24
};
