# CamHack26 — "Out of Sync" × Amazon Echo: Ideas

## Summary

| Idea | Pitch | Theme | Feasibility | Demo | Total |
|---|---|---|---|---|---|
| **Alibi** | Murder mystery across three Echos (with an Echo Show screen): every suspect tells the truth, but their clocks don't agree | 9 | 8 | 9 | **26** |
| **Phase** | Echo ensemble that turns latency into music | 10 | 5 | 9 | 24 |
| **Lag Bridge** | Grandma ↔ grandkid messaging across time zones & generations | 8 | 8 | 7 | 23 |
| **Body Clock** | Jet-lag / circadian resync coach | 9 | 8 | 6 | 23 |
| **Prelude** | Refined original: laptop intent syncs the physical room | 7 | 7 | 7 | 21 |
| **Tide** | Ambient time sense for time blindness (ADHD) | 7 | 8 | 5 | 20 |
| **House Meeting** | Neutral chore ledger for out-of-sync flatmates | 6 | 9 | 5 | 20 |
| **Subtext** | Your words say yes, your face says no: see when your words, face and voice are out of sync, and how you'll be heard (no Echo) | 8 | 7 | 9 | 24 |

**Recommended top 3:** 1. Alibi (or Subtext if the Echo is optional) · 2. Lag Bridge · 3. Phase (pivot to Prelude if two Echos aren't playing triggered audio by hour 12).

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

## 2. Alibi (expanded)

### 2.1 Pitch

**Winner:** *Alibi is a murder mystery played across three Echos. Every suspect tells the truth, but their clocks don't agree.*

Alternates:
- *Three suspects, three clocks, one killer: you only catch him once the timelines are in sync.*
- *The killer's alibi is solid, as long as you assume everyone's clock was right.*

---

### 2.2 Core twist (the case "The 9:40 Tea")

The real times below are the hidden ground truth. Each suspect reports times by their own clock.

| True time | Event | Who reports it | Their clock offset |
|---|---|---|---|
| 21:30 | Victim last seen in the study | Butler | +5 min (red herring, small error) |
| 21:45 | **Murder in study** | (nobody) | n/a |
| 21:50 | Cook in hallway outside study fetching cream | Cook says "9:30". CCTV shows 21:50 | **Cook −20 min** |
| 22:00 | Gardener walks into kitchen and has tea with the cook | Gardener: "I was with the cook at 9:40, ask her." Cook: "Yes, 9:40 by my kitchen clock." | Gardener 0 (he knows the clock is slow and uses it) |

- **Naive reading (all clocks synced):** the cook "lies" because she says 9:30 and CCTV says 9:50, and she was near the study. The gardener has an alibi at 9:40.
- **Synced reading (cook −20):** the cook's story matches CCTV exactly. The gardener actually arrived at 22:00, so he has **no alibi for 21:45**.
- **The screen exposes the offset.** The cook's kitchen wall clock on the Show ticks live, 20 minutes behind the detective's watch strip above it. Her line, if asked, is "that old clock's always been lazy."

---

### 2.3 Hardware topology and graceful degradation

**Primary design: 1 Echo Show + 2 screenless Echos.** This is the hardware a team most likely has, and the design is built around it.

| Device | Role | Screen? |
|---|---|---|
| Echo Show | **The Kitchen (Cook)** plus the **Case Table** (evidence, Sync Board, Accuse) | APL, essential |
| Dot / Echo #2 | The Study (Butler) | audio only |
| Dot / Echo #3 | The Greenhouse (Gardener, the killer) | audio only |
| Projector (laptop) | Audience mirror of the Case Table | web page |

The Show goes to the cook on purpose. Her clock is the crux of the case, so the device with the screen is the one whose skew you have to see.

**Upgrade: 3 Shows.** Each suspect's Show renders its own room, its own portrait and its **own live, skewed clock**. The Case Table moves to whichever device is tagged `desk`, or to the projector. It uses the same APL documents with a `role` parameter.

**Detecting capability on every request:**
```js
const apl = handlerInput.requestEnvelope.context.System.device.supportedInterfaces['Alexa.Presentation.APL'];
const hasScreen = !!apl;                 // Dots: undefined
const maxVer = apl?.runtime?.maxVersion; // gate Video/AVG features if old
const vp = handlerInput.requestEnvelope.context.Viewport; // size/shape/touch
```
- **No APL:** the device gets speech only. Asking it "show me the evidence" gets the reply "The case table is in the kitchen." Clock clues come by voice: "My pocket watch said 9:25."
- **APL but no touch (Fire TV):** use voice equivalents such as "nudge the cook's clock back five minutes" and "lock it".
- **Zero Shows (disaster fallback):** the projector becomes the interactive board, driven by mouse. You lose the Echo-screen story, but the game still works.

---

### 2.4 Screen features (each one is load-bearing)

| Feature | Why it is essential | APL mechanism |
|---|---|---|
| **Live skewed clock** (cook's wall clock under the detective's true watch) | It is the only direct visual evidence of the offset. Ticking second hands make the 20-minute gap obvious. | AVG `VectorGraphic`. Hand rotation is bound to `Time.minutes(localTime + offsetMs)`. It runs on the device and needs no server pushes. |
| **CCTV clip with overlay timestamp** | It is the anchor of true time. The overlay is an APL `Text` over the `Video`, not burned into the footage, so the board can re-label it. | `Video` (mp4 from Alexa-hosted S3, presigned URL) plus a `Text` overlay bound to `${clipStart + elapsed}`. |
| **Touch-to-examine evidence** (CCTV, muddy boots, tea cups, receipt with a printed time) | Some clues exist **only** on screen. Example: the till receipt prints 21:58 for the gardener's seed purchase in town, which contradicts nothing until clocks are synced. | `TouchWrapper` `onPress` sends `SendEvent ["examine", id]`, which arrives as a UserEvent. The response adds a card and speaks a line. |
| **Sync Board** (one lane per suspect, claim cards on a time axis, −5/+5 buttons per lane, "Lock" button) | This is the puzzle itself. When the cook's lane hits −20, her hallway card **snaps onto the CCTV card** and turns green, and the gardener's "tea at 9:40" card slides **past** the red murder line. | Local `SetValue` on a bound `offsetMin` gives instant feedback with no network. `SendEvent ["lockOffset", suspect, offsetMin]` persists the value. |
| **Portrait reactions** | Feedback that you are onto something. The cook's portrait goes from calm to flustered, then relieved once she is synced. | `Image` source bound to `${portraitState}`, changed via `ExecuteCommands` with `SetValue` and `AnimateItem` (a small shake). |
| **Accuse screen** | You choose a suspect and the clock that was wrong. Both are needed for a perfect score. | Pager or two `TouchWrapper` rows, then `SendEvent ["accuse", who, clockOwner]`. |
| **Reveal: all clocks sync** | The theme payoff. Every clock hand sweeps to true time together. | A blend bound to `utcTime` against a server-provided `syncAtUtc`. Each Show animates at the same wall-clock instant, even if it rendered seconds apart (section 2.7). |

Stretch features: APLA audio mixing (kitchen rain and clock ticks under the cook's voice), and `AlexaSlider` from alexa-layouts instead of the ±5 buttons.

---

### 2.5 Gameplay loop (what each device says and shows)

| Step | Show (Kitchen / Case Table) | Dot: Butler (Study) | Dot: Gardener (Greenhouse) | Projector |
|---|---|---|---|---|
| **0. Setup** (done before the demo) | "Alexa, open Alibi, I am the kitchen." The device is mapped to `cook` and `desk`. | "...I am the study." Mapped to `butler`. | "...greenhouse." Mapped to `gardener`. | Lobby showing three rooms online |
| **1. Start** | Case file intro (narrator voice). Screen shows the victim, a map of the 3 rooms, the detective's true watch and the cook's ticking clock. | (silent) | (silent) | Case title, empty timeline |
| **2. Interrogate** (walk to each device) | "Where were you at nine thirty?" Cook (Polly voice) says "Fetching cream, 9:30 sharp." Her claim card appears on the Sync Board. | Butler (Brian voice): "Last saw him at half nine by my watch." | Gardener: "Having tea with the cook at 9:40. Ask her, check her clock." | Claim cards appear in each lane in real time |
| **3. Examine** | Tap CCTV and the clip plays. The overlay shows "21:50 HALLWAY" with the cook visible. Her portrait turns flustered, a red contradiction badge appears, and the device says "Her story doesn't match the camera." | n/a | n/a | Red contradiction line, cook vs CCTV |
| **4. Sync** | The player compares the two clocks and nudges the cook's lane to −20. The hallway card snaps onto CCTV (green) and the "tea 9:40" card slides past the murder line (red: alibi broken). Player taps **Lock**. | Optional: re-ask the butler. His +5 is noise and doesn't matter. | Confronted ("the cook's clock is slow"), the gardener gets evasive. The LLM state turns `cornered`. | Lanes shift, alibi card turns red |
| **5. Accuse** | Voice ("I accuse the gardener, the cook's clock was twenty minutes slow") or touch on the Accuse screen | n/a | n/a | "ACCUSATION" banner |
| **6. Reveal** | Renders immediately (this device made the request). All clock hands sweep to true time and the timeline replays in sync. Score card. | Voice Monkey announcement: "The butler sighs. It was never me." | Voice Monkey announcement, or a routine relaunches the skill: gardener's confession in his own Polly voice | Synced timeline replay |

---

### 2.6 Architecture

```
Echo Show ─────┐                       ┌─> DynamoDB (Alexa-hosted): game, devices, claims
Dot (butler) ──┼─> Alexa-hosted Lambda ┼─> LLM API (persona answer, JSON out)
Dot (gardener) ┘     (one skill)       ├─> Supabase/Firebase row (mirror for projector)
                                       └─> Voice Monkey API (reveal on non-requesting Echos)
Projector web page <── realtime subscribe ── Supabase
```
- **Alexa-hosted Lambda has no public HTTP endpoint,** so the projector can't poll it. The Lambda writes the game snapshot to Supabase or Firebase over HTTPS after each turn, and the projector subscribes. One 30-line write call, one static page.
- **Progressive Response is sent on every interrogation.** The suspect says a filler line in their own voice ("Hmm, let me think..."). The LLM call is capped at about 5 s with a small model, `max_tokens` around 120 and JSON mode.
- **Fallback for the 8 s timeout:** a cached answer table for about 15 likely question types per suspect, keyed by `{suspect, topic, timeBucket}`. The demo questions are always served from cache.

#### Data model
```json
{
  "caseId": "tea-940",
  "murder": { "trueTime": "21:45", "location": "study", "killer": "gardener" },
  "facts": [
    { "id": "f_cctv_hall", "trueTime": "21:50", "who": "cook", "loc": "hallway", "source": "cctv", "evidenceId": "e_cctv" },
    { "id": "f_receipt", "trueTime": "21:58", "who": "gardener", "loc": "village", "source": "receipt", "evidenceId": "e_receipt" }
  ],
  "suspects": {
    "cook":     { "voice": "Joanna", "clockOffsetMin": -20, "clockName": "kitchen wall clock",
                  "persona": "warm, flustered, honest",
                  "claims": [ { "id": "c_cook_cream", "clockTime": "21:30", "loc": "hallway", "topic": "cream" },
                              { "id": "c_cook_tea",   "clockTime": "21:40", "loc": "kitchen", "with": "gardener", "topic": "tea" } ] },
    "gardener": { "voice": "Matthew", "clockOffsetMin": 0, "isKiller": true,
                  "persona": "charming, deflects to the cook's clock",
                  "claims": [ { "id": "c_gar_tea", "clockTime": "21:40", "loc": "kitchen", "with": "cook", "topic": "alibi" } ] },
    "butler":   { "voice": "Brian", "clockOffsetMin": 5, "claims": [ { "id": "c_but_last", "clockTime": "21:35", "loc": "study", "topic": "victim" } ] }
  }
}
```
Dynamo items:
- `GAME#id` holds `{ phase, revealedClaims[], examined[], playerOffsets{cook:-20,...}, accusation, syncAtUtc }`
- `DEVICE#deviceId` holds `{ gameId, role, hasScreen, aplToken }`

#### LLM contract (the LLM never decides truth)
- **Input:** persona, the suspect's own `claims[]` (by their clock), the question, and evidence the player has confronted them with.
- **Output:** `{ "speech": "...", "claimIdsUsed": ["c_cook_cream"], "emotion": "calm|nervous|cornered" }`.
- The system prompt forbids inventing times outside `claims[]`.
- `claimIdsUsed` decides what appears on the board. The LLM's prose only adds flavor.

#### Contradiction detection (deterministic, roughly 20 lines)
```
assumedTrue(claim) = claim.clockTime - playerOffsets[claim.suspect]   // player's belief
actualTrue(claim)  = claim.clockTime - suspects[s].clockOffsetMin      // ground truth
contradiction(claim, fact) = same person (or "with") && |assumedTrue - fact.trueTime| <= 10min && loc differs
alibiBroken(claim) = claim.with && assumedTrue(claim) > murder.trueTime
```
- The board colors use `assumedTrue`, so the player watches contradictions appear and disappear as they slide offsets.
- Scoring uses `actualTrue`. A perfect score needs the right killer **and** the cook's clock locked at −20, with ±5 tolerance.

---

### 2.7 APL specifics

**Documents (3 total, kept small):**
1. `room.json`: portrait, room background, the clock pair, and "Case Table" / "Accuse" buttons. Used for every suspect role on a Show.
2. `table.json`: a Pager with 3 pages. Page 1 is Evidence (a `Sequence` of `TouchWrapper` cards). Page 2 is the Sync Board. Page 3 is Accuse.
3. `reveal.json`: all clocks, the synced timeline replay and the score.

Build with `alexa-layouts` (`AlexaHeader`, `AlexaButton`) and `@viewportProfiles` for responsive layout. Author everything in the console's **APL authoring tool** using sample datasources, and keep it in git as JSON.

**Live skewed clock (no server ticks):**
```json
"graphics": { "clock": { "type": "AVG", "version": "1.2", "width": 200, "height": 200,
  "parameters": ["minDeg", "hourDeg", "secDeg"],
  "items": [
    { "type": "path", "pathData": "M100,4 a96,96 0 1,0 0.1,0", "stroke": "#ddd", "strokeWidth": 4 },
    { "type": "group", "rotation": "${hourDeg}", "pivotX": 100, "pivotY": 100,
      "items": [{ "type": "path", "pathData": "M100,100 L100,50", "stroke": "#fff", "strokeWidth": 7 }] },
    { "type": "group", "rotation": "${minDeg}", "pivotX": 100, "pivotY": 100,
      "items": [{ "type": "path", "pathData": "M100,100 L100,22", "stroke": "#fff", "strokeWidth": 4 }] },
    { "type": "group", "rotation": "${secDeg}", "pivotX": 100, "pivotY": 100,
      "items": [{ "type": "path", "pathData": "M100,110 L100,18", "stroke": "#e33", "strokeWidth": 2 }] } ] } }
...
{ "type": "VectorGraphic", "id": "cookClock", "source": "clock",
  "bind": [{ "name": "t", "value": "${localTime + payload.room.offsetMs}" }],
  "hourDeg": "${(Time.hours(t) % 12) * 30 + Time.minutes(t) * 0.5}",
  "minDeg":  "${Time.minutes(t) * 6 + Time.seconds(t) * 0.1}",
  "secDeg":  "${Time.seconds(t) * 6}" }
```
The detective's true watch is the same component with `offsetMs: 0`. **You must check in hour 1 that `localTime` bindings re-evaluate every second on real hardware.** If they don't, the fallback is `AnimateItem` rotating the second hand 360° over 60 s with a high `repeatCount`, with the server setting the initial angles.

**Touch flow (from the device to the skill):**
- **Examine:** `TouchWrapper.onPress` runs `[{type:"SendEvent", arguments:["examine","e_cctv"]}]`.
  1. The Lambda receives `Alexa.Presentation.APL.UserEvent` and reads `request.arguments`.
  2. It updates Dynamo and returns speech plus an `ExecuteCommands` directive (same `token` as the rendered doc).
  3. The commands are `SetValue` (`componentId:"cctv", property:"playing", value:true`), `ControlMedia play`, `SetValue` on the portrait state and `AnimateItem` (shake).
- **Sync lane:** the −5/+5 buttons run **only** local `SetValue` on the lane's bound `offsetMin`. Card `translateX` is bound to `(claimMin - offsetMin - axisStart) * pxPerMin` and the color to the contradiction expression. That gives instant feedback with zero latency. Only **Lock** sends `SendEvent ["lockOffset","cook","${offsetMin}"]`.
  - The contradiction check also has to exist as a tiny APL expression. Keep it simple: the cook's card turns green when `offsetMin == payload.cctvDeltaMin`. The server recomputes and confirms on Lock.
- **New claim cards from voice turns:** if the question was asked **on the Show**, the response carries `UpdateIndexListData` (dynamic `DynamicIndexList` datasource) to append the card without re-rendering. If it was asked on a Dot, the Show can't be pushed, so it re-renders the latest state on its next request (any tap or utterance). The projector is the always-live view.

**Keeping the screen alive:**
- Omit `shouldEndSession`. On screen devices the document then stays up with the mic closed, and touch still sends UserEvents.
- Set `"settings": {"idleTimeout": 600000}` in the docs. **Verify the maximum the device honors.**
- Re-render on `LaunchRequest` if the screen falls back to home.

**Reveal that is actually in sync:**
- The server sets `syncAtUtc = now + 4000 ms` and passes it in the datasource.
- Each clock binds `offsetNow = utcTime < syncAtUtc ? offsetMs : offsetMs * max(0, 1 - (utcTime - syncAtUtc) / 3000)`.
- Every Show (in the 3-Show topology, launched via routine at different latencies) sweeps to true time at the same absolute instant, because the device clocks are NTP-synced. The demo line is: "the only thing in this house that was ever in sync was the network clock."

**Video:**
- Use mp4 (H.264) up to about 15 s, hosted in Alexa-hosted S3 via `getS3PreSignedUrl` (expires, so re-sign on each render).
- Video may not play in the console simulator, so test it on the device.
- Fallback: an `Image` sequence via `AnimateItem` and `Pager` auto-advance.

**Projector vs Show recommendation: merge.** Use **one evidence model and two renderers**.
- The Show is the **interactive, authoritative** board: touch, sync, accuse.
- The projector is a **passive mirror** for the audience and judges, built from the same snapshot.
- Don't build a second interactive board. A Show 8 screen is too small for a judging table, so the mirror is necessary for presentation, not decoration.
- Fallback if you run out of time: a phone on a stand filming the Show, sent to the projector.

---

### 2.8 Demo script (about 2:45, judge plays detective)

Before judges arrive, all 3 devices are mapped, the game is launched to the Kitchen screen and the projector shows the empty timeline.

| Time | Who | Action / line |
|---|---|---|
| 0:00 | Presenter | "Three Echos, three suspects, one murder. Every suspect will tell you the truth. Their clocks won't. You're the detective." Hand the judge a "detective badge" card. |
| 0:15 | Judge, at the Greenhouse Dot | Reads the prompt card: "Alexa, ask Alibi where were you at nine forty five?" Gardener: "Tea with the cook at 9:40, love. Ask her. Check her clock." The card pops onto the projector lane. |
| 0:40 | Judge, at the Kitchen Show | "Alexa, ask the cook where were you at nine thirty?" Cook: "Fetching cream in the hallway, 9:30 sharp." |
| 1:00 | Judge taps CCTV | The clip plays and the overlay shows **21:50 HALLWAY**. The cook flinches and a red badge appears. Presenter: "So the cook lied?" |
| 1:15 | Presenter points at the screen | "Look at the two clocks." The detective's watch and the kitchen clock tick live, 20 minutes apart. Judge: "Her clock's slow!" |
| 1:30 | Judge on the Sync Board | Taps −5 four times. On −20 the cook's card **snaps** onto the CCTV card (green), the gardener's 9:40 alibi slides **past** the red murder line, and the projector mirrors it. Taps Lock. |
| 1:55 | Judge | "Alexa, tell Alibi I accuse the gardener. The cook's clock was twenty minutes slow." |
| 2:05 | All devices | The Show's clock hands all sweep to true time and the timeline replays synced. The Greenhouse Dot confesses in the gardener's voice and the Study Dot gives the butler's aside. |
| 2:25 | Presenter | Tech in one breath: "One skill. Device ID picks the character. An LLM plays each suspect but can only cite its own clock-stamped claims, and contradictions are computed, not guessed. The clocks run on the Show itself. The final sync uses a shared network timestamp, so every screen snaps at the same instant." |
| 2:45 | End | "Alibi. Everyone was telling the truth, just not at the same time." |

Coaching:
- Give the judge a **prompt card** with exact utterances (carrier phrases), so speech recognition doesn't fail on them.
- The presenter stands next to the Show, ready to tap if the judge freezes.
- Before taking the stage, check the demo questions are served from cache.

---

### 2.9 Build plan (about 30 h)

- **A (Backend):** Lambda, Dynamo, LLM, contradiction engine, Voice Monkey.
- **B (APL):** all screen work.
- **C (Story and Ops):** case content, voices, assets, projector, demo.

| Hours | A: Backend | B: APL / Show | C: Story / Ops |
|---|---|---|---|
| 0–2 | Alexa-hosted skill, locale matched to devices, interaction model with carrier phrases, deviceId-to-role setup intent | **Spike:** AVG clock with `localTime` binding on real Show hardware. Check TouchWrapper, SendEvent and UserEvent round trip, and `idleTimeout`. | Lock the case JSON (facts, claims, offsets). Pick Polly voices. Test that a routine can launch the skill and that Voice Monkey works. |
| 2–6 | Dynamo game state, SSML voice wrapper, Progressive Response | `room.json`: portrait, two live clocks, responsive viewport profiles | Portraits (3 suspects × 3 emotions), room backgrounds, record and edit the 12 s CCTV clip |
| 6–10 | LLM persona prompt with JSON output and timeout fallback to a cache table | `table.json` Evidence page: TouchWrappers, Video plus overlay, examine flow | Write the cached answer table (about 15 per suspect). Write the cook's "lazy clock" lines. |
| 10–14 | Contradiction engine plus scoring, unit-tested on the case | Sync Board: lanes, bound `offsetMin`, local SetValue, Lock event | Projector page on Supabase realtime. Lambda snapshot write. |
| 14–18 | Accuse intent, reveal orchestration, Voice Monkey calls, `syncAtUtc` | Accuse page plus `reveal.json` with the blend binding | Integration on 3 physical devices in the venue |
| 18–22 | Sleep in shifts (keep at least 2 people sharp) | | |
| 22–26 | Hardening: retries, re-render on Launch, no-APL paths | Polish: AnimateItem shake, snap glow, sizes for Show 5/8/15 | Full run-throughs, prompt cards, timing |
| 26–30 | **Feature freeze at h26.** Bug fixes only. | Bug fixes | Record a backup demo video. Rehearse the pitch 5 or more times with a stranger as judge. |

**Cut order if behind:**
1. APLA ambience
2. 3-Show topology
3. UpdateIndexListData (re-render instead)
4. Video (switch to image sequence)
5. Projector (switch to a phone camera)

The **live skewed clock, Sync Board and Accuse** must never be cut.

---

### 2.10 Top risks and mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| `localTime`/`utcTime` bindings don't refresh smoothly on the device | Med | Spike in hour 1. Fallback is AnimateItem rotation with server-set start angles. |
| APL authoring takes much longer than planned (it always does) | High | Only 3 docs. Use alexa-layouts. Author in the console authoring tool with sample data, then paste into code. One person owns APL full-time. |
| Screen falls back to home mid-demo | Med | Omit `shouldEndSession`, set `idleTimeout`, re-render the current state on any LaunchRequest. Tap the screen between beats. |
| Different Show generations or sizes (Show 5 is cramped, Show 15 is landscape and large, Show 10 rotates) | Med | `@viewportProfiles` with 2 layouts (small and large). Hide the Sync Board's axis labels on small screens. Test in the authoring tool's device previews. Check `runtime.maxVersion`. |
| The simulator lies: Video, timing and touch behave differently from hardware | High | Use the simulator only for layout. All interaction testing on the physical Show from hour 2. |
| The Show can't be updated when the player talks to a Dot | Certain (platform) | Built into the design: the Show refreshes on the next interaction, and the projector is the live mirror. |
| LLM is slow (8 s), or invents times and breaks the logic | Med | Progressive Response, about a 5 s cap, cache fallback. LLM limited to `claimIdsUsed` from a fixed list. Truth computed in code. |
| Speech recognition mangles free-text questions | Med | Carrier phrases plus a fixed time slot (`AMAZON.TIME`) for "where were you at {time}", and prompt cards for judges. |
| Routine can't launch the skill, or Voice Monkey is flaky | Med | The reveal **visual** happens on the Show that made the request, so nothing needs pushing. Dots use plain Voice Monkey announcements. If those fail, the presenter triggers them manually from the Voice Monkey dashboard. |
| Presigned S3 URLs expire, so the video breaks | Low | Re-sign on every render. Clip under 5 MB. |
| Venue Wi-Fi or captive portal | Med | Bring a phone hotspot. Pre-pair all Echos to it the night before. Keep the backup video. |
| Locale mismatch (en-GB device, en-US skill) | Low | Check the device locale at hour 0 and add both locales if needed. |

**Priority actions:**
1. Run the hour-0 hardware spike: a live clock, a touch round trip and a routine launching the skill.
2. Freeze the case JSON by hour 2. Every team member builds against it.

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

## 8. Subtext: see when your words, face and voice are out of sync

> Original idea: "Speech-to-text, then an LLM reads the sentiment of the words. A browser face expression model reads facial expression and body language and a voice-tone model reads the voice. It auto-translates to what you actually mean."

### 8.1 Verdict up front

The raw idea, "it reads anyone and translates what they actually mean", is a mind-reading or lie-detector claim. The science doesn't support it, ethics-minded judges will challenge it, and it falls apart on stage the first time the model gets someone wrong. One change fixes most of this: **translate how you'll come across, not what someone secretly feels.** The tool faces the user, the user consents, and the output is worded as "likely heard as", never "really means". Drop the Echo. It adds nothing here (see 8.9).

Also make "sync" literal. Besides showing that the channels disagree (words positive, face flat), measure how far apart in time they are: the smile arrives 900 ms after "great", or the head starts shaking before the "yes". Measuring timing between channels is what separates this project from the many "emotion AI" entries judges have already seen.

---

### 8.2 Stress test

| Concern | Honest assessment | What we do about it |
|---|---|---|
| **Scientific validity** | Barrett et al. 2019 (*Psych. Sci. in the Public Interest*): facial configurations don't reliably map to emotion categories, and context matters a lot. "Basic emotions from a face" classifiers sit on that weak foundation. | **Never output an emotion label from a face.** Measure observable behaviour (smile intensity, brow lowering, gaze aversion, head nod or shake, pitch variability, pauses, speech rate). Let the LLM reason about how a listener might *read* those cues in context, with hedged confidence. Say this out loud in the pitch. |
| **Cultural variation** | How much people smile, how they nod, and how sarcasm sounds all vary by culture and language. | Use a **personal baseline** (about 10 s of neutral speech), with z-scores against *you*, not a population. State the scope: "tuned for English speakers". |
| **Neurodivergent users** | Autistic people's expressions are often misread by non-autistic observers, and the misreading goes both ways (the "double empathy problem"). A tool that says "your face is wrong" pushes people to mask. | Frame it as **information, not correction**: "a typical listener may read this as X". No scores for "appropriateness", and the user decides. |
| **Browser model accuracy** | MediaPipe blendshapes are good at geometry (mouth corners, jaw, brow, blink, head pose) with good light and a frontal face, and weak on subtle movements, poor light, glasses glare and side profiles. Head nod and shake are **very reliable**. Pose is mostly shrug, lean, arms crossed and fidgeting. Anything beyond that is pseudoscience. | Lean on the robust signals. Make pose at most a minor lane and cut it first. |
| **Latency of fusing 3 streams** | Continuous fusion through an LLM is slow and pointless. | Fuse **once per utterance**. The lanes and sync score are computed on the client at 30 fps. Only the subtitle waits for the LLM (about 1.5–2 s after you stop talking). |
| **Ethics, surveillance, "lie detector"** | Pointing this at other people on calls is covert affect surveillance. The EU AI Act restricts emotion recognition in workplaces and education. | Self-facing Mirror mode. **No video frames leave the browser**: only numeric features and the transcript go to the server, nothing is stored, and an indicator shows when it's live. Slide: "Not a lie detector. It can't tell what you feel, only how you might come across." |
| **"Who is this for?"** | "Everyone" is the wrong answer. | People rehearsing high-stakes speech (interviews, hard conversations, presentations), especially those often misread: ND users who *want* the feedback, and non-native speakers whose prosody reads as rude or bored. |
| **Demo fragility** | Hall lighting, crowd noise, beards or glasses, a cold laptop GPU. | Bring a desk lamp or ring light and a headset or lav mic. Do a 5 s baseline for each judge. Keep a fallback that runs recorded clips through the same pipeline (8.7). Acted emotions are fine: the use case is intentional delivery. |
| **"It's just sentiment analysis"** | The biggest scoring risk. | Show three lanes and a sync meter on a shared timeline, plus measured lags. The money shot is the **same transcript with a different translation**. |

**Don't cite Mehrabian's "7% words / 38% voice / 55% face".** It's a famous misquote, and a judge who knows that will discount the whole pitch.

---

### 8.3 Use case and framing

**Recommended: Subtext Mirror, a delivery coach for when what you say and how you say it come apart.** You practise a line ("Yes, I'd be happy to take that on", "I'm fine", "I don't think that's a good idea"). Subtext shows three live lanes (words, face, voice), a sync meter, and a subtitle with how you'll likely be heard: *"Heard as: 'I'll do it, but I resent being asked.'"* It explains why ("words +0.8; no smile; pitch 1.3σ flatter than your baseline; 0.9 s pause before 'yes'") and gives one tip.

Why it wins:
- **Lowest ethics risk:** self-facing, consented, assistive.
- **Best demo:** identical words get a different subtitle, and it lands in 10 seconds.
- **Clear users:** interview candidates, ND people who want to understand how they're read, non-native speakers.
- **Universal theme fit:** everyone knows the feeling of their mouth saying yes while their face says no.

**Alternate A: Poker Face (party mode).** Same engine, reversed goal. Players draw prompts ("Say 'I love this gift' about a sock") and try to stay **in sync** while lying, or go out of sync on purpose for points. Ship it as a mode and a 20-second demo add-on, not as the main pitch.

**Alternate B: Subtext for Screens.** It reads recorded TV and film clips, not people, as a sarcasm and subtext caption track for autistic viewers or language learners. There are no consent issues and the demo is deterministic, but it's weaker on live wow. Pick it if live-demo reliability is the main worry.

**Not recommended:**
- **Meeting assistant** that flags when a colleague's "yes" doesn't sound like a yes. It's surveillance of colleagues.
- **"Decode what others mean"** live tool. It's unconsented, and it's the claim Barrett et al. undercut.

---

### 8.4 Pitch

**Winner:** *"Your words say yes. Your face says no. Subtext shows you when you're out of sync, and how you'll actually be heard."*

Alternates:
- *"Same words, different meaning: Subtext translates what you said into what they heard."*
- *"Closed captions for subtext: see your words, face and voice drift apart before your interviewer does."*

**Theme fit:** three channels of one message (text, face, voice) are plotted as out-of-sync tracks on one timeline. The tool measures both *disagreement* (valence mismatch) and *timing drift* (smile lag, pause before yes, head shake leading the speech). Under the hood, aligning three sensor streams on one clock is a real sync problem.

---

### 8.5 Architecture

```
BROWSER (Chrome, one page)                                     SERVER (tiny Node/Express or Vercel fn)
getUserMedia(video+audio) ── one MediaStream
 ├─ video → MediaPipe Face Landmarker (blendshapes + transform matrix) @30fps
 │          [optional] MediaPipe Pose Landmarker @10fps
 ├─ audio → AudioWorklet/Analyser → Meyda (RMS, spectral) + pitchy (F0)  @~50Hz
 ├─ audio → WebSocket → Deepgram streaming STT ──────────────(temp key minted by server)
 │          (interim + final words with timestamps, utterance-end events)
 └─ Timeline store: ring buffer of {t: performance.now(), channel, features}
        │  live: per-channel score + sync meter (client, deterministic, instant)
        │  on utterance end: build packet (transcript + feature summary for that window)
        └──────────── POST /interpret ───────────────────────────▶ fast LLM (structured JSON)
                                                    ◀──────────── {heard_as, mismatch, why, tip}
```

| Channel | Use | Notes | Fallback |
|---|---|---|---|
| STT | **Deepgram streaming** over WebSocket, `interim_results`, `utterance_end_ms`, word timestamps | About 300 ms. Word timestamps make the pause and speech-rate features work. It shares one MediaStream with Web Audio, so there's no mic conflict. Mint short-lived keys server-side. | **Web Speech API** (Chrome only, no word timestamps, may stop on silence or fight for the mic). Last resort: Whisper API per utterance. |
| Face | **MediaPipe Face Landmarker** (`@mediapipe/tasks-vision`, pinned version, `.task` model and WASM hosted locally) with blendshapes and transform matrix | 52 blendshapes at 30+ fps. Smile = avg(mouthSmileL/R). "Eye smile" = cheekSquint (heuristic only). Tension = browDown, mouthPress. Gaze aversion = eyeLook*. **Head nod and shake** come from pitch and yaw oscillation. | **human.js** if MediaPipe fights you. **Skip face-api.js**: unmaintained, with 7-class emotion output. |
| Body | MediaPipe Pose Landmarker (lite) at 10 fps | Inferable: shrug, lean in or out, arms crossed, fidget energy. *Not* inferable: "defensive", "lying", "confident". | Cut it and keep head nod and shake. |
| Voice | **Web Audio + Meyda** (RMS, spectral centroid) + **pitchy** (F0). Rate and pauses come from Deepgram timestamps. | F0 range in semitones vs baseline (flatness), energy z-score, speech rate, pause before the first word, final contour (rising = uncertain). Deterministic and explainable. | Optional **emotion2vec+** server-side, or **Hume** streaming prosody for one lane only, so the project doesn't become "a Hume wrapper". |
| Text | Live: lexicon sentiment (`vader-sentiment` / `sentiment` npm) on interim words. Final: the LLM. | Instant and crude, which is fine for the meter. | n/a |
| Fusion | Fast small LLM with structured JSON output, temperature about 0.2, short cap | The mismatch score is computed **on the client**, and the LLM only writes the interpretation. A flaky LLM can't make the meter wrong. | Cached responses keyed by clip ID. |

**Deterministic sync score (client).** Each channel maps to valence or assent in [-1, 1], relative to the baseline:
- words: lexicon, plus a yes/no keyword check
- face: smile − (browDown + mouthPress)/2
- voice: pitch-range and energy z-scores
- head: nod = +assent, shake = −assent

Then `sync = 1 − normalised spread`. For timing drift, run onset detection on each channel buffer and record the lag between a word event ("great", "yes") and the matching face or head event, shown as e.g. "smile +0.9 s late". Present these as cues, not truth.

**Packet per utterance** (about 1 KB, no frames):
```json
{"transcript":"Yeah, sure, I'd love to.",
 "words":[{"w":"Yeah","t0":0.42},{"w":"sure","t0":0.95}],
 "baseline_relative":{"pitch_range_z":-1.3,"energy_z":-0.8,"speech_rate_z":-0.6,"pause_before_s":0.9,
   "smile_mean":0.05,"smile_peak_lag_s":null,"brow_down_z":0.7,"gaze_away_frac":0.4,
   "head":{"nods":0,"shakes":2},"shrug":false},
 "client_sync_score":0.31,"context":"user practising: agreeing to extra work"}
```

**LLM output schema:** `{heard_as, pattern: sincere|sarcasm|polite_refusal|masked_distress|nervous_assent|unclear, confidence: 0..1, why: [<=3 cue-based reasons], tip}`

Prompt rules:
- Describe how a typical listener *might read* it, never what the speaker feels.
- Cite only the cues given.
- If the cues are weak or conflicting, return `unclear` or `sincere` with low confidence.
- No clinical or diagnostic language.

**Latency budget (after speech ends):**

| Step | Budget |
|---|---|
| Deepgram endpoint | 300–600 ms |
| Assemble the packet | under 10 ms |
| Network plus LLM (streamed) | 500–1200 ms |
| Render | instant start |
| **Total** | **about 1–2 s.** The lanes and meter are live throughout. |

---

### 8.6 The "out of sync" visual

- **Three lanes on one scrolling timeline,** like a video editor's A/V tracks:
  - WORDS: transcript chips at their timestamps, coloured by valence.
  - FACE: a smoothed valence line, with nod and shake icons.
  - VOICE: a pitch contour plus an energy band.
- **The sync gap.** When the channels agree, the lines fuse into one colour. When they disagree, the lanes pull apart and a red shaded gap opens between them.
- **Drift markers.** Connectors from a word to its matching face or head event, labelled with the lag ("+0.9 s"). Late or leading events tilt the connector.
- **A sync meter** (0–100) top right, live.
- **Subtitle bar,** like film captions: `You said: "Yeah, sure, I'd love to."` / `Heard as: "I really don't want to, but I'll do it."` It expands to show the 3 "why" cues and the tip.
- **Recap view** (cuttable): the session as a timeline with out-of-sync moments flagged, which you can click to replay.

---

### 8.7 Demo script (2:30)

**Setup:** laptop plus projector, a desk lamp, a lav or headset mic, and a laminated prompt card. Hidden keys: `B` = baseline, `1`–`4` = recorded-clip fallback, `R` = reset.

| Time | Beat |
|---|---|
| 0:00–0:20 | **Hook.** Presenter says *"I'm fine. Honestly, I'm fine."* with a flat voice, a small head shake and averted eyes. The lanes split and the meter drops to 22. Subtitle: *Heard as: "I'm not fine and I don't want to talk about it."* |
| 0:20–0:40 | **Problem.** "We judge each other on delivery, not words. People who get misread most (autistic people, non-native speakers) rarely get feedback on how they come across. Subtext is a mirror for that." |
| 0:40–1:30 | **The judge takes part.** 5 s baseline ("Tell me what you had for breakfast"). Prompt 1: *"Yes, I'd love to help with that"*, meant sincerely. The lanes fuse, the meter reads 90, the subtitle says *sincere*. Prompt 2: **the same words** after being asked to work the weekend. The lanes drift and the smile arrives late. Subtitle: *Heard as: "Fine, if I have to."* Then: "**Identical transcript, different meaning.**" |
| 1:30–1:55 | **Under the hood.** Expand the "why" panel (pitch range −1.4σ, 0.8 s pause, smile 0.9 s late). "Face tracking runs in your browser, and no video leaves the laptop." |
| 1:55–2:15 | **Honesty slide.** "Faces don't reliably reveal emotions (Barrett et al. 2019). We measure cues against *your* baseline and tell you how you might be *heard*. Self-facing, opt-in. Not a lie detector." |
| 2:15–2:30 | **Poker Face tease plus close.** "Your words say yes. Your face says no. Subtext helps them agree." |

**Fallback:** record 4 clips (sincere yes, sarcastic "great", polite no, nervous yes) and feed `video.captureStream()` into **the same pipeline**, so it's still live inference on canned input. Keep cached LLM responses for those clips. Say plainly on stage: "Hall's loud, so here's the same pipeline on recorded clips."

---

### 8.8 Build plan (24 h core, 36 h stretch)

- **A, Vision and UI:** MediaPipe, head nod and shake, the lanes canvas, sync visuals.
- **B, Audio:** mic graph, Deepgram, pitch and energy, the baseline, utterance packets.
- **C, Fusion and story:** server, LLM prompt and schema, a test set of about 20 utterances, clips, slides, demo, gear.

| Hours | A | B | C |
|---|---|---|---|
| 0–2 | Vite app, getUserMedia, Face Landmarker hello world (local model files) | Mic graph, pitchy/Meyda readings, Deepgram key proxy | **Agree the `FeatureFrame` and `Packet` JSON contract.** Server stub, LLM call returning the schema |
| 2–6 | Blendshape signals, head nod and shake | Deepgram streaming with word timestamps and utterance end | Prompt v1 tested with 10 handwritten packets |
| 6–10 | Raw three-lane timeline canvas | Baseline calibration, z-scores, pause and rate features | Client sync score and lag detection, plus the subtitle component |
| 10–14 | Glue everything end to end. **Milestone, H14: the live "I'm fine" demo works.** If not, cut pose and switch Deepgram to Web Speech. | | |
| 14–18 (sleep shifts) | Polish: fusing and splitting lanes, drift connectors | Noise gate, re-init on device change | Record the 4 clips, tune the prompt on 20 utterances, cached responses |
| 18–22 | Poker Face mode (an hour at most) | Clip-input path, latency trims | Slides, honesty slide, prompt cards |
| 22–24 | Freeze. Rehearse 5 times **in the hall**, with a stranger as the "judge" | | |
| 24–36 (stretch) | Recap view, pose lane | emotion2vec or Hume voice lane | Video backup, pitch polish |

**Cut order:**
1. Pose lane
2. Server voice model or Hume
3. Recap view
4. Poker Face mode
5. Deepgram (switch to Web Speech)

**Never cut:** face lane with nod and shake, pitch and energy lane, baseline, sync meter, LLM subtitle, clip fallback.

**Top risks and mitigations:**
1. *Over-claiming gets challenged by a judge:* "heard as" wording, the honesty slide, the baseline.
2. *Hall noise:* headset or lav mic, a noise gate on the RMS, the clip fallback.
3. *Lighting or angle:* lamp, a taped chair position, a "face not found" state instead of garbage values.
4. *Slow LLM or bad JSON:* structured output, a 3 s timeout that shows the client-only verdict, cached clip responses.
5. *"Just sentiment analysis":* lead with the same-words-different-subtitle moment and the drift markers.
6. *Web Speech fights Web Audio for the mic:* prefer Deepgram on one shared MediaStream.
7. *Model or CDN downloads on venue Wi-Fi:* self-host the models and WASM, pin every package version.

---

### 8.9 Echo: does it add anything?

**No. It's a gimmick here, and it actively costs you.**
- Custom skills get no raw audio (transcript only), so you lose the prosody channel.
- Skills have no access to the Show's camera, so you lose the face channel.
- All the sensing has to happen on the laptop anyway.

The only plausible role is a game host for Poker Face, which adds Wi-Fi, locale and timeout risk for decoration. If an Echo prize is the goal, use Alibi.

---

### 8.10 Scores and comparison with Alibi

| | Theme | Feasibility | Demo | Total |
|---|---|---|---|---|
| **Subtext (Mirror)** | 8 | 7 | 9 | **24** |
| Alibi | 9 | 8 | 9 | 26 |

- **Theme 8.** It lands instantly, though it's slightly more metaphorical than Alibi's literal clocks. The drift markers pull it back toward literal.
- **Feasibility 7.** All the components exist in the browser today. The risk is integration and live robustness.
- **Demo 9.** Judge participation, plus the identical-transcript, different-meaning moment.

**Where Subtext beats Alibi:**
- Likely higher technical execution (a multimodal ML pipeline).
- No hardware risk.
- About 30 s to impress, versus a few minutes of play for Alibi.

**Where it loses:**
- Emotion AI is a crowded category.
- It attracts ethics questions.
- It gets no Echo or sponsor fit.
- Alibi's theme reading is more literal and original. Alibi does need airtight story writing, though.

**Recommendation:**
- If the team is committed to the Echo track or prize, keep **Alibi #1**.
- If the Echo is optional and someone is comfortable with MediaPipe and Web Audio, **Subtext is a co-favourite**.
- Don't merge the two ideas.

> ⚠️ The research citations and library recommendations come from the AI strategist and haven't been independently verified.

---

## Day-0 checklist (any idea)

1. Bring a travel router or hotspot. Put all Echos on one Amazon account and match the skill locale to the devices.
2. In hour 1, prove the loop: HTTP → Voice Monkey → routine → dev skill speaks dynamic text → "yes" without the wake word.
3. Check sensor availability (occupancy, sound detection) on your exact Echo models and region.
4. Use a fast LLM with Progressive Response, and test the 8 s budget on venue Wi-Fi.
5. Record a backup demo video by hour 30, and keep a laptop manual trigger for every voice step.
