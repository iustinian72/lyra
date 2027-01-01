<p align="center"><img src="docs/poze/taie.png" alt="Lyra: three videos on one band, with two parts cut out" width="820"></p>

# Lyra

**Un editor video gratuit, în română, atât de simplu încât îl poate folosi oricine.** Tai, lipești și repari filmări, cu imagine și sunet mai bune, iar Lyra, un cocker spaniel desenat din pixeli, te ajută la fiecare pas.

*A free, open source video and audio editor in Romanian, for people who have never edited a video.*

A small side project made for **Viorel Stefanescu**, with [Claude](https://claude.com/claude-code).

## Descarcă

1. Descarcă [**Instaleaza-Lyra.exe**](https://github.com/iustinian72/lyra/releases/latest/download/Instaleaza-Lyra.exe) (175 MB, Windows 10 sau 11, pe 64 de biți) și deschide-l.
2. Windows poate spune „Windows v-a protejat PC-ul”, pentru că programul nu are semnătură digitală. Dacă l-ai descărcat de aici, apasă *Mai multe informații*, apoi *Executare oricum*.
3. Lyra pornește singură și îți propune un tutorial.

Ghidul complet, care se poate și tipări: [**Ghid-Lyra.html**](https://github.com/iustinian72/lyra/releases/latest/download/Ghid-Lyra.html). Nu are reclame, nu cere cont și nu trimite nimic pe internet.

<p align="center"><img src="docs/poze/lyra.png" alt="Six pixel pictures of Lyra: portrait, seaside, autumn park, mountains, snow and evening at home" width="820"></p>

<p align="center"><img src="docs/poze/sunet.png" alt="Lyra heard background noise and shows the sound before and after the repair" width="820"></p>

<p align="center"><img src="docs/poze/caseta.png" alt="Lyra listened to an old cassette and shows what she found, with the sound before and after the repair" width="820"></p>

## What it does

- **The main job:** pick many videos at once, cut any number of parts out of all of them on one zoomable band, let Lyra measure and gently repair the quality (with a before and after picture), and save to the Desktop or anywhere else
- **Videos:** reorder, 20 transitions with both sides moving, a different one at any joint, title screens, a film from photos and a song
- **Nothing gets lost:** a film that was moved or renamed is looked for and put back into the work. All earlier work stays in one list
- **Time:** cut parts, find silences, keep typed intervals such as 0:45-4:56 or 045-456, shorten, speed, fade in and out
- **Picture:** crop, turn, mirror, light and colour (or one press that lights every film separately), 8 filters, shape for phone or TV, save a photo, up to 4K
- **Add:** text, a name or a year under every photo from one list, a picture or logo, dragged anywhere, hide a face or a number plate. Everything can be corrected later
- **Sound repaired in one press:** Lyra listens to every film, says what she heard and turns on what helps: background noise, wind, electric hum, clicks, distortion, dull or uneven voices, sound in one ear, sound out of step with the picture. Before and after can be switched while they play, and the repaired sound plays in the preview
- **Accidents repaired:** pops and crackle, squeaks, a knocked microphone, sound that is cut off or sinks for a moment. Lyra looks for them in the whole film and plays the comparison from a damaged place
- **Old tapes recorded:** connect the cassette player, and Lyra says whether the level is right, records straight to disk, stops at the end of the tape and opens the repair
- **Old tapes restored:** Lyra listens to the whole cassette, measures its constant hiss and takes it away from start to end, also when several recordings with different hiss share one tape, fills the holes where the tape is worn, and repairs clicks, hum, lost treble, swaying music, a wrong speed and sound in one ear. Before, after and "what was taken away" can be heard anywhere on the tape
- **Sound changed:** volume for every film or matched between them, single places silenced, softened, raised or covered by a beep, nine ready-made tones, low, middle and high tones, a deeper or thinner voice
- **Sound added:** music that steps back when someone speaks, any number of extra sounds and voice recordings (with a countdown, a level meter and a cleaned voice), and sound saved apart as MP3 or WAV
- **Buttons explained in moving pictures:** every control has a short looping demonstration, drawn with the user's own film. It shows in the tool list, beside any button after "Ce face?", in a gallery of all tools and in the help answers
- **Few things at once:** a search box that understands everyday words, four common tools, five drawers, and rarely used options behind one button
- **Complete guide:** 101 pages in 13 chapters, searchable in the app and written as one printable page by `npm run guide`
- **Help:** 117 answers, step-by-step guiding on the real buttons, read aloud in Romanian, larger text

Light and dark mode. The original file is never changed, everything can be undone, work saves itself, and nothing is sent over the internet.

## Build it yourself

Needs [Node.js](https://nodejs.org) 22.12 or newer, on Windows. Use a short folder path such as `C:\lyra`.

    npm install
    npm run setup      # downloads FFmpeg and checks it
    npm start          # runs the app
    npm test           # exports real files and measures them
    npm run test:app   # clicks through the whole app
    npm run assets     # draws the practice videos and the icon again
    npm run dist       # builds dist\Instaleaza-Lyra.exe

If `npm start` says Electron is missing, run `node node_modules/electron/install.js` once.

## Where things are

| | |
|---|---|
| `ui/model.js` | The edit list and what it means. Used by both the preview and the export, so they always agree |
| `ui/content.js` | Every text, help answer and tutorial step. After changing an answer, record it again with `scripts/make-voice.py` |
| `ui/cut.js`, `ui/save.js`, `ui/help.js` | The band and cutting tool, saving and the quality offer, Lyra's help |
| `ui/ghid.js` | The complete guide, in a very simple text format |
| `ui/demos.js` | The moving demonstrations. `MAP` says which scene belongs to which button |
| `ui/app.js`, `ui/player.js` | Screens and preview |
| `ui/lyra.js` | Lyra: hand-drawn pixel sprites after a photo of the real dog, combined into 17 poses, and her album (painted by `scripts/make-photos.js`) |
| `ui/effects.js` | How transitions, colours and texts are drawn in the preview. Each has a twin in `main/engine.js`, and the tests compare the two |
| `ui/sound.js` | The sound tools, the mixer of the preview and the recorder |
| `main/ear.js` | Lyra's ears: measures what is wrong with a recording and writes the filters that repair it |
| `main/tape.js`, `main/restore.js`, `main/tape-worker.js` | Old tapes: the calculations, the way from file to file, and the helper threads. The screen is in `ui/tape.js` |
| `main/mend.js` | Pops, knocks, squeaks and cuts, in films and on tapes |
| `main/record.js`, `ui/cassette.js`, `ui/recorder.js` | Recording a cassette: the file, the screen, and the part that gathers the sound |
| `main/find.js`, `ui/lost.js` | Looking for moved films, and the list of all earlier work |
| `ui/names.js` | Words under photos |
| `main/engine.js` | Everything that talks to FFmpeg |
| `main/index.js`, `main/preload.js` | Window, files, and the narrow bridge to the screens |

## How sound is repaired

`main/ear.js` listens to up to five places in a file. The quietest moments give the noise profile of that recording, in fifteen bands, and FFmpeg's `afftdn` takes away exactly that. In the tests, with real speech and added noise, the noise falls by about 13 dB at the middle setting and more than 20 dB at the strongest, while the voice comes closer to the clean recording and does not move by a single sample. Music is recognised and left alone.

## How an old tape is repaired

The hiss of a tape is the same from start to end, so it is measured once over the whole recording, for 1025 tones in each channel, and used in two ways:

1. **As something to take away.** A log-spectral amplitude estimator with speech presence (Ephraim and Malah, Cohen) keeps what stands out from the hiss and lowers the rest evenly, so nothing twitters.
2. **As a ruler.** Where the hiss itself gets weaker, the tape has lost contact with the head. A lifted tape loses more the higher the tone, along a straight line. That line is found for every hole from the hiss and from the sound before and after it, and says how much sound has to be given back. What was lost completely is taken from the other channel, or continued from both sides of the hole.

Hum is subtracted at its exact frequency, which also gives away a tape running at the wrong speed. Clicks are found because, unlike a voice, they strike only once. Swaying music is corrected only when the movement repeats regularly, so the melody of a voice is never touched.

The tests wear clean speech and music like a cassette (`test/cassette.js`), repair them and compare them with the clean original:

| | Worn tape | Repair of 2.5 | Repair of 2.6 | Repair of 2.7 |
|---|---|---|---|---|
| Speech under hiss, likeness to the clean voice | 18.8 dB | 22.8 dB | 28.3 dB | 28.3 dB |
| The same, noise left in the pauses | -43.5 dB | -50.3 dB | -65.6 dB | -66.0 dB |
| Hiss, holes, hum and lost treble together | 16.8 dB | 18.4 dB | 21.8 dB | 23.4 dB |
| Music under hiss with holes, likeness to the clean music | 18.0 dB | | 22.1 dB | 23.2 dB |
| Two recordings on one tape, noise left just after the second begins | -40 dB | | -51 dB | -62 dB |
| Holes counted, on twelve tapes | | | 167 of 167 | 167 of 167 |

These are simulated tapes. Real ones vary more, and no real tape has been measured yet. A 90-minute cassette takes about nine minutes on a computer with eight cores (estimated from a ten-minute one).

2.8 takes the hiss away in two looks: the first result shows where voice and music are, and the second gives every tone its best share (Wiener). Music under hiss gains about 4 dB, speech only about half a decibel.

## How accidents are repaired

`main/mend.js` works before everything else, and first asks what is usual in this recording:

- **Ticks and crackle** cannot be foretold from the samples before them, and strike alone, while a voice strikes again and again. The missing samples are calculated from both sides at once (least squares, Janssen).
- **Pops and knocks** fill the lowest tones at once and fade quickly. Low sound is made up from both sides, higher sound is kept down to what is usual around it.
- **Squeaks** are thin tones that stand far above everything around them and slide. Where instruments with many such tones play, nothing is touched.
- **Cuts** of up to 130 milliseconds are joined. Where the sound sinks, the quiet noise behind the voice sinks by the same amount, and that says how much to give back.

Measured on thirty-second sounds damaged on purpose, with random damage that was not used while the repair was built. The numbers are how much of the damage is left, in dB compared with before; less is better. "2.7" is the better of its two repairs for pops, the only ones it had.

| | Speech, 2.7 → 2.8 | Music, 2.7 → 2.8 |
|---|---|---|
| Ticks, single and in bursts | -10.6 → -10.9 | -6.4 → -8.4 |
| Crackle | -4.9 → -3.9 | 0.6 → -1.1 |
| Low pops | -0.3 → -9.0 | -0.2 → -9.4 |
| Knocked microphone | 0.0 → -9.9 | 0.0 → -9.7 |
| Clothes rubbing on it | 0.0 → -3.7 | 0.0 → -2.9 |
| Squeaks | 0.0 → -23.5 | 0.0 → -9.8 |
| Creaks | -0.3 → -1.0 | -0.1 → -0.4 |
| Sound cut off | 0.0 → -0.5 | 0.0 → -3.7 |
| Sound sinking | 0.0 → -6.1 | 0.0 → -8.7 |

Only crackle over speech is not better by this measure, though its tone is a little closer to the clean voice.

Clean speech, drums, guitar, violin and piano pass through nearly untouched (the change is at least 33 dB below the sound), and none of them is reported as damaged. All of this is simulated. Creaks, clothes rubbing on a microphone and cut words are only partly repaired.

The preview uses Web Audio and the export uses FFmpeg. The tests record the preview and compare it with the saved file in four bands: they agree within 1.5 dB.

Every control must have a name, a line under it, a help topic and a demonstration. The tests fail otherwise.

## Licence

GPL-2.0-only. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
