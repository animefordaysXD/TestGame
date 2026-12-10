/* ASCII map content for the Greywatch region. This is data, not logic.
   Rows are monospace strings. A place is written as a three-character token [X] where X
   is the glyph in `points`. The map module pads short rows and scans for those tokens; the
   game UI turns each token into a button.

   Legend glyphs used outside the tokens are decorative only:
     #  edge of the known map      .  open ground
     ^  hills / high ground        ~  water
     + - | / \  roads and tracks

   Keep the object below strict JSON (quoted keys, no comments, no trailing commas);
   put notes in this header instead.    Edited by editor.html. */
window.MapAsciiData = {
  "region": "greywatch",
  "title": "Greywatch",
  "subtitle": "The village and the roads around it",
  "points": [
    { "glyph": "C", "site": "greywatch_castle", "label": "Greywatch Castle", "note": "The lord's seat on the high ground" },
    { "glyph": "V", "site": "greywatch_village", "label": "Greywatch Village", "note": "The crossroads and market" },
    { "glyph": "T", "site": "broken_wheel", "label": "The Broken Wheel", "note": "Tavern, rooms and rumours" },
    { "glyph": "H", "site": "hunters_guild", "label": "The Hunter's Guild", "note": "Work, trophies and trails" },
    { "glyph": "K", "site": "greywatch_blacksmith", "label": "Kaldra's Forge", "note": "Weapons, armor and a hot fire" },
    { "glyph": "M", "site": "greywatch_market", "label": "Greywatch Market", "note": "Goods, gossip and caravan traders" },
    { "glyph": "B", "site": "greywatch_backstreets", "label": "Greywatch Backstreets", "note": "Cutthroats and quiet deals" },
    { "glyph": "R", "site": "old_stone_road", "label": "Old Stone Road", "note": "The road out of the valley" }
  ],
  "legend": [
    { "glyph": "@", "label": "You are here" },
    { "glyph": "[ ]", "label": "Place — click to travel" },
    { "glyph": "^", "label": "High ground" },
    { "glyph": "~", "label": "Water" },
    { "glyph": "+ - |", "label": "Roads" }
  ],
  "grid": [
    "#############################################################",
    "#...........................................................#",
    "#....^^^^...........^^^^....................................#",
    "#...^^^^^^.........^^^^^^...................................#",
    "#....^^^^...........^^^^....................................#",
    "#...................[C].....................................#",
    "#.................../.\\.....................................#",
    "#................../. .\\....................................#",
    "#................./.   .\\...................................#",
    "#................/.     .\\..................................#",
    "#.............../.       .\\.................................#",
    "#.....~~~......+----+----+..................................#",
    "#....~~~~~.....|         |..................................#",
    "#.....~~~......|   [V]   |..................................#",
    "#.......|......+--+---+--+..................................#",
    "#.......|.........|   |....[M].............................#",
    "#......[T]...[K]..|   |........[H]..........................#",
    "#.......|.........|   |.........|...........................#",
    "#.......+---------+   +---------+...........................#",
    "#................[B]......[R]...............................#",
    "#############################################################"
  ]
};
