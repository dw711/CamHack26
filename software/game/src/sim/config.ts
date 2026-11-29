// Every tuning constant lives here (spec: "Tuning constants"). Playtesting edits only this file.

export const CONFIG = {
  tickHz: 60,

  // Sync windows (ms). Ratings: first third PERFECT, second GREAT, last GOOD, outside MISS.
  gearWindowMs: 450, // clutch then stick (was 300; widened so clutch combos are easier to hit)
  gearRewardCooldownMs: 4000, // anti-farming: at most one rated gear change this often
  gearFitMarginKmh: 3, // a shift only counts if the speed suits the new gear (± this)
  earlyShiftGraceMs: 100, // stick this soon BEFORE the clutch still shifts, rated GOOD (people pressing "together" are often a hair out)
  pullAwayWindowMs: 600, // clutch up and gas (was 400; widened so clutch combos are easier to hit)
  cornerWindowMs: 500,
  cornerMarkerMs: 1500, // brake and steer must both start within this long after the marker

  startSync: 80,
  syncDrainPerSec: 1,
  syncDelta: { PERFECT: 10, GREAT: 6, GOOD: 3, MISS: -15 },
  points: { PERFECT: 300, GREAT: 200, GOOD: 100, MISS: 0 },
  maxMultiplier: 4,

  // Drunk model, all scaled by d = 1 - sync/100.
  maxInputDelayMs: 150, // ms of lag at d = 1 (was 300; playtesters found it too hard)
  maxOvershoot: 0.2, // wheel keeps turning 20% past release at d = 1
  driftStrength: 1.0, // m/s of random lateral wander at d = 1
  bacSober: 0.02,
  bacRange: 0.14, // BAC = 0.02 + 0.14 d
  bacLimit: 0.08, // England and Wales

  // Endless (spec: every 20 s +10% top speed, more obstacles, windows x0.9, floor 40%).
  endlessLevelS: 20,
  endlessTopSpeedStep: 1.1,
  endlessWindowStep: 0.9,
  endlessWindowFloor: 0.4,
  endlessExtraObstaclesMax: 2, // extra obstacles per 100 m at the highest levels
  endlessLengthM: 15000, // shortcut: road is pre-built this long (~7 min flat out); extend lazily if runs get longer
  spawnAheadM: 350,

  // Repair quick-time event (Drive Home): all four press their main key together.
  repairWindowMs: 500,
  repairNeeded: 3, // good presses in a row
  repairRestore: 50,
  repairTimeoutMs: 2500,
  repairPromptDelayMs: [700, 1500] as const, // random wait before GO so nobody can anticipate it

  // Drive Home.
  clockStartS: 60, // Drive Home clock, cut to 1 min for the demo (was 95; before that 75)
  checkpointBonusS: 10,
  routeLengthM: 1500,
  checkpoints: 3,
  secondsLeftPoints: 100,

  // Car (arcade). Speeds in km/h.
  gearBands: [
    [0, 30],
    [20, 60],
    [45, 90],
    [70, 130],
  ] as const,
  gearAccel: [16, 11, 7.5, 5], // km/h per second at full gas inside the band
  lugFactor: 0.3, // acceleration below the band
  engineBrake: 4,
  coastDecel: 2,
  brakeDecel: 38,
  overBandDecel: 18, // after a downshift above the band
  grindSpeedLoss: 0.1,
  pullAwaySpeed: 4,
  lurchSpeed: 9,
  movingThreshold: 5, // below this a clutch release is a pull-away
  stallGear1Speed: 3, // gear 1, clutch up, braking, below this = stalled by stopping without the clutch
  // Idle creep: in 1st with the clutch up and no gas, a real engine idles the car forward at walking
  // pace instead of stalling. Without this, letting go of the gas after a pull-away stalled the car.
  idleCreepKmh: 6, // speed 1st gear idles at. 0 = no creep (old behaviour: stalls)
  idleCreepAccel: 3, // km/h per second while creeping up to that speed

  // Steering and road.
  steerRate: 2.6, // wheel units per second while held
  steerCentre: 3.5,
  // Grip-limited steering (ported from the MANI build). Full lock bends the car's path to the
  // tightest turn grip allows at this speed: minTurnRadius when slow, v^2 / gripLateral when fast.
  // So fast bends need braking. The car keeps its heading when the keys are released.
  minTurnRadius: 8, // m, tightest turn at low speed. Smaller = sharper slow turns
  gripLateral: 7, // m/s^2 sideways grip. 7 holds a 143 m bend (the tightest) up to ~114 km/h; raise for more grip
  maxHeading: 0.6, // rad, most the car can point away from the road direction
  laneWidth: 3.5,
  roadHalfWidth: 3.5, // two lanes, centre line at x = 0, UK: drive in the left lane (x < 0)
  carHalfWidth: 0.9,
  carHalfLength: 2, // m, front (and back) of the car from its centre, for hitting roadside props
  verge: 7,
  // Road shape: straight and curve sections alternate, in 100 m chunks.
  straightSectionChunks: [1, 2] as const, // a straight lasts 100-200 m. More = calmer road
  curveSectionChunks: [1, 2] as const, // a bend lasts 100-200 m, one direction and radius. More = longer bends
  offRoadDrag: 0.6, // fraction of speed lost per second with wheels off the road

  // Health.
  startHealth: 100,
  damage: { pothole: 10, cones: 10, car: 25, oncoming: 25, tree: 35 }, // oncoming: only used if crash() is called directly; a head-on ends the run
  edgePerWheel: 5,
  wallScrape: 10, // health lost each time the car scrapes a guard rail, fence or tunnel wall

  // Crashes: keep = share of speed kept, kick = rad the car is knocked away from the obstacle.
  crash: {
    pothole: { keep: 0.94, kick: 0.02 },
    cones: { keep: 0.9, kick: 0.035 },
    car: { keep: 0.8, kick: 0.07 },
    oncoming: { keep: 0.75, kick: 0.1 },
    tree: { keep: 0.7, kick: 0.11 },
  },
  edgeKeep: 0.96, // speed kept when wheels first cross the edge line

  // Obstacles.
  clearStartM: 100, // empty road at the start
  obstaclesPerChunk: [0, 2] as const, // per 100 m, min and max
  obstacleGapM: 45, // minimum distance between obstacles, so one lane is always passable
  oncomingChance: 0.3, // per 100 m
  hazardWarnM: 70, // HUD warns when something is in your lane this close
  shiftZoneKmh: 8, // the top this-many km/h of a gear's band is the "shift up now" zone (speedometer, timing cue)
  cueAheadM: 60, // the timing cue shows a ready bar this far before a bend's marker
  // Easy difficulty (title screen, H). Hard is everything above as written.
  easy: {
    warmUpS: 15, // no sync drain for this long at the start of a run
    // Easy is tuned for the external hardware, whose buttons are slower and less precise than a keyboard.
    windowScale: 1.5, // every timing window (gear, pull-away, corner, corner marker) is this many times wider. 1 = as Hard
    earlyShiftGraceMs: 200, // replaces earlyShiftGraceMs: stick this soon before the clutch still shifts
    clockStartS: 60, // replaces clockStartS: Drive Home clock. Cut to 1 min for the demo (was 120)
    laneAssistGain: 0.08, // rad of heading per m off the lane centre, when nobody is steering (was 0.05)
    laneAssistMaxHeading: 0.08, // rad, the most the assist will point the car back towards the lane (was 0.06)
    laneAssistRate: 1.0, // per second: how quickly the assist turns the car. 0 = no assist
    // Clutch: pressing it doesn't cut the engine's power at once; the push fades out over this long.
    // Gives the stick player time to move after the clutch goes in. 0 = instant cut (as Hard).
    clutchBiteMs: 150,
    // Gas hold, for hardware that sends single W taps: one press keeps the gas on this long.
    // Each press restarts it, S cancels it, and it never runs out while the clutch is held. 0 = off.
    gasHoldMs: 2000,
    autoRestartMs: 800, // a stalled engine restarts by itself this long after the car stops
  },
  headOnAnimMs: 3600,
  homeCutsceneMs: 11000, // reaching home plays the homecoming cutscene this long before the end screen (Enter skips) // a head-on crash plays its animation this long before the end screen

  // Camera inertia (render only, ported from the MANI build). The view trails the car a little
  // when it turns, leans outward in bends and dips under braking, instead of being welded on.
  // Each lag is a time constant: bigger = slower, floatier camera; 0 = rigid.
  camera: {
    yawLagS: 0.12, // how far the view trails the car when it turns
    leanLagS: 0.25, // how quickly roll and pitch settle
    rollPerAccel: 0.006, // rad per m/s^2 of sideways force; leans outward in turns (~2 deg at full grip)
    pitchPerAccel: 0.004, // rad per m/s^2 of speeding up / braking; nose dips on the brakes
    maxRoll: 0.06, // rad (~3.4 deg)
    maxPitch: 0.05, // rad (~2.9 deg)
  },

  // Computer co-driver (sim/bot.ts): the title-screen demo. Ported from the demo-hud-ghost-inputs branch.
  bot: {
    cruiseKmh: 60, // demo speed ("medium")
    demoIdleMs: 10000, // title screen untouched this long: the demo starts
    demoStuckMs: 8000, // demo car stopped this long (it never should be): start the next lap
    demoOncomingEvery: 3, // demo keeps one oncoming car in this many, so there are gaps to overtake in
    // Demo plays like a person, not a robot: every press lands a reaction time late (so paired
    // actions come out GREAT or GOOD, now and then a MISS), and some obstacles are noticed late
    // and hit. It never hits an oncoming car: a head-on ends the run.
    demoReactMs: [40, 170], // usual reaction time range for each key press
    demoSlowChance: 0.06, // this share of presses are a slow reaction instead
    demoSlowMs: [260, 480], // a slow reaction
    demoDistractChance: 0.25, // this share of obstacles in our lane are only seen late
    demoNoticeM: 14, // a missed obstacle is noticed this close: panic brake, usually too late
    demoPanicBrakeMs: 500, // how long that panic brake lasts
    demoClockS: 140, // demo clock start: a human-paced lap takes 90-140 s, and the demo shouldn't sit at 00:00
    demoMinSync: 60, // sync drains like a real run but never below this (the drunk delay the bot is tuned for)
    passSpeedMs: 9, // m/s, the speed it assumes while overtaking from slow or stopped
    stopHoldMs: 700, // rest at a stop this long before pulling away
    shiftMarginKmh: 3, // change up this far below the top of a gear, down this far above the bottom
    shiftSettleMs: 40, // wait after the stick moves before letting the clutch up
    shiftGiveUpMs: 150, // after the gear window (and its late stretch) the clutch comes up anyway
    pullAwaySettleMs: 900, // after letting the clutch up, don't grab it again while the pull-away lands
    gripShare: 0.6, // take bends at this share of the grip limit (lower = slower, safer)
    bendBrakeMs: 300, // the brake tap into a bend
    bendSteerMs: 120, // hold the into-bend steer key at least this long when the cue opens
    brakeOverKmh: 4, // brake when this far over the safe speed
    stopDecel: 3, // m/s², how hard it plans to slow for a stop or an obstacle
    followGapM: 26, // stop this far behind an obstacle it can't get round (half that for moving traffic); far enough back to pull out round it
    dodgeMarginM: 0.5, // extra side clearance round obstacles
    passExtraM: 20, // a pass needs the right lane clear this far beyond the obstacle (and back)
    mergeGapM: 10, // after a pass, back left once the left lane is clear this far ahead
    pullOutSlack: 1.6, // a pass needs this many times the road a lane change takes at full angle (the steering ramps up)
    passedM: 8, // an obstacle counts as passed this far behind it
    stopWarnM: 80, // clutch practice: the "stopping ahead" warning comes this far before the stop
    clutchForStopKmh: 30, // coming to a stop: the bot clutch goes in below this
    steerLookS: 0.3, // read the bend this far ahead (s), to make up for the steering ramp
    laneGain: 0.12, // rad of heading per metre off the lane centre
    maxHeading: 0.18, // rad, the most it points across the road to change lane
    headingTimeS: 0.5, // how quickly it brings the heading round (smaller = twitchier)
    steerDeadband: 0.06, // steering error it lets go before pressing a key
  },

  // Title and end screens (render/scene.ts dither pass): three tones per scenery, dark to light,
  // plus the UI tint used for the frame and selection. Light sources keep their real colour.
  duotone: {
    forest: { tones: [0x06140d, 0x2f7a50, 0xb7f0c8], tint: 0x9fe8b8 },
    snow: { tones: [0x0a1420, 0x4f7896, 0xe4f2fb], tint: 0xbfe3f7 },
    mountain: { tones: [0x0b0d12, 0x4a5563, 0xd5dbe3], tint: 0xc3ccd8 },
    desert: { tones: [0x140a04, 0x8a5a2c, 0xf4d9a8], tint: 0xf0c98a },
    city: { tones: [0x0d0418, 0x7a2a8c, 0xffb8f2], tint: 0xff8ae6 },
  },
  ditherGain: 2.1, // brightens the night scene before dithering so the road and trees read

  // Drunk ranks (sim/rank.ts): S Sober, A Addled, B Boozy, C Cooked, D Drop-dead drunk.
  // Cut-offs are for S, A, B, C in that order; anything worse is D.
  rank: {
    bands: [0.8, 0.6, 0.4, 0.2], // shared 20% bands: live sync, peak BAC, Endless average sync
    timeLeft: [0.4, 0.25, 0.1, 1e-9], // Drive Home, home safe: fraction of the clock left
    distanceNotHome: [2, 2, 0.9, 0.6], // Drive Home not finished: fraction of the route (S and A need getting home)
    sdlpCm: [25, 40, 60, 90], // lane weaving (cm, within the lane the car is in), lower is better. Was [15, 25, 45, 80]
    endlessM: [3000, 2000, 1000, 500],
    endlessLevel: [8, 6, 4, 2],
    crewPct: [90, 80, 65, 50], // each player's timing %
    endlessChallengeLevel: 5,
    bonus: { noHeadOn: 500, noStalls: 500, perStreak: 100, perLevel: 100, headOn: -2000 },
  },

  // Echo Show radio relay (src/echo/relay.ts). ntfy.sh limits free messages, so send little.
  echo: {
    dStep: 0.1, // drunkenness is rounded to this before sending; only changes are sent
    minGapMs: 1000, // at most one drunkenness message per this long
  },
} as const;

export const LEFT_LANE_X = -CONFIG.laneWidth / 2;
export const RIGHT_LANE_X = CONFIG.laneWidth / 2;
