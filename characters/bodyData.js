/* Body and anatomy content. Characters use a species anatomy rather than one universal
   human template. Each part carries local HP, a base hit weight, a called-shot accuracy,
   natural armor and the consequence of losing it.
   `parts` stays the human layout for older callers and the editor; `anatomies` holds the
   creature-specific layouts. Edit labels/HP/weights here; the modules read this file. */
window.CharacterBodyData = {
  defaultStatus: "intact",
  defaultAnatomy: "human",

  // Species key -> anatomy key. Unknown species fall back to the default human anatomy.
  speciesAnatomies: {
    human: "human", goblin: "human", orc: "human", werewolf: "human",
    wolf: "wolf", direwolf: "wolf",
    cave_bear: "bear", boar: "boar",
    giant_spider: "spider", young_dragon: "dragon"
  },

  anatomies: {
    human: {
      label: "Humanoid",
      parts: [
        { key: "head",      label: "Head",       kind: "head",  side: "center", parent: "neck",      vital: true,  hpMax: 20, hitWeight: 5,  accuracy: 0.45, armor: 0, disabled: "death" },
        { key: "neck",      label: "Neck",       kind: "neck",  side: "center", parent: "torso",     vital: true,  hpMax: 15, hitWeight: 3,  accuracy: 0.35, armor: 0, disabled: "death" },
        { key: "torso",     label: "Torso",      kind: "torso", side: "center", parent: null,        vital: true,  hpMax: 60, hitWeight: 40, accuracy: 1.0,  armor: 0, disabled: "incapacitated" },
        { key: "leftLeg",   label: "Left leg",   kind: "leg",   side: "left",   parent: "torso",     vital: false, hpMax: 30, hitWeight: 10, accuracy: 0.75, armor: 0, disabled: "leg" },
        { key: "rightLeg",  label: "Right leg",  kind: "leg",   side: "right",  parent: "torso",     vital: false, hpMax: 30, hitWeight: 10, accuracy: 0.75, armor: 0, disabled: "leg" },
        { key: "leftArm",   label: "Left arm",   kind: "arm",   side: "left",   parent: "torso",     vital: false, hpMax: 25, hitWeight: 10, accuracy: 0.8,  armor: 0, disabled: "arm" },
        { key: "rightArm",  label: "Right arm",  kind: "arm",   side: "right",  parent: "torso",     vital: false, hpMax: 25, hitWeight: 10, accuracy: 0.8,  armor: 0, disabled: "arm" },
        { key: "leftHand",  label: "Left hand",  kind: "hand",  side: "left",   parent: "leftArm",   vital: false, hpMax: 15, hitWeight: 4,  accuracy: 0.75, armor: 0, disabled: "hand" },
        { key: "rightHand", label: "Right hand", kind: "hand",  side: "right",  parent: "rightArm",  vital: false, hpMax: 15, hitWeight: 4,  accuracy: 0.75, armor: 0, disabled: "hand" },
        { key: "leftFoot",  label: "Left foot",  kind: "foot",  side: "left",   parent: "leftLeg",   vital: false, hpMax: 15, hitWeight: 4,  accuracy: 0.7,  armor: 0, disabled: "foot" },
        { key: "rightFoot", label: "Right foot", kind: "foot",  side: "right",  parent: "rightLeg",  vital: false, hpMax: 15, hitWeight: 4,  accuracy: 0.7,  armor: 0, disabled: "foot" }
      ]
    },

    wolf: {
      label: "Wolf",
      parts: [
        { key: "head",         label: "Head",         kind: "head", side: "center", parent: "neck",  vital: true,  hpMax: 18, hitWeight: 8,  accuracy: 0.5,  armor: 1, disabled: "death" },
        { key: "neck",         label: "Neck",         kind: "neck", side: "center", parent: "torso", vital: true,  hpMax: 22, hitWeight: 6,  accuracy: 0.4,  armor: 1, disabled: "death" },
        { key: "torso",        label: "Torso",        kind: "torso", side: "center", parent: null,   vital: true,  hpMax: 45, hitWeight: 35, accuracy: 0.95, armor: 2, disabled: "incapacitated" },
        { key: "frontLeftLeg", label: "Front left leg",  kind: "leg", side: "left",  parent: "torso", vital: false, hpMax: 20, hitWeight: 15, accuracy: 0.8, armor: 1, disabled: "leg" },
        { key: "frontRightLeg",label: "Front right leg", kind: "leg", side: "right", parent: "torso", vital: false, hpMax: 20, hitWeight: 15, accuracy: 0.8, armor: 1, disabled: "leg" },
        { key: "rearLeftLeg",  label: "Rear left leg",   kind: "leg", side: "left",  parent: "torso", vital: false, hpMax: 20, hitWeight: 15, accuracy: 0.8, armor: 1, disabled: "leg" },
        { key: "rearRightLeg", label: "Rear right leg",  kind: "leg", side: "right", parent: "torso", vital: false, hpMax: 20, hitWeight: 15, accuracy: 0.8, armor: 1, disabled: "leg" }
      ]
    },

    bear: {
      label: "Bear",
      extends: "wolf",
      parts: [
        { key: "head",  hpMax: 28, armor: 2, hitWeight: 7 },
        { key: "neck",  hpMax: 28, armor: 2, hitWeight: 5 },
        { key: "torso", hpMax: 80, armor: 3, hitWeight: 35 },
        { key: "frontLeftLeg", hpMax: 30, armor: 2 },
        { key: "frontRightLeg", hpMax: 30, armor: 2 },
        { key: "rearLeftLeg", hpMax: 30, armor: 2 },
        { key: "rearRightLeg", hpMax: 30, armor: 2 }
      ]
    },

    boar: {
      label: "Boar",
      extends: "wolf",
      parts: [
        { key: "head",  hpMax: 20, armor: 2, hitWeight: 9 },
        { key: "neck",  hpMax: 16, armor: 1, hitWeight: 6 },
        { key: "torso", hpMax: 50, armor: 2, hitWeight: 38 },
        { key: "frontLeftLeg", hpMax: 16, armor: 1 },
        { key: "frontRightLeg", hpMax: 16, armor: 1 },
        { key: "rearLeftLeg", hpMax: 16, armor: 1 },
        { key: "rearRightLeg", hpMax: 16, armor: 1 }
      ]
    },

    dragon: {
      label: "Dragon",
      parts: [
        { key: "head",  label: "Head",  kind: "head", side: "center", parent: "neck",  vital: true,  hpMax: 60,  hitWeight: 5,  accuracy: 0.4,  armor: 6, disabled: "death" },
        { key: "neck",  label: "Neck",  kind: "neck", side: "center", parent: "torso", vital: true,  hpMax: 70,  hitWeight: 4,  accuracy: 0.35, armor: 5, disabled: "death" },
        { key: "torso", label: "Torso", kind: "torso", side: "center", parent: null,   vital: true,  hpMax: 160, hitWeight: 30, accuracy: 0.95, armor: 8, disabled: "incapacitated" },
        { key: "leftWing",  label: "Left wing",  kind: "wing", side: "left",  parent: "torso", vital: false, hpMax: 80, hitWeight: 10, accuracy: 0.65, armor: 4, disabled: "wing" },
        { key: "rightWing", label: "Right wing", kind: "wing", side: "right", parent: "torso", vital: false, hpMax: 80, hitWeight: 10, accuracy: 0.65, armor: 4, disabled: "wing" },
        { key: "tail",      label: "Tail",       kind: "tail", side: "center", parent: "torso", vital: false, hpMax: 90, hitWeight: 10, accuracy: 0.7,  armor: 5, disabled: "balance" },
        { key: "frontLeftLeg",  label: "Front left leg",  kind: "leg", side: "left",  parent: "torso", vital: false, hpMax: 50, hitWeight: 6, accuracy: 0.65, armor: 5, disabled: "leg" },
        { key: "frontRightLeg", label: "Front right leg", kind: "leg", side: "right", parent: "torso", vital: false, hpMax: 50, hitWeight: 6, accuracy: 0.65, armor: 5, disabled: "leg" },
        { key: "rearLeftLeg",   label: "Rear left leg",   kind: "leg", side: "left",  parent: "torso", vital: false, hpMax: 50, hitWeight: 6, accuracy: 0.65, armor: 5, disabled: "leg" },
        { key: "rearRightLeg",  label: "Rear right leg",  kind: "leg", side: "right", parent: "torso", vital: false, hpMax: 50, hitWeight: 6, accuracy: 0.65, armor: 5, disabled: "leg" }
      ]
    },

    spider: {
      label: "Giant Spider",
      parts: [
        { key: "head",   label: "Head",   kind: "head",   side: "center", parent: "thorax", vital: true,  hpMax: 25, hitWeight: 6,  accuracy: 0.45, armor: 2, disabled: "death" },
        { key: "thorax", label: "Thorax", kind: "torso",  side: "center", parent: null,     vital: true,  hpMax: 40, hitWeight: 25, accuracy: 0.9,  armor: 3, disabled: "incapacitated" },
        { key: "abdomen",label: "Abdomen",kind: "torso",  side: "center", parent: "thorax", vital: true,  hpMax: 55, hitWeight: 25, accuracy: 0.9,  armor: 2, disabled: "incapacitated" },
        { key: "leftLeg1",  label: "Left leg 1",  kind: "leg", side: "left",  parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "leftLeg2",  label: "Left leg 2",  kind: "leg", side: "left",  parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "leftLeg3",  label: "Left leg 3",  kind: "leg", side: "left",  parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "leftLeg4",  label: "Left leg 4",  kind: "leg", side: "left",  parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "rightLeg1", label: "Right leg 1", kind: "leg", side: "right", parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "rightLeg2", label: "Right leg 2", kind: "leg", side: "right", parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "rightLeg3", label: "Right leg 3", kind: "leg", side: "right", parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" },
        { key: "rightLeg4", label: "Right leg 4", kind: "leg", side: "right", parent: "thorax", vital: false, hpMax: 15, hitWeight: 4, accuracy: 0.7, armor: 1, disabled: "leg" }
      ]
    }
  }
};

