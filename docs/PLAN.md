# Lyra: a video editor anyone can use

Original plan, 28 December 2026. "Lyra" is a working name, taken from the dog.

> **Status: version 2.8 is built** (what changed: [2.1](plan-2.1.md), [2.2](plan-2.2.md), [2.5, sound](plan-2.5.md), [2.6, old tapes](plan-2.6.md), [2.7, better tape repair](plan-2.7.md), [2.8](plan-2.8.md)). The app is in [the main folder](..) and the files to share are in [the releases](https://github.com/iustinian72/lyra/releases). This plan describes the first idea. What the app is now:
>
> - **The main job:** many videos in at once, parts cut out of all of them on one zoomable band, a quality offer before every save, saved to the Desktop or anywhere else.
> - **No practical limit on videos:** up to 1000 at once, more in steps. Films with over 40 pieces are saved in batches of 12, so memory stays flat.
> - **Base:** its own small Electron program. It follows LosslessCut's way of running FFmpeg and uses the same FFmpeg build, so it keeps the same licence, GPL-2.0.
> - **Look:** square and neutral, dark mode, larger text on request. Lyra is a one-colour pixel mascot, drawn from a photo of the real dog, with 17 animated poses and an album of eight pixel pictures (painted by `app/scripts/make-photos.js`).
> - **Features:** 27 tools in five groups, a film from photos, 117 help answers, a 101-page guide with step-by-step guiding and a recorded Romanian voice.
> - **Sound:** Lyra listens to every film and repairs its own noise, wind, hum, clicks or distortion. Volume by film, by place or by tone, music that makes room for speech, extra sounds and several voice recordings. The preview plays the repaired sound. Old cassettes have a tool of their own that measures the hiss over the whole tape.
> - **Text size:** 17 to 18 px minimum instead of 20, so everything fits on a small laptop. One button makes everything up to 30% larger.
> - **Not done:** testing with older people (sections 10 and 11; the sheet for it is [Fisa-de-test-Lyra.pdf](Fisa-de-test-Lyra.pdf)) and a signed installer (section 12). Both need you.

## 1. What we are building

A free, open source video and audio editor for Windows, in Romanian. Someone who has never edited a video should be able to open one, shorten it and save it without help from another person.

**The test for every decision:** would a 75-year-old using it alone know what to do next, and be unable to break anything? If not, we simplify it or leave it out.

**Not in scope:** multi-track timelines, effects, transitions, themes, custom shortcuts, accounts, cloud, or a settings page full of options.

## 2. Starting point: LosslessCut

We fork [LosslessCut](https://github.com/mifi/lossless-cut), keep its media engine and replace its whole interface.

| Why it fits | Why we can't use its interface |
|---|---|
| Opens almost any video or audio file through FFmpeg | 138 keyboard actions and 76 settings |
| Active: last commit 16 December 2026 | Cuts can start seconds early, because it avoids re-encoding |
| Already works with audio-only files | Crop means typing pixel numbers, for two video codecs only |
| Has a Romanian translation we can borrow terms from | No tutorial |
| Electron, React and TypeScript, so a new interface is practical | Its simple mode still uses expert ideas such as segments and inverted cuts |

The evidence and the apps I rejected are in [docs/base-app-study.md](base-app-study.md).

**Licence consequence:** LosslessCut is GPL-2.0-only, so our app must be too. It stays free and open source, and anyone who distributes a modified version must share their source. If you would rather have a permissive licence such as MIT, we need a different base.

## 3. How it works for the user

Three steps, always shown at the top: **1. Deschide → 2. Modifică → 3. Salvează**

### Screen 1: Deschide

One large button, **Alege un video sau o melodie**, plus drag and drop. Below it are the last few files, with pictures.

### Screen 2: Modifică

```
+--------------------------------------------------------------------+
|  1 Deschide  >  [2 Modifică]  >  3 Salvează          [? Tutorial]  |
+--------------------------------------------------------------------+
|                                            |  Scurtează            |
|                                            |  Păstrează doar partea|
|                                            |  care îți place       |
|               (video)                      |-----------------------|
|                                            |  Scoate o bucată      |
|                                            |  Șterge ceva din      |
|                                            |  mijloc               |
|                                            |-----------------------|
|        [ ▶ Pornește ]                      |  Taie marginile       |
|  [=======|####################|=====]      |  ...                  |
+--------------------------------------------+-----------------------+
|  [ ↶ Înapoi un pas ]          (Lyra)            [ SALVEAZĂ ]       |
+--------------------------------------------------------------------+
```

- Clicking a tool replaces the list with that tool alone, with two buttons: **Gata** and **Renunță**.
- Tools can be combined, for example shorten and then crop. A short list, *Ce ai schimbat*, shows each change with its own **Anulează**.
- With an audio file, the picture becomes a sound wave and the picture tools disappear.

### Screen 3: Salvează

Three choices, with the first already selected:

1. **Video obișnuit**: works almost everywhere (MP4)
2. **Video mai mic**: easy to send on WhatsApp or by email (MP4)
3. **Doar sunetul**: like a song (MP3)

Then a progress bar and a clear ending: *Gata! Videoclipul tău e salvat.* with **Vezi videoclipul** and **Deschide folderul**.

## 4. Features

Tool names avoid jargon. "Trim" and "crop" can both be translated as "taie", so each gets a name that says what happens.

| Name in the app | What it does | Line shown under it |
|---|---|---|
| Scurtează | Trim start and end | Păstrează doar partea care îți place. |
| Scoate o bucată | Remove a middle section | Șterge ceva din mijloc. |
| Taie marginile | Crop | Scoate ce nu vrei să se vadă pe margini. |
| Rotește | Turn 90° | Pentru filmări care stau pe o parte. |
| Sunet | Louder, quieter, mute | Dă sunetul mai tare, mai încet sau oprește-l. |
| Separă sunetul | Save the audio, the silent video, or both | Salvează muzica sau vocea separat. |
| Lipește | Join files | Pune mai multe filmări una după alta. |

Changing format has no button of its own: opening a file and saving it already does that.

**Version 1.0 is all seven.** The first usable build has Scurtează, Taie marginile and Separă sunetul.

**Formats:** open whatever FFmpeg can read, including MP4, MOV, MKV, AVI, WMV, WebM, MP3, WAV, M4A, FLAC and OGG. Save only as MP4 or MP3, so nobody has to choose a format. Damaged and copy-protected files won't open and get a plain explanation.

## 5. Lyra

Lyra is a caramel cocker spaniel with long wavy ears, who lives at the bottom of every screen.

**While idle** she sits, blinks, wags her tail, tilts her head, and lies down after a while. Movements are slow and small, and stop when Windows animations are turned off.

**When clicked** she perks up and opens a panel titled *Cu ce te ajut?*

- Three or four questions about **the current screen**, such as *Cum aleg începutul?*
- **Arată-mi**: dims the screen, highlights the right button and explains it
- **Caută**: search all help topics in everyday words
- **Ia-o de la capăt cu tutorialul**

**Her other moods:** fetching while a file saves, happy when it finishes, and concerned beside an error message.

**Her rules**

- She never interrupts, covers a button or opens by herself.
- She has the label *Lyra – ajutor* beside her, so nobody has to guess that she can be clicked.
- Her answers are written in advance. She works offline and cannot make things up.

She is drawn as a layered vector (SVG) and animated with CSS, so she stays sharp at every size.

## 6. Tutorial and explanations

**On first launch** Lyra introduces herself and offers *Hai să încercăm împreună* or *Sar peste*. The tutorial uses a short sample video included in the app, and the user does each step for real:

1. Meet Lyra, and learn that clicking her always helps
2. Open the sample video
3. Play and pause
4. Shorten it
5. Undo it, to see that mistakes are harmless
6. Save it, and see where it went

It moves on only when the step is done, never on a timer. It can be stopped, resumed or replayed at any time from the **Tutorial** button on every screen or from Lyra. Replaying it never affects open work.

**Every control has a visible explanation under it.** No hover tooltips, because many people never discover them.

Labels, explanations, Lyra's answers and tutorial steps all live in one content file. An automated test fails if any control lacks an explanation or a help topic.

## 7. Making it foolproof

| What could go wrong | What the app does |
|---|---|
| Fear of ruining the original | Never changes it. Saving always makes a new file, and the screen says so |
| Saving over another file | Picks a free name automatically, such as *Vacanță (modificat 2).mp4* |
| Clicking the wrong thing | Unlimited undo, always visible |
| Closing by accident, a crash or a power cut | Work saves itself. Next launch: *Continui de unde ai rămas?* |
| Losing the saved file | Always goes to *Videoclipuri\Lyra*, with a button to open it |
| Disk full | Checks before saving, and says how much space is needed |
| File won't open | Says why in one sentence and what to try. Technical details stay behind a link |
| Start placed after end | Impossible: the handles stop each other |
| Cropping to almost nothing | Minimum size enforced |
| Shaky hands | − and + buttons beside every slider. Nothing needs dragging, double-clicking or right-clicking |
| Clicking Save repeatedly | The button becomes a progress bar on the first click |
| Cancelling a save | Half-finished file is removed, the edits stay |

## 8. Visual style

Minimal, friendly and calm. The mockup shows it.

- **Colour:** each colour has one meaning. Blue is for things you press, green only for *Salvează*, caramel only for Lyra and help. The background is a pale cool blue, so a caramel dog stands out. Colour is never the only signal.
- **Text:** 20 px minimum, in Atkinson Hyperlegible Next, a free font made for people with poor eyesight, with proper ș and ț.
- **Buttons:** at least 56 px tall, always a word with the icon, never an icon alone.
- **Contrast:** 7:1 for text.
- **Layout:** one main action per screen, no menus, no hidden panels. Works on a 1366×768 laptop and on a full HD one with Windows scaling at 150%.
- **Access:** fully usable by keyboard and with a screen reader.
- **Tone:** short, polite sentences. Never blames the user, never says "eroare" without a next step.

## 9. Technical design

```
New interface (React)         screens, Lyra, tutorial, help content
        |  small typed API, no direct system access
Edit list                     plain data: "keep 0:05-0:42, crop to ..."
        |
Command builder               turns the edit list into FFmpeg commands
        |
Engine (from LosslessCut)     runs FFmpeg, reports progress, cancels, reads file info
```

| Keep from LosslessCut | Adapt | Write new |
|---|---|---|
| FFmpeg runner, progress, cancel | Player for formats Chromium can't play | Entire interface |
| File inspection (ffprobe) | Sound wave drawing | Edit list, undo, autosave |
| FFmpeg packaging and build scripts | Romanian terms | Command builder with crop, volume and MP3 |
| | | Lyra, tutorial and help |

Main decisions:

1. **Re-encode when saving.** It is slower than LosslessCut's copying, but the cut lands exactly where the user put it and crop works in every player. A video that starts three seconds early looks broken to someone who doesn't know why.
2. **Edits are data, not files.** That makes undo, autosave and automated tests simple.
3. **Lock down the interface.** LosslessCut gives its interface full system access. Ours will not have it.
4. **No network use.** We remove LosslessCut's calls to its own server, its update check and its local HTTP server. No tracking.

## 10. Build order

Each stage ends with something you can run.

| Stage | Work | Finished when |
|---|---|---|
| Mockup (done) | [Clickable mockup](first-mockup/Lyra-macheta.html) of every screen, all seven tools, Lyra and the tutorial, using drawn sample videos | You have tried it and approved the look |
| 0. Foundation | Fork, rename, remove branding and network calls, get it building | The unmodified engine opens and exports a file on this PC |
| 1. Skeleton | Three screens, open, play, save as MP4 | Any test file goes in and a playable MP4 comes out |
| 2. First tools | Scurtează, Taie marginile, Separă sunetul, undo, autosave | The three tools work alone and combined |
| 3. Lyra and tutorial | Her artwork, help panel, highlights, tutorial, all help texts | Every control has help, and the tutorial runs start to finish |
| 4. First user test | 5 people aged 65+, no coaching | See section 11 |
| 5. Remaining tools | Scoate o bucată, Rotește, Sunet, Lipește | All seven work, including on audio files |
| 6. Hardening | Every row of section 7, long files, odd formats | All safety cases pass |
| 7. Release | Second user test, installer, website page, public repository | Version 1.0 is downloadable |

User testing comes before the last four tools on purpose: if people get lost, that is the cheapest time to change the layout.

## 11. How we know it works

**With people.** Each person gets a laptop and three requests: shorten this video, cut the edges off, save the music from it. We watch and say nothing. The targets:

- At least 4 of 5 finish all three alone
- Everyone who gets stuck finds Lyra without being told
- Nobody is afraid they broke something

Whatever fails gets redesigned and tested again.

**Automatically**

- Command builder: every tool, alone and in combination
- Real exports: length, picture size and sound checked with ffprobe
- A set of sample files: phone videos, old AVI and WMV, audio only, no sound, sideways, very long, damaged
- Full run-through of the app, including the tutorial
- Accessibility and contrast checks

## 12. Risks

| Risk | Response |
|---|---|
| Windows shows a scary "unknown publisher" warning on install, which would stop our users | Sign the installer or publish through the Microsoft Store. Both need checking for cost and conditions before stage 7 |
| Saving long videos is slow on old PCs | Use the graphics chip when available, show time remaining, let the PC be used meanwhile |
| Preview differs from the saved video | Both read the same edit list. Tests compare frames |
| LosslessCut changes a lot | We take engine fixes selectively and don't track its interface |
| Lyra's artwork looks amateur | Approve one still drawing before animating anything |
| Extra features creep in | Anything new must pass the test in section 1 |

**Before stage 0:** this PC has Node 20.18.1, and the build tools need 20.19 or newer. Node 24 is the sensible choice. FFmpeg is downloaded by the project's own script, which also needs 7-Zip on Windows.

## 13. Your decisions

I've assumed the first option in each case.

1. **Licence:** GPL-2.0 (required by LosslessCut), or a different base?
2. **Platform:** Windows first, or Mac as well from the start?
3. **Language:** Romanian only, or an English switch too?
4. **Name:** Lyra, or something else?
5. **Is Lyra a real dog?** If so, a few photos would let me draw her properly.
