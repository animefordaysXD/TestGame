/* Standalone TravelViz content. This is a visual experiment, not a game module:
   it is not registered in index.html and does not read or write game state. */
window.TravelVizData = {
  "settings": {
    "width": 100,
    "height": 30,
    "horizonRatio": 0.42,
    "fov": 66,
    "cameraHeight": 1.65,
    "roadHalfWidth": 4.2,
    "roadLength": 100,
    "fps": 15,
    "speed": 0.055,
    "maxLook": 0.55
  },
  "biomes": {
    "forest": {
      "label": "Whispering Wood",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "-"],
      "edge": ["|", "!"],
      "horizon": "^",
      "curve": 1.1,
      "props": [
        { "type": "pine", "weight": 4 },
        { "type": "tree", "weight": 4 },
        { "type": "bush", "weight": 2 },
        { "type": "rock", "weight": 1 },
        { "type": "stump", "weight": 1 }
      ]
    },
    "hills": {
      "label": "Ashen Ridge",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "-"],
      "edge": ["|", ":"],
      "horizon": "/\\",
      "curve": 0.9,
      "props": [
        { "type": "cairn", "weight": 3 },
        { "type": "rock", "weight": 4 },
        { "type": "bush", "weight": 2 },
        { "type": "milestone", "weight": 1 }
      ]
    },
    "grassland": {
      "label": "Old Stone Road",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "-"],
      "edge": ["|", ":"],
      "horizon": "..",
      "curve": 0.6,
      "props": [
        { "type": "tree", "weight": 2 },
        { "type": "bush", "weight": 3 },
        { "type": "milestone", "weight": 2 },
        { "type": "sign", "weight": 1 }
      ]
    },
    "coast": {
      "label": "Mistfall Bay",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "~"],
      "edge": ["~", ":"],
      "horizon": "~~",
      "curve": 0.8,
      "props": [
        { "type": "rock", "weight": 3 },
        { "type": "wreck", "weight": 2 },
        { "type": "post", "weight": 2 },
        { "type": "gull", "weight": 2 }
      ]
    },
    "swamp": {
      "label": "Blackfen Marsh",
      "sky": [" ", " ", ".", " "],
      "ground": [",", ":", ";", "~"],
      "road": [".", ":", "~"],
      "edge": ["~", "|"],
      "horizon": "~^~",
      "curve": 1.0,
      "props": [
        { "type": "reeds", "weight": 4 },
        { "type": "dead_tree", "weight": 2 },
        { "type": "stump", "weight": 2 },
        { "type": "rock", "weight": 1 }
      ]
    },
    "desert": {
      "label": "Dustglass Waste",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "~"],
      "edge": ["|", ":"],
      "horizon": ".-~",
      "curve": 0.7,
      "props": [
        { "type": "cactus", "weight": 3 },
        { "type": "rock", "weight": 3 },
        { "type": "bones", "weight": 2 },
        { "type": "pillar", "weight": 1 }
      ]
    },
    "tundra": {
      "label": "Pale Reach",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "-"],
      "edge": ["|", ":"],
      "horizon": "^..",
      "curve": 0.9,
      "props": [
        { "type": "pine", "weight": 2 },
        { "type": "rock", "weight": 3 },
        { "type": "snowdrift", "weight": 3 },
        { "type": "milestone", "weight": 1 }
      ]
    },
    "mountains": {
      "label": "Sunder Peak",
      "sky": [" ", " ", ".", " "],
      "ground": [".", ",", ":", ";"],
      "road": [".", ":", "-"],
      "edge": ["|", ":"],
      "horizon": "/\\",
      "curve": 1.3,
      "props": [
        { "type": "rock", "weight": 4 },
        { "type": "cairn", "weight": 3 },
        { "type": "pine", "weight": 2 },
        { "type": "milestone", "weight": 1 }
      ]
    }
  },
  "patterns": {
    "tree": ["  ^^^  ", " ^^^^^ ", "  ^^^  ", "   |   ", "   |   ", "  _|_  "],
    "pine": ["   /\\   ", "  /##\\  ", " /####\\ ", "/######\\", "   ||   ", "   ||   "],
    "bush": [" .-. ", "(###)", " .-. "],
    "rock": ["  /\\  ", " /__\\ ", "/____\\"],
    "stump": [" ___ ", "|___|", " | | "],
    "cairn": ["  /\\  ", " /__\\ ", "|____|"],
    "milestone": [" ____ ", "|    |", "|____|", "  ||  "],
    "sign": [" ______ ", "|      |", "|  ->  |", "|______|", "   ||   "],
    "reeds": [" | | | ", " | | | ", " | | | ", "_|_|_|_"],
    "dead_tree": [" \\|/ ", "  |  ", " /|\\ ", "  |  ", "  |  "],
    "cactus": [" _|_ ", "  |  ", " _|_ ", "  |  ", "  |  "],
    "bones": ["__   __", " \\___/ "],
    "pillar": [" ____ ", "|    |", "|    |", "|____|"],
    "snowdrift": ["  .-.  ", " (___) "],
    "wreck": [" /\\_  ", "/___\\ ", " | |  "],
    "post": [" ___ ", " | | ", " | | ", "_|_|_"],
    "gull": [" \\ / ", " -o- ", " / \\ "]
  }
};
