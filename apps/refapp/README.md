# Whistle

Referee timer, scoreboard and independent penalty countdowns for **Bangle.js 2**.

## Before the match

1. Open Whistle and tap the gear at the top left. Choose **Sport** first. Changing sport loads the new preset.
2. Check **Match time** for the length and number of periods, or **Sets** for volleyball. Choose **Team colors** to tell the sides apart.
3. Return to the clock. Press the side button once at kick-off. In volleyball, start on the scoreboard and tap the team that wins the rally.

| Match clock | Scoreboard |
| :---: | :---: |
| ![Match clock](screenshots/match-clock.png) | ![Team scores and minus buttons](screenshots/scoreboard.png) |

## During play

| Action | Control |
| --- | --- |
| Start, pause or resume | Press the side button once. Active penalties pause and resume with the clock. |
| Show the score | Swipe left from the clock. Swipe right to return. |
| Add one point | Tap the team's score. For a three-pointer, tap three times. |
| Correct a score | Tap **−** below that team to subtract one. |
| Add a penalty | Double-press the side button or swipe right from the clock. A single enabled penalty starts immediately. With several enabled, tap a duration. Swipe left to go back without adding one. |
| Cancel a penalty | Hold its countdown. Four quick button presses cancel all active penalties. |

| Active penalties | Period change |
| :---: | :---: |
| ![Independent countdowns below the clock](screenshots/active-penalties.png) | ![Next period at the top of the clock](screenshots/next-period.png) |

## Start the next half

**Handball and futsal** stop at **00:00**. Tap **Next half** beside the gear. The clock resets to the full length of the second half and waits for you to press the side button. Scores and remaining penalty time carry over.

**Football and rugby** keep counting up for stoppage time. After regulation time, press the side button at the whistle. Tap **Next half** and press the button again when play resumes. With the football preset the second half starts at **45:00**, even if the first half ended at 47:30.

If you are on the scoreboard, swipe right to see the clock. The next period becomes available once the current period has ended and the clock is stopped.

## Quarters, periods and sets

- **Basketball and field hockey** — Tap **Next quarter** at zero. Basketball offers a five-minute **Overtime** if the score is tied after regulation or overtime.
- **Ice hockey** — Tap **Next period** at zero. Press the side button to resume play.
- **Volleyball** — Win by two points. Tap **Next set** to confirm the result and clear rally points. Tap **Finish match** to record the winning set.

## Configure Whistle

**On the watch**, tap the gear. In **Match time** or **Penalties**, tap a preset to save immediately. For other values, choose **Custom**, tap or hold **−** or **+**, then tap **Save**. To discard an edit, tap the title in the penalty editor, the back arrow in other editors, or press the side button. Choose **Vibration** for period and penalty alerts.

**In the App Loader**, connect the watch and open **My Apps**. Tap the floppy disk beside **Whistle**. Choose the sport, enter team names and select their colors. **Match** also controls clock direction and stoppage time. **Penalties** lets you name up to three penalty types. Tap **Save to watch** and reopen Whistle before the match.

Penalty durations range from 15 seconds to 10 minutes. Choose **Off** to disable a type. If none are enabled, double-press and tap **Set durations**. Changing a duration leaves existing countdowns running.

**End or reset a match** with **Gear → Reset match → Reset**. Saved preferences are kept. Changing sports during play asks for confirmation. Closing Whistle ends the current match, so apply new match rules before kick-off.

## Presets

| Sport | Match format | Default penalties |
| --- | --- | --- |
| Football | 2 × 45 min | Off |
| Handball | 2 × 30 min | 2 min |
| Basketball | 4 × 10 min | Off |
| Volleyball | First to 3 sets, 25 points, deciding set to 15 | No clock |
| Rugby union | 2 × 40 min | 10 min |
| Field hockey | 4 × 15 min | 2 and 5 min |
| Ice hockey | 3 × 20 min | 2, 5 and 10 min |
| Futsal | 2 × 20 min | 2 min |
| Custom | Starts at 1 × 30 min | Off |

Adjust the presets for local competitions. The referee handles shot clocks, shootouts and penalty releases after goals.

## Rule sources

- [IFAB Laws of the Game, Law 7](https://www.theifab.com/laws/latest/the-duration-of-the-match/)
- [IHF Indoor Handball Rules, Rules 2 and 16](https://www.ihf.info/sites/default/files/2025-07/09A%20-%20Rules%20of%20the%20Game_Indoor%20Handball_E.pdf)
- [FIBA Official Basketball Rules, Articles 8 and 16](https://www.fiba.basketball/en/landing/official-basketball-rules)
- [FIVB Official Volleyball Rules, Rule 6](https://www.fivb.com/volleyball/the-game/official-volleyball-rules/)
- [World Rugby Laws 5, 8 and 9](https://passport.world.rugby/laws-of-the-game/laws-by-number/)
- [FIH Rules of Hockey, Rules 5 and 14](https://www.fih.hockey/about-fih/official-documents/rules-of-hockey)
- [NHL Official Rules, Rules 16–22 and 77](https://www.nhl.com/info/video-rulebook)
- [FIFA Futsal World Cup rules explainer](https://www.fifa.com/en/tournaments/mens/futsalworldcup/uzbekistan-2024/articles/futsal-rules-explained)
