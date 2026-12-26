# Whistle

A configurable referee clock and scoreboard for Bangle.js 2. Install Whistle
with the App Loader's upload button. Then open Whistle under **My Apps** to
choose a sport and edit the settings. The watch also offers sport, time and penalty settings under
**Settings → Apps → Whistle**. Reopen Whistle to use saved settings.

| Sport | Default match format | Scoring and timed penalties |
| --- | --- | --- |
| Football | 2 × 45 min, counts up with manual stoppage time | Goals; optional timed penalties |
| Handball | 2 × 30 min | Goals; 2-minute suspension |
| Basketball (FIBA) | 4 × 10 min, 5-minute overtime when tied | 1, 2 or 3 points |
| Volleyball (indoor) | First to three sets; 25 points, deciding set to 15, win by two | Rally points, no match clock |
| Rugby union | 2 × 40 min, counts up until stopped by the referee | 5 for a try, 2 for a conversion, 3 for a penalty or drop goal, 7 for a penalty try; 10-minute yellow card |
| Field hockey | 4 × 15 min | Goals; green 2 minutes, yellow preset 5 minutes (minimum) |
| Ice hockey (NHL) | 3 × 20 min | Goals; minor 2, major 5, misconduct 10 minutes |
| Futsal | 2 × 20 min | Goals; 2-minute team reduction |
| Custom | Configurable periods and clock mode | Configurable points and up to three timed penalties |

## On the watch

- Tap the gear in the upper-left corner of the start screen to open settings.
  Rule changes are applied immediately before a match and on reopening during a match.
  Choose **Reset match → Reset** to start a fresh match with your saved settings.
- Press the side button once to start or pause the game clock and all penalties.
- For countdown sports, the clock stops at zero. Tap **Next half**, **Next quarter**
  or **Next period** at the top, then press the side button to start the new segment.
  Football and rugby keep running after the nominal end. Pause with the side button
  when the referee ends the half, then tap **Next half**. Interval breaks are manual.
  Basketball offers **Overtime** if scores are tied at the end of regulation or an overtime period.
- Swipe left for the scoreboard. Tap the footer to cycle point values in multi-value sports.
  In volleyball, the footer shows the current set, sets won and the point target.
  When a team wins the set, tap **Next set** to confirm it and reset rally points.
  Tap **Finish match** when a team wins the final set.
- Swipe right from the clock to pick a timed penalty. A double press starts the
  first enabled penalty. Hold an individual countdown to cancel it, or press four
  times quickly to cancel all penalties.
- Penalties use elapsed game time and can expire in a different order than they were added.

These are senior rulebook presets. Local competitions may use different rules.
The referee still decides when play stops or a penalty ends early. The app does
not automate shot clocks, possession, cards without timers, shootouts, or
goal-dependent releases. Closing the app ends the current match and clears its
score, clocks and penalties. Saved preferences are retained.

## Rule sources

- [IFAB Laws of the Game, Law 7](https://www.theifab.com/laws/latest/the-duration-of-the-match/)
- [IHF Indoor Handball Rules, Rules 2 and 16](https://www.ihf.info/sites/default/files/2025-07/09A%20-%20Rules%20of%20the%20Game_Indoor%20Handball_E.pdf)
- [FIBA Official Basketball Rules, Articles 8 and 16](https://www.fiba.basketball/en/landing/official-basketball-rules)
- [FIVB Official Volleyball Rules, Rule 6](https://www.fivb.com/volleyball/the-game/official-volleyball-rules/)
- [World Rugby Laws 5, 8 and 9](https://passport.world.rugby/laws-of-the-game/laws-by-number/)
- [FIH Rules of Hockey, Rules 5 and 14](https://www.fih.hockey/about-fih/official-documents/rules-of-hockey)
- [NHL Official Rules, Rules 16–22 and 77](https://www.nhl.com/info/video-rulebook)
- [FIFA Futsal World Cup rules explainer](https://www.fifa.com/en/tournaments/mens/futsalworldcup/uzbekistan-2024/articles/futsal-rules-explained)
