# What wins at CamHack: 2 editions, 8 confirmed winning projects (read 2026-11-28)

Scout run with the `solo-hackathon` skill (stage 02). Data is in `projects-2024.raw.json` (winners) and `projects-2025.all.json` (all projects) next to this file.

**Sources**
- CamHack 2024: https://cam-hack-2024.devpost.com/ (Nov 2–3, 2024, 32 h, £1,500 prizes). Theme: "revealed on the day", not stated on Devpost. 7 winners read in full, plus their 6 repos.
- CamHack 2025: https://cam-hack-2025.devpost.com/. Theme **"Unintended Behaviour"**, £1,900+ prizes. 42 projects read. **No project is marked as a winner on Devpost.** The overall winner comes from the CUCaTS recap instead: https://cucats.org/blog/camhack ("CamHack 2025 Recap", 2 Nov 2025, summarised in `../camhack-past-projects.md`).
- CamHack 2026 (this event): https://camhack.org. Nov 28–29, Cambridge Guildhall. Winners announced Sun 29 Nov 18:00.

## Judging criteria (2024 Devpost page; 2025 not stated)

| Criterion | Weight |
|---|---|
| Concept (creativity) | 30% |
| **Execution (technical skill)** | **50%** |
| Presentation (storytelling) | 20% |

## 2024 winners

| Project | Prize (verbatim) | Idea, one line | Stack (self-tagged) | Repo | Video |
|---|---|---|---|---|---|
| [Mr Roboto](https://devpost.com/software/mr-roboto) | Nintendo Switch | Not stated (the story is just "beep boop") | flask, typescript, intel-lab-multimeter | [public](https://github.com/shockingly-bad/mr-roboto), 32 commits Nov 2–3 | no |
| [¬ Catfish](https://devpost.com/software/catfish-1c2anr) | Raspberry Pi 5 | AI dating assistant inspired by Black Mirror: builds a Tinder profile from Instagram/Spotify, ranks matches, writes openers, suggests dates (Tavily) | Claude 3.5 Sonnet, Next.js, Flask, Vercel, reverse-engineered Tinder API | [public](https://github.com/zeyu2001/camhack-frontend), 29 commits; [live demo](https://catfish-camhack.vercel.app) | yes |
| [Site Walker](https://devpost.com/software/sitewalker) | Tile Tracker | "Force Browser": a Star Wars–themed browser with scrolling, Aurebesh text and image effects. The story is a joke ("What it does: none of the above") | javascript, python | [public](https://github.com/Pidongg/scifi_browser), 47 commits | no |
| [Labyrinth of Wunn](https://devpost.com/software/labyrinth-of-wunn) | Cash (CUAI track winner) | Open-world RPG where every NPC is driven by an LLM and can act on its own | python | [public](https://github.com/arthursun2005/camhack24) (linked in the story) | no |
| [chARvis](https://devpost.com/software/charvis) | Hackiest Hack | JARVIS-style AR chess helper: a phone camera spots the board, a CNN trained on a self-collected set of 1,200 images reads the pieces, Stockfish picks the move, and an arrow plus TTS shows it | opencv, keras/tensorflow, python-chess, stockfish, edge-tts | [public](https://github.com/ronakde1/chess/tree/no_threading), 87 commits | yes |
| [QuackGPT](https://devpost.com/software/rubber-duck-0eviqm) | Funniest Hack | A real rubber duck with a hidden mic and speaker that you talk your bug through, and it talks back | OpenAI realtime + Whisper, React, Bluetooth | not linked | no |
| [BA51L](https://devpost.com/software/ba51l) | Popular vote | Star Trek LCARS-style sci-fi "OS": eye-tracking password, a translator into alien languages (Llama 3.2 3B), an intergalactic radio voiced by the team | React, Next.js, Flask, OpenCV, Together AI | [public](https://github.com/RadhikaI/ba5il), 1 commit at 17:59 on the final day | no |

The Nintendo Switch, Raspberry Pi 5 and Tile Tracker prizes are probably 1st, 2nd and 3rd place, but Devpost doesn't say so. Treat their ranking as "not stated".

## Categories that win
- **Leaning hard into the theme.** 5 of 7 winners frame themselves in sci-fi: Black Mirror, Star Wars, "bring sci-fi to reality", JARVIS, Star Trek. That suggests the 2024 theme was sci-fi (~inferred).
- **Humour and play.** 4 of 7 are jokes or games first: Site Walker, Labyrinth of Wunn, QuackGPT, BA51L. CamHack has a dedicated Funniest Hack prize in both years (2025's prize: "the DUCK (quack)").
- **A physical thing on the table.** 3 of 7: a rubber duck, a chess board with a phone camera, a webcam doing eye tracking. Mr Roboto's "intel-lab-multimeter" tag suggests a 4th (~inferred).

## Models and APIs
- 4 of 7 winners use an LLM: Claude 3.5 Sonnet, OpenAI realtime/Whisper, Llama 3.2 3B via Together, and an unnamed model for the NPCs. None of them *is* "a chatbot". The LLM sits inside a game, a duck, a dating flow or a fake OS.
- 2 of 7 use classical CV or ML they built themselves (chARvis's CNN, BA51L's OpenCV eye tracking).
- In 2025 only 2 of 42 projects tag openai. That field moved away from LLMs toward clever misuse of existing systems.

## Demo patterns
- 2 of 7 winners have a video, and 1 of 7 has a live link. CamHack is judged in person, so a strong Devpost page isn't required.
- The prize for the most technically layered project (Hackiest Hack, "multiple services and components stringed together") went to the project with the most moving parts: camera → CNN → chess engine → overlay → TTS.

## Repos
- 6 of 7 winners have a public repo. All 6 were created during the event (first commits Nov 2–3, 2024), and none were brought in.
- One winner (BA51L) pushed a single commit minutes before the deadline. Git hygiene isn't judged.

## 2025: "Unintended Behaviour", 42 projects, 250+ participants, 30 h

**The organisers deliberately favoured absurdity over business value or pitching** (CUCaTS recap).

| Project | Status (source) | Idea, one line | Stack (self-tagged) | Repo | Video |
|---|---|---|---|---|---|
| [Keyboard^2](https://devpost.com/software/keyboard-2) | **Winner** (CUCaTS recap; Devpost not marked) | Turns a real electric piano into a keyboard for typing. Chord triads type vowels and single notes type consonants. Letters that often appear together are mapped to notes that sound good together, so typing sounds musical. Legato adds spaces, and playing louder types capitals | python, mido, rtmidi | [public](https://github.com/SofiaMonarchi/Keyboard-2/tree/main) | yes |
| [Doom Scrolling](https://devpost.com/software/doom-scrolling-23789i) | Highlighted, not placed | DOOM (1993) rendered with every pixel replaced by a looping TikTok of matching average colour (the 256-colour DOOM palette keeps it tractable), and controlled through the TikTok interface | C#, Python, TypeScript, JS | [public](https://github.com/randomuserhi/CamHack2025) | yes |
| [The Mis-Interpreter](https://devpost.com/software/the-mis-interpreter) | Highlighted, not placed | A C → AST transpiler targeting Python, Scratch, Excel, Mindustry and Minecraft | C, Python, Excel, Minecraft, Mindustry, Scratch | [public](https://github.com/VeggyMeat/CamHack25/) | no |
| [Compound Mapper](https://devpost.com/software/compound-mapper) | Highlighted, not placed | Maps a molecule's atoms onto Albuquerque intersections (Hungarian algorithm) and its bonds onto road routes (A*), so you can "drive" caffeine | C#/WPF, Python (scipy, PubChem), OpenStreetMap | [releases](https://github.com/ostephagus/CamHack25/releases/) | no |

What the 2025 winner shows:
- **A physical object, reused for something it was never meant for.** The team carried a full-size keyboard in by Uber.
- **A real algorithmic idea underneath the joke:** a letter-frequency → harmony mapping.
- **No LLM and a tiny stack.** It's built by maths students ("writing code for an application like this was definitely a new challenge").
- None of the four named 2025 projects uses an LLM.
- **Dominant pattern: using X as Y.** At least 12 of 42 run something inside a tool never meant for it (counted from titles and first lines): chess in Google Calendar, Calendar Games, MusiCal (MIDI in Calendar), Github README Chess, EXCEL-lent Games, InCel Engine, Clash Royale for Digit Recognition, Chat Royale, CRLF Trading, Doom Scrolling (DOOM via TikTok), API (messaging through PDF), FoodCraft (a Minecraft chest orders Uber Eats).
- **Stack:** python 29/42, javascript 16/42, typescript 7/42. 34 of 42 have a GitHub link.
- **Prize categories:** 1st £1,000 / 2nd £300 / 3rd £200, Hackiest Hack, Funniest Hack, Most unconventional hack, The coolest Algorithm. Who won each one other than 1st is not stated.

## Prize → project type (2024)
- **Overall top 3** (~inferred from the prizes): a polished full-stack AI product (Catfish), a joke sci-fi browser (Site Walker), and Mr Roboto (concept not stated).
- **Hackiest:** the most hardware/ML/engine stages chained together.
- **Funniest:** a physical gag object with real tech inside.
- **Popular vote:** the most immersive, *crafted* experience, with hand-made art and voice acting.
- **AI track (CUAI):** LLM agents in a game.

## Copy into our ideas (`../../echo-ideas.md`)
1. **Execution is 50%. It has to work live.** Prioritise the never-cut core of Alibi or Subtext and get it running end to end by the midpoint. Polish comes after.
2. **Take the theme literally and make it funny.** Winners leaned all the way into the theme and the joke. Alibi (clocks that are actually out of sync, played as a game) and Phase (Echo latency as music) fit what CamHack rewards better than a serious productivity tool like Prelude.
3. **Put a physical object on the table.** A duck won Funniest. Echos plus an Echo Show on the table is a strength, so make them part of the stage.
4. **Chain components visibly for Hackiest Hack.** Subtext (STT + face + voice + LLM fusion) and Alibi (Echos + Lambda + LLM + Show + projector) both qualify. Show the pipeline diagram on stage.
5. **Craft wins the popular vote.** BA51L won it with hand-made art and voice acting. Alibi's suspects (portraits, voices, a scripted story) can go for the same thing.
6. **Don't ship a bare LLM wrapper.** Every LLM winner hid the model inside an experience. In 2025 the winner and every highlighted project used no LLM at all.
7. **Absurdity beats business value (stated by the 2025 organisers).** This cuts against pitching Subtext as an interview coach or Prelude as productivity. Lead with the fun: Alibi as a game, Phase as Echo latency turned into music, Subtext's "Poker Face" mode. Mention the "real use" only in one line.
8. **A clever algorithm under the joke.** Keyboard^2 (frequency → harmony), Compound Mapper (Hungarian + A*), Doom Scrolling (palette reduction). Alibi's deterministic contradiction engine and clock-skew solver, and Phase's latency cross-correlation, are the bits to show off, and they could fit a "coolest Algorithm" prize if that category comes back.

## Not stated / unknown
- 2025: only the overall winner (Keyboard^2) is known, from the CUCaTS recap. 2nd and 3rd place, Hackiest, Funniest, Most unconventional and Coolest Algorithm are not stated.
- The official 2024 theme and the ranking of the three hardware prizes.
- What Mr Roboto does.
- Team sizes. Devpost lists 1–4 profiles per winner, which may be an undercount.
- Who the judges were in both years (the Devpost page has a judges section with no names in the text we read).
