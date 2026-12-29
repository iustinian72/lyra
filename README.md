<p align="center"><img src="docs/poze/taie.png" alt="Lyra: three videos on one band, with two parts cut out" width="820"></p>

# Lyra

**Un editor video gratuit, în română, atât de simplu încât îl poate folosi oricine.** Tai, lipești și repari filmări, iar Lyra, un cocker spaniel desenat din pixeli, te ajută la fiecare pas.

*A free, open source video and audio editor in Romanian, for people who have never edited a video.*

A small side project made for **Viorel Stefanescu**, with [Claude](https://claude.com/claude-code).

## Descarcă

1. Descarcă [**Instaleaza-Lyra.exe**](https://github.com/iustinian72/lyra/releases/latest/download/Instaleaza-Lyra.exe) (175 MB, Windows 10 sau 11, pe 64 de biți) și deschide-l.
2. Windows poate spune „Windows v-a protejat PC-ul”, pentru că programul nu are semnătură digitală. Dacă l-ai descărcat de aici, apasă *Mai multe informații*, apoi *Executare oricum*.
3. Lyra pornește singură și îți propune un tutorial.

Ghidul complet, care se poate și tipări: [**Ghid-Lyra.html**](https://github.com/iustinian72/lyra/releases/latest/download/Ghid-Lyra.html). Nu are reclame, nu cere cont și nu trimite nimic pe internet.

<p align="center"><img src="docs/poze/lyra.png" alt="Six pixel pictures of Lyra: portrait, seaside, autumn park, mountains, snow and evening at home" width="820"></p>

## What it does

- **The main job:** pick many videos at once, cut any number of parts out of all of them on one zoomable band, let Lyra measure and gently repair the quality (with a before and after picture), and save to the Desktop or anywhere else
- **Videos:** reorder, 20 transitions with both sides moving, a different one at any joint, title screens, a film from photos and a song
- **Time:** cut parts, find silences, keep typed intervals such as 0:45-4:56 or 045-456, shorten, speed, fade in and out
- **Picture:** crop, turn, mirror, light and colour (or one press that lights every film separately), 8 filters, shape for phone or TV, save a photo, up to 4K
- **Add:** text, a picture or logo, dragged anywhere, hide a face or a number plate. Everything can be corrected later
- **Sound:** volume, music from any part of a song, record your voice, less noise, separate the sound as MP3
- **Buttons explained in moving pictures:** every control has a short looping demonstration, drawn with the user's own film. It shows in the tool list, beside any button after "Ce face?", in a gallery of all tools and in the help answers
- **Few things at once:** a search box that understands everyday words, four common tools, five drawers, and rarely used options behind one button
- **Complete guide:** 81 pages in 11 chapters, searchable in the app and written as one printable page by `npm run guide`
- **Help:** 87 answers, step-by-step guiding on the real buttons, read aloud in Romanian, larger text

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
| `main/engine.js` | Everything that talks to FFmpeg |
| `main/index.js`, `main/preload.js` | Window, files, and the narrow bridge to the screens |

Every control must have a name, a line under it, a help topic and a demonstration. The tests fail otherwise.

## Not done yet

- Nobody over 65 has tried it so far. There is a [one-page test sheet](docs/Fisa-de-test-Lyra.pdf) in Romanian for doing that.
- The installer isn't signed, so Windows shows a warning.
- How it was planned: [PLAN.md](docs/PLAN.md).

## Licence

GPL-2.0-only. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
