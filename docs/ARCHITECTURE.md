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
| Pexels / AI images | a new `VisualProvider`; compiler and renderer untouched |
| Subtitles | Voice Agent returns word timings → new overlay kind |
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
| `TtsProvider` | ElevenLabs, Silent | Azure, Play.ht |
| `VisualProvider` | local library, generated cards | Pexels, DALL·E, motion graphics |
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
              "startFrame": 0, "durationInFrames": 185, "volume": 1 }]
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

Both schemas are zod schemas in `@avp/core` and carry a `version` field.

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
| 2 | Pexels provider, subtitles from TTS word timings, music and SFX | next |
| 3 | AI image generation, motion graphics, Research and QC agents | |
| 4 | Next.js UI, Postgres, BullMQ, S3 — the pipeline becomes a job | |
| 5 | Editor Agent: natural-language commands → ScenePlan patch → recompile | |

Phase 4 is a wrapper, not a rewrite: `runPipeline()` already takes a work
directory and returns paths, so a BullMQ worker calls it unchanged.
