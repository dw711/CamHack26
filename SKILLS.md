# Claude Code skills for each idea

Skills for each idea in [ideas.md](ideas.md), picked from the catalog descriptions of three marketplaces. None were installed or tested. Before relying on one, install it and check it actually helps.

**No marketplace has an Alexa skill.** None covers the Alexa Skills Kit, APL (Echo Show screens), Voice Monkey or Echo routines. Those are the riskiest parts, so work from Amazon's docs and do the hour-1 tests in ideas.md.

## Marketplaces

| Marketplace | Add it with |
|---|---|
| claude-plugins-official | `/plugin marketplace add anthropics/claude-plugins-official` |
| buildwithclaude | `/plugin marketplace add davepoon/buildwithclaude` |
| easier-life-skills | `/plugin marketplace add dan323/easier-life-skills` |

Install a plugin with `/plugin install <name>@<marketplace>`. Each plugin's marketplace:

- **claude-plugins-official:** aws-serverless, hyperframes, supabase, firebase, frontend-design, databases-on-aws, modern-web-guidance, playwright
- **buildwithclaude:** runlater, claude-imagine, pixelbolt, popnow, wiro-ai, agents-media-content, commands-game-development

## Useful for every Echo idea (1–7)

| Skill | Install | Why |
|---|---|---|
| aws-serverless | `/plugin install aws-serverless@claude-plugins-official` | Every Echo idea runs on a Lambda function with DynamoDB. This helps build, deploy and debug them. |
| claude-api | built into Claude Code, no install | Helps keep LLM replies under the Echo's ~8 s timeout: a fast model, low `max_tokens`, JSON output. |
| hyperframes | `/plugin install hyperframes@claude-plugins-official` | The plan says to record a backup demo video by hour 30. This makes video from HTML. |

## For each idea

### 1. Alibi
- **supabase**: the projector page watches the game live. The Lambda writes a snapshot after each turn and the page subscribes to it. Use **firebase** if the team prefers it.
- **claude-imagine** or **pixelbolt**: the portraits (3 suspects × 3 emotions) and the 12 s CCTV clip. Pixelbolt is pixel-art only.
- **frontend-design**: the projector page.
- **commands-game-development** (buildwithclaude): lower value.

### 2. Phase
- **popnow** or **wiro-ai**: generate the motif audio for each Echo.
- **agents-media-content** (buildwithclaude): audio processing.
- **dataviz**, built into Claude Code: the latency chart.
- Nothing covers measuring latency between Echos by cross-correlation. Write that by hand.

### 3. Lag Bridge
- **runlater**: hold a message and call Voice Monkey when the other person is awake. This is the core feature.
- **frontend-design**: the web app on the teen's side.
- Not a fit: the **telegram** plugin connects a Claude Code session to Telegram and doesn't help you build a bot.

### 4. Body Clock
- **runlater**: send the daily light, sound and voice cues at the right times.
- **dataviz**: the two clocks converging in the "fast-forward 3 days" demo.

### 5. Prelude
- **frontend-design** and **dataviz**: the laptop dashboard and the app-switch heatmap.
- **runlater**: lower value.
- The Python agent on the laptop and the Markov model don't need a skill.

### 6. Tide
- **runlater**: the cue every 15 minutes.
- **popnow** or **wiro-ai**: generate the rising tones.

### 7. House Meeting
- **databases-on-aws**: the DynamoDB chore ledger.
- **frontend-design**: the leaderboard.

### 8. Subtext (no Echo, runs in the browser)
- **claude-api**: the LLM that turns each utterance's features into a "likely heard as" line.
- **frontend-design**: the Mirror UI.
- **dataviz**: the three lanes, the sync meter and the timing chart.
- **modern-web-guidance**: browser APIs (Web Speech, Web Audio, `getUserMedia`, running MediaPipe).
- **playwright**: test the fallback that replays recorded clips.

## Checked and not recommended

| Skill | Why not |
|---|---|
| brainstorm, superpowers | The ideas are already scored and ranked. |
| docs, release, code-audit, commit-message | There's no code yet. |
| synthflow, bettercallgpt | Both are voice platforms that aren't Alexa. |
| telegram | It bridges a Claude session to Telegram and doesn't help you build a bot. |

I didn't search online or check Anthropic's separate `anthropics/skills` marketplace.
