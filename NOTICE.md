# Lyra: licences and sources

Lyra is free software under the **GNU General Public License, version 2 only** (see LICENSE). You may use, study, share and change it. If you share a changed version, share its source code under the same licence. There is no warranty.

| Part | Licence | Source |
|---|---|---|
| Lyra | GPL-2.0-only | The source code archive distributed next to the installer |
| How FFmpeg processes are run, stopped and measured (`main/engine.js`) follows **LosslessCut**, © Mikael Finstad | GPL-2.0-only | https://github.com/mifi/lossless-cut |
| **FFmpeg** 9.1 (n9.1-34-g0cad0744d7), a separate program that Lyra starts | GPL-3.0-or-later as built, see `resources/ffmpeg/FFMPEG-LICENSE.txt` | Source: https://github.com/FFmpeg/FFmpeg/commit/0cad0744d7 · Build scripts: https://github.com/mifi/ffmpeg-builds and https://github.com/BtbN/FFmpeg-Builds |
| **Electron** and Chromium | MIT and others, see `LICENSE.electron.txt` and `LICENSES.chromium.html` in the program folder | https://github.com/electron/electron |
| **Atkinson Hyperlegible Next**, © Braille Institute of America | SIL Open Font License 1.1, see `ui/fonts/LICENSE.txt` | https://www.brailleinstitute.org/freefont |
| Lyra's **recorded voice** (`ui/voce`), made with Piper and the Romanian voice "mihai" | Recordings: same licence as Lyra. Voice data: CC0 | https://huggingface.co/rhasspy/piper-voices and https://github.com/OHF-Voice/piper1-gpl |

The practice videos, their music, the icons and Lyra herself were made for this project (`scripts/make-assets.js`, `ui/lyra.js`) and are under the same licence as Lyra.

Lyra is not made or endorsed by the LosslessCut or FFmpeg projects.
