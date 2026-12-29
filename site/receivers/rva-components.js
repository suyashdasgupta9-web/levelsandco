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
    key: "vol", short: "Targets", label: "Targets earned", group: "Volume",
    simple: [
      "Getting open and getting the ball is the biggest part of a receiver's value, and it's the most repeatable thing he does.",
      "Each target is credited with what a league-average throw and an average receiver would produce on it, given its depth, where on the field it went and the down and distance. Deep targets are worth more than screens.",
      "Using an average throw means a receiver isn't held back by an inaccurate quarterback, or carried by a great one."
    ],
    detail: [
      ["Value per target", "cp × (air_epa + xyac_epa) + (1 − cp) × incompletion EPA. cp is nflverse's completion probability, air_epa is the EPA of a catch at the catch point, and xyac_epa adds the expected yards after the catch."],
      ["Incompletion EPA", "What an incompletion would have cost on that down, distance and yard line. Learned by a gradient-boosted model on 2016 to 2025 incompletions."],
      ["Garbage time", "Plays are left out when the offense's win probability is below 3% or above 97% in the first three quarters, or outside 10% to 90% in the fourth quarter."],
      ["Why full weight", "In a split-season test on 2023 to 2025 and 2026, this part repeated from the first half to the second at a correlation of 0.75. Every skill part repeated at 0.22 or less."]
    ]
  },
  {
    key: "catch", short: "Catching", label: "Catching", group: "Skill",
    simple: [
      "Did he catch the balls he should have, and the hard ones too? Every catchable ball has a chance of being caught based on its depth, location and whether the passer was hit. Catching above that adds value, and drops take it away.",
      "Bad throws he had no chance at count for nothing here. Contested catches and catches on poorly thrown balls get the most credit, because an average receiver often doesn't make them.",
      "Drops already live inside this number, so there is no separate drop penalty."
    ],
    detail: [
      ["Catch chance", "A gradient-boosted model trained on 39,845 catchable targets from 2023 to 2025 (FTN charting), using nflverse cp, air yards, pass location, yard line, down, distance and QB hit. On 2026 catchable balls it predicts 90.3% caught against 90.2% actual."],
      ["Formula", "Per target = (caught − catch chance) × (value if caught − incompletion EPA). Summed over catchable targets."],
      ["Bad throws", "Incompletions FTN charts as not catchable are left out entirely. Week 16 throws aren't charted yet, so incompletions there count at the league's share of catchable incompletions (23%)."],
      ["Centring", "Shifted so the league's receivers total zero."]
    ]
  },
  {
    key: "yac", short: "YAC", label: "Yards after catch over expected", group: "Skill",
    simple: [
      "Some yards after the catch are made by the receiver: a broken tackle, a cut, plain speed. Others are made by the play: a screen with blockers in front, a crosser with no one near him.",
      "This credits only the after-catch yards beyond what an average receiver gains from the same catch spot. Of all the skill parts, it's the one that repeats most from game to game."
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
      "This credits each interference call drawn with its value above an average throw of the same kind."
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
      "This adjusts his catching and after-catch numbers for the pass defenses he faced, based on how those defenses did against every receiver."
    ],
    detail: [
      ["Defense rating", "Each defense's catching plus YAC over expected allowed per target, shrunk toward zero by N ÷ (N + 150), where N is targets it faced."],
      ["Formula", "Per target, subtract the defense's rating. Summed over his targets."]
    ]
  },
];
