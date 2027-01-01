# Lyra 2.8: nothing lost, names under photos, cassettes recorded, accidents repaired

Each of the first three answers something seen while using 2.7.

## 1. Moved films

**Seen:** one of two films was moved to another folder. 2.7 took it out of the saved work for good, and undo was gone too. Work older than the last twelve pieces was deleted without a word.

**Now:** Lyra looks for the file near its old place, in the usual folders and on every disk and stick. It must have the same size to the byte; for work saved by older versions, the same name, and only one such file. If it is not found, the user can show it, look again after putting the stick back, or go on without it. The whole work is kept in every case. Up to 300 pieces of work stay in one list.

## 2. Words under photos

**Seen:** in a film of twenty photos, every name had to be added and timed on its own, behind "Mai multe opțiuni".

**Now:** one list with a box beside every photo and film. The words belong to the picture, so they follow it when the order changes. In the saved file they are one layer, however many there are.

## 3. Recording a cassette

**Seen:** the guide sent people to another program of Windows to record, and then to look for the file.

**Now:** "Înregistrează o casetă" listens first and says too quiet, good or too loud. It writes the sound to disk while recording, so a crash keeps what was recorded. It stops when the hiss of the tape itself is gone for 25 seconds, and leaves that silence out. Both sides can follow one another into the repair.

## 4. Pops, squeaks, microphone falls, hiss

Asked for by the user. Numbers, method and limits are in the README.

## Limits

- Recording was tested with a simulated sound input and by replacing the input with a file, never with a real cassette player.
- All sound measurements are on simulated damage.
- Plain hiss under speech is only slightly better than in 2.7 (about half a decibel). A recording this clean leaves little to gain without touching the voice.
- Repairing a cassette takes about 70 percent longer than in 2.7: 59 seconds instead of 35 for ten minutes of tape. Pops, squeaks and microphone falls in a ten-minute film take 15 seconds.
- Crackle over speech came out one decibel worse than the old repair for pops, though its tone is closer to the clean voice.
- Creaks, rubbing clothes and cut words are only partly repaired. A violin with a squeak over it is left as it is.
- Accidents are looked for in the whole film up to twenty minutes; in longer films in evenly spread parts.

## Hiss, measured against 2.7

Likeness to the clean sound, in dB; more is better.

| | 2.7 | 2.8 |
|---|---|---|
| Speech under hiss | 28.5 | 29.0 |
| Strong hiss | 22.5 | 22.9 |
| Quiet speech under hiss | 23.5 | 23.9 |
| Music under hiss | 25.1 | 29.0 |
| Speech, holes where all tones fade equally | 23.0 | 25.0 |
| Music, the same holes | 20.8 | 25.8 |

The distance in tone from the clean voice falls by 9 to 15 percent in the three speech cases.
