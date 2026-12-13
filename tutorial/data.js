/* Tutorial content shown on the game page. This is data, not logic.
   Step keys must stay `created`, `arrived`, `action` and `travel`; the tutorial module
   listens for the matching game events. `{start}` and `{tavern}` are replaced with the
   authored site names from map/data.js by the UI. Keep the object below strict JSON
   (quoted keys, no comments, no trailing commas); put notes in this header instead. */
window.TutorialData = {
  "title": "Tutorial",
  "startText": "Your story begins in {start}.",
  "completeText": "Tutorial complete. Explore the map, scavenge for gear, or travel onward.",
  "steps": [
    {
      "key": "created",
      "label": "Create your character",
      "hint": "Choose a background, origin and focus, then create the character."
    },
    {
      "key": "arrived",
      "label": "Arrive in {start}",
      "hint": "The road is opening. Your starting town will appear shortly."
    },
    {
      "key": "action",
      "label": "Take your first action",
      "hint": "Open the Actions panel and choose Scout or Scavenge."
    },
    {
      "key": "travel",
      "label": "Travel to {tavern}",
      "hint": "Open Actions, choose Travel, and pick {tavern}."
    },
    {
      "key": "talk",
      "label": "Speak with someone",
      "hint": "Use Converse on a person under People here. Patience limits how much one person will discuss each day."
    },
    {
      "key": "quest",
      "label": "Take on a job",
      "hint": "Check the town Quests list or ask a local about work. A first job teaches how reputation and rewards work."
    },
    {
      "key": "danger",
      "label": "Face a danger",
      "hint": "Look around a wild site or follow a dangerous road. A fight can be won, avoided or withdrawn from."
    },
    {
      "key": "companion",
      "label": "Gain a companion",
      "hint": "Build trust with a local and ask them to join your battle party, or calm a wounded beast."
    },
    {
      "key": "battle",
      "label": "Fight with your party",
      "hint": "With a companion in your party, attack a hostile NPC to open a tactical battle. Use rows and orders."
    }
  ]
};
