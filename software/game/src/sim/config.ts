// Every tuning constant lives here (spec: "Tuning constants"). Playtesting edits only this file.

export const CONFIG = {
  tickHz: 60,

  // Sync windows (ms). Ratings: first third PERFECT, second GREAT, last GOOD, outside MISS.
  gearWindowMs: 300,
  gearRewardCooldownMs: 4000, // anti-farming: at most one rated gear change this often
  gearFitMarginKmh: 3, // a shift only counts if the speed suits the new gear (± this)
  earlyShiftGraceMs: 50, // stick this soon BEFORE the clutch still shifts, rated GOOD (people pressing "together" are often a hair out)
  pullAwayWindowMs: 400,
  cornerWindowMs: 500,
  cornerMarkerMs: 1500, // brake and steer must both start within this long after the marker

  // Computer co-drivers (sim/bot.ts): the title-screen demo and Practice.
  bot: {
    cruiseKmh: 60, // demo speed ("medium"); also Practice when nothing else sets it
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
    demoMinSync: 60, // sync drains like a real run but never below this (the Practice level the bot is tuned for)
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

  // Practice mode: one person, one role, bots for the rest.
  practice: {
    attempts: 10, // rated actions for the practised role before the summary
    sync: 60, // drunkenness is held here (no drain, Misses don't move it): a steady, medium delay
    stopEveryM: 350, // clutch practice: the car stops this often so there are pull-aways
    stickCycle: { lo: 25, hi: 105 }, // stick practice: speed swings between these, so all gears come up
    gearTimeoutMs: 500, // stick practice: clutch in this long with no shift = a Miss (past the 400 ms window + late stretch, before the bot gives up)
  },

  // End-screen sync graph (sim/trace.ts).
  trace: {
    sampleS: 0.5, // play time between samples; smaller is smoother but fills up sooner
    maxPoints: 240, // past this, every other sample is dropped and the gap doubles
  },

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
  clockStartS: 95, // Drive Home clock (was 75; 1.5 km needed ~50 km/h average while learning)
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
  verge: 7,
  // Road shape: straight and curve sections alternate, in 100 m chunks.
  straightSectionChunks: [1, 2] as const, // a straight lasts 100-200 m. More = calmer road
  curveSectionChunks: [1, 2] as const, // a bend lasts 100-200 m, one direction and radius. More = longer bends
  offRoadDrag: 0.6, // fraction of speed lost per second with wheels off the road

  // Health.
  startHealth: 100,
  damage: { pothole: 10, cones: 10, car: 25, oncoming: 25, tree: 35 }, // oncoming: only used if crash() is called directly; a head-on ends the run
  edgePerWheel: 5,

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
    laneAssistGain: 0.05, // rad of heading per m off the lane centre, when nobody is steering
    laneAssistMaxHeading: 0.06, // rad, the most the assist will point the car back towards the lane
    laneAssistRate: 1.0, // per second: how quickly the assist turns the car. 0 = no assist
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

  // Echo Show radio relay (src/echo/relay.ts). ntfy.sh limits free messages, so send little.
  echo: {
    dStep: 0.1, // drunkenness is rounded to this before sending; only changes are sent
    minGapMs: 1000, // at most one drunkenness message per this long
  },
} as const;

export const LEFT_LANE_X = -CONFIG.laneWidth / 2;
export const RIGHT_LANE_X = CONFIG.laneWidth / 2;
