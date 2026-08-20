# AI video platform — MVP

Turns a plain-text narration script into an edited MP4 - stock footage, motion
graphics, camera moves and burned-in subtitles:

```
script → LLM scene plan → narration (TTS) → stock footage → timeline JSON → Remotion → MP4
```

A scene is not one shot. The Director breaks each scene into segments, and adds a
motion graphic only where the narration contains something a graphic can show.

Read [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the design. This page is how to run it.

## Requirements

Node 20+. Nothing else — Remotion brings its own renderer, and no API keys are
required to produce a video.

```bash
npm install
```

## Run it

```bash
# full run: plan, narrate, resolve visuals, compile, render
npm run generate -- --script examples/script.txt --out out/demo.mp4

# everything except the render (fast, no browser needed) - inspect the JSON
npm run generate -- --script examples/script.txt --dry-run

# inline script
npm run generate -- --text "Your narration here." --out out/test.mp4
```

Options: `--script <path>`, `--text <string>`, `--out <path>`, `--title <string>`,
`--duration <seconds>`, `--style <name>`, `--dry-run`, `--no-subtitles`.

Each run writes `out/jobs/<timestamp>/` containing `scene-plan.json`,
`timeline.json` and the generated `public/` assets.

## What runs without API keys

| Stage | No key | With key |
|---|---|---|
| Scene planning | `HeuristicDirectorAgent` — groups sentences, derives queries from keywords | `LlmDirectorAgent` via OpenAI |
| Narration | `SilentTtsProvider` — silence of the correct length, so pacing is real but there is no voice | ElevenLabs, with word-level timings |
| Visuals | sample gradients in `assets/library` + generated text cards | Pexels stock video |
| Subtitles | cues from the measured clip length | cues on real spoken word timings |

To enable the real ones:

```bash
cp .env.example .env
# then fill in OPENAI_API_KEY / ELEVENLABS_API_KEY / PEXELS_API_KEY
```

## Stock footage

With `PEXELS_API_KEY` set, every `stock_video` scene is searched on Pexels, and
the chosen clip is **downloaded into the job directory** — a render never depends
on a third party staying up. The provider chain is:

```
pexels-video  →  local-library  →  generated-card
```

Each step only handles what it can: Pexels serves `stock_video`, the bundled
library serves anything it has a filename match for, and generated cards
guarantee that every scene resolves. A missing key, a rate limit or a query with
no good result simply falls through to the next provider. A *rejected* key
throws, because that is a misconfiguration you want to see.

Attribution is stored on every clip in `timeline.json` as
`scenes[].visual.credit`. Pexels asks that you credit the photographer if you
publish the video — the data is there, but nothing renders it on screen yet.

## Using the real LLM Director

With `OPENAI_API_KEY` set, the Director Agent becomes the LLM and writes the
scene plan - scenes, segments, camera moves, graphics and search queries. Without
it, the offline heuristic Director applies the same rules deterministically.

```bash
cp .env.example .env          # then fill in OPENAI_API_KEY
npm run generate -- --script examples/script.txt --dry-run
```

The log names which Director ran: `planning scenes with director:llm` or
`director:heuristic`. Inspect `out/jobs/<timestamp>/scene-plan.json` to see the
editorial decisions before spending a render on them.

**The plan's narration is what gets spoken.** The Director is instructed to
reproduce the script word for word, and the plan is checked against the script
afterwards; if it paraphrases, the run warns with the coverage percentage rather
than silently changing what the video says.

Note on `.env` precedence: a variable already exported in your shell wins over
the file, but an *empty* one does not - so a stale `export OPENAI_API_KEY=` will
not silently mask your key.

## Editorial style

Seven styles ship: `documentary`, `cinematic`, `energetic`, `educational`,
`historical`, `news`, `minimal`. The project default is **historical** - a warm
archival palette, a serif display face, slow camera and visible grain.

A style sets palette, typography, `motionScale`, grain, vignette, default
transition and `maxShotSec`. That last one is the anti-slideshow rule: no shot
runs longer than the style allows, so the frame changes every few seconds by
construction.

```bash
npm run generate -- --script examples/script.txt --style cinematic
```

## Motion graphics, and when they appear

A graphic appears only when the sentence contains something a graphic can *show*.
At most one per scene, never the same type twice running, and never as the opening
frame of a scene.

| Narration contains | Component |
|---|---|
| a percentage or proportion | `ProgressBar` |
| a number with a unit ("four hundred acres") | `StatCard` |
| two figures compared ("from forty to four hundred") | `Comparison` (split screen) |
| a named person | `LowerThird` |
| a named place | `LocationCard` |
| a year opening a sentence | `SectionCard` |
| the opening of the video | `TitleCard` |
| a line carrying the argument | `KineticText` |
| a sequence of dated events | `TimelineGraphic` |
| something to point at | `Callout` |

Spelled-out numbers count: "four hundred acres" and "a third of the harvest" are
parsed, not just digits.

## Subtitles

Subtitles are on by default and burned into the video. Cues are built from the
**measured narration audio**, never from the LLM's duration guess, and they are
cut at ~42 characters, at sentence ends, and at a 5-second ceiling.

Styling is data, not code: it lives at `timeline.subtitles.style`, so it can be
changed without touching a component.

```ts
compileTimeline({
  plan, narration, visuals,
  options: {
    subtitles: {
      style: { position: 'center', uppercase: true, fontSizePercent: 6 },
      maxCharsPerCue: 30,
    },
  },
});
```

Sizes are percentages of composition height, so a style holds at any resolution.
Use `--no-subtitles` to turn the track off for one run.

## Remotion Studio

Preview and scrub compositions interactively:

```bash
npm run studio
```

It opens with a placeholder timeline. To preview a real one, edit
`packages/renderer/src/sample-timeline.ts` to import a generated `timeline.json`,
or pass props through the Studio's props editor.

## Sample assets

`assets/library/` holds six gradient PNGs whose file names act as the search
index (`vintage-tractor-engine-machine.png` and so on). Drop your own `.mp4`,
`.png` or `.jpg` files in there with descriptive names and they become matchable.
Regenerate the gradients with:

```bash
npm run assets:samples
```

## Remotion agent skills

The renderer follows the official Remotion agent skills. They are pinned in
`skills-lock.json` but not committed; restore them with:

```bash
npx skills add remotion-dev/skills
```

The guidance they encode and the three packages deliberately *not* adopted
(`@remotion/transitions`, `@remotion/effects`, `@remotion/google-fonts`) are
explained in `ARCHITECTURE.md`.

## Typecheck and tests

```bash
npm run typecheck
npm test
```

Tests use Node's built-in runner and mocked Pexels responses, so they need no API
key and no network. `packages/pipeline/src/run-pipeline.test.ts` runs the whole
pipeline (minus the render) against a local fake Pexels server.

## Sandboxes and CI

If Remotion cannot download Chrome (restricted network egress), point it at an
existing binary:

```bash
REMOTION_BROWSER_EXECUTABLE=/path/to/chrome npm run generate -- --script examples/script.txt
```

## Layout

```
packages/core        schemas (ScenePlan, Timeline) + ports. No I/O.
packages/providers   adapters: OpenAI, ElevenLabs, Pexels, local library, local storage
packages/agents      Director, Voice, Visual
packages/timeline    compileTimeline(): plan + assets -> Timeline, subtitle cues
packages/renderer    Remotion component library + render driver
packages/pipeline    stage orchestration
apps/cli             command-line entry point
```
