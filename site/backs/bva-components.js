// Plain-language explanations and full calculation notes for every BVA component.
window.RVA_COMPONENTS = [
  {
    key: "raw", short: "Raw EPA", label: "Raw EPA", group: "Ref", ref: true, adjustable: false,
    ends: { hi: "His carries and targets are adding the most expected points, blocking and all.", lo: "His carries and targets are costing points, whatever the reason." },
    simple: [
      "Expected points added on every designed run and every pass thrown his way. It's the usual way to rank backs by EPA.",
      "It's here for comparison only and isn't part of BVA. It gives a back every yard his line opened up, charges him the full cost of fumbles his team happened to lose, and ignores who he faced."
    ],
    detail: [
      ["Data", "nflverse play-by-play, regular season, garbage time removed (win probability below 3% or above 97% in the first three quarters, or outside 10% to 90% in the fourth). Kneels, scrambles and two-point tries are left out."],
      ["Formula", "Sum of EPA on his designed runs plus EPA on his targets."]
    ]
  },
  {
    key: "run", short: "Running", label: "Rushing over average", group: "Run",
    ends: { hi: "His carries gain far more than an average back's, before anything is taken out for blocking.", lo: "His carries gain less than an average back's." },
    simple: [
      "EPA on his carries compared with an average running back's carry. A back who runs exactly like the league average scores zero here, however many carries he gets.",
      "Fumbles are set aside and handled in their own column, so a lucky recovery or an unlucky bounce doesn't swing this one."
    ],
    detail: [
      ["Baseline", "The league's average EPA per running back carry that season, fumbles left out."],
      ["Formula", "Sum over his non-fumble carries of (EPA − league average carry)."]
    ]
  },
  {
    key: "big", why: {"w": "⅓", "basis": "Judgment", "text": "Long runs already count in full in the rushing column. This is a bonus for breaking them regularly, so it counts at a third."}, short: "Breakaways", label: "Breakaway runs", group: "Run",
    ends: { hi: "He hits 15-yard runs week after week, well above a fringe back's rate.", lo: "He rarely breaks a long run." },
    simple: [
      "A small extra credit for consistently ripping off runs of 15 yards or more, counted per game so a single 80-yarder doesn't carry it.",
      "Long runs already count in full in the rushing column. This is a bonus for doing it regularly, so it's set to a third by default."
    ],
    detail: [
      ["Replacement level", "The 20th percentile of 15+ yard runs per game among backs with 8+ games."],
      ["Formula", "(his 15+ yard runs per game − replacement) × games × 0.5 EPA, then a third of that by default."]
    ]
  },
  {
    key: "vol", why: {"w": "½", "basis": "Judgment", "text": "Carrying a starter's load at an average level is real value, but how many carries a back gets is partly the coach's call. Half splits it between the two."}, short: "Workload", label: "Workload above replacement", group: "Run",
    ends: { hi: "He carries a full starter's load at a level a fringe back couldn't match.", lo: "He gets few carries, so there's little workload credit." },
    simple: [
      "An average carry is worth more than a fringe back's carry. Taking 250 of them at an average level is real value, and the rushing column alone gives it zero.",
      "Carries are partly the coach's choice, so this counts at half by default."
    ],
    detail: [
      ["Replacement level", "The 20th percentile of rushing value per carry, after the blocking adjustment, among backs with 100+ carries (−0.063 in 2026)."],
      ["Formula", "carries × (league average − replacement), then half of that by default."]
    ]
  },
  {
    key: "lxy", short: "Blocking", label: "Expected yards before contact", group: "Line", why: {"w": "¼ of expected yards", "basis": "Tested", "text": "Expected rushing yards are read at the handoff, so part of them is the back himself: they follow him about three quarters as strongly when he changes teams. Removing them in full made the rushing number less repeatable from year to year (0.09 against 0.13 at a quarter). A quarter is treated as the line's. Box counts are removed in full."},
    ends: { hi: "His blocking and fronts leave him less room than other backs get, so he's credited for the harder runs.", lo: "His line and fronts hand him more room than most backs get, so some of his production goes to them." },
    simple: [
      "How much room the blocking gives a back before anyone touches him is mostly up to his line, tight ends and scheme. This takes that part out, the same way PVA takes out pass protection.",
      "It uses Next Gen Stats' expected rushing yards, which reads where every blocker and defender is at the handoff, plus the number of defenders in the box on every one of his carries. A carry against six or fewer is worth about 0.03 EPA more than one against seven, and a carry against eight or more about 0.03 less. Both parts estimate what a typical back would get on his carries, and their value is removed."
    ],
    detail: [
      ["Box count", "Every running back carry from 2022 to 2025 charted by FTN, split into light (6 or fewer in the box), 7, and heavy (8 or more), with down, distance, field position and shotgun held fixed. Against a 7-man box, light boxes were worth +0.032 EPA per carry and heavy boxes \u22120.033. Each carry gets its box value; he is charged for light boxes and credited for heavy ones."],
      ["Model", "Fit on 186 running back seasons from 2022 to 2025 with 80+ carries, after the box step: EPA per carry against expected rushing yards (Next Gen Stats) and team run block win rate. Each yard of expected rushing room was worth 0.052 EPA per carry."],
      ["Expected yards before contact", "The same inputs predict a back's yards before contact: league average + 0.85 × his expected-yards gap + 0.075 × his team's run block win rate z-score. It explains about a third of the gap between backs; the rest is the back himself and noise. His number and his actual yards before contact are in his breakdown."],
      ["Backs without tracking rows", "Next Gen Stats only lists backs with enough carries in a week. Others take their team's average expected yards."],
      ["Formula", "−¼ × 0.052 × (his expected rushing yards per carry − league average) × carries, minus the sum of his carries' box values."],
      ["Why only a quarter of expected yards", "Expected rushing yards are read at the handoff, so they include the back's own speed and path, not just his blocking. A back's expected yards repeat 0.42 when he stays on a team and 0.32 when he changes teams, and at his new team his old number predicts them better than the team's previous year does. Removing them in full also made the rushing number less repeatable: 0.09 year to year at full weight against 0.13 at a quarter. So a quarter is treated as the line's; box counts are still removed in full."]
    ]
  },
  {
    key: "lwr", short: "Run block win rate", label: "Run block win rate", group: "Line",
    ends: { hi: "His line loses its blocks more than most, so he gets credit back.", lo: "He runs behind one of the league's best run-blocking lines, so some of his production goes to them." },
    simple: [
      "ESPN's run block win rate measures how often linemen hold or win their blocks on runs, from tracking data. Even after the handoff picture, it still predicts how well a team's backs run.",
      "Backs behind lines that win more blocks give some of their EPA back; backs behind losing lines get some added."
    ],
    detail: [
      ["Data", "ESPN Analytics team run block win rate, 2020 to 2026 (2026 through Week 15). It's turned into a z-score within each season, since the scale shifts from year to year."],
      ["Effect", "In the joint model, each standard deviation of run block win rate was worth 0.019 EPA per carry beyond expected yards."],
      ["Formula", "−0.019 × his team's run block win rate z-score × carries."]
    ]
  },
  {
    key: "cnt", short: "Targets", label: "Targets earned", group: "Rec",
    ends: { hi: "He's a real receiving option, earning targets on his routes well above a fringe back.", lo: "He runs routes without the ball coming his way." },
    simple: [
      "Being a reliable target out of the backfield is one of the most repeatable things a running back does. This credits targets per route above a fringe back's rate.",
      "Backfield targets are short and low value on average, so each one is priced at the running back average, which keeps this column modest."
    ],
    detail: [
      ["Routes", "Estimated the same way as RVA: offensive snap share in each game × team dropbacks, garbage time removed, scaled for team pass volume."],
      ["Replacement level", "The 20th percentile of targets per route among backs with 100+ routes (0.092 in 2026)."],
      ["Formula", "(targets per route − replacement) × team-neutral routes × the average value of a running back target (0.044 in 2026)."]
    ]
  },
  {
    key: "catch", short: "Catching", label: "Catching", group: "Rec",
    ends: { hi: "He catches the catchable balls more than his catch chances predicted.", lo: "He drops or misses catchable balls more than expected." },
    simple: [
      "Catches compared with how likely each catch was, from the same catchable-ball model as RVA. Uncatchable throws count zero against him."
    ],
    detail: [
      ["Model", "The RVA catchable-ball model, fit on charted 2023-25 targets, valued at the EPA difference between a catch and an incompletion."],
      ["Formula", "Sum of (caught − catch chance) × (value of the catch − value of the incompletion) on catchable balls, re-centred so an average receiver scores zero."]
    ]
  },
  {
    key: "created", short: "Created", label: "Created catches", group: "Rec",
    ends: { hi: "He hauls in balls that shouldn't have been caught.", lo: "He's created few or no catches." },
    simple: ["Catches FTN charted as created by the receiver on a bad or contested ball, credited for the catch value the throw didn't give him."],
    detail: [["Formula", "On created catches: (1 − catch chance) × (catch value − incompletion value)."]]
  },
  {
    key: "yac", short: "YAC", label: "Yards after catch over expected", group: "Rec",
    ends: { hi: "He turns dumpoffs and screens into far more than an average back would.", lo: "He goes down quickly after the catch." },
    simple: ["EPA after the catch compared with what an average receiver gets from the same catch point, from nflverse's expected-YAC model."],
    detail: [["Formula", "Sum of (EPA on the catch − expected EPA at the catch point), fumbles left out, re-centred to the league average."]]
  },
  {
    key: "int", why: {"w": "⅓", "basis": "Judgment", "text": "Most interceptions on throws to a back are the quarterback's, as they are for receivers, so he keeps a third."}, short: "INTs", label: "Interceptions on his targets", group: "Rec",
    ends: { hi: "Few or no interceptions have come on throws to him.", lo: "Interceptions have come on throws to him; he takes a small share." },
    simple: ["The extra cost of interceptions on throws to him, over an incompletion. Most of that is on the quarterback, so a third counts by default."],
    detail: [["Formula", "Sum of (interception EPA − incompletion EPA), then a third by default."]]
  },
  {
    key: "fum", short: "Fumbles", label: "Fumbles on runs", group: "Luck",
    ends: { hi: "He hasn't put the ball on the ground on a carry.", lo: "He's fumbled the most on carries, each charged in full whether his team recovered or not." },
    simple: [
      "Who recovers a fumble is mostly luck. Every fumble on a carry is charged the same average cost, so the back pays for fumbling, not for where the ball bounced."
    ],
    detail: [["Formula", "Fumbles on his carries × (league average EPA on a running back fumble − average carry) (about −2.1 EPA each in 2026)."]]
  },
  {
    key: "rfum", short: "Catch fumbles", label: "Fumbles after the catch", group: "Luck",
    ends: { hi: "No fumbles after the catch.", lo: "He's fumbled after catches, each charged the average cost." },
    simple: ["Same idea as run fumbles: every fumble after a catch costs the league average, lost or not."],
    detail: [["Formula", "Fumbles after the catch × the league's average cost of a fumble after the catch."]]
  },
  {
    key: "sched", short: "Run sched.", label: "Run defenses faced", group: "Context",
    ends: { hi: "He's run against tough run defenses, so his numbers get a boost.", lo: "He's run against soft run defenses, so his numbers are trimmed." },
    simple: ["Each carry is adjusted for how much EPA that defense allows to running backs, pulled toward average for defenses with few carries faced."],
    detail: [["Formula", "−Σ over his carries of the defense's EPA allowed per running back carry above average, shrunk by carries ÷ (carries + 150)."]]
  },
  {
    key: "rsched", short: "Rec sched.", label: "Coverage faced", group: "Context",
    ends: { hi: "His catching and after-catch work came against strong pass defenses.", lo: "His catching and after-catch work came against weak pass defenses." },
    simple: ["The same schedule adjustment RVA uses, applied to his catching and YAC."],
    detail: [["Formula", "Per target, minus the defense's catching-plus-YAC over expected allowed, shrunk the same way."]]
  }
];
