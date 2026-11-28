# CamHack26 — "Out of Sync" × Amazon Echo: Ideas

## Summary

| Idea | Pitch | Theme | Feasibility | Demo | Total |
|---|---|---|---|---|---|
| **Alibi** | Multi-Echo murder mystery where the clocks disagree | 9 | 8 | 9 | **26** |
| **Phase** | Echo ensemble that turns latency into music | 10 | 5 | 9 | 24 |
| **Lag Bridge** | Grandma ↔ grandkid messaging across time zones & generations | 8 | 8 | 7 | 23 |
| **Body Clock** | Jet-lag / circadian resync coach | 9 | 8 | 6 | 23 |
| **Prelude** | Refined original: laptop intent syncs the physical room | 7 | 7 | 7 | 21 |
| **Tide** | Ambient time sense for time blindness (ADHD) | 7 | 8 | 5 | 20 |
| **House Meeting** | Neutral chore ledger for out-of-sync flatmates | 6 | 9 | 5 | 20 |

**Recommended top 3:** 1. Alibi · 2. Lag Bridge · 3. Phase (pivot to Prelude if two Echos aren't playing triggered audio by hour 12).

---

## Alexa platform realities (apply to every idea)

- **No custom code or models on the Echo, no raw mic audio.** Logic runs in the cloud (Alexa-hosted skill = Lambda + DynamoDB/S3) or on a laptop. Any audio analysis uses the laptop mic.
- **Custom skills are reactive with an ~8 s timeout.** Use a fast LLM + the Progressive Response API. `shouldEndSession:false` allows follow-ups without the wake word.
- **Free text is awkward.** `AMAZON.SearchQuery` needs a carrier phrase ("tell Sam {msg}").
- **Proactive speech:** the Proactive Events API only gives a chime/yellow ring and needs certification. Use **Voice Monkey** (HTTP → routine/announcement, ~1–3 s).
- **Trick:** a routine's Skills/Custom action ("open prelude") can launch your skill → dynamic speech + open session. Verify dev skills appear in routines in hour 1; fallback is a plain Voice Monkey announcement.
- **Skills can't control smart-home devices directly.** Fire a routine via Voice Monkey, or call the bulb vendor's API (LIFX/Govee/Kasa).
- **Multi-room music only works for supported services.** Custom audio across Echos jitters by hundreds of ms.
- **Echo sensors** (occupancy/ultrasound, temperature, sound detection) can trigger routines. Availability depends on model and region, so check on day 0.
- **APL (Echo Show)** for visuals. It can't be pushed unprompted.
- **Venue killers:** Echos can't join enterprise/captive-portal Wi-Fi (bring a travel router/hotspot). Skill locale must match device locale. All devices on one Amazon account. Hall noise breaks speech recognition, so have touch/laptop fallbacks.

> ⚠️ These claims haven't been verified against current Alexa docs. Test routine→dev-skill launch, Voice Monkey latency, and sensor availability first.

---

## 1. Prelude (refined original idea)

**Original:** A prediction model on an Amazon Echo that performs an action before the user has done so on their laptop.

**Pitch:** *"Your laptop knows what you're about to do. Your room doesn't. Prelude keeps the two in sync, and asks before it acts."*

**Theme fit:** Your digital life and physical environment are out of sync: joining standup in a dark room with music playing, deploying at 1 a.m. under bright white light. In the deeper framing, two devices each see half the picture. The laptop sees intent (apps, calendar, camera) and the Echo sees the room (occupancy, sound, voice). Prelude fuses them and acts on any mismatch.

**Why the Echo is essential:**
1. Actuator hub for the physical world (lights, music, DND, volume via routines).
2. A sensor the laptop lacks: occupancy/sound detection.
3. Hands-free consent channel at the moment of transition.

**Architecture:**
```
Laptop agent (Python)
  - frontmost app, camera/mic in use, ICS calendar
  - n-gram/Markov over app switches + hand-written priors
  - P(next = "join_meeting") > 0.7 → POST /predict
Backend (FastAPI or inside Alexa-hosted Lambda)
  - store pending suggestion (DynamoDB)
  - Voice Monkey → routine "Prelude Ask" → "open prelude"
Alexa skill
  - Launch: "Standup in 2 minutes. Set the room?" (session open)
  - Yes → routine "Meeting Mode" (bulb bright, music paused, DND)
  - No → lower that transition's weight
  - APL card: prediction, confidence, signals used
Echo sensor routine (optional): "room unoccupied" → mismatch flag
Laptop dashboard: event stream, transition heatmap, confidence
```

**Cold start:** hand-coded priors from minute one, plus live online learning (repeat a 3-step pattern twice and it predicts the third). The Laplace-smoothed Markov model is about 40 lines.

**Act-before-user policy:** suggest-then-act. Above 0.9 confidence and for low-stakes actions it acts with a veto ("say 'undo' to revert").

**Demo (~2.5 min):**
1. Hook: "Who's joined a call in a dark room with Spotify playing?"
2. Priors: work in VS Code with a calendar event in 2 min. The Echo speaks unprompted: "Set the room?" On "yes", the bulb goes bright and the music pauses.
3. Learning: a novel pattern twice → predicted the third time. A "no" visibly drops confidence.
4. Sync moment: the presenter walks away. The Echo says the room is empty while the laptop shows a live call, so the dashboard shows "OUT OF SYNC" → mic/camera muted, "You stepped away, I muted you."
5. Close: "Two devices, each seeing half your life. Prelude syncs them."

**Risks and mitigations:**
| Risk | Mitigation |
|---|---|
| Voice Monkey/routine latency on venue Wi-Fi | Travel router, manual-fire hotkey, backup video by hour 30 |
| Dev skill not selectable in routines | Custom action "open prelude", or announcement + "Alexa, tell prelude yes" |
| Occupancy/sound detection unavailable | Webcam presence check; pitch the Echo as actuator + consent channel |
| Wrong prediction on stage | Suggest-then-act, deterministic rehearsal, high threshold |
| Creepiness | Local processing only, send labels not window titles, "what I know" panel |
| Smart bulb pairing | Buy an Alexa-native bulb (Govee/Kasa) and test the night before |

**Scores:** Theme 7 · Feasibility 7 · Demo 7. Without the sensing framing it reads as "smart-home macro".

---

## 2. Alibi: multi-Echo murder mystery where the clocks don't agree

**Pitch:** Three Echos, three suspects, one murder. Each one gives you its own timeline, and somebody's clock is out of sync.

- **Theme fit:** Testimonies are out of sync. The twist is that one "liar" is innocent because their clock was 20 minutes slow. The real killer's alibi only holds if you assume everyone's clock was synced.
- **Why the Echo:** physical, spatial characters. You walk to the "kitchen" Echo and interrogate the cook out loud. Each one has its own Polly voice (SSML `<voice>`) and an APL portrait.
- **Build:** one Alexa-hosted skill. A setup intent maps `deviceId` → character (DynamoDB). The backend LLM holds a hidden ground-truth timeline JSON plus a persona and version of events for each suspect ("never contradict your ledger"). Questions use carrier phrases ("where were you {q}"). Progressive Response plays in-character filler. A projector "evidence board" plots each suspect's claims on skewed clock axes. "Tell alibi I accuse the gardener" triggers the reveal via Voice Monkey on all Echos. Needs 2–3 Echos (Dots are cheap, and the dev console simulator can be a backup).
- **Wow:** judges play it, and the evidence board snapping the skewed clock into alignment is the memorable moment.
- **Team split:** skill/Alexa plumbing · LLM/story/timeline consistency · evidence board/staging. Lock the story in the first 4 hours.
- **Scores:** Theme 9 · Feasibility 8 · Demo 9

---

## 3. Phase: an Echo ensemble that turns latency into music

**Pitch:** Every Echo is out of sync with every other one, so we composed for that. A live Steve Reich-style phasing piece played by Echos, plus a latency lab that measures the drift.

- **Theme fit:** turns a platform limitation into the medium.
- **Why the Echo:** the Echos are the instruments, and their cloud jitter is the subject.
- **Build:**
  - *Latency lab:* trigger each Echo (Voice Monkey → routine) to play a chirp. The laptop mic records it, and cross-correlation gives per-device latency. Show a live histogram.
  - *The piece:* pre-render a 3–5 min MP3 per Echo with the same motif at slightly different tempos (120 vs 120.5 BPM). The drift is deterministic, and jitter only affects the start offset.
  - *Stretch "resync":* restart with AudioPlayer `offsetInMilliseconds` compensated by measured latency (realistically ~100–300 ms).
  - *Risks:* HTTPS audio hosting, hall noise, AudioPlayer plumbing.
- **Wow:** very high for creativity judges, weaker on impact. Pitch it as art plus a multi-device audio measurement tool.
- **Checkpoint:** if two Echos aren't playing triggered audio by hour 12, pivot to Prelude (same pipeline).
- **Scores:** Theme 10 · Feasibility 5 · Demo 9

---

## 4. Lag Bridge: messages across time zones and generations

**Pitch:** Grandma talks to her Echo and her grandson texts in slang. Lag Bridge translates between them and delivers each message when the other person is actually awake.

- **Theme fit:** out of sync by time zone and by generation.
- **Why the Echo:** voice in the kitchen is the only interface many elderly users will adopt. The young side uses a web app or Telegram bot.
- **Build:** teen → LLM rewrite into warm plain language (slang decoded) → held until Grandma's waking window → Voice Monkey announcement (optionally gated on occupancy). Grandma replies with "Alexa, tell family post: tell Sam I loved the photos" (SearchQuery) → LLM → teen register. APL renders photos on a Show. **Limit:** no raw audio, so it's TTS of recognised text, not her real voice.
- **Wow:** two-sided live demo (phone and Echo) plus a "time-travel slider" showing a message held until 08:00 Lagos time. Strong emotional hook.
- **Scores:** Theme 8 · Feasibility 8 · Demo 7

---

## 5. Body Clock: jet-lag / circadian resync coach

**Pitch:** Your body thinks it's 3 a.m. and the wall says 11 a.m. Body Clock drags the two back into sync with timed light, sound and voice cues.

- **Theme fit:** a desynced circadian rhythm is the literal definition of jet lag. It also covers shift work and "social jet lag".
- **Why the Echo:** the interventions happen in the bedroom when screens should be off. The Echo plus a bulb controls the light, and an Echo Show is a bedside dual-clock display.
- **Build:** a plan generator using standard heuristics. The core-body-temperature minimum is ~2–3 h before habitual wake. Light after it advances the clock and light before it delays it. Shift ~1 h/day east and 1.5 h/day west ("wellness guide, not medical advice"). Cues come from scheduled Voice Monkey announcements or the Reminders API, plus routines for bulb colour temperature. "Alexa, ask body clock what should I do now." The APL dual-ring clock converges day by day.
- **Wow:** medium. Needs a "fast-forward 3 days" simulation.
- **Scores:** Theme 9 · Feasibility 8 · Demo 6

---

## 6. Tide: an ambient time sense for time blindness

**Pitch:** When you're out of sync with time itself, another screen notification won't save you, but the room can. Tide makes time audible.

- **Theme fit:** with time blindness (ADHD, hyperfocus) your internal clock is out of sync with real time.
- **Why the Echo:** hyperfocused people ignore on-screen notifications, but ambient room sound gets through. A tone every 15 min rises in pitch and texture as the next commitment approaches, with spoken anchors at key moments. "Alexa, tell tide I'm switching to the essay" logs task switches.
- **Build:** calendar ICS → scheduler → Voice Monkey → routine → skill → SSML `<audio>` chosen by time pressure. Shares ~70% of its plumbing with Prelude.
- **Wow:** low-medium on stage. Compress time to show it, and lean on the impact story.
- **Scores:** Theme 7 · Feasibility 8 · Demo 5

---

## 7. House Meeting: the neutral arbiter for out-of-sync flatmates

**Pitch:** Everyone in a shared house thinks they do the most dishes. The kitchen Echo keeps the only honest ledger and settles it.

- **Theme fit:** moderate. Flatmates' perceived and actual fairness are out of sync, and so are their schedules.
- **Why the Echo:** a shared, hands-full kitchen interface. "Alexa, tell house I took the bins out" costs nothing at the moment of the chore. Identify people by name in the utterance, because voice profiles aren't reliably exposed to skills.
- **Build:** a CRUD skill + DynamoDB + an LLM "mediator" summarising the perception gap ("Alex thinks 60%, the ledger says 31%") + an APL leaderboard.
- **Wow:** relatable and funny, but risks reading as "chore app".
- **Scores:** Theme 6 · Feasibility 9 · Demo 5

---

## Day-0 checklist (any idea)

1. Bring a travel router or hotspot. Put all Echos on one Amazon account and match the skill locale to the devices.
2. In hour 1, prove the loop: HTTP → Voice Monkey → routine → dev skill speaks dynamic text → "yes" without the wake word.
3. Check sensor availability (occupancy, sound detection) on your exact Echo models and region.
4. Use a fast LLM with Progressive Response, and test the 8 s budget on venue Wi-Fi.
5. Record a backup demo video by hour 30, and keep a laptop manual trigger for every voice step.
