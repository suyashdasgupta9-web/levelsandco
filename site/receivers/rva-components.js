// Plain-language explanations and full calculation notes for every RVA component.
window.RVA_COMPONENTS = [
  {
    key: "raw", short: "Raw EPA", label: "Raw EPA", group: "Ref", ref: true, adjustable: false,
    simple: [
      "Expected points added on every pass thrown his way: catches, incompletions and interceptions. It's the usual way to rank receivers by EPA.",
      "It's here for comparison only and isn't part of RVA. Raw EPA blames a receiver for his quarterback's bad throws and interceptions, and gives him every yard after the catch, including the ones the play design handed him."
    ],
    detail: [
      ["Data", "nflverse play-by-play, 2026 regular season, garbage time removed (see Targets earned)."],
      ["Formula", "Sum of EPA on his targets. Throwaways and spikes are left out."]
    ]
  },
  {
    key: "cnt", short: "Earned", label: "Targets earned", group: "Volume",
    simple: [
      "Getting open and getting the ball is the most repeatable thing a receiver does. This credits how often he earns a target on the routes he runs, above what a fringe player at his position earns.",
      "It's measured per route so playing time counts, and it's evened out for how much his team throws. A receiver on a pass-heavy team doesn't get extra credit just because there were more passes to go around.",
      "Each target above the replacement rate is worth the league's average target value. How deep his targets were is a separate column."
    ],
    detail: [
      ["Routes", "2026 route data isn't published yet, so routes are estimated: his offensive snap share in each game × his team's dropbacks in that game (garbage time removed). Against real 2025 route data, the estimate correlated 0.99 for WRs. It ran about 7% low, so routes are scaled up to match."],
      ["Team volume", "Routes are rescaled to a league-average passing team: routes × league dropbacks per game ÷ his team's dropbacks per game."],
      ["Replacement level", "The 20th percentile of targets per route among WRs with at least 150 routes: 0.135."],
      ["Formula", "(targets per route − replacement rate) × team-neutral routes × 0.246, the league's average value per target."],
      ["Weight", "Full weight. Fitting every column against the next half-season's value, Earned carried over about three times as well as Catching or YAC, which is why it's the largest column for most receivers."],
      ["Check", "In a split-season test on 2023 to 2025 and 2026, the team-volume step cost nothing in predicting second-half EPA."]
    ]
  },
  {
    key: "dep", short: "Depth", label: "Target depth", group: "Volume",
    simple: [
      "A target 15 yards downfield is worth about three times one at the line of scrimmage, before anyone knows if it'll be caught. Receivers who earn deep targets add more value per target.",
      "Part of that is the receiver beating coverage, and part is the quarterback and play caller choosing to throw deep. So it counts at two-thirds by default."
    ],
    scale: "dep",
    detail: [
      ["Value per target", "cp × (air_epa + xyac_epa) + (1 − cp) × incompletion EPA, using nflverse's completion probability for that throw. That's what a league-average throw and receiver produce on it. Incompletion EPA comes from a gradient-boosted model of 2016 to 2025 incompletions."],
      ["Formula", "Sum over his targets of (value per target − 0.246, the league average), × the same team-volume factor as Targets earned. RVA counts 2/3 of it at the model weight."],
      ["By depth", "Average value per target: −0.02 behind the line, +0.15 at 0 to 5 air yards, +0.32 at 5 to 10, +0.46 at 10 to 15, +0.52 at 15 to 20, +0.45 at 20 to 30, +0.58 beyond 30."],
      ["Check", "Depth repeated from the first half of a season to the second at 0.75, the most of any part."],
      ["Garbage time", "Plays are left out when the offense's win probability is below 3% or above 97% in the first three quarters, or outside 10% to 90% in the fourth quarter. That applies to every column."]
    ]
  },
  {
    key: "big", short: "Big plays", label: "Big plays", group: "Skill",
    simple: [
      "Plenty of receivers can rack up catches on checkdowns and quick outs. Getting open 15 or more yards downfield, or turning a catch into 20 or more yards, again and again, is harder and rarer.",
      "This credits how many big plays he makes per game, above what a fringe receiver manages, so doing it every week counts the most. It's a bonus on top of the value those plays already add in the other columns."
    ],
    detail: [
      ["Big play", "A catch 15 or more air yards downfield, or any catch that gains 20 or more yards. Garbage time is left out."],
      ["Replacement level", "The 20th percentile of big plays per game among WRs with at least 8 games: 0.29, about one every three or four games."],
      ["Formula", "(big plays per game − replacement rate) × games × team-volume factor × 0.5. The team-volume factor is the same one used in Targets earned."],
      ["Why 0.5", "In the split-season test on WRs (2023 to 2025 and 2026), each extra big play per game in the first half predicted about +0.46 EPA per game in the second half, on top of every other column."],
      ["Check", "Big plays repeated from one half of a season to the next at about 0.47 to 0.5. Catch rate on deep targets alone repeated at only 0.06, so the skill is getting open deep often, not just catching once there."]
    ]
  },
  {
    key: "created", short: "Created", label: "Created catches", group: "Skill",
    simple: [
      "Some catches shouldn't happen: a ball thrown behind him, too high or into tight coverage that he still comes down with. FTN charts these as created receptions.",
      "Each one is credited against the throw's full chance of failing, including the chance it was a bad ball, so these catches get a big boost."
    ],
    detail: [
      ["Data", "FTN Data charting via nflverse (is_created_reception), through Week 15."],
      ["Formula", "Per created catch = (1 − nflverse completion probability) × (value if caught − incompletion EPA). nflverse's completion probability includes the normal risk of an off-target throw. On these plays it averages about 49%."],
      ["No double count", "These catches are taken out of the Catching column."]
    ]
  },
  {
    key: "catch", short: "Catching", label: "Catching", group: "Skill",
    simple: [
      "Did he catch the balls he should have? Every catchable ball has a chance of being caught based on its depth, location and whether the passer was hit. Catching above that adds value. Drops on routine balls take it away in full.",
      "Hard balls he makes count here too. Hard balls he doesn't make go in the next column, at a much smaller penalty.",
      "Bad throws he had no chance at count for nothing."
    ],
    detail: [
      ["Catch chance", "A gradient-boosted model trained on 39,845 catchable targets from 2023 to 2025 (FTN charting), using nflverse cp, air yards, pass location, yard line, down, distance and QB hit. On 2026 catchable balls it predicts 90.3% caught against 90.2% actual."],
      ["Formula", "Per target = (caught − catch chance) × (value if caught − incompletion EPA)."],
      ["What's in it", "Routine balls, caught or not, and hard balls he caught. A hard ball is one with under an 80% catch chance, or one FTN charts as contested. Created catches have their own column."],
      ["Bad throws", "Incompletions FTN charts as not catchable are left out entirely. Week 16 throws aren't charted yet, so incompletions there count at the league's share of catchable incompletions (23%)."]
    ]
  },
  {
    key: "hmiss", short: "Hard misses", label: "Hard balls missed", group: "Skill",
    simple: [
      "Missing a contested ball or a low-percentage catch is common, even for great receivers. It counts as a small penalty here, one-third of its value by default, and the slider can switch it off."
    ],
    scale: "hmiss",
    detail: [
      ["Which balls", "Catchable balls with under an 80% catch chance, or charted as contested by FTN, that he didn't catch."],
      ["Formula", "Per ball = (0 − catch chance) × (value if caught − incompletion EPA), and RVA keeps 1/3 of it."]
    ]
  },
  {
    key: "yac", short: "YAC", label: "Yards after catch over expected", group: "Skill",
    simple: [
      "Some yards after the catch are made by the receiver: a broken tackle, a cut, plain speed. Others are made by the play: a screen with blockers in front, a crosser with no one near him.",
      "This credits only the after-catch yards beyond what an average receiver gains from the same catch spot. Of the per-catch skills, it's the one that repeats most.",
      "It counts in full, because this is a ranking of what happened this season. It carries over at about a third of the rate of earning targets, so for predicting next season you might slide it down to one-third."
    ],
    detail: [
      ["Formula", "Per catch = EPA of the play − (air_epa + xyac_epa). Catches without an expected-YAC estimate (mostly catches in the end zone) count zero."],
      ["Data", "xyac_epa is nflverse's expected-YAC model, which knows where the ball was caught, down, distance and field position, but not how open the receiver was."],
      ["Centring", "Shifted so the league's receivers total zero."]
    ]
  },
  {
    key: "dpi", short: "DPI drawn", label: "Pass interference drawn", group: "Luck",
    simple: [
      "Getting a defender flagged for pass interference is a receiver skill. It's often a big gain and an automatic first down, but it never shows up in his catches or yards.",
      "This credits each interference call drawn with its value above an average throw of the same kind. It counts at one-third by default, since drawing flags barely repeats from one half of a season to the next."
    ],
    detail: [
      ["Data", "nflverse play-by-play plays with penalty_type = Defensive Pass Interference. These are recorded as no-plays with no receiver, so the receiver is read from the jersey number in the play text and matched to his team's roster (96% matched)."],
      ["Formula", "Credit = play EPA − the average expected value of a target, deep or short as the play text says."]
    ]
  },
  {
    key: "int", short: "INTs", label: "Interceptions", group: "Luck",
    simple: [
      "Interceptions on throws to a receiver are mostly the quarterback's fault: 94% of them are charted uncatchable and 86% as throws that should have been intercepted. But a receiver can still be at fault, by running the wrong depth, rounding a route or letting the ball bounce off his hands.",
      "So he keeps one-third of the extra cost an interception has over a plain incompletion. The slider can give him all of it back or charge him in full."
    ],
    scale: "int",
    detail: [
      ["Formula", "Extra cost = interception EPA − what an incompletion would have cost on that play. RVA keeps 1/3 of it at the model weight."],
      ["Check", "In the split-season test, interception cost on a receiver's targets didn't repeat at all (correlation −0.005), which is why most of it is given back."]
    ]
  },
  {
    key: "sched", short: "Schedule", label: "Schedule", group: "Context",
    simple: [
      "Catching everything against a soft secondary is easier than against a good one.",
      "This adjusts his catching and after-catch numbers for the pass defenses he faced, based on how those defenses did against every receiver. It counts in full, the same as the columns it adjusts."
    ],
    detail: [
      ["Defense rating", "Each defense's catching plus YAC over expected allowed per target, shrunk toward zero by N ÷ (N + 150), where N is targets it faced."],
      ["Formula", "Per target, subtract the defense's rating. Summed over his targets."]
    ]
  },
];
