/* Crime and jail content. Criminal actions are classified here, not scattered through
   combat code. Severity drives fines and jail time. Edited by editor.html. */
window.CrimeData = {
  "settings": {
    "jailSite": "greywatch_castle",
    "jailName": "Greywatch Cells",
    "releaseSite": "greywatch_village",
    "defaultMinutes": 60,
    "defaultFine": 20,
    "laborMinutes": 60,
    "laborCredit": 90
  },
  "actions": {
    "theft": { "label": "Theft", "severity": 1, "fine": 10, "minutes": 30, "public": true },
    "assault": { "label": "Assault", "severity": 2, "fine": 25, "minutes": 60, "public": true },
    "murder": { "label": "Murder", "severity": 5, "fine": 120, "minutes": 300, "public": true },
    "disturbance": { "label": "Disturbance", "severity": 1, "fine": 5, "minutes": 30, "public": true },
    "trespass": { "label": "Trespass", "severity": 1, "fine": 8, "minutes": 30, "public": true }
  },
  "authorities": {
    "greywatch_castle": "town",
    "greywatch_village": "town",
    "greywatch_market": "town",
    "greywatch_backstreets": "outlaws"
  }
};
