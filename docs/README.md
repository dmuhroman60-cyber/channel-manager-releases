# AI video platform — MVP

Turns a plain-text narration script into a rendered MP4:

```
script → LLM scene plan → narration (TTS) → visuals → timeline JSON → Remotion → MP4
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
`--duration <seconds>`, `--dry-run`.

Each run writes `out/jobs/<timestamp>/` containing `scene-plan.json`,
`timeline.json` and the generated `public/` assets.

## What runs without API keys

| Stage | No key | With key |
|---|---|---|
| Scene planning | `HeuristicDirectorAgent` — groups sentences, derives queries from keywords | `LlmDirectorAgent` via OpenAI |
| Narration | `SilentTtsProvider` — silence of the correct length, so pacing is real but there is no voice | ElevenLabs |
| Visuals | sample gradients in `assets/library` + generated text cards | phase 2: Pexels |

To enable the real ones:

```bash
cp .env.example .env      # then fill in OPENAI_API_KEY / ELEVENLABS_API_KEY
```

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

## Typecheck

```bash
npm run typecheck
```

## Sandboxes and CI

If Remotion cannot download Chrome (restricted network egress), point it at an
existing binary:

```bash
REMOTION_BROWSER_EXECUTABLE=/path/to/chrome npm run generate -- --script examples/script.txt
```

## Layout

```
packages/core        schemas (ScenePlan, Timeline) + ports. No I/O.
packages/providers   adapters: OpenAI, ElevenLabs, local library, local storage
packages/agents      Director, Voice, Visual
packages/timeline    compileTimeline(): plan + assets -> Timeline
packages/renderer    Remotion composition + render driver
packages/pipeline    stage orchestration
apps/cli             command-line entry point
```
