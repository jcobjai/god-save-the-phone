# Performance

## The budget (a hard cap, from `docs/archive/NEXT_PROMPT_3.md`)

60 fps on a mid-range laptop. `npm run bench` checks it and exits with an error when it is broken. New art makes room for itself; it does not spend what is not there.

| Thing | Cap |
| --- | --- |
| Frame, average / p99 | 13 / 20 ms |
| Frames over 16.7 ms, 60 s ride | 5% |
| Draw calls, peak | 200 |
| Triangles, peak | 450k mid-range, 600k on the M4 Max at 2560 x 1600 |
| Skinned people | 32 near (every frame), 48 next (every second frame), none past about 40 m; 28 bones |
| Vehicles | instanced per kind; 3,000 triangles near, 400 far |
| Pixel ratio | 2 at most |

## Dissolves, 4 December 2026 (FB-1210-1)

Rebuilt fronts dissolve in and out over the bake (1.1 s, a copy of the old triangles drawn meanwhile), and the vehicle models overlap across their bands. Same machine, `--quick`, busy (milliseconds not comparable). Parked views, so little is mid-dissolve; the cost while many cells and cars are dissolving is not measured.

| Run | Draw calls avg / peak | Triangles avg / peak | Whole frame calls / triangles avg |
| --- | --- | --- | --- |
| Oxford Circus, day | 791 / 809 | 6198k / 6302k | 2426 / 18637k |
| Oxford Circus, night | 835 / 850 | 6350k / 6377k | 2562 / 19089k |
| Seven Dials, day | 937 / 1027 | 8422k / 9188k | 3074 / 25310k |
| Seven Dials, night | 920 / 932 | 8917k / 8956k | (not recorded) |

With the Patrol moped on the same bands (Oxford Circus only): day 791 / 809 calls, 6197k / 6302k triangles; night unchanged. The bench draws no police, so this says only that nothing else got dearer.

FB-1210-2 (upstairs panes their own glass): Oxford Circus day 805 / 823 calls, 6196k / 6302k triangles; night 849 / 864, 6350k / 6377k. +14 calls, triangles unchanged.

## Counters fixed, 3 December 2026 (PERF-A)

From `LDN-SLICE` to here the bench's draw calls and triangles were the whole frame: two shadow-map passes, contact shading's normal pass, the view and post. They are now the main view only (game scene, game camera, once); the whole frame is the extra column, and each run checks its last frame against a plain render. Same machine, `--quick`, busy (milliseconds not comparable):

| Run | Draw calls avg / peak | Triangles avg / peak | Whole frame calls / triangles avg |
| --- | --- | --- | --- |
| Oxford Circus, day | 791 / 809 | 6195k / 6302k | 2425 / 18635k |
| Oxford Circus, night | 835 / 850 | 6350k / 6377k | 2562 / 19089k |
| Seven Dials, day | 932 / 1025 | 8388k / 9185k | 3063 / 25238k |
| Seven Dials, night | 920 / 932 | 8917k / 8956k | 2864 / 25707k |

Still over the caps (200 calls, 600k triangles) by about 4x and 10x. Breakdown and cause in `docs/BACKLOG.md`, PERF-A.

## PERF-A baseline, 1 December 2026

`npm run bench`, headless Chrome, Apple M4 Max. Stepped runs repeat exactly: two runs gave the same draw calls, triangles and people on every row; milliseconds within about 8%.
Skinned people are 0 everywhere (nobody is skinned yet; all are rigid).

| Run | Frame avg / p99 / worst | Over 16.7 ms | Draw calls avg / peak | Triangles avg / peak | People avg / peak | Police |
| --- | --- | --- | --- | --- | --- | --- |
| Oxford Circus, day, 2560 x 1600 | 2.1 / 3.1 / 6.2 ms | 0% | 177 / 177 | 475k / 481k | 356 / 360 | 0 |
| Oxford Circus, night, 2560 x 1600 | 2.0 / 3.0 / 4.5 ms | 0% | 176 / 176 | 421k / 429k | 350 / 360 | 0 |
| 60 s ride, day, 2560 x 1600 | 2.4 / 3.5 / 7.4 ms | 0% | 173 / **213** | 473k / 578k | 356 / 360 | 6 |
| 60 s ride, night, 2560 x 1600 | 2.3 / 3.2 / 6.3 ms | 0% | 158 / 194 | 429k / 520k | 355 / 360 | 6 |
| 60 s ride, day, processor / 4, 1920 x 1080 | 7.4 / 10.0 / 31.5 ms | 0.1% | 175 / **218** | 479k / **592k** | 356 / 360 | 6 |

Live 60 s ride: 60.0 fps. (The p99 of 20 to 21 ms first recorded here was a fault in the harness: it read the clock after the game's own work. It uses the frame's timestamp now.)
509 geometries; JS heap 260 to 310 MB on the dev server.

Over the cap at that point: 213 to 218 draw calls and, against the mid-range figure, 592k triangles. Cut in PERF-B, below. The old bench had missed it: it teleported every third frame and ended
with 52 people on the street, where this holds about 356.

**Not a mid-range laptop:** the "processor / 4" row slows the script to a quarter on the same GPU. It says nothing about an integrated GPU. Nobody has run this on one.

**The crowd grid** (`src/sim/crowdGrid.ts`): giving way no longer asks all 360 people. Over a two-minute scripted walk with 360 people, every position, speed and heading came out identical to the last bit,
and the crowd step fell from 0.17 to 0.08 ms.

## PERF-B, 1 December 2026: inside the budget

| Run | Frame avg / p99 / worst | Draw calls avg / peak | Triangles avg / peak |
| --- | --- | --- | --- |
| Oxford Circus, day, 2560 x 1600 | 1.8 / 3.8 / 6.7 ms | 143 / 144 | 267k / 271k |
| Oxford Circus, night, 2560 x 1600 | 1.8 / 2.3 / 3.7 ms | 146 / 146 | 225k / 229k |
| 60 s ride, day, 2560 x 1600 | 1.9 / 3.1 / 7.9 ms | 139 / 162 (was 213) | 257k / 356k (was 578k) |
| 60 s ride, night, 2560 x 1600 | 1.7 / 2.4 / 4.6 ms | 133 / 151 (was 194) | 207k / 287k (was 520k) |
| 60 s ride, day, processor / 4, 1920 x 1080 | 6.0 / 9.5 / 30.3 ms | 144 / 171 (was 218) | 266k / 372k (was 592k) |

Live 60 s ride: 60.0 fps, p99 16.8 ms, 1 frame of 3,577 late (33 ms). Two runs the same.

What went: people behind the camera (instances are never culled by themselves), the far sides of the edge barriers (now in 160 m stretches), one draw per block (ground joined to its buildings
after the colliders are built), 36 draws of bikes for sale (joined to their street), night-only lamp glows by day, and the creators' bikes past the distance where they have faded out.
Nothing near was simplified. 60 frames of the same ride, day and night, were compared pixel by pixel with the build before: the only difference of more than 18 pixels is the bikes for sale, which the
haze had been hiding by mistake (it measured from the middle of the map) and which now show; the rest is at most 18 pixels of 2 million.

Room left at the peak: about 30 draw calls and 78k triangles against the mid-range cap (244k on the M4 Max). People are still the largest movable share; a simpler model for distant ones is the next saving.

## LDN-OXFORD, 1 December 2026

`npm run bench`, same machine, before and after: peak draw calls 169 to 170, peak triangles 376k to **423k** (cap 450k), all from more people being in view on Oxford Street; frame average 7.4 to 8.2 ms with the processor / 4.
Live 60 s ride 60.0 fps, no late frames. About 27k triangles are left against the mid-range cap: `LDN-QUEUES` needs a simpler distant person first, or a smaller `PEOPLE_STREET.crowd.draw`.

## ART-C vehicles, 1 December 2026

New models for all traffic, the Patrol and the rides, with turning wheels: no cost worth the name, because the simple versions take over at 46 m and vehicles out of view are not drawn.

| Run | Frame avg / p99 / worst | Draw calls avg / peak | Triangles avg / peak |
| --- | --- | --- | --- |
| Oxford Circus, day, 2560 x 1600 | 2.5 / 4.8 / 8.8 ms | 142 / 144 | 261k / 266k |
| 60 s ride, day, 2560 x 1600 | 2.1 / 5.0 / 9.2 ms | 140 / 161 | 246k / 350k |
| 60 s ride, night, 2560 x 1600 | 1.8 / 2.4 / 4.5 ms | 134 / 157 | 198k / 286k |
| 60 s ride, day, processor / 4, 1920 x 1080 | 6.0 / 9.0 / 31.2 ms | 144 / 170 | 255k / 374k |

Live 60 s ride: 60.0 fps, p99 16.8 ms, 1 frame of 3,577 late. Triangles near (with four wheels) / far: hatchback 2,664 / 352, saloon 2,764 / 360, cab 2,898 / 386, van 2,810 / 362, bus 3,103 / 389,
Patrol car 2,750 / 390. Rides: bicycle 1,604, e-scooter 1,150, e-bike 1,286, motorbike 1,860.

Measured on 30 November 2026 in the Claude desktop app's built-in Chromium browser pane, on the development Mac
(not a calibrated "mid-range laptop": treat these as one data point and re-measure on the target machine).

## Measured: 30-second 4-star chase along Oxford Street

Scripted ride (throttle held, steering to a bearing) with the wanted level pinned at four stars.

| Metric | Value |
| --- | --- |
| Average frame rate | 60.0 fps (display-capped) |
| Worst single frame | 19.8 ms |
| Draw calls | 54 average, 62 peak |
| Triangles drawn | 12,300 average, 14,200 peak (of 66,000 in the city mesh) |
| Rapier step | 0.07 ms average, 0.30 ms peak |
| Active police units | 6 |
| Pedestrians | 60 of 60 |
| Traffic cars | 7 of 7 |
| Internal resolution | 199 x 240 (window 1100 x 1327, device pixel ratio 2) |

### Re-measured after graphics overhaul prompt 1 (textured buildings)

Same kind of scripted 30-second, 4-star Oxford Street ride, same Mac, window 1280 x 800, display now running at 120 Hz.

| Metric | Value |
| --- | --- |
| Average frame rate | 120 fps (display-capped) |
| Worst single frame | 12.8 ms (no frame over 20 ms) |
| CPU time in the render call | 0.7 ms average, 2.5 ms peak |
| Draw calls | 54 average, 83 peak |
| Triangles drawn | 35,400 average, 43,700 peak |
| City mesh | 262,382 triangles, 15.0 MB `city.glb` (was 66,154 and 7.3 MB); still 140 chunks and one material |
| Tile sheet | 55 tiles of 128 px in one texture array, about 4.8 MB on the GPU with mipmaps; 1.0 MB of PNG |
| Internal resolution | 384 x 240 |

The two runs differ in window shape and display rate, so compare triangles and draw calls rather than fps.

### Re-measured after graphics overhaul prompt 2 (London layer, sky, day/night)

The browser pane was in the background and another application was using a full core, so a live frame rate from that
session means nothing (it read 14 to 64 fps while the game's own work was about 1 ms). Instead each figure is the whole
cost of one frame (sim tick, view update, HUD, render, then a forced GPU read-back), 900 frames along Oxford Street at
four stars, 1024 x 768 at device pixel ratio 2.

| Metric | Day | Night |
| --- | --- | --- |
| Whole frame, average | 0.82 ms | 0.78 ms |
| Whole frame, 99th percentile / worst | 1.9 / 3.5 ms | 1.2 / 1.8 ms |
| Draw calls, peak | 79 (106 in the live run) | 77 (92) |
| Triangles drawn, peak | 56,400 (71,100 in the live run) | 56,600 (57,900) |

The budget for 60 fps is 16.7 ms. **A live 60 fps run in a visible window is still to be repeated.**

City mesh 278,856 triangles in 15.8 MB (markings and Centre Point included). Draw distance is now 165 m: city and dressing
chunks beyond it are hidden by `Renderer.cullChunks`, while the sky, skyline cards, BT Tower and Centre Point are drawn past it.

### Re-measured after graphics overhaul prompt 3 (characters)

Same forced-read-back method as prompt 2 (the pane was hidden again, so live fps is not meaningful), 1280 x 800 at device
pixel ratio 2, 900 frames along Oxford Street with about 85 pedestrians.

| Metric | Day | Night |
| --- | --- | --- |
| Whole frame, average | 0.95 ms | 0.89 ms |
| Whole frame, 99th percentile / worst | 2.3 / 3.1 ms | 1.9 / 2.7 ms |
| Draw calls, average / peak | 70 / 77 | 76 / 83 |
| Triangles drawn, average / peak | 93,800 / 106,300 | 94,500 / 106,400 |

Those frames had one police unit at most; a throttled live run with five peaked at 79 draw calls and 107,500 triangles.
Rider 859 triangles, moped 782, pedestrians under 700 each. **A live 60 fps run in a visible window is still to be done.**

### Live run after graphics overhaul prompt 4 (whole overhaul in)

Scripted 30-second, 4-star Oxford Street chase in a visible pane, 1280 x 800 at device pixel ratio 2, 120 Hz display, clock cycling.

| Metric | Value |
| --- | --- |
| Average frame rate | 120 fps (display-capped) |
| Worst single frame | 12.3 ms (none over 20 ms) |
| Draw calls | 79 average, 85 peak |
| Triangles drawn | 104,100 average, 112,200 peak |
| Police units, peak | 6 |

This closes the "live 60 fps run" left open under prompts 2 and 3, for this Mac in afternoon light; night was only measured by frame cost.

### After ART_DIRECTION_PS2 prompt B (native resolution, 420 m haze)

Resolution choice: **native canvas, 4x multisampled, device pixel ratio capped at 2** (`RENDER.maxPixelRatio`). F8 switches to 720 or
448 lines through a bilinear upscale for slower machines. Measured with `npm run bench`: headless Chrome, Apple M4 Max, four stars, Oxford Street.

| Run | Frame avg / p99 / worst | Draw calls avg / peak | Triangles avg / peak |
| --- | --- | --- | --- |
| Day, 2560 x 1600 | 1.8 / 2.8 / 7.1 ms | 138 / 150 | 148k / 197k |
| Night, 2560 x 1600 | 1.6 / 2.3 / 3.8 ms | 119 / 133 | 120k / 148k |
| Day, 448 lines | 1.8 / 2.6 / 83.9 ms (one hitch, first frame at a new size) | 137 / 150 | 145k / 194k |

Live 30-second ride: 60.0 fps (headless cap), worst 22.9 ms, 3 of 1,781 frames over 20 ms, up to 6 police. Draw calls are up from about
80 because tree shadows, coronas and far blocks are separate meshes per chunk and the haze is 2.5 times further.

### After ART_DIRECTION_PS2 prompt C (art pass)

`npm run bench`, headless Chrome, Apple M4 Max, four stars, Oxford Street.

| Run | Frame avg / p99 / worst | Draw calls avg / peak | Triangles avg / peak |
| --- | --- | --- | --- |
| Day, 2560 x 1600 | 1.9 / 3.0 / 7.2 ms | 143 / 158 | 205k / 263k |
| Night, 2560 x 1600 | 1.7 / 2.4 / 3.5 ms | 128 / 143 | 172k / 209k |
| Day, 448 lines | 1.9 / 3.1 / 88.9 ms (one hitch, first frame at a new size) | 142 / 156 | 200k / 258k |

Live 30-second ride: 60.0 fps (headless cap), worst 21.8 ms, 2 of 1,781 frames over 20 ms, up to 6 police.
City about 319,000 triangles, `city.glb` 18.4 MB, tile sheet 6.0 MB (161 tiles of 256 px, roughly 57 MB on the GPU with mipmaps). The bake takes about 11 s,
mostly painting. Per-model triangles: car 872, cab 908, van 822, bus 842; rider 1595 moped 878; ped 969. Vehicles are still under the 1,500-triangle authoring band; their silhouettes
carry it at game distance, and the headroom is there.

Not measured: a real mid-range laptop, a long (10 minute plus) session, memory growth, or a five-star chase with all
eight units. The numbers above come from one run.

## Why it is cheap

- Linear fog is the draw distance (300 to 420 m by time of day). Chunks wholly inside the
  haze are hidden, and the rest are frustum-culled in 128 m squares.
- One material and one texture array for the whole city, one for the street furniture; both are merged per chunk at bake / load time.
- People (pedestrians and officers) share about 18 instanced body parts (`src/render/Figures.ts`), traffic is one mesh per
  vehicle kind (four), and patrol cars, mopeds and lights one each, however many are on screen.
- Pedestrians, traffic and police are pooled and are not physics bodies. Rapier holds 8 static colliders plus the
  bike capsule; the only per-tick queries are the bike's character controller, the camera ray, and about one
  police line-of-sight ray per tick.
- The sim allocates almost nothing per tick (scratch objects are reused).

## Caps (all in `src/config.ts`)

| Thing | Cap | Setting |
| --- | --- | --- |
| Pedestrians | 360 | `PEDS.count` |
| Police units | 8 | `POLICE.maxUnits`, `POLICE.roster` |
| Traffic vehicles | 18 | `TRAFFIC.count` |
| Draw distance | 300–420 m | `DAYNIGHT` keys (runtime: `[` `]`) |
| Internal resolution | native | `LOOK.resolution` (runtime: F8) |

## Known costs and where to look first if it drops below 60

1. **People** are the largest share of triangles (about 400 to 600 each). Lower `PEDS.count`, or `SIDES` in `Figures.ts`, first.
2. **Pedestrian separation** was an O(n squared) loop over the pool; it has used `CrowdGrid` since PERF-A.
3. **The JavaScript bundle is 5.1 MB** (1.9 MB gzipped) because Rapier's WASM is inlined, and the map assets are
   another 16 MB. That is load time, not frame time.
4. Raising the fog distance is the fastest way to lose frame rate. Soften pop-in with fog colour and near distance
   before touching the haze distance.

### After the Getaway-gap pass and gameplay G1-G8

Same M4 Max, headless Chrome (`npm run bench`). 2560x1600: 1.75 ms a frame by day (3.8 p99), 1.6 ms by night; 149 draw calls average, 168 peak; 206k triangles average, 269k peak.
Live 30 s four-star ride: 60 fps, worst 26 ms, 43-75 of 1781 frames over 20 ms. The build from before the gameplay work gives 28-75 on the same machine, so that is headless pacing
noise rather than a cost of this work. The rules tick costs about 0.05 ms (0.15 p99) at any star level. City mesh 336,924 triangles (budget 340,000), 19.0 MB; tile sheet 256 px x 190-odd layers.
Caps then: 120 pedestrians, 18 vehicles, 8 ground units, plus the dog and the helicopter at five stars, plus two creators. Nothing was measured on a mid-range laptop.

### GFX-CIRCUS: the new picture at Oxford Circus (17 December 2026)

Same M4 Max, headless Chrome, 2560x1600, `npx tsx scripts/gfx-bench.ts` (old and new picture in one run, three views, three hours; the full table is in the GFX-CIRCUS item of `docs/BACKLOG.md`). The detailed look (D-015) is far over the old cap either way.
By day: Oxford Street into the Circus 16.4 ms old, 15.1 new (9.6M triangles to 5.1M on a frame without the mirror); in the junction 17.9 old, 18.9 new (10.3M to 6.4M); from Regent Street 19.8 old, 19.4 new (13.7M to 7.0M). Night is 1 to 2.4 ms dearer than the old picture, dusk 0.5 to 1 ms cheaper. The new picture's p95 is 2 to 4 ms above the old one's: frames with and without the mirror alternate.
Where the new frame goes in the junction (16.7 ms in that run): rebuilt street fronts about 4.2 ms, the wet ground's mirror about 2.9 ms when drawn every frame (now every second: `GFX.wet.every`), contact shading 0.8, the shadow map 0.9, 4x anti-aliasing about 1.
What was cut: the shadow map drew the scene twice over (9M triangles: now baked blocks stand in as casters, fronts cast within `GFX.shadow.town` m, barriers do not); contact shading re-drew the scene for normals (now from the one depth buffer); Old Compton Street was drawn from 750 m away (`SLICE_REACH`).
Not measured: a live ride, and any machine but this one. Run the bench with nothing else using the GPU: a game open in another tab doubles every figure.
`npm run bench -- --quick` with the new picture on (17 December 2026, a code review running on the same machine at the time): Oxford Circus by day 17.4 ms average (p99 62, 19% of frames over 16.7), main view 409 calls and 2.7M triangles, whole frame 1,115 calls and 8.1M; by night 14.4 ms (p99 16.0), 421 calls and 2.8M, whole frame 8.6M. Over the old cap on every count, as the detailed look has been since D-015. The day p99 was not chased: run it again on a quiet machine before trusting it.

### GFX-FRONTS: lighter street fronts (17 December 2026, branch `gfx-fronts`)

Rebuilt fronts now have a lite form (about a quarter of the triangles) used by 24 m blocks wholly beyond 50 m (`GFX.fronts`), and the mirror is drawn in two halves over two frames. Full table in the GFX-FRONTS item of `docs/BACKLOG.md`.
`npx tsx scripts/gfx-bench.ts`, same set-up, old and new in one run, started with the GPU at 17% (18 December, commit `97ec1a2`; a run the day before on a busy machine read within 2.5 ms of this in every row):

| View | Hour | New before, ms (p95) | Old now | New now | New triangles, main view / whole frame |
|---|---|---|---|---|---|
| Oxford Street | day | 15.1 (17.6) | 15.2 (17.3) | 13.8 (15.4) | 2.0M / 4.9M |
| Junction | day | 18.9 (23.3) | 19.8 (21.8) | 18.1 (20.3) | 3.1M / 5.7M |
| Regent Street | day | 19.4 (24.0) | 21.0 (24.9) | 19.6 (24.0) | 3.2M / 6.6M |
| Oxford Street | dusk | 16.2 (18.8) | 18.6 (21.0) | 15.5 (17.6) | 2.1M / 5.1M |
| Junction | dusk | 19.4 (23.3) | 22.2 (24.6) | 19.8 (22.5) | 3.0M / 5.4M |
| Regent Street | dusk | 21.7 (26.8) | 22.2 (25.0) | 20.0 (23.5) | 3.3M / 7.0M |
| Oxford Street | night | 17.8 (22.6) | 16.1 (18.2) | 16.8 (20.1) | 2.4M / 5.9M |
| Junction | night | 22.5 (27.7) | 21.4 (24.1) | 21.3 (23.1) | 3.5M / 6.8M |
| Regent Street | night | 24.3 (30.2) | 21.1 (23.2) | 22.0 (26.0) | 3.4M / 7.4M |

60 fps is not met: two rows of nine are under 16.6 ms, and by night Oxford Street and Regent Street are 0.7 and 0.9 ms slower than the old picture.
The frame is GPU-bound: the game's own work (sim, view, submitting the draws) is about 6 ms; the rest is waiting for the GPU. In a quieter spell, with the rebuilt fronts hidden altogether, the new picture by day took 12.5 ms (Oxford Street), 15.6 (junction) and 16.7 (Regent Street), so no front, however light, brings the junction under 16.6 by itself. With every block lite the junction took 17.5 ms against 25.4 with every block full (same spell).
Rough shares of the junction frame from an A/B on a busy machine (each within a few points): rebuilt fronts a quarter before this work, sculpted people a fifth, 4x anti-aliasing a seventh, the mirror an eighth, contact shading a twelfth; halving the resolution takes a quarter off.
Measuring: a `readPixels` on a float target does not wait for the GPU and `gl.finish()` returns at once in Chrome, so stages cannot be timed one by one; switch a stage off and time whole frames instead. `ioreg -r -d 1 -w 0 -c IOAccelerator | grep "Device Utilization"` shows whether the GPU is free before a run (the bench itself holds it at 50% to 65% while it runs; the game open in the app's browser pane holds about 75%).


`GFX.aa` 4 to 2 (D-026, 18 December 2026): no row moved by more than the run-to-run noise; under 1 ms saved. Junction by day 19.6 ms new against 19.1 old in the same run; full table in GFX-FRONTS in `docs/BACKLOG.md`.

Drawing at 75% each way (`GFX.scale`, 18 December 2026): 0 to 2.9 ms saved, visibly softer; left at 1. Table in GFX-FRONTS in `docs/BACKLOG.md`. With pixels (44% fewer) and anti-aliasing (halved) each worth so little, the frame looks bound by draw calls (1,500 to 3,500), not fill: not proven.

### New people and vehicles merged into GFX-MAP (22 December 2026)

Both versions open in one browser, measured in turn, 12 rounds, 1280 x 720, middle frame in ms, `gfx-fronts` alone -> merged: day junction 12.84 -> 10.40, Old Compton Street 15.18 -> 12.74, Oxford Street 15.08 -> 10.30; night 17.36 -> 13.30, 19.82 -> 15.44, 12.40 -> 7.84. Quick bench (busy machine; alone / merged / alone): day 15.0 / 10.0 / 12.1 ms, night 14.2 / 12.5 / 16.7; triangles 1.30M -> 0.71M and 2.26M -> 1.67M, draws 190 -> 150 and 320 -> 279. A run just before these had the merged one at 11.3 and 16.3 ms with stalls to 129. Still over the triangle cap, and by night the draw cap (D-015).

### VEHICLES-REAL, step 2: free cars, Patrol car, truck and motorbike made over (22 December 2026, branch `gfx-people`)

Against 6000c8f in turn, five rounds, middle one. Ten vehicles, a Patrol car and a Patrol motorbike within 35 m on Oxford Street, nobody about, 2560 x 1600: day 10.30 -> 8.96 ms (rounds 8.5 to 19.6 and 7.9 to 10.3: a busy machine), night 8.66 -> 8.16 ms (8.6 to 8.8 and 8.0 to 8.2); 786k -> 625k fleet triangles. Quick bench, four runs each, average: day 10.5 -> 10.2 ms, night 12.7 -> 12.9 ms, the same within its noise (few vehicles there); still over the draw and triangle caps, as before, and the night average (cap 13) went over in one new run of four and in a first one alone. `fleet.bin` 1 -> 3.5 MB to download.

### VEHICLES-REAL: sculpted cab, van and bus (22 December 2026, branch `gfx-people`)

Eight of them within 35 m on Oxford Street, 2560 x 1600, day, frames drawn five to a read-back: 7.06 -> 6.08 ms (95%: 7.70 -> 6.48), 502k -> 442k fleet triangles, 46 draws both. Quick bench: Oxford Circus day 8.75 ms (p99 10.5), night 10.79 ms (p99 12.9), against 9.0 and 11.3 ms the day before (PEOPLE-REAL); 215 and 367 draws, 1.08M and 1.80M triangles.

### PEOPLE-REAL: people from life (21 December 2026, branch `gfx-people`)

`npx tsx scripts/cast-bench.mts`, 1280 x 720, day, old and new in turn five times, another session running: junction 7.8 -> 6.5 ms (1150 -> 711 calls, 8.3M -> 4.1M triangles), Old Compton Street 7.4 -> 7.0 (771 -> 651, 7.2M -> 6.7M), Oxford Street 8.3 -> 6.3 (656 -> 476, 5.5M -> 3.0M). The old side draws neither the player nor the shops' people. 100 to 150 people in view. Details in the PEOPLE-REAL item of `docs/BACKLOG.md`.

`npm run bench -- --quick`, 2560 x 1600, busy machine, new (6 runs) and `?cast=0` (5 runs) in turn; middle run's average, range in brackets:

| Run | New | Old people | Draw calls new / old | Triangles new / old |
| --- | --- | --- | --- | --- |
| Oxford Circus, day | 9.0 ms (8.2 to 11.1) | 9.1 ms (8.7 to 14.7) | 215 / 251 | 1.08M / 1.57M |
| Oxford Circus, night | 11.3 ms (9.7 to 14.1) | 13.1 ms (11.0 to 13.8) | 364 to 369 / 402 | 1.80M / 2.26M |

No slower; the spread is too wide to claim more. Both are over the draw and triangle caps, as before.
