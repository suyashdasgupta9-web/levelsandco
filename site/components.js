// Plain-language explanations and full calculation notes for every PVA component.
// "simple" is shown first. "detail" holds the exact method, coefficients and caveats.
window.PVA_COMPONENTS = [
  {
    key: "raw",
    ends: { hi: "His passes and sacks are adding the most expected points: lots of successful throws, few sacks and turnovers.", lo: "His passes and sacks are costing points: incompletions, sacks and turnovers outweigh the gains." },
    short: "Passing EPA",
    label: "Passing EPA",
    group: "Start",
    adjustable: false,
    simple: [
      "Every play changes how many points an offense can expect to score on that drive. A 15-yard completion on 3rd and 10 pushes that number up. A sack on 2nd and 5 pulls it down. That change is called expected points added, or EPA.",
      "Passing EPA adds that up for every pass and sack: completions, incompletions, interceptions and sacks. It's the starting point, and every other column adjusts it. Scrambles are split out into their own column, so you can decide how much they count.",
      "Because it's the base, it has no slider. Turning it off would leave nothing to adjust."
    ],
    detail: [
      ["Data", "nflverse play-by-play, regular season only."],
      ["Plays counted", "Every play with qb_dropback = 1 that isn't a scramble: pass attempts and sacks. Designed runs are left out."],
      ["Value per play", "qb_epa, nflverse's version of EPA that credits the quarterback for the pass and not for a receiver's fumble after the catch."],
      ["Formula", "Passing EPA = sum of qb_epa over the quarterback's passes and sacks. Per dropback divides by all dropbacks, scrambles included."],
      ["Raw EPA", "Raw EPA, used for the rank comparison and the slope chart, is the usual all-dropback number: Passing EPA plus the EPA on scrambles."]
    ]
  },
  {
    key: "yac", why: {"w": "⅓", "basis": "Tested", "text": "Some offenses are built for the quarterback to get the ball to receivers in space, so part of the yards after the catch is the quarterback running the scheme well, and the step shouldn't strip all of it. The data backs a partial share. A quarterback's YAC over expected carries over only about 0.10 to 0.13 when he changes teams, against about 0.48 when he stays, so much of it belongs to the receivers and scheme around him. In a split-half test, PVA held up best with little or none of YAC removed (0.50 at none, 0.42 at a quarter, 0.28 at half). One third sits between those, moving the clearest receiver part and leaving most with the quarterback."},
    ends: { hi: "His receivers are gaining fewer yards after the catch than usual from the same spots, so he gets some of that back.", lo: "His receivers are gaining far more after the catch than expected, so he hands some of those yards back to them." },
    short: "YAC",
    label: "Yards after catch",
    group: "Receivers",
    simple: [
      "Once the ball is caught, much of what happens next is up to the receiver: breaking a tackle, outrunning a safety, or going down right away.",
      "This step asks what an average receiver would usually gain after the catch from the same spot. If a quarterback's receivers gain a lot more than that, he gives some of that credit back. If they gain less, he gets some back.",
      "It only moves the after-catch part, and only one-third of the way toward average, because finding a receiver in open space is partly the quarterback's skill. The throw itself stays fully credited."
    ],
    detail: [
      ["Data", "nflverse play-by-play: yac_epa (EPA from yards after the catch) and xyac_epa (expected yac_epa from nflverse's expected-YAC model, which uses where the ball was caught, down, distance and field position)."],
      ["Plays counted", "Completions with both values available."],
      ["Formula", "Adjustment per play = (xyac_epa − yac_epa) ÷ 3. Summed over the season."],
      ["At slider 1", "The one-third swap above. At 0.5 it becomes a one-sixth swap, and at 0 the after-catch part is left as it happened."],
      ["Limit", "Expected YAC doesn't know whether the receiver was open or covered, so it can't fully separate a quarterback who throws to open space from a receiver who breaks tackles."]
    ]
  },
  {
    key: "drops",
    ends: { hi: "His receivers drop the most catchable balls, so he gets the most credit back.", lo: "His receivers rarely drop anything, so there is little to give back." },
    short: "Drops",
    label: "Receiver drops",
    group: "Receivers",
    simple: [
      "When a receiver drops a catchable ball, the play goes down as an incompletion against the quarterback, even though he did his job.",
      "This step gives the quarterback the value the play would have had if it were caught, including the yards an average receiver gains after a catch at that spot. Drops on hard throws give back less: a contested ball or one that's usually incomplete was never a sure thing."
    ],
    detail: [
      ["Data", "FTN Data charting via nflverse (is_drop), joined to play-by-play."],
      ["Plays counted", "Incomplete passes charted as drops, excluding interceptions and any FTN also charts as not catchable."],
      ["Formula", "Credit per drop = share × ((air_epa + xyac_epa) − qb_epa). air_epa is the EPA of a catch at the catch point, xyac_epa adds the expected yards after the catch, and qb_epa is what the incompletion actually cost."],
      ["Share", "Full credit on ordinary drops. On a contested ball, the share is its catch probability (cp), so an 80% contested ball gives back 80%. On any throw under a 50% catch chance, the share is 2 × cp: a 40% ball gives back 80%, a 25% ball 50%. This trims total drop credit by about 10 to 13% and mirrors the created-catch step."],
      ["Typical size", "About +1.5 EPA per drop, on drops that average about 7 air yards."],
      ["Timing", "FTN charts each game within about 48 hours, so the newest week can be missing for a day or two."]
    ]
  },
  {
    key: "cre", why: {"w": "¾ to the receiver", "basis": "Tested", "text": "On 2022 to 2026, a receiver's created-catch value per target repeats from one season to the next at about 0.5, and just as much after he changes quarterbacks. A quarterback's repeats at about 0.17. That is roughly a 75/25 split, so the receiver gets three quarters."},
    ends: { hi: "Few of his completions needed a receiver to bail him out, so he loses almost nothing here.", lo: "His receivers made the most catches on throws that usually fall incomplete, so the most credit moves from him to them." },
    short: "Created catches",
    label: "Receiver-created catches",
    group: "Receivers",
    simple: [
      "Some catches happen because the receiver made a play on a ball that usually isn't caught: a tough contested grab, a diving catch, a throw he had to adjust to.",
      "The quarterback keeps the part of the play his throw earned, its usual chance of being caught, plus a quarter of the rest. The other three quarters goes to the receiver."
    ],
    detail: [
      ["Data", "FTN Data charting via nflverse (is_created_reception), with nflverse's completion probability (cp) for each throw."],
      ["Plays counted", "Completions FTN charts as created by the receiver. About 500 a season, roughly 5% of completions."],
      ["Formula", "Cut per catch = 0.75 × (1 − cp) × (play value − value of an incompletion). Play value is qb_epa after the yards-after-catch step. An incompletion is worth about −0.7 EPA."],
      ["Why three quarters", "Tested on 2022 to 2026. A receiver's created-catch value per target repeats from one season to the next at about 0.5, and just as much when he changes quarterbacks. A quarterback's repeats at only about 0.17. So most of it belongs to the receiver: 0.5 against 0.17 is about a 75/25 split."],
      ["Typical size", "About −1 EPA per created catch. Over a season, −2 to −23 EPA for starters."]
    ]
  },
  {
    key: "dint",
    ends: { hi: "Defenders have almost never dropped one of his would-be interceptions, so there is little to charge.", lo: "He has thrown the most balls defenders should have picked off and got away with it. Those now count against him." },
    short: "Dropped INTs",
    label: "Dropped interceptions",
    group: "Receivers",
    simple: [
      "The flip side of a receiver drop: sometimes a defender has an easy interception and drops it. The quarterback made the mistake and got lucky.",
      "This step charges him as if the defender had caught it, using what an interception at that spot on the field usually costs. A near-pick deep downfield on 3rd and long costs less than one in the red zone."
    ],
    detail: [
      ["Data", "FTN Data charting via nflverse (is_interception_worthy), joined to play-by-play."],
      ["Plays counted", "Interception-worthy throws that were not intercepted and not completed. The few that were caught by the offense are left alone."],
      ["Interception value", "A small gradient-boosted model (depth 2, 100 trees, at least 30 plays per leaf) fit on the season's actual interceptions predicts qb_epa from field position, air yards, down, distance and time left. The middle value is about −3.6 EPA, ranging from about −4.7 to −2.0."],
      ["Formula", "Charge per play = predicted interception EPA − qb_epa of the incompletion."],
      ["At slider 1", "Each near-pick counts as a full interception, matching how drops count as full completions."]
    ]
  },
  {
    key: "fum",
    ends: { hi: "He lost more of his fumbles than usual, so he gets part of that bad bounce back.", lo: "His team keeps recovering his fumbles, so he is charged for the ones luck bailed him out of." },
    short: "Fumbles",
    label: "Fumbles",
    group: "Luck",
    simple: [
      "Putting the ball on the ground is the quarterback's fault. Whether his team or the defense ends up with it is mostly luck.",
      "This step charges every quarterback fumble at the league's usual rate of losing one, so a quarterback isn't punished extra because the ball bounced the wrong way, or rewarded because it bounced the right way."
    ],
    detail: [
      ["Data", "nflverse play-by-play, plays where the quarterback is the fumbler (fumbled_1_player_id)."],
      ["League values", "r = share of quarterback fumbles lost. L and R = average qb_epa on lost and recovered quarterback fumbles."],
      ["Formula", "Adjustment per fumble = r × (L − R) − (1 if lost, else 0) × (L − R). A lost fumble gets part of its cost back, and a recovered one is charged part of the expected loss."]
    ]
  },
  {
    key: "erased", why: {"w": "⅔", "basis": "Judgment", "text": "Some offensive penalties helped the play happen, like a hold that bought the quarterback time, so a completion wiped out by a flag is credited at two thirds rather than in full. Erased plays don't repeat across halves of a season, which fits treating them as mostly luck."},
    ends: { hi: "Teammate penalties have wiped out the most of his good completions, so he gets part of them back.", lo: "Roughing-the-passer calls cancelled interceptions he threw, so those count against him." },
    short: "Erased plays",
    label: "Erased plays",
    group: "Luck",
    simple: [
      "Sometimes a quarterback completes a pass and a teammate's penalty wipes it off the board. The throw was good, but it never shows up in his stats.",
      "This step gives back part of the value of those completions. It also takes away interceptions that were cancelled only because a defender roughed the passer."
    ],
    detail: [
      ["Data", "nflverse play-by-play, plays marked no_play. The passer is read from the play description."],
      ["Completions", "Completed passes cancelled by a penalty on the offense. Value is estimated from yards gained, with a straight-line fit of qb_epa on yards across the season's real completions. Credit = 2/3 × estimated value."],
      ["Interceptions", "Interceptions cancelled by roughing the passer. Charge = 2/3 × the league-average interception qb_epa."],
      ["Why 2/3", "Some offensive penalties helped the play happen (a hold that bought time), so the completion isn't credited in full."],
      ["Limit", "The completion value uses yards only, so 9 yards on 3rd and 10 counts the same as 9 yards on 3rd and 5."]
    ]
  },
  {
    key: "dpi", why: {"w": "⅓", "basis": "Tested", "text": "A good throw draws some flags, but most of a pass interference call is the receiver, the defender and the officials. Tested on quarterbacks: his rate of drawing interference correlated 0.27 between odd and even weeks, against 0.72 for the rest of his production, and 0.08 from one season to the next, against 0.45. That makes it about a fifth to two fifths as repeatable as normal production, and one third sits at the top of that range."},
    ends: { hi: "His throws draw the most pass interference flags.", lo: "He draws few or no interference flags, so there is little to add." },
    short: "DPI drawn",
    label: "Pass interference drawn",
    group: "Luck",
    simple: [
      "A defensive pass interference flag can be worth a big gain, and good throws draw more of them. But part of it is the receiver, the defender and the officials.",
      "This step gives the quarterback a third of the value of the interference calls he draws."
    ],
    detail: [
      ["Data", "nflverse play-by-play, no_play plays with penalty_type = Defensive Pass Interference. The passer is read from the play description."],
      ["Formula", "Credit = 1/3 × the play's EPA (which reflects the penalty yards and automatic first down)."],
      ["Note", "These plays aren't counted as dropbacks, so they don't change the per-dropback denominator, the baseline or the schedule step."]
    ]
  },
  {
    key: "scr",
    ends: { hi: "He turns broken plays into the most value with his legs, well above what an average play from the same spot is worth.", lo: "His scrambles lose value: short gains or fumbles that come out below an average play from the same spot." },
    short: "Scrambles",
    label: "Scrambles",
    group: "Context",
    simple: [
      "When a pass play breaks down and the quarterback takes off running, that scramble is part of how the dropback turned out, the same way a sack is. Escaping for 8 yards instead of taking a sack is a real quarterback skill.",
      "Some people want a quarterback rating to measure passing only. This column holds each scramble's value above an average play from the same starting spot. At 1 it counts in full. At 0, every scramble is treated as an average play, so it neither helps nor hurts."
    ],
    detail: [
      ["Plays counted", "Dropbacks nflverse marks as qb_scramble = 1. Kneels, spikes and designed runs aren't dropbacks, so they're never in PVA."],
      ["Formula", "Sum over scrambles of (qb_epa − the situation baseline's prediction for that play). The baseline's share for scrambles moves here from the Situation baseline column, so at slider 1 PVA is exactly what it was before scrambles were split out."],
      ["At slider 0", "Each scramble counts as an average play from its spot. It stays in the dropback count, so per-dropback values aren't inflated for quarterbacks who scramble less."],
      ["Fumbles", "A fumble on a scramble is still handled by the Fumbles column."]
    ]
  },
  {
    key: "base",
    ends: { hi: "His drives tend to start in tough spots, deep in his own end or when plays are usually worth less, so he clears a lower bar.", lo: "His drives tend to start in good field position, so he is measured against a higher bar." },
    short: "Baseline",
    label: "Situation baseline",
    group: "Context",
    simple: [
      "Some quarterbacks start more drives in good field position or late in games, where plays tend to be worth more or less than usual.",
      "This step subtracts what an average quarterback produces in the same starting spots, so every quarterback is measured against the same bar.",
      "It uses where each set of downs began, instead of the exact down and distance on each play. Down, distance and score depend on how well the quarterback played earlier in the drive, and using them would quietly penalize a quarterback for his own success."
    ],
    detail: [
      ["Model", "Gradient-boosted regression (depth 3, 150 trees, at least 200 plays per leaf), fit separately on each season's regular-season dropbacks."],
      ["Scrambles", "The baseline for scramble plays sits in the Scrambles column, so this column covers passes and sacks."],
      ["Inputs", "Yard line at the start of the series (first down of that set of downs) and seconds left in the game."],
      ["Target", "Each play's EPA after the yards-after-catch, drop, dropped-interception and fumble steps."],
      ["Formula", "Baseline = − sum of predicted EPA over the quarterback's dropbacks. A league-average quarterback lands near zero after this step."],
      ["Check", "An earlier version used down, distance and score. Its per-dropback baseline correlated 0.83 with quarterbacks' own raw EPA, so it was mostly measuring the quarterback. This version correlates 0.27."],
      ["At slider 0", "PVA is no longer centred on an average quarterback, so values shift up for everyone. Rankings move only where quarterbacks' starting spots differ."]
    ]
  },
  {
    key: "sched",
    ends: { hi: "He has played his best against strong defenses, or struggled only against them, so the schedule step lifts him.", lo: "His big games came against weak defenses, so they are trimmed, or he struggled against weak ones, so those count more." },
    short: "Schedule",
    label: "Schedule",
    group: "Context",
    simple: [
      "A great game against a bad defense is less impressive than the same game against a great one.",
      "This step looks at each game separately. Big games against weak defenses are trimmed a little, and big games against strong defenses get a small boost. Bad games against strong defenses are softened, and bad games against weak ones count a little more."
    ],
    detail: [
      ["Defense rating", "Each defense's EPA allowed per dropback to every quarterback except this one, minus the league average, then shrunk toward average by N ÷ (N + 600), where N is the dropbacks it faced. Converted to a z-score across defenses (positive = easier)."],
      ["Game multiplier", "For a game where the quarterback beat the baseline, m = 1 − 0.10 × z. For a game below the baseline, m = 1 + 0.10 × z. With z usually between −2 and +2, that's a swing of up to about 20%."],
      ["Formula", "Schedule = sum over games of (average residual in that game) × (m − 1) × dropbacks in that game. The residual is adjusted EPA minus the baseline."],
      ["Leave-one-out", "The quarterback's own games are removed from his opponents' ratings, so a quarterback who shreds a defense doesn't make it look soft for himself."]
    ]
  },
  {
    key: "line",
    ends: { hi: "He faces more pressure than his time to throw explains, so he gets the most credit.", lo: "He faces less pressure than his time to throw explains, so some of his production is credited to his blockers." },
    short: "Line credit",
    label: "Line credit",
    group: "Context",
    simple: [
      "Pressure ruins passing plays, and much of it comes from the offensive line, not the quarterback. This step gives credit to quarterbacks playing behind bad protection and takes some away from those behind great protection.",
      "It's careful about whose fault pressure is. Holding the ball longer naturally draws more pressure, so each quarterback is compared with what's normal for how fast he throws.",
      "Each extra pressure is priced at what a pressure costs an average quarterback, with an average chance of turning into a sack. A quarterback who escapes pressure or avoids sacks keeps that value for himself.",
      "It also uses ESPN's pass block win rate, a separate grade of how often the line holds its blocks, at half the weight the data gives it."
    ],
    detail: [
      ["Pressure", "A dropback counts as pressured if nflverse's per-play pressure flag is set or the play is a sack. 2024 and 2025 use the real flag."],
      ["Expected pressure", "From 2024 and 2025 quarterback seasons: expected pressure rate rises 0.114 for each extra second of time to throw. Each season is centered so the average starter is at zero."],
      ["2026 pressure", "The 2026 pressure file isn't published yet, so pressure is estimated: −0.016 + 0.748 × (non-sack hit rate + ¾ × sack rate) + 0.083 × time to throw. That explains 54% of real pressure on 2024 and 2025 seasons. Sacks count at ¾ because at that weight the estimate's error is unrelated to how often a quarterback turns pressure into sacks. Time to throw comes from Next Gen Stats."],
      ["Cost of a pressure", "From 2024 and 2025 plays: a clean dropback is worth +0.22 EPA, a pressured one that isn't a sack −0.04, and a sack −1.38. Pressures become sacks 21% of the time, so a pressure costs 0.21 × (−1.38 − 0.22) + 0.79 × (−0.04 − 0.22) = −0.54 EPA. For 2024 and 2025 these are refit on the other season only, so a season is never scored by a model that saw it."],
      ["Formula", "Line credit per dropback = 0.54 × (pressure rate − expected pressure rate) − 0.016 × PBWR z. Season credit = that × dropbacks."],
      ["Pass block win rate", "ESPN Analytics team pass block win rate, as a z-score within the season. On 2024 and 2025, after the pressure part is taken out, each 1 z of win rate is worth +0.031 EPA per dropback. It counts at half that, 0.016, because at the team level it only loosely tracks real pressure and ESPN changed its formula in 2026. For 2024 and 2025 the fit uses the other season only. 2023 is left out because ESPN's 2023 team numbers ran opposite to real pressure."],
      ["Limit", "The 2026 estimate leans on hits and sacks, which explain part of real pressure, so 2026 line credit is less certain than 2024 and 2025. It will switch to real pressure once the 2026 file is published."]
    ]
  }
];
