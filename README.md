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

## What it does

- **The main job:** pick many videos at once, cut any number of parts out of all of them on one zoomable band, let Lyra measure and gently repair the quality (with a before and after picture), and save to the Desktop or anywhere else
- **Videos:** reorder, 20 transitions with both sides moving, a different one at any joint, title screens, a film from photos and a song
- **Time:** cut parts, find silences, keep typed intervals such as 0:45-4:56 or 045-456, shorten, speed, fade in and out
- **Picture:** crop, turn, mirror, light and colour (or one press that lights every film separately), 8 filters, shape for phone or TV, save a photo, up to 4K
- **Add:** text, a picture or logo, dragged anywhere, hide a face or a number plate. Everything can be corrected later
- **Sound repaired in one press:** Lyra listens to every film, says what she heard and turns on what helps: background noise, wind, electric hum, clicks, distortion, dull or uneven voices, sound in one ear, sound out of step with the picture. Before and after can be switched while they play, and the repaired sound plays in the preview
- **Sound changed:** volume for every film or matched between them, single places silenced, softened, raised or covered by a beep, nine ready-made tones, low, middle and high tones, a deeper or thinner voice
- **Sound added:** music that steps back when someone speaks, any number of extra sounds and voice recordings (with a countdown, a level meter and a cleaned voice), and sound saved apart as MP3 or WAV
- **Buttons explained in moving pictures:** every control has a short looping demonstration, drawn with the user's own film. It shows in the tool list, beside any button after "Ce face?", in a gallery of all tools and in the help answers
- **Few things at once:** a search box that understands everyday words, four common tools, five drawers, and rarely used options behind one button
- **Complete guide:** 89 pages in 12 chapters, searchable in the app and written as one printable page by `npm run guide`
- **Help:** 102 answers, step-by-step guiding on the real buttons, read aloud in Romanian, larger text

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
| `main/engine.js` | Everything that talks to FFmpeg |
| `main/index.js`, `main/preload.js` | Window, files, and the narrow bridge to the screens |

## How sound is repaired

`main/ear.js` listens to up to five places in a file. The quietest moments give the noise profile of that recording, in fifteen bands, and FFmpeg's `afftdn` takes away exactly that. In the tests, with real speech and added noise, the noise falls by about 13 dB at the middle setting and more than 20 dB at the strongest, while the voice comes closer to the clean recording and does not move by a single sample. Music is recognised and left alone.

The preview uses Web Audio and the export uses FFmpeg. The tests record the preview and compare it with the saved file in four bands: they agree within 1.5 dB.

Every control must have a name, a line under it, a help topic and a demonstration. The tests fail otherwise.

## Licence

GPL-2.0-only. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
