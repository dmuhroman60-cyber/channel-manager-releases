# AI video platform — MVP

Turns a plain-text narration script into a rendered MP4 with burned-in subtitles:

```
script → LLM scene plan → narration (TTS) → stock footage → timeline JSON → Remotion → MP4
```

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
`--duration <seconds>`, `--dry-run`, `--no-subtitles`.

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
packages/renderer    Remotion composition + render driver
packages/pipeline    stage orchestration
apps/cli             command-line entry point
```
