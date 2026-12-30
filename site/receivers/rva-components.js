// Plain-language explanations and full calculation notes for every RVA component.
window.RVA_COMPONENTS = [
  {
    key: "raw", short: "Raw EPA", label: "Raw EPA", group: "Ref", ref: true, adjustable: false,
    ends: { hi: "Passes thrown his way are adding the most expected points, good throws and bad ones together.", lo: "Passes thrown his way are costing points, often through incompletions and interceptions that are partly on the quarterback." },
    simple: [
      "Expected points added on every pass thrown his way: catches, incompletions and interceptions. It's the usual way to rank receivers by EPA.",
      "It's here for comparison only and isn't part of RVA. Raw EPA blames a receiver for his quarterback's bad throws and interceptions, and gives him every yard after the catch, including the ones the play design handed him."
    ],
    detail: [
      ["Data", "nflverse play-by-play, regular season, garbage time removed (win probability below 3% or above 97% in the first three quarters, or outside 10% to 90% in the fourth)."],
      ["Formula", "Sum of EPA on his targets. Throwaways and spikes are left out."]
    ]
  },
  {
    key: "cnt", short: "Earned", label: "Targets earned", group: "Volume",
    ends: { hi: "He gets open and earns the ball on far more of his routes than a fringe receiver, even after evening out how much his team throws.", lo: "He runs a lot of routes without the ball coming his way, close to or below a fringe receiver's rate." },
    simple: [
      "Getting open and getting the ball is the most repeatable thing a receiver does. This credits how often he earns a target on the routes he runs, above what a fringe receiver earns.",
      "It's measured per route so playing time counts, and it's evened out for how much his team throws."
    ],
    detail: [
      ["Routes", "Route data for 2026 isn't published yet, so routes are estimated for every season the same way: offensive snap share in each game × his team's dropbacks in that game, garbage time removed. Against real 2025 route data the estimate correlated 0.99 for WRs; it ran about 7% low, so it's scaled up to match."],
      ["Team volume", "Routes are rescaled to a league-average passing team: routes × league dropbacks per game ÷ his team's dropbacks per game."],
      ["Replacement level", "The 20th percentile of targets per route among WRs with at least 150 routes that season (0.135 in 2026)."],
      ["Formula", "(targets per route − replacement rate) × team-neutral routes × the league's average value per target (0.246 in 2026)."],
      ["Weight", "Full. Fitting every column against the next half-season's value, earning targets carried over about three times as well as catching or YAC."]
    ]
  },
  {
    key: "comp", short: "Competition", label: "Target competition", group: "Volume",
    ends: { hi: "He shares the field with other strong target earners, so he gets back some of the targets they likely took from him.", lo: "He is close to the only real option in his offense, so a little of his target share is put down to having no one else to throw to." },
    simple: [
      "A receiver sharing the field with other strong target earners has to split the ball. This gives back the targets that competition likely cost him, and takes a little from receivers with no one else to throw to.",
      "The effect in the data is real but small, usually a point or two."
    ],
    detail: [
      ["Competition", "For each game, his WR and TE teammates' previous-season targets per route above replacement, weighted by how much of the game they were on the field. Using last season keeps it from simply measuring this season's split of the ball. Players with no previous season count as zero, so a rookie star teammate isn't counted yet."],
      ["Effect", "On 298 WR seasons from 2023 to 2026, controlling for each player's own previous target rate, each unit of competition lowered targets per route by 0.076 (90% range 0.018 to 0.138). Last season's rates only carry over at about 0.65, which understates the effect, so RVA uses 0.11."],
      ["Formula", "0.11 × (his competition − the WR average) × team-neutral routes × average value per target."]
    ]
  },
  {
    key: "dep", why: {"w": "⅔", "basis": "Judgment", "text": "A deep target is partly the receiver beating coverage and partly the quarterback and play caller choosing to throw deep. Two thirds gives the receiver most of it."}, short: "Depth", label: "Target depth", group: "Volume",
    ends: { hi: "His targets come far downfield, where each throw is worth more before anyone knows if it will be caught.", lo: "His targets come short or behind the line, where each one is worth little on average." },
    simple: [
      "A target 15 yards downfield is worth about three times one at the line of scrimmage, before anyone knows if it'll be caught. Receivers who earn deep targets add more value per target.",
      "Part of that is the receiver beating coverage, and part is the quarterback and play caller choosing to throw deep. So it counts at two-thirds by default."
    ],
    scale: "dep",
    detail: [
      ["Value per target", "cp × (air_epa + xyac_epa) + (1 − cp) × incompletion EPA, using nflverse's completion probability for that throw: what a league-average throw and receiver produce on it. Incompletion EPA comes from a gradient-boosted model of 2016 to 2025 incompletions."],
      ["Formula", "Sum over his targets of (value per target − the league average), × his team-volume factor. RVA counts 2/3 of it."],
      ["By depth (2026)", "Average value per target: −0.02 behind the line, +0.15 at 0 to 5 air yards, +0.32 at 5 to 10, +0.46 at 10 to 15, +0.52 at 15 to 20, +0.45 at 20 to 30, +0.58 beyond 30."]
    ]
  },
  {
    key: "deep", short: "Deep catches", label: "Deep catches", group: "Skill",
    ends: { hi: "He consistently gets open 15 or more yards downfield and comes down with it, week after week.", lo: "He rarely catches anything deep, at or below a fringe receiver's rate." },
    simple: [
      "Getting open 15 or more yards downfield and coming down with it, week after week, is one of the hardest things a receiver does.",
      "This credits his deep catches per game above what a fringe receiver manages. It's a bonus on top of the value those catches already add elsewhere, so catches charted as created get their own column instead."
    ],
    detail: [
      ["Deep catch", "A catch 15 or more air yards downfield. Created catches are left out here, since they're credited in Created catches."],
      ["Replacement level", "The 20th percentile of deep catches per game among WRs with at least 8 games (0.20 a game in 2026)."],
      ["Formula", "(deep catches per game − replacement rate) × games × team-volume factor × 0.5."],
      ["Why 0.5", "In the split-season test on WRs, each extra big play per game in the first half predicted about +0.46 EPA per game in the second, on top of every other column."]
    ]
  },
  {
    key: "bigyac", why: {"w": "⅓", "basis": "Judgment", "text": "The YAC column already credits every yard after the catch over expected. This is a bonus for doing it in big chunks, so it counts at a third to avoid counting the same yards twice."}, short: "Big YAC", label: "Big YAC plays", group: "Skill",
    ends: { hi: "He turns short catches into 20-plus-yard gains more often than anyone.", lo: "Few or none of his short catches turn into long gains." },
    simple: [
      "A short catch turned into 20 or more yards is a different skill from a deep catch: breaking a tackle or outrunning the angle.",
      "It counts at one-third by default. How much he gains after the catch over expected, the YAC column, matters more than how many of those turn into long gains."
    ],
    scale: "bigyac",
    detail: [
      ["Big YAC play", "A catch under 15 air yards that gains 20 or more. Created catches are left out."],
      ["Replacement level", "Fringe WRs barely have any, so the replacement rate is 0 and every one counts."],
      ["Formula", "Big YAC plays × team-volume factor × 0.5. RVA keeps 1/3 of it."]
    ]
  },
  {
    key: "created", short: "Created", label: "Created catches", group: "Skill",
    ends: { hi: "He comes down with the most balls that shouldn't have been caught: behind him, too high, or into tight coverage.", lo: "He has created few or no catches out of bad or contested balls." },
    simple: [
      "Some catches shouldn't happen: a ball thrown behind him, too high or into tight coverage that he still comes down with. FTN charts these as created receptions.",
      "Each one is credited against the throw's full chance of failing, including the chance it was a bad ball, so these catches get a big boost."
    ],
    detail: [
      ["Data", "FTN Data charting via nflverse (is_created_reception). 2026 is charted through Week 15."],
      ["Formula", "Per created catch = (1 − nflverse completion probability) × (value if caught − incompletion EPA). nflverse's completion probability includes the normal risk of an off-target throw; on these plays it averages about 49%."],
      ["No double count", "These catches are left out of Catching, Deep catches and Big YAC plays."]
    ]
  },
  {
    key: "catch", short: "Catching", label: "Catching", group: "Skill",
    ends: { hi: "He catches the routine balls and wins plenty of the hard ones, well above what his catch chances predicted.", lo: "He drops routine, catchable balls more than his catch chances predicted." },
    simple: [
      "Did he catch the balls he should have? Every catchable ball has a chance of being caught based on its depth, location and whether the passer was hit. Catching above that adds value. Drops on routine balls take it away in full.",
      "Hard balls he makes count here too. Hard balls he doesn't make aren't held against him, since whether those get thrown at all is often more about the quarterback's confidence in him.",
      "Bad throws he had no chance at count for nothing."
    ],
    detail: [
      ["Catch chance", "A gradient-boosted model trained on 39,845 catchable targets from 2023 to 2025 (FTN charting), using nflverse cp, air yards, pass location, yard line, down, distance and QB hit. On 2026 catchable balls it predicts 90.3% caught against 90.2% actual."],
      ["Formula", "Per target = (caught − catch chance) × (value if caught − incompletion EPA)."],
      ["What's in it", "Routine balls, caught or not, and hard balls he caught. A hard ball is one with under an 80% catch chance, or one FTN charts as contested. Hard balls he didn't catch count zero."],
      ["Bad throws", "Incompletions FTN charts as not catchable are left out. In 2026, Week 16 isn't charted yet, so incompletions there count at the league's share of catchable incompletions (23%)."]
    ]
  },
  {
    key: "yac", short: "YAC", label: "Yards after catch over expected", group: "Skill",
    ends: { hi: "He gains far more after the catch than an average receiver would from the same catch spots: broken tackles, cuts, speed.", lo: "He goes down soon after the catch, gaining less than an average receiver from the same spots." },
    simple: [
      "Some yards after the catch are made by the receiver: a broken tackle, a cut, plain speed. Others are made by the play: a screen with blockers in front, a crosser with no one near him.",
      "This credits only the after-catch yards beyond what an average receiver gains from the same catch spot. Of the per-catch skills, it's the one that repeats most."
    ],
    detail: [
      ["Formula", "Per catch = EPA of the play − (air_epa + xyac_epa). Catches without an expected-YAC estimate (mostly catches in the end zone) count zero."],
      ["Fumbles", "Catches he fumbled are taken out of this column and charged in Fumbles instead, so the cost isn't split between the two."],
      ["Data", "xyac_epa is nflverse's expected-YAC model, which knows where the ball was caught, down, distance and field position, but not how open the receiver was."]
    ]
  },
  {
    key: "fum", short: "Fumbles", label: "Fumbles", group: "Luck",
    ends: { hi: "He has not put the ball on the ground after a catch.", lo: "He has fumbled the most after catches, and each one is charged in full whether his team recovered or not." },
    simple: [
      "Putting the ball on the ground after a catch is on the receiver. Whether his team or the defense recovers it is mostly luck.",
      "So every fumble after a catch is charged the same: the average cost of a fumble after a catch, about −2.3 EPA, whether it was lost or not."
    ],
    detail: [
      ["Plays", "Catches where he is the fumbler (fumbled_1_player_id)."],
      ["Cost", "The average of (play EPA − the catch's usual value) across every receiver fumble after a catch from 2022 to 2026, lost and recovered together. That works out to about −2.3 EPA."]
    ]
  },
  {
    key: "dpi", why: {"w": "⅓", "basis": "Tested", "text": "In the split-season test, drawing interference flags barely repeated from one half of a season to the next, so most of it is treated as luck."}, short: "DPI drawn", label: "Pass interference drawn", group: "Luck",
    ends: { hi: "He draws the most pass interference flags, big gains that never show up in his catches or yards.", lo: "He draws few or no interference flags, so there is little to add." },
    simple: [
      "Getting a defender flagged for pass interference is a receiver skill. It's often a big gain and an automatic first down, but it never shows up in his catches or yards.",
      "It counts at one-third by default, since drawing flags barely repeats from one half of a season to the next."
    ],
    scale: "dpi",
    detail: [
      ["Data", "nflverse play-by-play plays with penalty_type = Defensive Pass Interference. These are recorded as no-plays with no receiver, so the receiver is read from the jersey number in the play text and matched to his team's roster (96% matched)."],
      ["Formula", "Credit = play EPA − the average expected value of a target, deep or short as the play text says. RVA keeps 1/3."]
    ]
  },
  {
    key: "opi", short: "OPI", label: "Offensive pass interference", group: "Luck",
    ends: { hi: "He has not been flagged for offensive pass interference.", lo: "He has been flagged for offensive pass interference the most, wiping out plays and costing yards." },
    simple: [
      "The mirror image of drawing a flag: pushing off or a pick play that gets called wipes out the play and costs yards. That's on the receiver, so it counts in full."
    ],
    detail: [
      ["Data", "nflverse play-by-play plays with penalty_type = Offensive Pass Interference, charged to the penalized player (penalty_player_id). 65 calls in 2026."],
      ["Formula", "Charge = play EPA − the average expected value of a target, deep or short as the play text says."]
    ]
  },
  {
    key: "int", why: {"w": "⅓", "basis": "Tested", "text": "94% of interceptions on his targets are charted uncatchable and 86% as throws that should have been picked, so most are on the quarterback. In the split-season test, interception cost on a receiver's targets didn't repeat at all (correlation −0.005)."}, short: "INTs", label: "Interceptions", group: "Luck",
    ends: { hi: "Few or no interceptions have come on throws to him, so there is little to charge.", lo: "The most interceptions have come on throws to him. He takes a small share of the blame, since most are on the quarterback." },
    simple: [
      "Interceptions on throws to a receiver are mostly the quarterback's fault: 94% are charted uncatchable and 86% as throws that should have been picked. A receiver can still be at fault, by running the wrong depth or letting the ball bounce off his hands.",
      "So he keeps one-third of the extra cost an interception has over a plain incompletion."
    ],
    scale: "int",
    detail: [
      ["Formula", "Extra cost = interception EPA − what an incompletion would have cost on that play. RVA keeps 1/3."],
      ["Check", "In the split-season test, interception cost on a receiver's targets didn't repeat at all (correlation −0.005)."]
    ]
  },
  {
    key: "sched", short: "Schedule", label: "Schedule", group: "Context",
    ends: { hi: "His catching and after-catch numbers came against strong pass defenses, so they get a boost.", lo: "His catching and after-catch numbers came against weak pass defenses, so they are trimmed." },
    simple: [
      "Catching everything against a soft secondary is easier than against a good one.",
      "This adjusts his catching and after-catch numbers for the pass defenses he faced, based on how those defenses did against every receiver."
    ],
    detail: [
      ["Defense rating", "Each defense's catching plus YAC over expected allowed per target, shrunk toward zero by N ÷ (N + 150), where N is targets it faced."],
      ["Formula", "Per target, subtract the defense's rating. Summed over his targets."]
    ]
  },
];
