/* Dialogue content. This is data, not logic.
   A generated NPC gets a voice from `voiceByPersonality`, then from the behavior rules,
   then `defaultVoice`. Each voice has weighted line pools per topic; relation suffixes are
   appended so the same NPC speaks differently as the relationship changes.
   Town NPCs may override `voice` and supply `customTopics` with authored text.
   Keep the object below strict JSON (quoted keys, no comments, no trailing commas);
   put notes in this header instead.    Edited by editor.html. */
window.DialogueData = {
  "defaultVoice": "plain",
  "settings": {
    "maxSocialActions": 5,
    "maxDailySocialActions": 8,
    "maxSameTopicPerConversation": 2,
    "maxSameTopicPerDay": 3,
    "diminishingReturns": [1, 0.5, 0.2],
    "lowRelationSocialPenalty": 2,
    "hostileSocialLimit": 1
  },
  "specialActions": {
    "intimidate": {
      "baseChancePercent": 45,
      "strWeight": 2,
      "charismaWeight": 1.5,
      "reputationWeight": 0.25,
      "aggressionResistance": 0.35,
      "nobleResistance": 0.2,
      "cowardlyBonus": 0.25,
      "relationPenalty": 4,
      "hostileRelation": -18
    },
    "provoke": {
      "baseAttackPercent": 30,
      "aggressionWeight": 0.55,
      "cowardlyReduction": 0.25,
      "nobleBonus": 0.1,
      "relationshipPenalty": 6,
      "reputationPenalty": 2,
      "townAttackBonus": 10
    }
  },
  "topics": [
    { "key": "rumours", "label": "Ask for rumours", "topic": "rumours" },
    { "key": "work", "label": "Ask about work", "topic": "work" },
    { "key": "smalltalk", "label": "Ask how they are", "topic": "smalltalk", "archetypes": ["friendly", "compassionate", "charismatic"], "minWeight": 0.32, "relationDelta": 2 },
    { "key": "information", "label": "Ask for information", "topic": "information", "archetypes": ["curious", "friendly", "cautious", "stoic"], "minWeight": 0.28, "relationDelta": 1 },
    { "key": "assistance", "label": "Ask for assistance", "topic": "assistance", "archetypes": ["friendly", "compassionate", "noble"], "minWeight": 0.38, "relationDelta": 1 },
    { "key": "local_events", "label": "Discuss local events", "topic": "local_events", "archetypes": ["friendly", "curious", "charismatic"], "minWeight": 0.30 },
    { "key": "negotiate", "label": "Negotiate", "topic": "negotiate", "archetypes": ["greedy", "charismatic", "manipulative", "cautious"], "minWeight": 0.34, "relationDelta": 1 },
    { "key": "offer_money", "label": "Offer money", "topic": "offer_money", "archetypes": ["greedy", "manipulative"], "minWeight": 0.38, "relationDelta": 2 },
    { "key": "bribe", "label": "Offer a bribe", "topic": "bribe", "archetypes": ["manipulative", "greedy", "cowardly"], "minWeight": 0.38, "relationDelta": -1, "factionDeltas": [{ "key": "town_guard", "amount": -1 }] },
    { "key": "trust", "label": "Establish trust", "topic": "trust", "archetypes": ["cautious", "stoic", "friendly"], "minWeight": 0.32, "relationDelta": 2 },
    { "key": "reassure", "label": "Reassure them", "topic": "reassure", "archetypes": ["compassionate", "friendly", "cowardly"], "minWeight": 0.36, "relationDelta": 3 },
    { "key": "stories", "label": "Exchange stories", "topic": "stories", "archetypes": ["charismatic", "curious", "friendly"], "minWeight": 0.30, "relationDelta": 1 },
    { "key": "persuade", "label": "Persuade", "topic": "persuade", "archetypes": ["charismatic", "manipulative"], "minWeight": 0.40, "relationDelta": 1 },
    { "key": "suspicious_deal", "label": "Propose a suspicious deal", "topic": "suspicious_deal", "archetypes": ["manipulative", "greedy"], "minWeight": 0.42, "relationDelta": -1, "factionDeltas": [{ "key": "bandits", "amount": 1 }] },
    { "key": "honor", "label": "Discuss honour and duty", "topic": "honor", "archetypes": ["noble", "fanatical", "stoic"], "minWeight": 0.36, "relationDelta": 2 },
    { "key": "politics", "label": "Discuss politics", "topic": "politics", "archetypes": ["noble", "manipulative", "charismatic"], "minWeight": 0.36, "relationDelta": 1 },
    { "key": "challenge", "label": "Challenge them", "topic": "challenge", "archetypes": ["aggressive", "noble"], "minWeight": 0.40, "relationDelta": -3 },
    { "key": "intimidate", "label": "Intimidate them", "topic": "intimidate", "archetypes": ["aggressive", "cowardly", "manipulative"], "minWeight": 0.34, "relationDelta": -5 },
    { "key": "provoke", "label": "Provoke them", "topic": "provoke", "archetypes": ["aggressive"], "minWeight": 0.46, "relationDelta": -6 },
    { "key": "discoveries", "label": "Discuss discoveries", "topic": "discoveries", "archetypes": ["curious", "stoic"], "minWeight": 0.32, "relationDelta": 1 },
    { "key": "knowledge", "label": "Exchange knowledge", "topic": "knowledge", "archetypes": ["curious", "stoic"], "minWeight": 0.28, "relationDelta": 1 },
    { "key": "probe", "label": "Probe their loyalties", "topic": "probe", "archetypes": ["cautious", "manipulative", "curious"], "minWeight": 0.40, "relationDelta": -1, "revealHidden": true },
    { "key": "compliment", "label": "Pay a compliment", "topic": "compliment", "relationDelta": 4 },
    { "key": "threaten", "label": "Threaten them", "topic": "threat", "relationDelta": -8 }
  ],

  "topicFallback": {
    "smalltalk": ["I am still standing, which is more than some can say.", "The day is long, but the work is honest."],
    "information": ["Ask at the guild. They keep the better maps.", "I know a little. Whether it is worth your coin is another matter."],
    "assistance": ["I can spare a hand, if the road is not too dangerous.", "Not today. Ask me again when the work is done."],
    "local_events": ["There was trouble on the road again last night.", "The market has been quiet since the last caravan."],
    "negotiate": ["Name a fair price and we can talk.", "I do not bargain with a knife on the table."],
    "offer_money": ["Coin has a way of making people listen.", "Put that away before someone less polite sees it."],
    "bribe": ["That is a dangerous kind of kindness.", "I did not see anything, and you were never here."],
    "trust": ["Trust is earned one small thing at a time.", "You have not given me a reason yet."],
    "reassure": ["You speak plainly. I can respect that.", "Words are cheap. Keep your hands where I can see them."],
    "stories": ["I have a tale or two, if you have the time.", "Most of my stories end with someone owing someone else."],
    "persuade": ["You make a convincing case. Almost.", "I have heard prettier lies from better liars."],
    "suspicious_deal": ["There are arrangements that do not belong in daylight.", "I might know someone who knows someone."],
    "honor": ["Duty is what remains when no one is watching.", "Honour does not fill a belly, but it keeps a name clean."],
    "politics": ["The castle says one thing and the market says another.", "Best not to repeat that too loudly."],
    "challenge": ["Careful. That sounded like a challenge.", "Say that again with a blade in your hand."],
    "intimidate": ["You are not the first to try that tone.", "All right. No need for trouble."],
    "provoke": ["Keep pushing and see what happens.", "You have made your point. Now leave it."],
    "discoveries": ["There is something under the old stones. I am sure of it.", "I found tracks that did not belong to any animal I know."],
    "knowledge": ["A fair exchange: one answer for one answer.", "Some knowledge is worth more than coin."],
    "probe": ["Why do you ask?", "Loyalties are a private matter."]
  },

  "relationSuffix": {
    "hostile": ["They make no effort to hide their dislike.", "The air between you is cold.", "Their hand rests near a weapon."],
    "unfriendly": ["They answer without warmth.", "The conversation stays short.", "They watch you carefully."],
    "neutral": [],
    "friendly": ["There is an ease in their voice.", "They meet your eye and mean it.", "The conversation warms."],
    "devoted": ["They speak to you as an old friend.", "They would follow you a while yet.", "There is real trust in their answer."]
  },

  "voiceByPersonality": {
    "gallant_knight": "proud",
    "cunning_courtier": "sly",
    "greedy_merchant": "sly",
    "devout_pilgrim": "devout",
    "reckless_sellsword": "gruff",
    "cautious_scholar": "scholarly",
    "cheerful_innkeeper": "cheerful",
    "gloomy_hermit": "gloomy",
    "ambitious_upstart": "proud",
    "loyal_retainer": "plain",
    "cruel_tyrant": "gruff",
    "kind_healer": "warm",
    "honest_farmer": "plain",
    "deceitful_spy": "sly",
    "proud_duelist": "proud",
    "humble_monk": "devout",
    "suspicious_watchman": "wary",
    "trusting_youth": "cheerful",
    "patient_hunter": "wary",
    "hot_tempered_brigand": "gruff",
    "shy_scribe": "scholarly",
    "charming_rogue": "sly",
    "curious_explorer": "cheerful",
    "stubborn_smith": "gruff",
    "generous_patron": "warm",
    "lazy_drunkard": "gloomy",
    "witty_bard": "cheerful",
    "superstitious_fisher": "wary",
    "forgetful_elder": "warm",
    "brave_scout": "plain"
  },

  "voiceByBehavior": [
    { "axis": "aggression", "min": 65, "voice": "gruff", "weight": 2 },
    { "axis": "sociability", "min": 65, "voice": "warm", "weight": 2 },
    { "axis": "honesty", "max": 30, "voice": "sly", "weight": 2 },
    { "axis": "caution", "min": 65, "voice": "wary", "weight": 1 },
    { "axis": "curiosity", "min": 65, "voice": "scholarly", "weight": 1 },
    { "axis": "ambition", "min": 65, "voice": "proud", "weight": 1 }
  ],

  "voices": {
    "warm": {
      "label": "Warm",
      "lines": {
        "greeting": ["Well met, {name}. Sit a while — you look like you've earned it.", "There's room by the fire, {name}. What brings you through?"],
        "rumours": ["They say the wood has been restless lately.", "A pedlar came through with a story I half believe."],
        "work": ["There is always work for willing hands.", "If you need coin, ask at the guild. They know who is hiring."],
        "compliment": ["You have a kind way about you. It is noticed.", "That is a good word, and I will remember it."],
        "threat": ["Threats do not sit well over a shared table.", "You would do better to keep that tone for the road."]
      }
    },
    "wary": {
      "label": "Wary",
      "lines": {
        "greeting": ["{name}. State your business and keep your hands where I can see them.", "You are a stranger. Say what you want, slowly."],
        "rumours": ["I hear things. I do not repeat everything.", "There is talk, but talk costs coin."],
        "work": ["Work is scarce and trust scarcer.", "Ask elsewhere. Or prove yourself first."],
        "compliment": ["Flattery. I have heard it before.", "Kind words will not buy my trust."],
        "threat": ["Try it and see how far you get.", "You are not the first to say that to me."]
      }
    },
    "sly": {
      "label": "Sly",
      "lines": {
        "greeting": ["{name}, is it? I am sure we can find something to talk about.", "You have the look of someone who wants a favour."],
        "rumours": ["Everything is for sale, including what I have heard.", "A little coin loosens a lot of tongues."],
        "work": ["Work depends on what you are willing to do.", "There is always a job for someone with flexible morals."],
        "compliment": ["Careful. That almost sounded sincere.", "Sweet words. What do you want?"],
        "threat": ["Threats are cheap. Results cost more.", "You would make an enemy you cannot afford."]
      }
    },
    "gruff": {
      "label": "Gruff",
      "lines": {
        "greeting": ["What? Speak plain, {name}.", "You are in my way. Or you have business. Which?"],
        "rumours": ["Rumours are for people with time to waste.", "I have heard enough talk to last a lifetime."],
        "work": ["Work is out there. Go find it.", "Swing a blade or carry a pack. Do not stand about."],
        "compliment": ["Do not waste honey on me.", "Hm. Get to the point."],
        "threat": ["Say that again and we will settle it outside.", "You have a big mouth for someone so close."]
      }
    },
    "proud": {
      "label": "Proud",
      "lines": {
        "greeting": ["{name}. You may speak.", "I trust this is worth my time."],
        "rumours": ["I do not traffic in gossip. I hear reports.", "The important news rarely reaches the road."],
        "work": ["If you are useful, there is work. If not, there is the door.", "Prove your worth before you ask for mine."],
        "compliment": ["Naturally. But go on.", "A fair assessment."],
        "threat": ["You mistake my patience for weakness.", "One more word and you will regret it."]
      }
    },
    "devout": {
      "label": "Devout",
      "lines": {
        "greeting": ["Peace on you, {name}. What weighs on your heart?", "The road is long. Rest and speak freely."],
        "rumours": ["There are signs in the wood. Not all of them kind.", "The old stories are not always wrong."],
        "work": ["Good work is its own reward. But there is need here.", "Help where you can, and coin will follow."],
        "compliment": ["Kindness returns to the kind. Remember that.", "You speak well. Let your deeds match."],
        "threat": ["Anger is a poor guide. Put it down.", "I will not answer violence with violence. Not yet."]
      }
    },
    "cheerful": {
      "label": "Cheerful",
      "lines": {
        "greeting": ["{name}! Good timing — it has been dull all morning.", "Well, look who walked in! What is the news?"],
        "rumours": ["Ooh, I heard something good yesterday.", "If you want gossip, you have come to the right fool."],
        "work": ["Plenty to do! None of it glamorous.", "Ask around — someone is always short a pair of hands."],
        "compliment": ["You are too kind! Say it again.", "That has made my day, truly."],
        "threat": ["Oh. You are being serious. That is a shame.", "Careful — jokes are easier to take back."]
      }
    },
    "gloomy": {
      "label": "Gloomy",
      "lines": {
        "greeting": ["{name}. Another one. Fine.", "It is you. Say what you came to say."],
        "rumours": ["Nothing good ever comes of the news.", "The wood is worse than they say. It always is."],
        "work": ["Work, then. It will not make anything better.", "There is always work. That is the trouble."],
        "compliment": ["You do not mean that. No one does.", "Hm. Save your breath."],
        "threat": ["Go on, then. It hardly matters.", "I have had worse days than the one you are offering."]
      }
    },
    "scholarly": {
      "label": "Scholarly",
      "lines": {
        "greeting": ["{name}. Interesting. Do you read?", "You have the look of a question. Ask it."],
        "rumours": ["A rumour is a fact with the edges worn off.", "I have notes, if you have patience."],
        "work": ["Work is a problem to be solved. What can you do?", "There are tasks here that require a careful hand."],
        "compliment": ["A reasonable observation. Thank you.", "You flatter my work, not me. Still, noted."],
        "threat": ["Violence is the argument of the unimaginative.", "I would advise a different hypothesis."]
      }
    },
    "plain": {
      "label": "Plain",
      "lines": {
        "greeting": ["{name}. What do you need?", "You are new. Say your piece."],
        "rumours": ["I have heard a thing or two.", "Nothing certain. Only talk."],
        "work": ["There is work if you look for it.", "Ask at the guild, or follow the road."],
        "compliment": ["Thanks. I think.", "That is kind of you."],
        "threat": ["No need for that.", "Watch your tone."]
      }
    }
  }
};
