# Lyra 2.7: better tape repair

Goal: the same screen and the same buttons as 2.6, but a cassette that sounds better after the repair.

## What was weak in 2.6

- **Two recordings on one tape.** When the hiss jumped to another level, Lyra no longer recognised the tape, and the hiss that was left was 9 to 12 dB louder than it should be for the first seconds. The level of the measured noise was set by the quieter recording.
- **Holes in both ears.** How much was lost was guessed tone by tone from the sound around the hole. A guess that was too high made a short burst, and the edges of the hole were raised too much.
- **Music under hiss.** Notes were looked at in moments too short to separate them well.

## What 2.7 does

1. The strength of the hiss is followed along the tape. Where it changes, both sides are measured on their own, and the change is never taken for a hole.
2. A tape held away from the head loses more the higher the tone, along a straight line. One line is found for each hole, from the hiss and from the sound before and after it. The edges follow how the tape leaves and comes back.
3. The hiss is taken away twice, with short and with long moments, and the two results are averaged.

## Measured, on simulated tapes

Likeness to the clean recording, in dB. More is better. The last five tapes were made after the repair was mostly finished.

| Tape | Worn | 2.6 | 2.7 |
|---|---|---|---|
| Speech, holes in both ears | 14.6 | 17.5 | 18.5 |
| Other speech, holes in both ears | 15.8 | 18.9 | 20.7 |
| Speech, everything at once | 15.3 | 20.1 | 22.5 |
| Music, holes in both ears | 16.0 | 19.7 | 23.1 |
| Music under hiss | 19.0 | 24.0 | 25.1 |
| New tape: speech, holes | | 22.0 | 24.5 |
| New tape: speech, holes in both ears, hum | | 14.0 | 16.7 |
| New tape: music, holes in both ears | | 22.1 | 24.4 |
| New tape: quiet speech, holes | | 26.2 | 26.2 |
| New tape: speech, holes of another kind (all tones equally weak) | | 23.5 | 23.0 |

Speech under constant hiss, without holes, is as good as in 2.6 and not better.

## Limits

- Holes of another kind, where all tones are lost equally, came out slightly worse in speech and slightly better in music.
- Strong hiss under quiet speech, lost treble and swaying speech are not better than in 2.6.
- Listening and repairing take about a third longer: 32 seconds instead of 24 for ten minutes of tape.
- All measurements were made on simulated tapes. Real ones still have to be tried.
