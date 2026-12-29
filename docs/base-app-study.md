# Choosing and studying the base app

Checked on 28 December 2026. Supports section 2 of [the plan](PLAN.md).

## Candidates

| App | Licence | Last push | Verdict |
|---|---|---|---|
| [LosslessCut](https://github.com/mifi/lossless-cut) | GPL-2.0-only | Dec 2026 | **Chosen.** Right engine, handles audio, web-based interface that can be replaced |
| [OpenReel Video](https://github.com/Augani/openreel-video) | MIT | Dec 2026 | Best fallback if you want MIT. Browser-based, aimed at professional CapCut-style editing |
| [OpenCut](https://github.com/OpenCut-app/OpenCut) | MIT | Sep 2026 | Its README says it is being rewritten from the ground up, so not a stable base now |
| [VidCutter](https://github.com/ozmartian/vidcutter) | GPL-3.0 | Oct 2026 | Simple, but only a cutter and joiner. Python |
| [Shotcut](https://github.com/mltframework/shotcut), [Kdenlive](https://github.com/KDE/kdenlive) | GPL-3.0 | Dec 2026 | Full timeline editors in C++. Far more to remove than to keep |
| [OpenShot](https://github.com/OpenShot/openshot-qt) | Not detected by GitHub | Dec 2026 | Full timeline editor. Same problem |
| [Olive](https://github.com/olive-editor/olive) | GPL-3.0 | Dec 2024 | No pushes for two years |

I judged the rejected apps from their GitHub pages and descriptions, not by running them.

## Using Reverse Engineer Anything

The tool is [morluto/rea](https://github.com/morluto/rea) (MIT), version 7.2.0. I ran its static JavaScript analysis on the official LosslessCut 3.70.2 Windows release, after confirming the download matched GitHub's checksum. LosslessCut itself was never started.

I did not run REA's `setup` command, which changes the AI agent's configuration on this PC. It wasn't needed.

| Part | Result |
|---|---|
| Main process (engine) | Analysed. 1 window, 8 message handlers, no isolated bridge to the interface. REA marked its coverage as partial |
| Preload | Analysed |
| Interface (6.4 MB bundle) | **Not completed.** Stopped at a 75-second limit. I read the public source instead |

Since LosslessCut is open source, reading the source at commit `89a3d70` gave more than REA did. REA's most useful contribution was an independent look at how the shipped app is wired. It would matter more for studying a closed-source app, where only behaviour and ideas could be borrowed, not code.

## Findings from the source

| Finding | Where | What it means for us |
|---|---|---|
| FFmpeg runner, progress and cancel are in one file | `src/main/ffmpeg.ts` | Keep |
| Export logic is mixed into interface code | `src/renderer/src/hooks/useFfmpegOperations.ts` (1,182 lines) | Use as reference, write our own builder |
| The main interface file is 2,892 lines | `src/renderer/src/App.tsx` | Replace, don't trim |
| Crop edits metadata, only for H.264 and HEVC, and the app warns that some players ignore it | `CropEditor` in `src/renderer/src/StreamsSelector.tsx` | Write a real crop with a visual frame |
| Audio extraction copies the original format | `extractNonAttachmentStreams` in `useFfmpegOperations.ts` | Add conversion to MP3 |
| Cuts normally begin at an earlier keyframe | `docs/troubleshooting.md` | Re-encode for exact cuts |
| The more exact "Smart cut" is experimental and documented as failing on many files | `docs/troubleshooting.md` | Don't rely on it |
| The interface has full system access (`nodeIntegration: true`, `contextIsolation: false`) | `src/main/index.ts:169` | Lock down |
| Contacts the author's server and checks GitHub for updates | `src/renderer/src/mifi.ts`, `src/main/updateChecker.ts` | Remove |
| Romanian covers 882 entries, with 65 English ones missing | `locales/ro/translation.json` | Useful for terms. Our texts will be new |
| No tutorial or onboarding found in a search of the source | `src/` | Write from scratch |

## Not yet tested

- Building LosslessCut on this PC
- Any FFmpeg export, including the crop and MP3 approach in the plan
- Playback of older formats such as WMV and AVI

Stages 0 and 1 of the plan cover these.
