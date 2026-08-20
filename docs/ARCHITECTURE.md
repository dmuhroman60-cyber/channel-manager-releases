# Architecture

## The core idea: two documents, not one

Everything in this system hangs off a single separation:

```
SCRIPT
  │
  ▼  Director Agent (LLM)
ScenePlan      ← creative intent: seconds, search queries, "a 1950s tractor"
  │
  ▼  Voice Agent + Visual Agent resolve every reference
  ▼  compileTimeline()  (pure TypeScript, no LLM)
Timeline       ← technical truth: frames, concrete file paths
  │
  ▼  Remotion
MP4
```

**The LLM never edits video.** It writes a `ScenePlan` and stops. A deterministic
compiler turns that into a `Timeline`, and Remotion renders the `Timeline` and
nothing else. Renders are reproducible: the same timeline always yields the same
MP4.

This split is what makes the later features additive rather than rewrites:

| Feature | Where it lands |
|---|---|
| Pexels *(done)* | a new `VisualProvider`, registered first; compiler untouched |
| Subtitles *(done)* | Voice Agent returns word timings → `Timeline.subtitles` |
| Editorial segments *(done)* | `scene.segments`; the renderer gained a layer, nothing was replaced |
| AI images | another `VisualProvider` |
| Music, SFX | new entries in `Timeline.audio` (`role` already supports them) |
| Research Agent | a stage before the Director that enriches the script |
| QC Agent | a stage after the render that reads the `Timeline` |
| Natural-language editing | LLM patches the `ScenePlan`, then recompile |

Note the last row: "replace the footage at 02:14" becomes *a JSON edit plus a
recompile*. The Editor Agent never touches pixels, ffmpeg or Remotion.

## Layers

```
apps/cli            entry point (phase 4 adds apps/api and apps/web)
  └── @avp/pipeline       orchestration: which stage runs when
        ├── @avp/agents        Director, Voice, Visual (Research/Editor/QC later)
        ├── @avp/timeline      ScenePlan + assets -> Timeline. Pure function.
        ├── @avp/renderer      Remotion composition + render driver
        ├── @avp/providers     adapters: OpenAI, ElevenLabs, local files
        └── @avp/core          schemas + ports. Depends on nothing.
```

Dependencies point inward. `@avp/core` has no I/O and no provider knowledge; it
owns the two schemas and the five ports every external system is reached through:

| Port | Today | Later |
|---|---|---|
| `LlmProvider` | OpenAI | any chat model |
| `TtsProvider` | ElevenLabs (with word timings), Silent | Azure, Play.ht |
| `VisualProvider` | Pexels video, local library, generated cards | DALL·E, motion graphics |
| `AssetStore` | local filesystem | S3 |
| `VideoRenderer` | Remotion | Remotion Lambda |

Every port has an offline implementation, so **the whole pipeline runs without a
single API key**. That is a deliberate testing property, not a demo shortcut: the
render path stays exercisable in CI forever.

## Schemas

### ScenePlan — what the LLM writes

```jsonc
{
  "version": 1,
  "title": "How the tractor emptied the countryside",
  "scenes": [{
    "id": "scene_001",
    "narration": "In 1892, a blacksmith in Iowa bolted a gasoline engine onto a thresher.",
    "estimatedDuration": 6.5,
    "visual":     { "type": "stock_video", "query": "1950s American farm" },
    "animation":  { "type": "slow_zoom_in", "intensity": 0.08 },
    "transition": { "type": "crossfade", "duration": 0.5 },
    "overlays":   [{ "type": "lower_third", "text": "Iowa, 1892", "start": 0.5, "duration": 3 }]
  }]
}
```

- `visual.type`: `stock_video | stock_image | ai_image | motion_graphic | text_card`
- `animation.type`: `none | slow_zoom_in | slow_zoom_out | pan_left | pan_right | pan_up | pan_down`
- `transition.type`: `none | crossfade | fade_to_black`
- durations are **seconds**; `estimatedDuration` is only a hint

### Visual resolution

Providers are asked in order and the first non-null answer wins:

```
pexels-video  (stock_video only)  →  local-library  →  generated-card (always answers)
```

A provider only *finds* an asset. Ingestion belongs to the `AssetStore`, which is
why `ResolvedVisual` carries a `downloadUrl` rather than having providers write
into the job directory. Remote clips are downloaded, never hot-linked: a render
must not depend on a third party staying up, and the same job directory has to be
re-renderable later.

Failure policy is deliberate. A rejected API key throws, because that is a
misconfiguration an operator must see. A rate limit, an outage or a query with no
usable result returns null and the chain continues — one bad query should never
fail a video.

### Timeline — what Remotion renders

```jsonc
{
  "version": 1, "id": "timeline_...", "title": "...",
  "width": 1920, "height": 1080, "fps": 30,
  "durationInFrames": 1549, "background": "#000000",
  "scenes": [{
    "id": "scene_001", "sourceSceneId": "scene_001",
    "startFrame": 0, "durationInFrames": 195,
    "visual": { "kind": "image", "src": "visuals/scene_001.png", "fit": "cover",
                "credit": "local library / iowa-farm-field-harvest.png" },
    "animation": { "type": "slow_zoom_in", "intensity": 0.08 },
    "transitionIn": { "type": "crossfade", "durationInFrames": 15 },
    "overlays": [{ "type": "lower_third", "text": "Iowa, 1892",
                   "startFrame": 15, "durationInFrames": 90 }],
    "narration": "In 1892, ..."
  }],
  "audio": [{ "role": "narration", "src": "audio/scene_001.wav",
              "startFrame": 0, "durationInFrames": 185, "volume": 1 }],
  "subtitles": {
    "style": { "position": "bottom", "fontSizePercent": 4.6, "...": "..." },
    "cues": [{ "text": "In 1892, a blacksmith in Iowa bolted a",
               "startFrame": 0, "durationInFrames": 79, "sceneId": "scene_001" }]
  }
}
```

Differences that matter:

- **frames, not seconds** — the unit Remotion actually works in
- **`src`, not `query`** — every asset is already resolved
- **durations come from the synthesized audio**, not from the LLM's guess
- `sourceSceneId` points back at the plan, so edits can round-trip
- `audio` is one flat list with a `role`, so music and SFX need no schema change
- `src` is either an absolute URL or a path relative to the job's public
  directory — which is how local files become S3 URLs later
- `visual.sourceDurationSec` lets the renderer loop a clip that is shorter than
  its scene, instead of freezing on the last frame
- `subtitles` is optional, so timelines compiled before it existed still parse

Both schemas are zod schemas in `@avp/core` and carry a `version` field.

## Subtitles

Cues are built in `@avp/timeline`, not by an agent — it is arithmetic, not a
judgement call. They are anchored to the **measured narration audio**:

- when the TTS provider reports word alignment (ElevenLabs `with-timestamps`),
  cues sit on real spoken timings
- otherwise the measured clip duration is divided across the words, weighted by
  word length

Either way the cue *boundaries* are real; only the split inside a clip is ever an
estimate. Cues break at ~42 characters, at sentence ends, and at a 5-second
ceiling, and are guaranteed never to overlap.

Styling lives in `timeline.subtitles.style` rather than in the React components,
so restyling is a data change and a per-channel preset needs no code. Sizes are
percentages of composition height, so a style holds at any resolution.

## The editorial layer

A scene is no longer one visual. `PlannedScene.segments` describes the shots
inside it, and the compiler turns them into `TimelineScene.segments`: contiguous,
frame-accurate, gap-free.

### Why segment times are rescaled

The Director writes segment times in seconds against its own `estimatedDuration`,
because the real length does not exist until the narration has been synthesized.
The compiler rescales every segment onto the measured audio and then forces the
result to be contiguous and to fill the scene exactly. Gaps and overlaps in the
plan are absorbed rather than rejected - an LLM will produce both, and neither
should fail a render.

So the division of labour holds: **the plan supplies proportions, the compiler
supplies truth.**

### The vocabulary

`packages/core/src/schema/editorial.ts` is shared by both documents, so the
Director, the compiler and the renderer cannot drift apart:

| Concept | Values |
|---|---|
| `motion` | none, push_in, punch_in, pull_out, pan_*, parallax, drift, reframe |
| `layout` | full, split_screen, picture_in_picture, blur_background |
| `graphic` | statistic, comparison, lower_third, title_card, section_card, callout, kinetic_text, progress_bar, timeline, location |
| `transition` | none, crossfade, fade_to_black, dip_to_white, wipe_*, slide_left, whip_pan |
| `treatment` | grain, vignette, shake, speed - all defaulting to off |

Every treatment defaults to off. An effect has to be asked for, which is what
stops the output drifting into busywork.

### Editorial style system

A style is a set of defaults, not a set of effects: palette, type, `motionScale`,
grain, vignette, default transition and `maxShotSec`. The Director picks one of
seven; the compiler resolves it into concrete tokens and writes them into
`Timeline.style`, so a render never needs the preset table. The project default
is `historical`.

`maxShotSec` is the anti-slideshow rule: it is a property of the timeline that the
Director must break scenes down to satisfy, not something sprinkled on afterwards.

### Why graphics are justified, not decorative

Both Directors follow the same rules: a graphic appears only when the sentence
contains something a graphic can *show* - a percentage, a quantity, a comparison,
a name, a place, a chapter. At most one content graphic per scene, never the same
type twice running, and never as the opening frame of a scene.

The heuristic Director implements these as detectors in
`packages/agents/src/director/editorial.ts`, each returning the reason it fired.
That keeps the no-API-key path producing a video of the same *shape* as the LLM
path, which is what makes the renderer testable during development.

## Renderer architecture

```
MainVideo                     interprets the timeline; makes no decisions
 ├─ SceneLayer                owns the cut into the scene
 │   └─ SegmentLayer          one shot
 │       ├─ Layout            FullFrame | SplitScreen | PictureInPicture | BlurBackground
 │       │   └─ KenBurns      the camera move
 │       │       └─ Clip      VideoClip | ImageClip | AnimatedBackground
 │       └─ Graphic           ten motion-graphic components
 ├─ Vignette + FilmGrain      composition-wide, from the style
 ├─ SubtitleTrack             above the treatment, so it is never dimmed
 └─ Audio                     with volume-envelope support
```

Adding a motion graphic is a schema variant plus a case in `Graphic.tsx`. The
compiler and the scene layer never learn about it.

### Three dependencies deliberately not taken

- **`@remotion/transitions`** - `TransitionSeries` shortens the composition by
  each transition's length. Narration is pinned to absolute frames, so that would
  make the Timeline stop describing the video it renders. Transitions are
  interpolated in `transitions.ts` instead.
- **`@remotion/effects`** - needs WebGL and `setChromiumOpenGlRenderer('angle')`.
  The Remotion skill's own order of preference puts HTML and CSS first: grain is
  an SVG `feTurbulence` shifted per frame with Remotion's deterministic
  `random()`, and the vignette is a radial gradient.
- **`@remotion/google-fonts`** - fetches from a CDN at render time. System font
  stacks keep renders deterministic and offline.

## Render mechanics

One Remotion composition (`MainVideo`) serves every video: dimensions, fps and
length come from the timeline passed in as input props via `calculateMetadata`.

A crossfade is drawn by starting a scene *early* — `from: startFrame - transition`
— and fading it in over the tail of the previous scene. Narration audio stays
pinned to the scene's true start, so visual transitions never shift the voice-over.

## Job artefacts

Each run writes `out/jobs/<timestamp>/`:

```
scene-plan.json      the Director's output
timeline.json        the compiled, render-ready document
public/audio/*.wav   narration, one clip per scene
public/visuals/*     resolved visuals
```

`public/` is what Remotion serves, which is why timeline `src` values are relative
to it. Keeping the plan and the timeline on disk means any stage can be re-run in
isolation while debugging.

## Phases

| Phase | Scope | Status |
|---|---|---|
| 1 | script → plan → TTS → local visuals → timeline → MP4, via CLI | **done** |
| 2a | Pexels stock video + burned-in subtitles | **done** |
| 2b | Music beds and sound effects | next |
| 3 | AI image generation, motion graphics, Research and QC agents | |
| 4 | Next.js UI, Postgres, BullMQ, S3 — the pipeline becomes a job | |
| 5 | Editor Agent: natural-language commands → ScenePlan patch → recompile | |

Phase 4 is a wrapper, not a rewrite: `runPipeline()` already takes a work
directory and returns paths, so a BullMQ worker calls it unchanged.
