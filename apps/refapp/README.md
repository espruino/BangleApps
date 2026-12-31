# Whistle

Referee clock, scorekeeper and penalty timers for **Bangle.js 2**.

## On the watch

| Match clock | Scoreboard | Active penalties |
| :---: | :---: | :---: |
| ![Match clock at 30:00](screenshots/match-clock.png) | ![Scoreboard with plus and minus controls](screenshots/scoreboard.png) | ![Four penalty countdowns below the clock](screenshots/active-penalties.png) |
| Press the side button to start or pause. | Swipe left and tap **+** or **−** to adjust the score. | Each penalty has its own countdown. Hold one to cancel it. |

| Settings | Sport selection |
| :---: | :---: |
| ![Whistle settings menu](screenshots/settings.png) | ![Sport preset menu](screenshots/sport-selection.png) |
| Tap the gear to change settings or reset the match. | Open **Sport** to choose a preset or **Custom**. |

## Quick start

1. Connect your watch in the App Loader and use the upload arrow next to **Whistle**.
2. On your phone, open **My Apps**, select the interface icon next to Whistle and save your sport and team names. On the watch, tap the gear to change the sport, durations and vibration options.
3. Open Whistle on the watch. Press the side button to start the clock, or tap **+** and **−** to score in volleyball.

## Watch controls

| To… | Do this |
| --- | --- |
| Start or pause the clock and all active penalties | Press the side button once. |
| Open the scoreboard | Swipe left from the clock. In basketball and rugby, tap the bottom of the scoreboard to choose the value of **+** and **−**. |
| Add a timed penalty | Press the side button twice for the first enabled penalty, or swipe right and tap the middle of the penalty row to add it immediately. |
| Cancel a penalty | Hold its countdown. Four quick presses cancel all active penalties. |
| Reset the match | Open the gear menu, then choose **Reset match → Reset**. Saved settings are kept. |

## Half-time, periods and sets

- **Handball, futsal, basketball and hockey.** The clock stops at zero. Tap **Next half**, **Next quarter** or **Next period** at the top. Press the side button when play resumes.
- **Football and rugby.** The clock keeps running past regulation time. Press the side button when the half ends, then tap **Next half** and start the clock again at kick-off.
- **Volleyball.** The scoreboard shows the set number, sets won and the point target. When a team reaches the target with a two-point lead, tap **Next set** to confirm and reset rally points. Tap **Finish match** when a team wins the final set.

Basketball shows **Overtime** when the score is tied at the end of regulation or an overtime period.

## Settings and sport presets

In **My Apps** you can change team names, period lengths, scoring increments and up to three timed penalties. Penalty names are optional. Set a duration to **0 seconds** to disable that entry. On the watch, tap the center of the value editor to confirm the new duration.

Reopen Whistle to use saved rule changes. Closing the app ends the current match and clears its scores and timers.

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

These presets follow senior rules. Adjust them for local competitions. Shot clocks, shootouts and goal-dependent penalty releases are handled by the referee.

## Rule sources

- [IFAB Laws of the Game, Law 7](https://www.theifab.com/laws/latest/the-duration-of-the-match/)
- [IHF Indoor Handball Rules, Rules 2 and 16](https://www.ihf.info/sites/default/files/2025-07/09A%20-%20Rules%20of%20the%20Game_Indoor%20Handball_E.pdf)
- [FIBA Official Basketball Rules, Articles 8 and 16](https://www.fiba.basketball/en/landing/official-basketball-rules)
- [FIVB Official Volleyball Rules, Rule 6](https://www.fivb.com/volleyball/the-game/official-volleyball-rules/)
- [World Rugby Laws 5, 8 and 9](https://passport.world.rugby/laws-of-the-game/laws-by-number/)
- [FIH Rules of Hockey, Rules 5 and 14](https://www.fih.hockey/about-fih/official-documents/rules-of-hockey)
- [NHL Official Rules, Rules 16–22 and 77](https://www.nhl.com/info/video-rulebook)
- [FIFA Futsal World Cup rules explainer](https://www.fifa.com/en/tournaments/mens/futsalworldcup/uzbekistan-2024/articles/futsal-rules-explained)
