# Claude Code skills for each idea

Skills for each idea in [echo-ideas.md](echo-ideas.md), in the same order (strongest first), plus [designated-drivers-review.md](designated-drivers-review.md), picked from the catalog descriptions of three marketplaces. None were installed or tested. Before relying on one, install it and check it actually helps.

**No marketplace has an Alexa skill.** None covers the Alexa Skills Kit, APL (Echo Show screens), Voice Monkey or Echo routines. Those are the riskiest parts of Alibi, Phase, Lag Bridge and Prelude, so work from Amazon's docs and do the hour-1 tests in ideas.md.

## Marketplaces

| Marketplace | Add it with |
|---|---|
| claude-plugins-official | `/plugin marketplace add anthropics/claude-plugins-official` |
| buildwithclaude | `/plugin marketplace add davepoon/buildwithclaude` |
| easier-life-skills | `/plugin marketplace add dan323/easier-life-skills` |

Install a plugin with `/plugin install <name>@<marketplace>`. Each plugin's marketplace:

- **claude-plugins-official:** aws-serverless, hyperframes, supabase, firebase, frontend-design, modern-web-guidance, playwright, vercel, context7
- **buildwithclaude:** runlater, claude-imagine, pixelbolt, popnow, wiro-ai, agents-media-content, commands-game-development

`claude-api` and `dataviz` are built into Claude Code and need no install.

## Useful for every idea

| Skill | Ideas | Why |
|---|---|---|
| claude-api | all | Every idea calls an LLM. It helps keep Echo replies under the ~8 s timeout (fast model, low `max_tokens`, JSON output) and helps with Subtext's per-utterance schema. |
| aws-serverless | Alibi, Phase, Lag Bridge, Prelude | Each Echo idea runs on an Alexa-hosted Lambda function with DynamoDB. This helps build, deploy and debug them. |
| hyperframes | all | ideas.md says to record a backup demo video. This makes video from HTML. |

## For each idea

### 1. Alibi
- **supabase**: the projector page watches the game live. The Lambda writes a snapshot after each turn and the page subscribes to it. Use **firebase** if the team prefers it.
- **claude-imagine** or **pixelbolt**: the portraits (3 suspects × 3 emotions) and the 12 s CCTV clip. Pixelbolt is pixel-art only.
- **frontend-design**: the projector page.
- **commands-game-development**: lower value.

### 2. Subtext (no Echo, runs in the browser)
The stack is a Vite app with MediaPipe Face/Pose Landmarker, Web Audio with Meyda and pitchy, Deepgram streaming speech-to-text, and a small Node or Vercel function that mints temporary keys and calls the LLM.
- **context7**: current documentation for the pinned versions of `@mediapipe/tasks-vision`, the Deepgram streaming API, Meyda and pitchy.
- **modern-web-guidance**: browser APIs (`getUserMedia`, AudioWorklet, sharing one MediaStream, WASM models hosted locally).
- **dataviz**: the three-lane timeline canvas, the sync meter and the "smile +0.9 s late" lag markers.
- **frontend-design**: the Mirror UI and the subtitle component.
- **vercel**: deploy the function that mints keys and calls the LLM, if the team picks Vercel over Express.
- **playwright**: test the fallback that feeds recorded clips through the pipeline (keys `1`–`4`) before the demo.

### 3. Phase
- **popnow** or **wiro-ai**: generate the motif audio for each Echo.
- **agents-media-content**: audio processing.
- **dataviz**: the latency chart.
- Nothing covers measuring latency between Echos by cross-correlation. Write that by hand.

### 4. Lag Bridge
- **runlater**: hold a message and call Voice Monkey when the other person is awake. This is the core feature.
- **frontend-design**: the web app on the teen's side.
- Not a fit: the **telegram** plugin connects a Claude Code session to Telegram and doesn't help you build a bot.

### 5. Prelude
- **frontend-design** and **dataviz**: the laptop dashboard and the app-switch heatmap.
- **runlater**: lower value.
- The Python agent on the laptop and the Markov model don't need a skill.

## Designated Drivers ([designated-drivers-review.md](designated-drivers-review.md))

A drunk-driving game where each player is one muscle. The stack is EMG boards on an Arduino Uno, read in Chrome with Web Serial, and MediaPipe Hands as the webcam fallback. The road is a pseudo-3D canvas, an Arduino Nano drives the servo steering wheel and gauges, and the laptop's text-to-speech plays through the Echo as a Bluetooth speaker. There's no LLM and no backend.

**No marketplace has a skill for the Arduino firmware, EMG signal processing, servos or FPGA/Verilog.** Those are the riskiest parts (the EMG go/no-go at hour 3), so build them from datasheets and library docs.

| Skill | Install | Use it for |
|---|---|---|
| context7 | `/plugin install context7@claude-plugins-official` | Current docs for `@mediapipe/tasks-vision` (Hand Landmarker), the Arduino `Servo` library, and the MyoWare 2.0 and AD8232 example code. This is the best help for the hardware side. |
| modern-web-guidance | `/plugin install modern-web-guidance@claude-plugins-official` | The Web Serial API (reading the Uno's 4×uint8 frames at 100 Hz and writing wheel angle and gauges to the Nano), `getUserMedia` for the webcam, `speechSynthesis` for the sat-nav voice, and the CSS blur and wobble. |
| dataviz | built into Claude Code | The sync meter (cross-correlation lag), the tension gauge, the breathalyser screen (SDLP → equivalent BAC) and the leaderboard. |
| frontend-design | `/plugin install frontend-design@claude-plugins-official` | The HUD, the calibration screen (rest, then clench, for each player), the end screen and the confetti win. |
| pixelbolt | `/plugin install pixelbolt@buildwithclaude` | Sprites in the OutRun style (car, traffic, police, roadside) and particle effects for the crash and confetti. |
| popnow or wiro-ai | `/plugin install popnow@buildwithclaude` | Sound effects: gearbox grind, sirens, crash. Use the browser's free text-to-speech for the sat-nav voice. |
| hyperframes | `/plugin install hyperframes@claude-plugins-official` | The backup demo video (charge everything at hour 27). |
| playwright | `/plugin install playwright@claude-plugins-official` | Test the game loop with keyboard input through the InputMux, so it works with no EMG or webcam attached. |

Not a fit for Designated Drivers: **commands-game-development** (built for Unity, and this game is a canvas page), **unity** and **unreal-engine** (ideas.md says to skip 3D engines), **cwc-makers** (only for the M5 Cardputer), and **claude-api** (no LLM in this idea).

## Checked and not recommended

| Skill | Why not |
|---|---|
| brainstorm, superpowers | The ideas are already scored and ranked. |
| docs, release, code-audit, commit-message | There's no code yet. |
| synthflow, bettercallgpt | Both are voice platforms that aren't Alexa. |
| watch-for-me, mira | They transcribe online videos for Claude to read, which isn't real-time speech-to-text for a browser app. |
| databases-on-aws | It was only for House Meeting, which was removed. |

I didn't search online or check Anthropic's separate `anthropics/skills` marketplace.
