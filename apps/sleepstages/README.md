# Sleep Stages

Shows when you fell asleep and woke up, a chart of your light, deep and REM sleep, and how your sleep length and heart rate compare with your usual, all on your watch.

![](screenshot_night.png)

## Using it

1. When you go to bed, open the app and tap `Start recording`. Wear the watch snugly. The backlight stays off, so the display won't light up the room.
2. In the morning, press the button and tap `Yes`, or put the watch on its charger. It can then take half a minute to work out the night.
3. Your last 30 nights are in the menu. While looking at one, swipe to see the night before or after. From your fourth night, you also see your usual sleep length and heart rate.

If an alarm goes off or you leave the app, recording stops, and everything up to then is kept. Open the app again and choose `Finish` to see the night, or `Carry on recording` if you're going back to sleep. A new recording replaces an unfinished one. Recordings can be up to 16 hours long.

The heart rate sensor is on all night. An 11 hour recording took a Bangle.js 2 from 100% to 95% battery. Only one night has been measured so far.

## How it works

The pictures use real nights from sleep labs, where an expert labelled every 30 seconds from brain waves.

### 1. Finding heartbeats

![The light sensor's signal, and the heartbeats found in it](how_beats.png)

The heart rate sensor measures how much light your wrist reflects, 25 times a second. Readings are resampled to even 40 ms steps, then a band-pass filter keeps the heartbeat (0.65–3.6 Hz) and flips it, as more blood means less light. A smooth curve over each peak places the beat between readings. Gaps more than 25% off from their neighbours are thrown out.

### 2. Measuring heart rate swings

![Four minutes of heart rate in deep sleep and in REM, split into slow and fast swings](how_swings.png)

In deep sleep, heart rate is steady, with a ripple from breathing. In REM it wanders. A Fourier transform of four minutes at a time measures two kinds of swings: slow ones that take 50–125 seconds, and fast ones that take 10–50. That's heart rate variability (HRV), in the app's own two bands: the slow one is part of the standard VLF band (25–333 seconds), and the fast one overlaps VLF and LF (7–25 seconds). Every 30 seconds, the app saves 5 bytes:

| Signal | What's saved |
|---|---|
| Swings in heart rate | size of the slow ones, size of the fast ones (both as logarithms) |
| Rates | heart rate, breathing rate |
| Fidgeting | geometric mean of the standard deviations of acceleration in six 5 second pieces |

Rolling over once only raises one of the six pieces, so fidgeting stays high only while you keep moving.

### 3. Comparing with the night's average

![Size of the slow swings in deep, light and REM sleep, for 83 people](how_norm.png)

One person's swings in REM can be smaller than another's in deep sleep, so no fixed size works for everyone. Instead, each signal is turned into how far it is from its average for the night, in standard deviations. Fidgeting is counted from what the accelerometer reads when still.

### 4. Finding awake

![Fidgeting over a night, and when the app and the lab said awake](how_awake.png)

**Awake:** fidgeting, averaged over 4 minutes or so on each side, is 17% above still. Five minutes without a pulse also counts, as nobody's wearing the watch.

Sleep starts with the first 20 minutes without waking, and ends with the last.

### 5. Finding deep

![Size of the slow swings in the 20 minutes before and after deep sleep starts and ends](how_edge.png)

**Deep:** the slow swings, averaged over the last 8 minutes or so, are at least 0.45 standard deviations below the night's average.

They shrink over about 10 minutes before deep sleep starts, but jump up when it ends. An average that looked ahead would mix that jump into the end of deep sleep, so this one only looks back.

### 6. Finding REM

![The deep rule and the parts of the REM score over a night, and the stages the app and the lab got](how_stages.png)

**REM:** the REM score is at least 0.45. The score adds up three parts, averaged over 8 minutes or so on each side:

* **Half the slow swings.** They're big in REM and small in deep sleep. But light sleep has big ones too: half the time that this average is over 0.45, it's light sleep.
* **Half of slow minus fast.** When light sleep has big slow swings, the fast ones are up by just as much. In REM they're up by less. On this night this part hardly moves, but over all 83 nights, leaving out the fast swings lowers agreement (see [What matters](#what-matters)).
* **The change in breathing rate** over a minute. Breathing is less regular in REM.

**Light:** everything else.

If a stage lasts under 3 minutes, it's given to the stage before.

On this night, the app agreed with the lab 69% of the time, which is average. It has no movement recorded, so the app couldn't find the time awake.

### 7. Comparing with your usual

Your usual is the median of the saved nights before this one. The heart rate is the night's average.

These two were picked because they say something about the night. In [PMData](https://osf.io/vx4bk/), 15 people wore a Fitbit for about 1,460 nights and rated their mornings:

* **Sleep length:** nights that were long for that person tended to get a better rating (correlation 0.23).
* **Heart rate:** after alcohol it was 4.8 beats a minute higher on average, and higher for all 11 people with enough nights to compare. It also [goes up when you're ill](https://doi.org/10.1038/s41551-020-00640-6). It shows that a night was unusual, but says little about how you'll feel (correlation with feeling ready for the day −0.18, and about half that without the alcohol nights).

What it doesn't show:

* **A score for how rested you are.** Even from brain waves recorded in a lab, published models explain only [11–17%](https://doi.org/10.1016/j.biopsycho.2016.11.010) to [27–30%](https://doi.org/10.1016/j.biopsycho.2022.108290) of how people rate a night.
* **How long you took to fall asleep.** It'd be off by 7.4 minutes on average, and always saying 10 minutes would be off by 6.4.

### Where the numbers come from

There are no trained weights. The numbers were chosen on 83 nights of the [Haaglanden Medisch Centrum sleep staging database](https://physionet.org/content/hmc-sleep-staging/1.1/). Its ECG was turned into a simulated light sensor signal and run through the app's own code.

* **0.45** finds about as much of each stage as the lab did: 96 minutes of deep a night (the lab found 93) and 68 of REM (the lab found 67).
* **8 minutes** told the stages apart best, out of 30 seconds to 32 minutes.
* **The halves** did best too. Counting breathing anywhere from 0.4 to 1.2 times did about as well, so it's just added.
* **3 minutes:** when a stage lasted under 2 minutes, the lab agreed more often with the stage before it. At 2–3 minutes it was about even.
* **17%** and the other awake numbers come from 30 nights of [Apple Watch recordings by Walch et al.](https://physionet.org/content/sleep-accel/1.0.0/)

## What matters

Each row takes a part away, tunes the two 0.45s again, and scores nights it wasn't tuned on. REM and Deep are AUC (0.5 is guessing), Agreement is Cohen's kappa (0 is guessing), and all are averages over the 83 nights.

| Left out | REM | Deep | Agreement |
|---|---|---|---|
| Nothing | 0.88 | 0.90 | 0.46 |
| Slow swings (deep then uses the fast ones) | 0.76 | 0.81 | 0.33 |
| Fast swings | 0.86 | 0.90 | 0.42 |
| Change in breathing rate | 0.86 | 0.90 | 0.43 |
| The minutes before and after | 0.72 | 0.76 | 0.23 |
| Comparing to the night itself | 0.88 | 0.90 | 0.36 |
| Even 40 ms steps and the smooth curve over each beat | 0.83 | 0.88 | 0.40 |
| Just the smooth curve | 0.88 | 0.90 | 0.45 |
| Exact beats (heart rate averaged over 5 seconds) | 0.82 | 0.90 | 0.41 |

* The minutes around matter most.
* An earlier version had 22 trained weights. These rules are as accurate.
* Decision trees with about 180 inputs agree with the lab 71% of the time, and these rules 69%. So there's little left to gain from these signals.
* Giving short stages to the one before doesn't change accuracy, but takes the chart from 24 changes a night to 18.
* For awake or asleep, judging each 30 seconds alone drops the AUC from 0.91 to 0.71. Decision trees and heart rate barely help.

## Speed and memory

Timed on a Bangle.js 2 (firmware 2v29) while recording:

| Work | How often | Time |
|---|---|---|
| One light reading: filter it, look for a beat | 23 a second | 11 ms |
| One accelerometer reading | 12 a second | 5 ms |
| Turning 30 seconds into 5 bytes | every 30 seconds | 0.65 s |
| Scoring 8 hours of sleep | once | 15 s |

That's about a third of the processor's time while recording. The 30 second work is split into 22 steps of 0.1 seconds or less, because the watch loses sensor readings while JavaScript is busy.

Recording takes about 1,800 of the 12,000 blocks of memory, and scoring 8 hours up to 3,800. A night's recording is 10 KB.

## Why light, deep and REM

They're what experts label, so the app can be tested. Light is N1 and N2 together, because N1 can't be picked out from heartbeats: when decision trees called N1, they were right 48% of the time (23% by chance).

## How accurate it is

Stages were tested on 48 nights that weren't used for tuning. Falling asleep and waking were tested on the 30 nights the awake rule was tuned on.

| Result | How close it was |
|---|---|
| Fell asleep | within 4 minutes on half the nights, within 13 on nine in ten |
| Woke up | within 2 minutes on half the nights, within 13 on nine in ten |
| Total sleep | off by 17 minutes on average |
| Light, deep or REM | same as the expert's label 68% of the time |
| Deep sleep | off by 31 minutes on average |
| REM sleep | off by 30 minutes on average |

* On these 48 nights, the app found 54 minutes of REM on average, and the lab found 75. On the 83 tuning nights, it was 68 and 67.
* The watch only shows the stages in the chart, not how many minutes of each you got, as one night's totals aren't good enough. On the tuning nights, giving every night the average share (25% deep, 18% REM, the rest light) got closer than the app: off by 35 minutes of light instead of 38, 29 of deep instead of 32, and 20 of REM instead of 24. Time awake is no better: off by 13 minutes, and the usual share would be off by 12. The app's share of REM does go up and down with the lab's (correlation 0.37), but its share of deep doesn't (0.02). Decision trees with about 240 inputs were still off by 28 minutes of deep.
* The app is better at when in the night deep and REM happen (see [What matters](#what-matters)).
* The app changed stage 19 times a night, and the lab 25. A third of the app's changes were in the lab's chart too, within 3 minutes. By chance it'd be a tenth.
* The stage nights used a simulated sensor signal, so real nights will probably be a bit worse.
* Lying awake but still looks like sleep.
* The stages won't mean much with an irregular heart rhythm, such as atrial fibrillation.
* It's not a medical device.

## Other sleep apps

| Question | [Sleep Log](https://banglejs.com/apps/?id=sleeplog) | Sleep Stages |
|---|---|---|
| When does it run? | all the time, in the background | from when you start it at bedtime |
| What does it look at? | total movement or heart rate for each 10 minutes | every heartbeat, and movement every 30 seconds |
| What's deep sleep? | movement or heart rate under a limit you can tune | what looks most like deep sleep in a lab |
| Does it find REM? | no | yes |
| What does it cost? | very little, as the watch already measures movement | the heart rate sensor, all night |
| What does it keep? | everything, with a web page and CSV files | the last 30 nights |
| Does it work with other apps? | yes, such as Gadgetbridge, Sleep Summary and smart alarms | no |

[SleepPhaseAlarm](https://banglejs.com/apps/?id=sleepphasealarm) wakes you at a good moment before your alarm. Sleep Stages doesn't have an alarm, but works with the normal ones.

## Creator

[KTibow](https://github.com/KTibow)
