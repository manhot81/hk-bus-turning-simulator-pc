(function () {
  'use strict';

  // =========================================================================
  // 1. GLOBAL ERROR BANNER & DIAGNOSTICS
  // =========================================================================
  const errorBanner = document.getElementById('error-banner');
  function showError(ctx, err) {
    if (!errorBanner) return;
    const msg = err && err.message ? err.message : String(err);
    errorBanner.textContent = '[' + ctx + '] ' + msg;
    errorBanner.classList.remove('hidden');
  }

  window.onerror = function (msg, _src, line) {
    showError('Runtime L' + line, msg);
    return false;
  };
  window.onunhandledrejection = function (e) {
    showError('Promise', e.reason || e);
  };

  // =========================================================================
  // 2. CONSTANTS, DOM REFS & SHARED STATE
  // =========================================================================
  const LANE_W = 3.3; // Official HK Transport Department (TPDM) standard urban traffic lane width (3.3m)

  const VEHICLES = {
    bus: {
      id: 'bus',
      badge: '7m',
      label: '7m Bus',
      length: 7.0,
      width: 2.25,
      halfWidth: 1.125,
      height: 2.85,
      wheelbase: 3.8,
      zFront: -3.5,
      zRear: 3.5,
      zFrontAxle: -2.0,
      zRearAxle: 1.8,
      rearAxles: [1.8],
      doorZ: -1.28,
      wheelRadius: 0.44,
      tireWidth: 0.28,
      maxWheelAngleDeg: 45,
      steerRateDegPerSec: 65,
      centerRateDegPerSec: 110,
      maxSpeed: 25 / 3.6,
      maxRev: -8 / 3.6,
      cruiseSpeed: 9 / 3.6,
      driverEye: { x: 0.58, y: 1.88, z: -1.95 },
      chase: { dist: 11.5, height: 6.2, lookAhead: 5.0 },
      topHeight: 30,
      mirrorLayout: 'dual',
      mirrorShapeClass: 'mirror-shape-bus',
      mirrorSplit: 0.64,
      mirrors: {
        lUpper: { fov: 40, pos: [-1.565, 1.72, -3.95], target: [-2.045, 0.65, 3.5] },
        lLower: { fov: 56, pos: [-1.565, 1.38, -3.95], target: [-2.925, -0.35, 0.6] },
        rUpper: { fov: 40, pos: [1.545, 1.72, -3.80], target: [2.045, 0.65, 3.5] },
        rLower: { fov: 56, pos: [1.545, 1.38, -3.80], target: [2.925, -0.35, 0.6] },
        frontFisheye: { fov: 104, pos: [-0.56, 2.74, -3.26], target: [-0.30, 0.20, -3.95] }
      },
      dynamics: {
        specLabel: '5.5t Diesel AMT · Air-Hyd + Retarder · No Creep',
        isAmt: true,
        gasLagIn: 0.36,
        gasLagOut: 0.26,
        gasExp: 1.30,
        maxAccel: 1.82,
        revMaxAccel: 1.35,
        powerTaperKmh: 38,
        gearsKmh: [0, 15, 29, 44],
        shiftDur: 0.24,
        creepKmh: 0,
        creepAccel: 0,
        brakeDeadzone: 0.05,
        brakeLagIn: 0.28,
        brakeLagOut: 0.30,
        brakeExp: 1.75,
        retarderEnd: 0.36,
        retarderMax: 0.90,
        retarderExp: 1.35,
        maxBrake: 3.75,
        rollingDrag: 0.085,
        coastDrag: 0.14,
        amtGearEngineDrag: [0.24, 0.17, 0.13, 0.10],
        amtClutchOpenKmh: 6.5,
        amtClutchLockKmh: 10.0,
        aeroDrag: 0.0014,
        airHiss: true,
        hbApplyDur: 0.20,
        hbReleaseDelay: 0.42,
        hbReleaseRamp: 0.40,
        diveGain: 0.0068,
        squatGain: 0.0046,
        maxPitchRad: 0.040
      }
    },
    dd12: {
      id: 'dd12',
      badge: '12m',
      label: '12m Double-Deck',
      length: 12.0,
      width: 2.55,
      halfWidth: 1.275,
      height: 4.40,
      wheelbase: 6.0,
      zFront: -6.0,
      zRear: 6.0,
      zFrontAxle: -3.65,
      zRearAxle: 2.35,
      rearAxles: [1.70, 3.05], // Authentic HK 3-axle double-decker tandem rear bogie
      doorZ: -4.85,
      wheelRadius: 0.50,
      tireWidth: 0.30,
      maxWheelAngleDeg: 46,
      steerRateDegPerSec: 60,
      centerRateDegPerSec: 100,
      maxSpeed: 28 / 3.6,
      maxRev: -7 / 3.6,
      cruiseSpeed: 9 / 3.6,
      driverEye: { x: 0.68, y: 1.92, z: -4.75 }, // Front overhang cab position (Enviro500 MMC)
      chase: { dist: 17.5, height: 9.2, lookAhead: 5.5 },
      topHeight: 38,
      mirrorLayout: 'dual',
      mirrorShapeClass: 'mirror-shape-bus',
      mirrorSplit: 0.62,
      mirrors: {
        lUpper: { fov: 36, pos: [-1.795, 2.05, -6.50], target: [-2.425, 0.70, 6.0] },
        lLower: { fov: 62, pos: [-1.795, 1.68, -6.50], target: [-3.425, -0.45, 0.2] },
        rUpper: { fov: 36, pos: [1.755, 2.05, -6.25], target: [2.425, 0.70, 6.0] },
        rLower: { fov: 62, pos: [1.755, 1.68, -6.25], target: [3.425, -0.45, 0.2] },
        frontFisheye: { fov: 100, pos: [-0.26, 3.15, -7.15], target: [0.0, 0.0, -6.55] }
      },
      dynamics: {
        specLabel: '18t Diesel · Air Brake + Voith Retarder',
        gasLagIn: 0.56,
        gasLagOut: 0.35,
        gasExp: 1.38,
        maxAccel: 1.42,
        revMaxAccel: 1.00,
        powerTaperKmh: 36,
        gearsKmh: [0, 13, 25, 38],
        shiftDur: 0.32,
        creepKmh: 4.4,
        creepAccel: 0.52,
        brakeDeadzone: 0.06,
        brakeLagIn: 0.36,
        brakeLagOut: 0.40,
        brakeExp: 1.80,
        retarderEnd: 0.38,
        retarderMax: 0.85,
        retarderExp: 1.35,
        maxBrake: 3.25,
        rollingDrag: 0.08,
        coastDrag: 0.16,
        aeroDrag: 0.0016,
        airHiss: true,
        hbApplyDur: 0.24,
        hbReleaseDelay: 0.52,
        hbReleaseRamp: 0.45,
        diveGain: 0.0085,
        squatGain: 0.0055,
        maxPitchRad: 0.044
      }
    },
    van: {
      id: 'van',
      badge: 'VAN',
      label: 'HiAce Van',
      length: 4.85,
      width: 1.78,
      halfWidth: 0.89,
      height: 2.05,
      wheelbase: 2.70,
      zFront: -2.425,
      zRear: 2.425,
      zFrontAxle: -1.35,
      zRearAxle: 1.35,
      rearAxles: [1.35],
      doorZ: -0.25,
      wheelRadius: 0.35,
      tireWidth: 0.22,
      maxWheelAngleDeg: 40,
      steerRateDegPerSec: 72,
      centerRateDegPerSec: 120,
      maxSpeed: 32 / 3.6,
      maxRev: -10 / 3.6,
      cruiseSpeed: 9 / 3.6,
      driverEye: { x: 0.44, y: 1.48, z: -1.15 },
      chase: { dist: 8.8, height: 4.9, lookAhead: 4.2 },
      topHeight: 24,
      mirrorLayout: 'dual',
      mirrorShapeClass: 'mirror-shape-van',
      mirrorSplit: 0.72,
      mirrors: {
        lUpper: { fov: 36, pos: [-1.14, 1.38, -1.78], target: [-1.67, 0.58, 2.5] },
        lLower: { fov: 56, pos: [-1.14, 1.18, -1.78], target: [-2.14, -0.25, 0.7] },
        rUpper: { fov: 36, pos: [1.14, 1.38, -1.78], target: [1.67, 0.58, 2.5] },
        rLower: { fov: 56, pos: [1.14, 1.18, -1.78], target: [2.14, -0.25, 0.7] },
        frontFisheye: { fov: 96, pos: [-0.18, 2.25, -3.30], target: [0.0, 0.0, -2.90] }
      },
      dynamics: {
        specLabel: '2.4t Turbo Diesel · Vacuum Disc/Drum',
        gasLagIn: 0.22,
        gasLagOut: 0.18,
        gasExp: 1.24,
        maxAccel: 2.48,
        revMaxAccel: 1.78,
        powerTaperKmh: 42,
        gearsKmh: [0, 18, 34, 54],
        shiftDur: 0.17,
        creepKmh: 6.2,
        creepAccel: 1.02,
        brakeLagIn: 0.12,
        brakeLagOut: 0.14,
        brakeExp: 1.38,
        retarderEnd: 0,
        retarderMax: 0,
        maxBrake: 6.4,
        rollingDrag: 0.12,
        coastDrag: 0.48,
        aeroDrag: 0.0018,
        airHiss: false,
        diveGain: 0.0055,
        squatGain: 0.0040,
        maxPitchRad: 0.035
      }
    },
    car: {
      id: 'car',
      badge: 'CAR',
      label: '4-Door Car',
      length: 4.55,
      width: 1.78,
      halfWidth: 0.89,
      height: 1.46,
      wheelbase: 2.65,
      zFront: -2.275,
      zRear: 2.275,
      zFrontAxle: -1.32,
      zRearAxle: 1.33,
      rearAxles: [1.33],
      doorZ: -0.20,
      wheelRadius: 0.32,
      tireWidth: 0.21,
      maxWheelAngleDeg: 37,
      steerRateDegPerSec: 78,
      centerRateDegPerSec: 130,
      maxSpeed: 36 / 3.6,
      maxRev: -10 / 3.6,
      cruiseSpeed: 9 / 3.6,
      driverEye: { x: 0.40, y: 1.18, z: -0.15 }, // Seated behind sculpted hood/bonnet
      chase: { dist: 7.8, height: 4.1, lookAhead: 4.0 },
      topHeight: 22,
      mirrorLayout: 'single',
      mirrorShapeClass: 'mirror-shape-car',
      mirrorSplit: 1.0,
      mirrors: {
        lUpper: { fov: 32, pos: [-1.08, 0.98, -0.98], target: [-1.71, 0.50, 2.5] },
        lLower: null,
        rUpper: { fov: 32, pos: [1.08, 0.98, -0.98], target: [1.71, 0.50, 2.5] },
        rLower: null,
        frontFisheye: { fov: 94, pos: [0.0, 2.05, -3.10], target: [0.0, 0.0, -2.75] }
      },
      dynamics: {
        specLabel: '1.45t Petrol Auto · Hydraulic Discs',
        gasLagIn: 0.10,
        gasLagOut: 0.12,
        gasExp: 1.18,
        maxAccel: 3.35,
        revMaxAccel: 2.15,
        powerTaperKmh: 48,
        gearsKmh: [0, 22, 42, 65],
        shiftDur: 0.11,
        creepKmh: 5.8,
        creepAccel: 0.92,
        brakeLagIn: 0.06,
        brakeLagOut: 0.07,
        brakeExp: 1.30,
        retarderEnd: 0,
        retarderMax: 0,
        maxBrake: 8.2,
        rollingDrag: 0.10,
        coastDrag: 0.36,
        aeroDrag: 0.0014,
        airHiss: false,
        diveGain: 0.0040,
        squatGain: 0.0030,
        maxPitchRad: 0.028
      }
    }
  };

  let currentVehicleId = 'bus';
  const BUS = Object.assign({}, VEHICLES.bus);

  const SCENARIOS = [
    { name: 'Left 90° Tight Corner', turnDir: -1, turnDeg: -90, curbRadius: 2.4, exitLanes: 2, targetLaneIdx: 0, isSCurve: false, tip: 'Tight left corner: approach at ~9 km/h, start turning left when the kerb passes the left door.' },
    { name: 'Left 90° Wide Junction', turnDir: -1, turnDeg: -90, curbRadius: 4.5, exitLanes: 2, targetLaneIdx: 0, isSCurve: false, tip: 'Wide left junction: keep a smooth, gentle arc and watch the L MIRROR for rear wheel clearance.' },
    { name: 'Right 90° Junction', turnDir: 1, turnDeg: 90, curbRadius: 3.2, exitLanes: 2, targetLaneIdx: 1, isSCurve: false, tip: 'Right turn: move forward until your shoulder passes the center line before turning right into the exit lane.' },
    { name: 'Left Gentle Curve', turnDir: -1, turnDeg: -50, curbRadius: 6.0, exitLanes: 2, targetLaneIdx: 0, isSCurve: false, tip: 'Gentle curve: small steady steering angle (-15° to -25°) keeps both wheels cleanly centered.' },
    { name: 'Chicane / S-Bend', turnDir: -1, turnDeg: -65, curbRadius: 3.6, exitLanes: 2, targetLaneIdx: 0, isSCurve: true, tip: 'S-Bend: commit early on the first left, then unwind smoothly through 0° before the counter-steer.' },
    { name: 'Tight Estate Turn', turnDir: -1, turnDeg: -105, curbRadius: 2.2, exitLanes: 2, targetLaneIdx: 0, isSCurve: false, tip: 'Estate turn: use full steering lock cleanly and monitor the L MIRROR Min/Max curb distance.' },
    { name: 'Give Way Left (T-Junction)', turnDir: -1, turnDeg: -90, curbRadius: 2.6, exitLanes: 2, targetLaneIdx: 0, isGiveWay: true, giveWayType: 't-left', tip: 'HK Give Way Left (讓路左轉): slow down & stop at the double broken Give Way line, hold Look R (X) to check oncoming main-road traffic, then sweep cleanly into the nearside left lane.' },
    { name: 'Give Way Right (T-Junction)', turnDir: 1, turnDeg: 90, curbRadius: 2.8, exitLanes: 2, targetLaneIdx: 1, isGiveWay: true, giveWayType: 't-right', tip: 'HK Give Way Right (讓路右轉): yield at the double broken line, check BOTH Right (X) and Left (Z) for a clear gap in both lanes, pull past the centerline, then turn into the far lane.' },
    { name: 'Give Way Left (Slip Road)', turnDir: -1, turnDeg: -52, curbRadius: 3.2, exitLanes: 2, targetLaneIdx: 0, isGiveWay: true, giveWayType: 'slip-left', tip: 'HK Give Way Slip Road (讓路左轉匯入): angle along the slip lane, yield at the double broken line while checking Right (X) for main-road traffic, and merge smoothly without clipping the kerb or splitter island.' },
    { name: 'Large S-Curve (Left → Right)', turnDir: -1, turnDeg: -105, curbRadius: 11.0, exitLanes: 2, targetLaneIdx: 0, isLargeSCurve: true, curveRadius: 14.5, curveSweepDeg: 105, transitionLen: 10.0, tip: 'Large S-Curve (Left → Right 大S彎): hold a steady ~10–14 km/h through the sweeping left bend watching L MIRROR, let the MOZA return force unwind smoothly through the 10m straight, then feed right lock watching R MIRROR.' },
    { name: 'Large S-Curve (Right → Left)', turnDir: 1, turnDeg: 105, curbRadius: 11.0, exitLanes: 2, targetLaneIdx: 0, isLargeSCurve: true, curveRadius: 14.5, curveSweepDeg: 105, transitionLen: 10.0, tip: 'Large S-Curve (Right → Left 大S彎): enter the sweeping right bend watching R MIRROR and oncoming lane clearance, unwind smoothly across the 10m straight, then commit into the sweeping left bend watching L MIRROR.' },
    { name: 'HKSM Sha Tin Driving Centre (沙田駕院)', turnDir: -1, turnDeg: -90, curbRadius: 8.0, exitLanes: 2, targetLaneIdx: 0, isHksmShatin: true, tip: 'HKSM Sha Tin Safety Driving Centre (沙田安全駕駛中心 · 138 Sha Tin Wai Rd): Free-drive the 440m outer circuit, North S-Curve, Central Roundabout, Give Way junctions, S/L Parking Bays, Narrow 3-Point Turn, and 7m/12m Bus Bays — or click any Zone button to jump directly there.' },
    { name: 'HKSM Bus Exam — 麗豪線 (Regal Riverside)', turnDir: -1, turnDeg: -90, curbRadius: 10.0, exitLanes: 3, targetLaneIdx: 0, isBusExamRoute: true, examRouteId: 'laiho', tip: 'Official HKSM Apr 2025 麗豪線 · HK CSDI 1:1000 Real Survey (5.7 km, Data: LandsD iB1000): Exact ±10cm surveyed kerbs, traffic islands, Shing Mun River & real-height 3D Sha Tin buildings.' },
    { name: 'HKSM Bus Exam — 新田圍線 (Sun Tin Wai)', turnDir: -1, turnDeg: -90, curbRadius: 10.0, exitLanes: 3, targetLaneIdx: 0, isBusExamRoute: true, examRouteId: 'suntinwai', tip: 'Official HKSM Apr 2025 新田圍線 · HK CSDI 1:1000 Real Survey (7.5 km, Data: LandsD iB1000): Exact ±10cm surveyed kerbs, traffic islands, real Sun Tin Wai Roundabout & real-height 3D Sha Tin buildings.' },
    { name: 'Turning Practice — 麗豪線 (2-Lane Real Map)', turnDir: -1, turnDeg: -90, curbRadius: 11.0, exitLanes: 2, targetLaneIdx: 0, isBusExamRoute: true, examRouteId: 'laiho_1lane', tip: '2-Lane Bus-Optimized Turning Practice (麗豪線 · 2線巴士轉彎專練): Uniform 2-lane bus corridor (7.7m wide, zero traffic) keeping every real Sha Tin OSM corner with bus-optimized kerb radii (11.0m local / 12.5m arterial) verified for 7m & 12m double-deck buses. Click any checkpoint to jump 38m before that corner!' },
    { name: 'Turning Practice — 新田圍線 (2-Lane Real Map)', turnDir: -1, turnDeg: -90, curbRadius: 11.0, exitLanes: 2, targetLaneIdx: 0, isBusExamRoute: true, examRouteId: 'suntinwai_1lane', tip: '2-Lane Bus-Optimized Turning Practice (新田圍線 · 2線巴士轉彎專練): Uniform 2-lane bus corridor (7.7m wide, zero traffic) keeping every real Sha Tin OSM corner with bus-optimized kerb radii (11.0m local / 12.5m arterial) & smooth Ø26.0m Sun Tin Wai Roundabout verified for 7m & 12m buses. Click any checkpoint to jump 38m before that corner!' },
    { name: 'Hill Stop & Start Practice (1:10 斜路停車及開車)', turnDir: -1, turnDeg: 0, curbRadius: 3.0, exitLanes: 2, targetLaneIdx: 0, isHillStart: true, hillGrade: 0.10, tip: 'HK Hill Stop & Start (斜路停車及開車 · 1:10 10% 斜坡): Stop inside a Hill Stop Bay, pull Handbrake (P) [Key P], build 25–45% Gas until BITING, then release (P) to climb smoothly with zero rollback!' },
    { name: 'HKSM L-Parking Practice (香港駕駛學院 L位泊車)', turnDir: -1, turnDeg: -90, curbRadius: 2.0, exitLanes: 2, targetLaneIdx: 0, isHksmLPark: true, tip: 'HKSM L-Parking (香港駕駛學院 L位泊車): Drive past the L-bay mouth until your reference clears the corner pole, select R, reverse smoothly watching BOTH lower wing mirrors & red/white corner poles, straighten inside the yellow box, stop & pull Handbrake (P)!' },
    { name: 'HKSM 3-Point Turn Practice (香港駕駛學院 窄路掉頭)', turnDir: 1, turnDeg: 180, curbRadius: 2.0, exitLanes: 2, targetLaneIdx: 0, isHksm3Pt: true, tip: 'HKSM 3-Point Turn (香港駕駛學院 窄路掉頭): Move 1 — Signal Right (E) & full right lock toward right kerb (stop ~30cm short); Move 2 — Select R & full left lock reversing toward left kerb; Move 3 — Select D & turn right out through the green Exit Gate in 3 moves with zero kerb hits!' },
    { name: 'HKSM Part B Exam: L-Parking → 3-Point Turn (乙部綜合試：泊位+掉頭)', turnDir: -1, turnDeg: 180, curbRadius: 2.0, exitLanes: 2, targetLaneIdx: 0, isHksmPartB: true, tip: 'HKSM Part B Combined Exam (乙部綜合試 · 同區泊位+掉頭): Stage 1 — Reverse cleanly into the L-Bay & pull Handbrake (P). Stage 2 — Release (P), drive out of the L-Bay and IMMEDIATELY perform the 3-Point Turn right on the same road outside the bay in ≤3 moves, then exit South through the green Finish Gate!' }
  ];

  // Quick-spawn points for Scenario 17: Hill Stop & Start Practice (1:10 slope)
  const HILL_ZONES = {
    bottom: { id: 'bottom', label: '1. Bottom Approach (0%)', z: 36.0, handbrake: false },
    bay1:   { id: 'bay1',   label: '2. Stop Bay 1 (1:10 · (P))', z: 9.5,  handbrake: true },
    bay2:   { id: 'bay2',   label: '3. Stop Bay 2 (1:10 · (P))', z: -10.5, handbrake: true }
  };
  let activeHillZone = 'bottom';
  const hillState = {
    phase: 'approach', // 'approach' | 'stopped' | 'ready' | 'launching' | 'passed' | 'fault'
    launchStartZ: null,
    maxRollbackM: 0,
    cleanStarts: 0,
    lastResultText: '',
    lastResultTone: 'emerald',
    faultAlerted: false
  };

  // Quick-spawn modes for Scenario 18: HKSM L-Parking Practice (L位泊車)
  const LPARK_ZONES = {
    left_approach:  { id: 'left_approach',  label: '1. Left L-Bay Approach (左L前駛)',  side: -1, readyRev: false },
    left_ready:     { id: 'left_ready',     label: '2. Left L-Bay Ready-R (左L倒車)',   side: -1, readyRev: true },
    right_approach: { id: 'right_approach', label: '3. Right L-Bay Approach (右L前駛)', side: 1,  readyRev: false },
    right_ready:    { id: 'right_ready',    label: '4. Right L-Bay Ready-R (右L倒車)',  side: 1,  readyRev: true }
  };
  let activeLParkZone = 'left_approach';
  const lParkState = {
    phase: 'approach', // 'approach' | 'reversing' | 'in_bay' | 'passed'
    moves: 0,
    curDir: 0,
    lastCountedDir: 0,
    dirDistM: 0,
    startedReverse: false,
    hits: 0,
    onHit: false,
    passes: 0,
    allInBay: false,
    angleErrDeg: 90,
    leftGapCm: 999,
    rightGapCm: 999,
    rearGapCm: 999,
    minWallCm: 999,
    lastResultText: ''
  };

  // Quick-spawn width presets for Scenario 19: HKSM 3-Point Turn Practice (窄路掉頭)
  const THREE_PT_ZONES = {
    standard: { id: 'standard', label: '1. Standard HKSM (標準考場闊度)', mode: 'standard' },
    tight:    { id: 'tight',    label: '2. Tight Pro (收窄進階挑戰)',     mode: 'tight' },
    wide:     { id: 'wide',     label: '3. Wide Warm-up (寬闊熱身)',      mode: 'wide' }
  };
  let activeThreePtZone = 'standard';
  const threePtState = {
    phase: 'move1', // 'move1' | 'move2' | 'move3' | 'passed'
    moves: 0,
    curDir: 0,
    lastCountedDir: 0,
    dirDistM: 0,
    hits: 0,
    onHit: false,
    passes: 0,
    signaledRight: false,
    drySteerCount: 0,
    drySteerAccumDeg: 0,
    lastSteerDeg: 0,
    lastDryWarnMs: 0,
    turnedDeg: 0,
    leftClearCm: 999,
    rightClearCm: 999,
    lastResultText: ''
  };

  // Quick-spawn modes for Scenario 20: HKSM Part B Combined Exam (沙田實場乙部綜合試：由上往下駛入 → 退左入左L位 → 左轉出位 9.1m×25m 掉頭)
  const PARTB_ZONES = {
    left_standard:  { id: 'left_standard',  label: '1. 沙田實場 · 左L泊位 + 9.1m掉頭 (Left Bay)',   side: -1, mode: 'standard', jumpStage2: false },
    stage2_jump:    { id: 'stage2_jump',    label: '2. 沙田實場 · 直跳第二關 9.1m掉頭 (Stage 2)',    side: -1, mode: 'standard', jumpStage2: true },
    left_tight:     { id: 'left_tight',     label: '3. 進階挑戰 · 左L泊位 + 8.8m收窄掉頭 (Tight)',  side: -1, mode: 'tight',    jumpStage2: false },
    right_standard: { id: 'right_standard', label: '4. 右L泊位練習 · Right L + 9.1m掉頭 (Mirror)',  side: 1,  mode: 'standard', jumpStage2: false }
  };
  let activePartBZone = 'left_standard';
  const partBState = {
    phase: 's1_approach', // 's1_approach' | 's1_reversing' | 's1_in_bay' | 's2_transit' | 's2_move1' | 's2_move2' | 's2_move3' | 'passed'
    s1Moves: 0,
    s1Hits: 0,
    s1AngleDeg: 90,
    s1Done: false,
    s1StartedRev: false,
    s2Moves: 0,
    s2Hits: 0,
    s2SignaledRight: false,
    s2DrySteer: 0,
    drySteerAccumDeg: 0,
    lastSteerDeg: 0,
    lastDryWarnMs: 0,
    curDir: 0,
    lastCountedDir: 0,
    dirDistM: 0,
    onHit: false,
    totalHits: 0,
    passes: 0,
    allInBay: false,
    angleErrDeg: 90,
    leftGapCm: 999,
    rightGapCm: 999,
    rearGapCm: 999,
    minWallCm: 999,
    tpLeftClearCm: 999,
    tpRightClearCm: 999,
    turnedDeg: 0,
    lastResultText: ''
  };

  // Quick-spawn points inside the HKSM Sha Tin Safety Driving Centre compound
  const SHATIN_ZONES = {
    gate: { id: 'gate', label: 'Main Gate / South Blvd', x: 24.0, z: 43.85, heading: Math.PI },
    roundabout: { id: 'roundabout', label: 'Central Roundabout', x: -1.85, z: 24.5, heading: -Math.PI / 2 },
    scurve: { id: 'scurve', label: 'North S-Curve', x: -65.85, z: -22.0, heading: -Math.PI / 2 },
    parking: { id: 'parking', label: 'S & L Parking Arena', x: -25.0, z: 23.0, heading: Math.PI },
    turn3pt: { id: 'turn3pt', label: '3-Point Turn Zone', x: -49.0, z: -22.0, heading: 0, busX: -28.0, busZ: -19.0 },
    busbay: { id: 'busbay', label: 'Bus & Heavy Vehicle Bay', x: 42.0, z: -12.5, heading: Math.PI }
  };

  const MIRROR_SIZES = ['L', 'XL', 'M', 'Off'];
  const GEARS = ['R', 'N', 'D'];

  // DOM References
  const viewportEl = document.getElementById('viewport');
  const glCanvas = document.getElementById('glCanvas');
  const controlsEl = document.getElementById('controls');
  const vehicleBadge = document.getElementById('vehicleBadge');
  const vehicleSelect = document.getElementById('vehicleSelect');
  const scenarioSelect = document.getElementById('scenarioSelect');
  const camModeBtns = document.querySelectorAll('.cam-mode-btn');
  const toggleSound = document.getElementById('toggleSound');
  const toggleFisheye = document.getElementById('toggleFisheye');
  const trafficSelect = document.getElementById('trafficSelect');
  const getTrafficMode = () => (trafficSelect ? (trafficSelect.value || 'normal') : 'normal');
  const isTrafficEnabled = () => getTrafficMode() !== 'off';
  let activeExamTrafficSpawner = null;
  const toggleTrails = document.getElementById('toggleTrails');
  const toggleRefs = document.getElementById('toggleRefs');
  const mirrorSizeBtn = document.getElementById('mirrorSizeBtn');
  const toggleControlsBtn = document.getElementById('toggleControlsBtn');
  const resetBtn = document.getElementById('resetBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const btnLookLeft = document.getElementById('btnLookLeft');
  const btnLookRight = document.getElementById('btnLookRight');

  const examNavBanner = document.getElementById('examNavBanner');
  const examRouteTag = document.getElementById('examRouteTag');
  const examProgressText = document.getElementById('examProgressText');
  const examNextTurn = document.getElementById('examNextTurn');
  const examRoadTip = document.getElementById('examRoadTip');
  const examSignalRow = document.getElementById('examSignalRow');
  const hudTlRed = document.getElementById('hudTlRed');
  const hudTlAmb = document.getElementById('hudTlAmb');
  const hudTlGrn = document.getElementById('hudTlGrn');
  const hudTlLabel = document.getElementById('hudTlLabel');
  const hudTlDist = document.getElementById('hudTlDist');

  const compoundMinimapWrap = document.getElementById('compoundMinimapWrap');
  const minimapTitleBadge = document.getElementById('minimapTitleBadge');
  const compoundMinimapCanvas = document.getElementById('compoundMinimapCanvas');
  const compoundMinimapCtx = compoundMinimapCanvas ? compoundMinimapCanvas.getContext('2d') : null;
  const compoundZoneLabel = document.getElementById('compoundZoneLabel');
  const toggleMinimapBtn = document.getElementById('toggleMinimapBtn');
  const compoundZonesPanel = document.getElementById('compoundZonesPanel');
  const compoundZonesTitle = document.getElementById('compoundZonesTitle');
  const compoundZonesGrid = document.getElementById('compoundZonesGrid');
  let zoneSpawnBtns = document.querySelectorAll('.zone-spawn-btn');
  let activeExamCheckpointIdx = 0;
  let examRouteCompleted = false;

  const wheelSetupBtn = document.getElementById('wheelSetupBtn');
  const wheelStatusDot = document.getElementById('wheelStatusDot');
  const wheelStatusLabel = document.getElementById('wheelStatusLabel');
  const inputSourceBadge = document.getElementById('inputSourceBadge');
  const hudGear = document.getElementById('hudGear');

  const leftMirrorFrame = document.getElementById('leftMirrorFrame');
  const rightMirrorFrame = document.getElementById('rightMirrorFrame');
  const leftMirrorCanvas = document.getElementById('leftMirrorCanvas');
  const rightMirrorCanvas = document.getElementById('rightMirrorCanvas');
  const leftMirrorCtx = leftMirrorCanvas ? leftMirrorCanvas.getContext('2d') : null;
  const rightMirrorCtx = rightMirrorCanvas ? rightMirrorCanvas.getContext('2d') : null;
  const leftBadge = document.getElementById('leftBadge');
  const rightBadge = document.getElementById('rightBadge');
  const leftMirrorMinMax = document.getElementById('leftMirrorMinMax');
  const rightMirrorMinMax = document.getElementById('rightMirrorMinMax');
  const frontFisheyeFrame = document.getElementById('frontFisheyeFrame');
  const frontFisheyeCanvas = document.getElementById('frontFisheyeCanvas');
  const frontFisheyeCtx = frontFisheyeCanvas ? frontFisheyeCanvas.getContext('2d') : null;
  const frontBadge = document.getElementById('frontBadge');

  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const speedText = document.getElementById('speedText');
  const clearText = document.getElementById('clearText');
  const hudYellowBadge = document.getElementById('hudYellowBadge');
  const hudDoubleWhiteBadge = document.getElementById('hudDoubleWhiteBadge');
  const hudRedLightBadge = document.getElementById('hudRedLightBadge');
  const tipText = document.getElementById('tipText');

  const wheelWrap = document.getElementById('wheelWrap');
  const wheelSvg = document.getElementById('wheelSvg');
  const wheelCenterBadge = document.getElementById('wheelCenterBadge');
  const steerSlider = document.getElementById('steerSlider');
  const steerBtns = document.querySelectorAll('.steer-btn');
  const gearBtns = document.querySelectorAll('.gear-btn');
  const gasBarFill = document.getElementById('gasBarFill');
  const gasEffBarFill = document.getElementById('gasEffBarFill');
  const brakeBarFill = document.getElementById('brakeBarFill');
  const brakeEffBarFill = document.getElementById('brakeEffBarFill');
  const gasPct = document.getElementById('gasPct');
  const brakePct = document.getElementById('brakePct');
  const powertrainStateBadge = document.getElementById('powertrainStateBadge');
  const vehicleDynamicsSpec = document.getElementById('vehicleDynamicsSpec');
  const toggleCreep = document.getElementById('toggleCreep');
  const toggleCreepWrap = document.getElementById('toggleCreepWrap');
  let userCreepPref = true;

  const hudSignalLeft = document.getElementById('hudSignalLeft');
  const hudSignalRight = document.getElementById('hudSignalRight');
  const btnSignalLeft = document.getElementById('btnSignalLeft');
  const btnSignalHazard = document.getElementById('btnSignalHazard');
  const btnSignalRight = document.getElementById('btnSignalRight');
  const hudHandbrake = document.getElementById('hudHandbrake');
  const btnHandbrake = document.getElementById('btnHandbrake');
  const handbrakeIcon = document.getElementById('handbrakeIcon');
  const handbrakeBtnState = document.getElementById('handbrakeBtnState');

  const btnGas = document.getElementById('btnGas');
  const btnBrake = document.getElementById('btnBrake');
  const btnRev = document.getElementById('btnRev');
  const btnCruise = document.getElementById('btnCruise');

  const telemetryDetails = document.getElementById('telemetryDetails');
  const logRunBtn = document.getElementById('logRunBtn');
  const clearStatsBtn = document.getElementById('clearStatsBtn');
  const leftNowStat = document.getElementById('leftNowStat');
  const leftMinStat = document.getElementById('leftMinStat');
  const leftMaxStat = document.getElementById('leftMaxStat');
  const rightNowStat = document.getElementById('rightNowStat');
  const rightMinStat = document.getElementById('rightMinStat');
  const rightMaxStat = document.getElementById('rightMaxStat');
  const yellowTouchStat = document.getElementById('yellowTouchStat');
  const doubleWhiteTouchStat = document.getElementById('doubleWhiteTouchStat');
  const yellowTouchLive = document.getElementById('yellowTouchLive');
  const doubleWhiteTouchLive = document.getElementById('doubleWhiteTouchLive');
  const runHistoryList = document.getElementById('runHistoryList');
  const mirrorOutInSlider = document.getElementById('mirrorOutInSlider');
  const mirrorOutInVal = document.getElementById('mirrorOutInVal');
  const mirrorUpDownSlider = document.getElementById('mirrorUpDownSlider');
  const mirrorUpDownVal = document.getElementById('mirrorUpDownVal');
  const resetMirrorAimBtn = document.getElementById('resetMirrorAimBtn');

  let activeShatinZone = 'gate';

  // Wheel Modal Elements
  const wheelModal = document.getElementById('wheelModal');
  const closeWheelModalBtn = document.getElementById('closeWheelModalBtn');
  const modalDeviceCount = document.getElementById('modalDeviceCount');
  const modalStatusMsg = document.getElementById('modalStatusMsg');
  const hwEnabledCheck = document.getElementById('hwEnabledCheck');
  const autoDetectMozaBtn = document.getElementById('autoDetectMozaBtn');
  const swapPedalsBtn = document.getElementById('swapPedalsBtn');
  const resetWheelProfileBtn = document.getElementById('resetWheelProfileBtn');

  const steerInvertCheck = document.getElementById('steerInvertCheck');
  const throttleInvertCheck = document.getElementById('throttleInvertCheck');
  const brakeInvertCheck = document.getElementById('brakeInvertCheck');
  const steerBindSummary = document.getElementById('steerBindSummary');
  const throttleBindSummary = document.getElementById('throttleBindSummary');
  const brakeBindSummary = document.getElementById('brakeBindSummary');
  const modalSteerPreview = document.getElementById('modalSteerPreview');
  const modalGasPreview = document.getElementById('modalGasPreview');
  const modalBrakePreview = document.getElementById('modalBrakePreview');
  const bindSteerBtn = document.getElementById('bindSteerBtn');
  const bindThrottleBtn = document.getElementById('bindThrottleBtn');
  const bindBrakeBtn = document.getElementById('bindBrakeBtn');

  const pitHouseLockSelect = document.getElementById('pitHouseLockSelect');
  const pitHouseLockVal = document.getElementById('pitHouseLockVal');
  const simLockSelect = document.getElementById('simLockSelect');
  const simLockVal = document.getElementById('simLockVal');
  const steerDzSlider = document.getElementById('steerDzSlider');
  const steerDzVal = document.getElementById('steerDzVal');
  const pedalDzSlider = document.getElementById('pedalDzSlider');
  const pedalDzVal = document.getElementById('pedalDzVal');
  const steerGammaSlider = document.getElementById('steerGammaSlider');
  const steerGammaVal = document.getElementById('steerGammaVal');
  const throttleGammaSlider = document.getElementById('throttleGammaSlider');
  const throttleGammaVal = document.getElementById('throttleGammaVal');
  const btnBindActions = document.querySelectorAll('.btn-bind-action');
  const rawDeviceInspector = document.getElementById('rawDeviceInspector');

  // MOZA WebHID FFB Elements
  const ffbStatusPill = document.getElementById('ffbStatusPill');
  const ffbStatusDetail = document.getElementById('ffbStatusDetail');
  const ffbConnectBtn = document.getElementById('ffbConnectBtn');
  const ffbTestBtn = document.getElementById('ffbTestBtn');
  const ffbStopBtn = document.getElementById('ffbStopBtn');
  const ffbEnabledCheck = document.getElementById('ffbEnabledCheck');
  const ffbInvertCheck = document.getElementById('ffbInvertCheck');
  const ffbTorqueBar = document.getElementById('ffbTorqueBar');
  const ffbTorqueVal = document.getElementById('ffbTorqueVal');
  const ffbStrengthSlider = document.getElementById('ffbStrengthSlider');
  const ffbStrengthVal = document.getElementById('ffbStrengthVal');
  const ffbStaticSlider = document.getElementById('ffbStaticSlider');
  const ffbStaticVal = document.getElementById('ffbStaticVal');
  const ffbDampingSlider = document.getElementById('ffbDampingSlider');
  const ffbDampingVal = document.getElementById('ffbDampingVal');
  const ffbCurbJoltSlider = document.getElementById('ffbCurbJoltSlider');
  const ffbCurbJoltVal = document.getElementById('ffbCurbJoltVal');
  const ffbCopyDiagBtn = document.getElementById('ffbCopyDiagBtn');
  const ffbDiagOutput = document.getElementById('ffbDiagOutput');

  // Shared Three.js & App Variables
  let renderer = null;
  let scene = null;
  let mainCam = null;
  let busGroup = null;
  let cabShellGroup = null;
  let driverDashGroup = null;
  let roadGroup = null;
  let groundMesh = null;
  let trafficGroup = null;
  let trafficCars = [];
  let refsGroup = null;
  let mirrorStalkGroup = null;
  let brakeLightMat = null;
  let leftSignalMat = null;
  let rightSignalMat = null;
  let leftDashSignalMat = null;
  let rightDashSignalMat = null;
  let handbrakeDashMat = null;
  let frontWheelPivots = [];
  let wheelMeshes = [];
  let mirrorCams = { lUpper: null, lLower: null, rUpper: null, rLower: null, frontFisheye: null };
  let busMudguardGeom = null;
  let busTowelGeom = null;
  let leftTrailLine = null;
  let rightTrailLine = null;

  let cssW = 800;
  let cssH = 500;
  let lastTime = 0;
  let roadData = null;
  let currentScenarioId = 0;
  let cameraMode = 'chase';
  let mirrorSizeMode = 'L';
  let fisheyeEnabled = true;
  let isInitialized = false;
  let contextLost = false;
  let wheelModalOpen = false;
  let lastInspectorUpdate = 0;
  let headYawRad = 0;

  let audioCtx = null;

  const keys = {};
  const controls = {
    holdGas: false,
    holdBrake: false,
    holdRev: false,
    holdLookLeft: false,
    holdLookRight: false,
    cruiseOn: false,
    draggingWheel: false,
    lastWheelAngle: 0,
    gear: 'D'
  };

  const busState = {
    rx: -LANE_W / 2,
    rz: 31.0 + BUS.zRearAxle,
    heading: -Math.PI / 2,
    speed: 0,
    wheelSpin: 0,
    steerDeg: 0,
    targetSteerDeg: null,
    // Realistic per-vehicle powertrain, pedal & suspension state
    digGasPedal: 0,
    digBrakePedal: 0,
    effGas: 0,
    effBrake: 0,
    autoGear: 1,
    shiftTimer: 0,
    creepArmed: false,
    runStarted: false,
    accelMps2: 0,
    pitchRad: 0,
    peakBrakeForHiss: 0,
    lastHissMs: 0,
    // Turn signal (indicator) state: 'off' | 'left' | 'right' | 'hazard'
    signalMode: 'off',
    signalTimer: 0,
    signalLit: false,
    signalCancelArmed: false,
    // Handbrake / parking brake state (handbrakeEff 0..1 models pneumatic spring-brake chamber fill & release lag)
    handbrakeOn: false,
    handbrakeEff: 0,
    hbReleaseTimer: 0
  };

  function resetPowertrainState() {
    busState.digGasPedal = 0;
    busState.digBrakePedal = 0;
    busState.effGas = 0;
    busState.effBrake = 0;
    busState.autoGear = 1;
    busState.shiftTimer = 0;
    busState.creepArmed = false;
    busState.runStarted = false;
    busState.accelMps2 = 0;
    busState.pitchRad = 0;
    busState.peakBrakeForHiss = 0;
    busState.signalMode = 'off';
    busState.signalTimer = 0;
    busState.signalLit = false;
    busState.signalCancelArmed = false;
    busState.handbrakeOn = false;
    busState.handbrakeEff = 0;
    busState.hbReleaseTimer = 0;
    if (gasBarFill) gasBarFill.style.width = '0%';
    if (gasEffBarFill) gasEffBarFill.style.width = '0%';
    if (brakeBarFill) brakeBarFill.style.width = '0%';
    if (brakeEffBarFill) brakeEffBarFill.style.width = '0%';
    if (gasPct) gasPct.textContent = '0%';
    if (brakePct) brakePct.textContent = '0%';
    if (powertrainStateBadge) {
      powertrainStateBadge.textContent = 'IDLE';
      powertrainStateBadge.className = 'text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-900 border border-slate-600 text-slate-300 truncate';
    }
    if (typeof syncTurnSignalVisuals === 'function') syncTurnSignalVisuals();
    if (typeof syncHandbrakeUI === 'function') syncHandbrakeUI();
  }

  const trails = { front: [], rear: [] };
  let lastTrailPos = { x: 0, z: 0 };

  const telemetry = {
    clearLeft: 9.99,
    clearRight: 9.99,
    curbHit: false,
    curbHitAlerted: false,
    trafficHit: false,
    trafficHitAlerted: false,
    yellowLineTouches: 0,
    doubleWhiteTouches: 0,
    onYellowLine: false,
    onDoubleWhiteLine: false,
    redLightViolations: 0,
    redLightAlertTimer: 0,
    seeded: false,
    leftMin: Infinity,
    leftMax: -Infinity,
    rightMin: Infinity,
    rightMax: -Infinity
  };
  const runLogs = [];

  // MOZA Input Manager
  const moza = new window.MozaInputManager({
    onAction: handleHardwareAction,
    onProfileChanged: () => syncModalFromProfile()
  });

  // MOZA WebHID Force Feedback Manager
  const ffb = window.MozaFfbManager
    ? new window.MozaFfbManager({
        onStatusChange: () => updateFfbStatusUI()
      })
    : null;

  // =========================================================================
  // 3. PROCEDURAL VEHICLE ENGINE SOUND, TURN SIGNAL RELAY & CABIN AUDIO
  // =========================================================================
  let masterGain = null;
  let soundEnabled = true;
  try {
    const savedSnd = localStorage.getItem('hkBusSimSoundOn');
    if (savedSnd === '0' || savedSnd === 'false') soundEnabled = false;
  } catch (_e) { /* ignore storage errors */ }

  const ENGINE_PROFILES = {
    bus: {
      // 7m Toyota Coaster 4.0L Diesel — deep, smooth cabin bass hum (46–106 Hz)
      idleRpm: 720,
      shiftRpm: 2150,
      maxRpm: 2450,
      baseHzIdle: 46,
      baseHzMax: 106,
      mainRatio: 1.5,
      harmRatio: 2.0,
      mainType: 'triangle',
      subGain: 0.62,
      mainGain: 0.30,
      harmGain: 0.14,
      throbHzIdle: 11.5,
      throbHzMax: 24.0,
      throbDepthIdle: 0.085,
      throbDepthRev: 0.025,
      rumbleGain: 0.14,
      rumbleLpIdle: 88,
      rumbleLpLoad: 145,
      lpIdle: 108,
      lpLoad: 205,
      retarderFreq: 105,
      retarderGain: 0.032,
      baseVol: 0.28,
      loadVol: 0.16,
      rpmTauUp: 0.42,
      rpmTauDown: 0.55
    },
    dd12: {
      // 12m Enviro500 MMC 8.9L Heavy Diesel — extra deep, velvety rear-engine bass (38–86 Hz)
      idleRpm: 600,
      shiftRpm: 1850,
      maxRpm: 2100,
      baseHzIdle: 38,
      baseHzMax: 86,
      mainRatio: 1.5,
      harmRatio: 2.0,
      mainType: 'triangle',
      subGain: 0.68,
      mainGain: 0.28,
      harmGain: 0.13,
      throbHzIdle: 9.8,
      throbHzMax: 20.0,
      throbDepthIdle: 0.095,
      throbDepthRev: 0.028,
      rumbleGain: 0.16,
      rumbleLpIdle: 76,
      rumbleLpLoad: 128,
      lpIdle: 92,
      lpLoad: 168,
      retarderFreq: 96,
      retarderGain: 0.045,
      baseVol: 0.31,
      loadVol: 0.17,
      rpmTauUp: 0.55,
      rpmTauDown: 0.68
    },
    van: {
      // HiAce 2.8L Diesel — smooth warm medium-deep diesel hum (54–126 Hz)
      idleRpm: 760,
      shiftRpm: 2650,
      maxRpm: 3000,
      baseHzIdle: 54,
      baseHzMax: 126,
      mainRatio: 1.5,
      harmRatio: 2.0,
      mainType: 'triangle',
      subGain: 0.52,
      mainGain: 0.32,
      harmGain: 0.15,
      throbHzIdle: 12.5,
      throbHzMax: 26.0,
      throbDepthIdle: 0.065,
      throbDepthRev: 0.02,
      rumbleGain: 0.10,
      rumbleLpIdle: 100,
      rumbleLpLoad: 165,
      lpIdle: 130,
      lpLoad: 255,
      retarderFreq: 0,
      retarderGain: 0,
      baseVol: 0.24,
      loadVol: 0.15,
      rpmTauUp: 0.26,
      rpmTauDown: 0.36
    },
    car: {
      // 4-Door 1.5L Petrol Auto — silky quiet smooth cabin purr (58–142 Hz)
      idleRpm: 700,
      shiftRpm: 3200,
      maxRpm: 3900,
      baseHzIdle: 58,
      baseHzMax: 142,
      mainRatio: 1.5,
      harmRatio: 2.0,
      mainType: 'sine',
      subGain: 0.48,
      mainGain: 0.28,
      harmGain: 0.12,
      throbHzIdle: 14.0,
      throbHzMax: 28.0,
      throbDepthIdle: 0.02,
      throbDepthRev: 0.008,
      rumbleGain: 0.04,
      rumbleLpIdle: 95,
      rumbleLpLoad: 150,
      lpIdle: 118,
      lpLoad: 240,
      retarderFreq: 0,
      retarderGain: 0,
      baseVol: 0.19,
      loadVol: 0.14,
      rpmTauUp: 0.18,
      rpmTauDown: 0.26
    }
  };

  const engineAudio = {
    started: false,
    vehicleId: null,
    rpm: 720,
    outGain: null,
    modGain: null,
    lpFilter1: null,
    lpFilter2: null,
    subOsc: null,
    mainOsc: null,
    harmOsc: null,
    subGain: null,
    mainGain: null,
    harmGain: null,
    throbOsc: null,
    throbDepthGain: null,
    rumbleSrc: null,
    rumbleFilter: null,
    rumbleGain: null,
    retOsc: null,
    retGain: null
  };

  function ensureAudioContext() {
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!audioCtx) {
        audioCtx = new AudioCtor();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(soundEnabled ? 0.72 : 0.0, audioCtx.currentTime);
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch (_e) {
      return null;
    }
  }

  function setSoundEnabled(on, persist) {
    soundEnabled = !!on;
    if (toggleSound) toggleSound.checked = soundEnabled;
    if (persist) {
      try { localStorage.setItem('hkBusSimSoundOn', soundEnabled ? '1' : '0'); } catch (_e) { /* ignore */ }
    }
    if (soundEnabled) ensureAudioContext();
    if (audioCtx && masterGain) {
      const now = audioCtx.currentTime;
      masterGain.gain.setTargetAtTime(soundEnabled ? 0.72 : 0.0, now, 0.035);
    }
  }

  function applyEngineProfileTypes(vehId) {
    if (!engineAudio.started || !audioCtx) return;
    const p = ENGINE_PROFILES[vehId] || ENGINE_PROFILES.bus;
    engineAudio.vehicleId = vehId;
    const now = audioCtx.currentTime;
    try {
      engineAudio.mainOsc.type = p.mainType;
      engineAudio.subGain.gain.setTargetAtTime(p.subGain, now, 0.08);
      engineAudio.mainGain.gain.setTargetAtTime(p.mainGain, now, 0.08);
      engineAudio.harmGain.gain.setTargetAtTime(p.harmGain, now, 0.08);
      engineAudio.rumbleFilter.frequency.setTargetAtTime(p.rumbleLpIdle, now, 0.08);
      engineAudio.lpFilter1.frequency.setTargetAtTime(p.lpIdle, now, 0.08);
      engineAudio.lpFilter2.frequency.setTargetAtTime(p.lpIdle * 1.05, now, 0.08);
    } catch (_e) { /* ignore */ }
  }

  function ensureEngineAudio() {
    if (engineAudio.started) return true;
    const ctx = ensureAudioContext();
    if (!ctx || !masterGain) return false;
    try {
      const p = ENGINE_PROFILES[currentVehicleId] || ENGINE_PROFILES.bus;
      const now = ctx.currentTime;

      const outGain = ctx.createGain();
      outGain.gain.setValueAtTime(0.0001, now);
      outGain.connect(masterGain);

      // Dual-stage 24 dB/oct Butterworth lowpass (Q = 0.707) — removes all high-frequency buzz & harshness
      const lpFilter1 = ctx.createBiquadFilter();
      lpFilter1.type = 'lowpass';
      lpFilter1.frequency.setValueAtTime(p.lpIdle, now);
      lpFilter1.Q.setValueAtTime(0.707, now);

      const lpFilter2 = ctx.createBiquadFilter();
      lpFilter2.type = 'lowpass';
      lpFilter2.frequency.setValueAtTime(p.lpIdle * 1.05, now);
      lpFilter2.Q.setValueAtTime(0.707, now);

      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(1.0, now);

      lpFilter1.connect(lpFilter2);
      lpFilter2.connect(modGain);
      modGain.connect(outGain);

      // Smooth bass core: pure sine fundamental + mellow triangle 1.5x diesel body + soft sine 2x warmth
      const subOsc = ctx.createOscillator();
      const mainOsc = ctx.createOscillator();
      const harmOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      mainOsc.type = p.mainType;
      harmOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(p.baseHzIdle, now);
      mainOsc.frequency.setValueAtTime(p.baseHzIdle * p.mainRatio, now);
      harmOsc.frequency.setValueAtTime(p.baseHzIdle * p.harmRatio, now);

      const subGain = ctx.createGain();
      const mainGain = ctx.createGain();
      const harmGain = ctx.createGain();
      subGain.gain.setValueAtTime(p.subGain, now);
      mainGain.gain.setValueAtTime(p.mainGain, now);
      harmGain.gain.setValueAtTime(p.harmGain, now);

      subOsc.connect(subGain); subGain.connect(lpFilter1);
      mainOsc.connect(mainGain); mainGain.connect(lpFilter1);
      harmOsc.connect(harmGain); harmGain.connect(lpFilter1);

      // Gentle slow diesel idle thrum LFO (gives warm rhythmic heavy-engine idle without any high frequencies)
      const throbOsc = ctx.createOscillator();
      throbOsc.type = 'sine';
      throbOsc.frequency.setValueAtTime(p.throbHzIdle, now);
      const throbDepthGain = ctx.createGain();
      throbDepthGain.gain.setValueAtTime(p.throbDepthIdle, now);
      throbOsc.connect(throbDepthGain);
      throbDepthGain.connect(modGain.gain);

      // Deep brown-noise cabin/exhaust air rumble (strictly low-passed <= 165 Hz, zero hiss or clatter)
      const sr = ctx.sampleRate || 44100;
      const nLen = Math.floor(sr * 2.0);
      const nBuf = ctx.createBuffer(1, nLen, sr);
      const ch = nBuf.getChannelData(0);
      let lastBrown = 0;
      for (let i = 0; i < nLen; i++) {
        const w = Math.random() * 2 - 1;
        lastBrown = (lastBrown + 0.025 * w) / 1.025;
        ch[i] = Math.max(-1, Math.min(1, lastBrown * 3.8));
      }
      // Seamless loop crossfade over last 2048 samples so looping never clicks
      const fadeLen = Math.min(2048, Math.floor(nLen * 0.05));
      for (let i = 0; i < fadeLen; i++) {
        const t = i / fadeLen;
        ch[nLen - fadeLen + i] = ch[nLen - fadeLen + i] * (1 - t) + ch[i] * t;
      }
      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = nBuf;
      rumbleSrc.loop = true;
      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.setValueAtTime(p.rumbleLpIdle, now);
      rumbleFilter.Q.setValueAtTime(0.65, now);
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.setValueAtTime(p.rumbleGain * 0.6, now);
      rumbleSrc.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(outGain);

      // Deep, smooth hydraulic retarder deceleration hum (pure sine, routed through lpFilter2)
      const retOsc = ctx.createOscillator();
      retOsc.type = 'sine';
      retOsc.frequency.setValueAtTime(p.retarderFreq || 100, now);
      const retGain = ctx.createGain();
      retGain.gain.setValueAtTime(0.0, now);
      retOsc.connect(retGain);
      retGain.connect(lpFilter2);

      subOsc.start(now);
      mainOsc.start(now);
      harmOsc.start(now);
      throbOsc.start(now);
      rumbleSrc.start(now);
      retOsc.start(now);

      Object.assign(engineAudio, {
        started: true,
        vehicleId: currentVehicleId,
        rpm: p.idleRpm,
        outGain, modGain, lpFilter1, lpFilter2,
        subOsc, mainOsc, harmOsc,
        subGain, mainGain, harmGain,
        throbOsc, throbDepthGain,
        rumbleSrc, rumbleFilter, rumbleGain,
        retOsc, retGain
      });
      return true;
    } catch (_e) {
      return false;
    }
  }

  function updateEngineSound(dt, pt, gasAmount, brakeAmount) {
    if (!soundEnabled) return;
    if (!engineAudio.started) {
      if (!ensureEngineAudio()) return;
    }
    if (!audioCtx || audioCtx.state !== 'running') return;
    if (engineAudio.vehicleId !== currentVehicleId) {
      applyEngineProfileTypes(currentVehicleId);
    }

    const p = ENGINE_PROFILES[currentVehicleId] || ENGINE_PROFILES.bus;
    const dyn = BUS.dynamics || VEHICLES.bus.dynamics;
    const absKmh = Math.abs(busState.speed) * 3.6;
    const effGas = busState.effGas || 0;
    const now = audioCtx.currentTime;

    if (wheelModalOpen || document.hidden) {
      engineAudio.outGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    // Compute smooth, heavy-flywheel target RPM based on gear (N / D1..D4 / R), speed, throttle, shift dip & Hill-Start load
    let targetRpm = p.idleRpm;
    if (controls.gear === 'N') {
      const revIn = Math.max(effGas, gasAmount * 0.80);
      targetRpm = p.idleRpm + revIn * (p.maxRpm - p.idleRpm) * 0.72;
    } else if (controls.gear === 'R' || busState.speed < -0.15) {
      const revRatio = Math.min(1, absKmh / 14.0);
      const slip = effGas * 380 * Math.max(0, 1 - absKmh / 8.0);
      targetRpm = p.idleRpm + revRatio * (p.shiftRpm - p.idleRpm) * 0.78 + slip;
    } else {
      const gears = (dyn.gearsKmh && dyn.gearsKmh.length >= 4) ? dyn.gearsKmh : [0, 15, 29, 44];
      const gIdx = Math.max(0, Math.min(gears.length - 1, (busState.autoGear || 1) - 1));
      const gTop = gIdx < gears.length - 1 ? gears[gIdx + 1] : Math.max(58, gears[gIdx] + 22);
      const gFloor = gIdx === 0 ? 0 : gears[gIdx] * 0.52;
      const inGearFrac = Math.max(0, Math.min(1.08, (absKmh - gFloor) / Math.max(8, gTop - gFloor)));
      const gearBaseRpm = p.idleRpm + inGearFrac * (p.shiftRpm - p.idleRpm);
      // Smooth torque-converter & Hill-Start biting-point load against Handbrake (P)
      const hbHolding = busState.handbrakeOn || busState.handbrakeEff > 0.25;
      const hbSlip = hbHolding ? 520 : 340;
      const tcSlip = effGas * hbSlip * Math.max(0, 1 - absKmh / 16.0);
      const shiftDip = (busState.shiftTimer > 0) ? -220 : 0;
      targetRpm = Math.max(p.idleRpm, gearBaseRpm + tcSlip + shiftDip);
    }
    targetRpm = Math.max(p.idleRpm * 0.95, Math.min(p.maxRpm, targetRpm));

    const tau = targetRpm > engineAudio.rpm ? p.rpmTauUp : p.rpmTauDown;
    engineAudio.rpm += (targetRpm - engineAudio.rpm) * (1 - Math.exp(-dt / Math.max(0.04, tau)));

    const rpmNorm = Math.max(0, Math.min(1, (engineAudio.rpm - p.idleRpm) / Math.max(300, p.maxRpm - p.idleRpm)));
    const load = Math.max(effGas, (busState.handbrakeOn || busState.handbrakeEff > 0.25) && gasAmount > 0.05 ? gasAmount * 0.8 : 0);

    // Smooth, deep cabin fundamental frequency (strictly low-frequency range)
    const baseHz = p.baseHzIdle + rpmNorm * (p.baseHzMax - p.baseHzIdle);
    engineAudio.subOsc.frequency.setTargetAtTime(baseHz, now, 0.055);
    engineAudio.mainOsc.frequency.setTargetAtTime(baseHz * p.mainRatio, now, 0.055);
    engineAudio.harmOsc.frequency.setTargetAtTime(baseHz * p.harmRatio, now, 0.055);

    // Subtle harmonic warmth swells softly under torque load while keeping bass dominant
    engineAudio.harmGain.gain.setTargetAtTime(p.harmGain * (0.75 + 0.55 * load), now, 0.07);

    // Slow idle thrum tapers smoothly into a steady velvety drone at driving RPM
    const throbHz = p.throbHzIdle + rpmNorm * (p.throbHzMax - p.throbHzIdle);
    const throbDepth = p.throbDepthIdle + rpmNorm * (p.throbDepthRev - p.throbDepthIdle);
    engineAudio.throbOsc.frequency.setTargetAtTime(throbHz, now, 0.06);
    engineAudio.throbDepthGain.gain.setTargetAtTime(Math.max(0.005, throbDepth), now, 0.08);

    // Dual-stage 24 dB/oct lowpass stays warm & deep across all RPMs
    const cutoff = p.lpIdle + (p.lpLoad - p.lpIdle) * Math.min(1, rpmNorm * 0.62 + load * 0.52);
    engineAudio.lpFilter1.frequency.setTargetAtTime(cutoff, now, 0.065);
    engineAudio.lpFilter2.frequency.setTargetAtTime(cutoff * 1.05, now, 0.065);

    // Deep low-passed brown-noise cabin/exhaust air rumble (never bright or hissy)
    const rumbleLvl = p.rumbleGain * (0.55 + 0.45 * rpmNorm + 0.55 * load);
    const rumbleCut = p.rumbleLpIdle + (p.rumbleLpLoad - p.rumbleLpIdle) * Math.min(1, rpmNorm * 0.6 + load * 0.5);
    engineAudio.rumbleGain.gain.setTargetAtTime(rumbleLvl, now, 0.07);
    engineAudio.rumbleFilter.frequency.setTargetAtTime(rumbleCut, now, 0.07);

    // Deep, smooth hydraulic retarder deceleration hum during bus braking above ~4 km/h
    if (p.retarderGain > 0 && pt && pt.inRetarderBand && absKmh > 3.5 && brakeAmount > 0.04) {
      const spdFrac = Math.min(1, absKmh / 32.0);
      engineAudio.retOsc.frequency.setTargetAtTime(p.retarderFreq * (0.85 + 0.55 * spdFrac), now, 0.07);
      engineAudio.retGain.gain.setTargetAtTime(p.retarderGain * spdFrac, now, 0.08);
    } else {
      engineAudio.retGain.gain.setTargetAtTime(0.0, now, 0.09);
    }

    // Warm comfortable cabin volume (slightly softer in Chase/Top exterior views)
    const viewScale = cameraMode === 'driver' ? 1.0 : (cameraMode === 'top' ? 0.68 : 0.88);
    const totalVol = (p.baseVol + p.loadVol * (rpmNorm * 0.48 + load * 0.62)) * viewScale;
    engineAudio.outGain.gain.setTargetAtTime(totalVol, now, 0.06);
  }

  function playHandbrakeSound(engaged, isAirBrake) {
    try {
      if (!soundEnabled) return;
      const ctx = ensureAudioContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;

      if (isAirBrake) {
        // Authentic HK bus pneumatic spring-brake air exhaust (engage) / chamber pressurization hiss (release)
        const dur = engaged ? 0.26 : 0.55;
        const sr = ctx.sampleRate || 44100;
        const len = Math.max(1, Math.floor(sr * dur));
        const buf = ctx.createBuffer(1, len, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * (engaged ? 0.42 : 0.55)));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(engaged ? 1400 : 1850, now);
        filter.Q.setValueAtTime(1.2, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(engaged ? 0.22 : 0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        src.start(now);
      } else if (engaged) {
        // Mechanical car/van handbrake ratchet zip (4 crisp clicks)
        for (let i = 0; i < 4; i++) {
          const t = now + i * 0.024;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(920 + i * 110, t);
          osc.frequency.exponentialRampToValueAtTime(340, t + 0.015);
          gain.gain.setValueAtTime(0.18, t);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.017);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(t);
          osc.stop(t + 0.019);
        }
      } else {
        // Mechanical handbrake release click
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.045);
        gain.gain.setValueAtTime(0.20, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.055);
      }
    } catch (_e) {
      // Ignore audio autoplay blocks
    }
  }

  function playSignalRelayClick(isOn, isCancelClick) {
    try {
      if (!soundEnabled) return;
      const ctx = ensureAudioContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const isBus = (currentVehicleId === 'bus' || currentVehicleId === 'dd12');

      // Layer 1: Authentic mechanical flasher relay solenoid "TICK" (on) / "TOCK" (off) body tone
      const osc = ctx.createOscillator();
      const bodyFilter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = isCancelClick
        ? 560
        : (isOn ? (isBus ? 1320 : 1160) : (isBus ? 920 : 810));
      const dur = isCancelClick ? 0.042 : 0.032;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.36, now + dur);

      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.setValueAtTime(baseFreq * 1.15, now);
      bodyFilter.Q.setValueAtTime(2.2, now);

      const peak = isCancelClick ? 0.32 : (isOn ? 0.30 : 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.0025);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(bodyFilter);
      bodyFilter.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.005);

      // Layer 2: Crisp mechanical relay contact snap impulse so TICK-TOCK cuts clearly through diesel engine idle!
      const snapDur = isCancelClick ? 0.022 : 0.015;
      const sr = ctx.sampleRate || 44100;
      const sLen = Math.max(1, Math.floor(sr * snapDur));
      const sBuf = ctx.createBuffer(1, sLen, sr);
      const sCh = sBuf.getChannelData(0);
      for (let i = 0; i < sLen; i++) {
        sCh[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sLen * 0.28));
      }
      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = sBuf;
      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'bandpass';
      snapFilter.frequency.setValueAtTime(isCancelClick ? 1450 : (isOn ? 2750 : 1950), now);
      snapFilter.Q.setValueAtTime(2.0, now);
      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(isCancelClick ? 0.28 : (isOn ? 0.24 : 0.17), now);
      snapGain.gain.exponentialRampToValueAtTime(0.0008, now + snapDur);

      snapSrc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(masterGain);
      snapSrc.start(now);
    } catch (_e) {
      // Ignore audio autoplay blocks
    }
  }

  function playAirBrakeHiss(intensity) {
    try {
      if (!soundEnabled) return;
      const nowMs = performance.now();
      if (nowMs - busState.lastHissMs < 750) return;
      busState.lastHissMs = nowMs;
      const ctx = ensureAudioContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const dur = 0.14 + Math.min(0.10, intensity * 0.10);
      const sr = ctx.sampleRate || 44100;
      const len = Math.max(1, Math.floor(sr * dur));
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, now);
      filter.Q.setValueAtTime(1.4, now);
      const gain = ctx.createGain();
      const peak = Math.min(0.16, 0.06 + intensity * 0.10);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start(now);
    } catch (_e) {
      // Ignore audio autoplay blocks
    }
  }

  function playCurbThump() {
    try {
      if (!soundEnabled) return;
      const ctx = ensureAudioContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch (_e) {
      // Ignore audio autoplay blocks
    }
  }

  function playLineTouchBeep(isDoubleWhite) {
    try {
      if (!soundEnabled) return;
      const ctx = ensureAudioContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isDoubleWhite ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(isDoubleWhite ? 740 : 520, now);
      if (isDoubleWhite) {
        osc.frequency.setValueAtTime(580, now + 0.055);
      }
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch (_e) {
      // Ignore audio autoplay blocks
    }
  }

  // =========================================================================
  // 4. COORDINATE & MATH HELPERS
  // =========================================================================
  function getBusCenter() {
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);
    return {
      x: busState.rx + fX * BUS.zRearAxle,
      z: busState.rz + fZ * BUS.zRearAxle
    };
  }

  function localToWorld(lx, lz) {
    const c = getBusCenter();
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);
    const rX = -fZ;
    const rZ = fX;
    return {
      x: c.x + rX * lx + fX * (-lz),
      z: c.z + rZ * lx + fZ * (-lz)
    };
  }

  function distToSeg(p, a, b) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz;
    if (l2 === 0) return Math.hypot(p.x - a.x, p.z - a.z);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
    return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
  }

  function distToPoly(p, pts, maxBest) {
    if (!pts || pts.length < 2) return Infinity;
    if (pts.length >= 4 && maxBest !== undefined && Number.isFinite(maxBest)) {
      let bb = pts._bbox;
      if (!bb) {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < pts.length; i++) {
          const x = pts[i].x, z = pts[i].z;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        bb = { minX, maxX, minZ, maxZ };
        pts._bbox = bb;
      }
      const dx = p.x < bb.minX ? bb.minX - p.x : (p.x > bb.maxX ? p.x - bb.maxX : 0);
      const dz = p.z < bb.minZ ? bb.minZ - p.z : (p.z > bb.maxZ ? p.z - bb.maxZ : 0);
      if (dx * dx + dz * dz >= maxBest * maxBest) return Infinity;
    }
    let best = maxBest !== undefined ? maxBest : Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSeg(p, pts[i], pts[i + 1]);
      if (d < best) best = d;
    }
    return best;
  }

  // =========================================================================
  // 5. UI HELPERS (Gear, Cruise, Mirror Size, Telemetry, MOZA Modal)
  // =========================================================================
  function updateHudGearBadge() {
    if (!hudGear) return;
    const g = controls.gear;
    hudGear.textContent = g === 'D' ? `D${busState.autoGear || 1}` : g;
    hudGear.className =
      g === 'D'
        ? 'font-extrabold px-1.5 py-0.2 rounded bg-emerald-700/90 text-white text-[10px] tabular-nums'
        : g === 'R'
          ? 'font-extrabold px-1.5 py-0.2 rounded bg-amber-600/90 text-white text-[10px]'
          : 'font-extrabold px-1.5 py-0.2 rounded bg-slate-600 text-white text-[10px]';
  }

  function setGear(g) {
    if (!GEARS.includes(g)) return;
    const prev = controls.gear;
    controls.gear = g;
    if (g !== 'D' && controls.cruiseOn) setCruise(false);
    if (g === 'N') {
      busState.creepArmed = false;
    } else if (prev !== g) {
      busState.autoGear = 1;
      busState.shiftTimer = 0;
    }

    gearBtns.forEach((btn) => {
      btn.classList.remove('gear-active-d', 'gear-active-n', 'gear-active-r');
      if (btn.dataset.gear === g) {
        btn.classList.add(`gear-active-${g.toLowerCase()}`);
      }
    });

    updateHudGearBadge();
  }

  function shiftGear(delta) {
    const idx = GEARS.indexOf(controls.gear);
    const next = Math.max(0, Math.min(GEARS.length - 1, idx + delta));
    setGear(GEARS[next]);
  }

  const SIGNAL_ON_SEC = 0.35;
  const SIGNAL_CYCLE_SEC = 0.69; // ~87 flashes/min (authentic HK / ECE turn signal cadence)

  function syncTurnSignalVisuals() {
    const m = busState.signalMode;
    const lit = !!busState.signalLit;
    const leftActive = m === 'left' || m === 'hazard';
    const rightActive = m === 'right' || m === 'hazard';
    const leftOn = leftActive && lit;
    const rightOn = rightActive && lit;

    if (leftSignalMat) leftSignalMat.color.setHex(leftOn ? 0xffb300 : 0x78350f);
    if (rightSignalMat) rightSignalMat.color.setHex(rightOn ? 0xffb300 : 0x78350f);
    if (leftDashSignalMat) leftDashSignalMat.color.setHex(leftOn ? 0x22c55e : 0x14532d);
    if (rightDashSignalMat) rightDashSignalMat.color.setHex(rightOn ? 0x22c55e : 0x14532d);

    if (hudSignalLeft) {
      hudSignalLeft.className = leftOn
        ? 'text-xs font-extrabold leading-none text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.95)]'
        : leftActive
          ? 'text-xs font-extrabold leading-none text-emerald-900'
          : 'text-xs font-extrabold leading-none text-slate-600';
    }
    if (hudSignalRight) {
      hudSignalRight.className = rightOn
        ? 'text-xs font-extrabold leading-none text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.95)]'
        : rightActive
          ? 'text-xs font-extrabold leading-none text-emerald-900'
          : 'text-xs font-extrabold leading-none text-slate-600';
    }

    if (btnSignalLeft) {
      const isLeftBtnLit = m === 'left' && lit;
      btnSignalLeft.className = m === 'left'
        ? (isLeftBtnLit
            ? 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-emerald-600 border border-emerald-300 text-white text-[11px] font-extrabold shadow-[0_0_10px_rgba(16,185,129,0.65)]'
            : 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-emerald-950 border border-emerald-600 text-emerald-300 text-[11px] font-extrabold')
        : 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-extrabold';
    }
    if (btnSignalRight) {
      const isRightBtnLit = m === 'right' && lit;
      btnSignalRight.className = m === 'right'
        ? (isRightBtnLit
            ? 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-emerald-600 border border-emerald-300 text-white text-[11px] font-extrabold shadow-[0_0_10px_rgba(16,185,129,0.65)]'
            : 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-emerald-950 border border-emerald-600 text-emerald-300 text-[11px] font-extrabold')
        : 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-extrabold';
    }
    if (btnSignalHazard) {
      const isHazLit = m === 'hazard' && lit;
      btnSignalHazard.className = m === 'hazard'
        ? (isHazLit
            ? 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-rose-600 border border-amber-300 text-white text-[11px] font-extrabold shadow-[0_0_10px_rgba(244,63,94,0.7)]'
            : 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-rose-950 border border-rose-500 text-rose-200 text-[11px] font-extrabold')
        : 'min-h-[34px] flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-extrabold';
    }
  }

  function setTurnSignal(mode, isAutoCancel) {
    const next = ['off', 'left', 'right', 'hazard'].includes(mode) ? mode : 'off';
    const prev = busState.signalMode;
    busState.signalMode = next;
    busState.signalCancelArmed = false;
    busState.signalTimer = 0;

    if (next === 'off') {
      busState.signalLit = false;
      if (prev !== 'off') playSignalRelayClick(false, !!isAutoCancel);
    } else {
      busState.signalLit = true;
      // Arm auto-cancel immediately if driver already turned past 14 deg before tapping signal
      if (next === 'left' && busState.steerDeg <= -14) busState.signalCancelArmed = true;
      if (next === 'right' && busState.steerDeg >= 14) busState.signalCancelArmed = true;
      playSignalRelayClick(true, false);
    }
    syncTurnSignalVisuals();
  }

  function toggleTurnSignal(mode) {
    if (busState.signalMode === mode) {
      setTurnSignal('off', false);
    } else {
      setTurnSignal(mode, false);
    }
  }

  function updateTurnSignals(dt) {
    const m = busState.signalMode;
    if (m === 'off') {
      if (busState.signalLit) {
        busState.signalLit = false;
        syncTurnSignalVisuals();
      }
      return;
    }

    // Authentic steering stalk auto-cancel (arms past +/-14 deg wheel angle, cancels when unwinding to +/-6.5 deg)
    if (m === 'left') {
      if (busState.steerDeg <= -14) {
        busState.signalCancelArmed = true;
      } else if (busState.signalCancelArmed && busState.steerDeg >= -6.5) {
        setTurnSignal('off', true);
        return;
      }
    } else if (m === 'right') {
      if (busState.steerDeg >= 14) {
        busState.signalCancelArmed = true;
      } else if (busState.signalCancelArmed && busState.steerDeg <= 6.5) {
        setTurnSignal('off', true);
        return;
      }
    }

    busState.signalTimer = (busState.signalTimer + dt) % SIGNAL_CYCLE_SEC;
    const nextLit = busState.signalTimer < SIGNAL_ON_SEC;
    if (nextLit !== busState.signalLit) {
      busState.signalLit = nextLit;
      playSignalRelayClick(nextLit, false);
      syncTurnSignalVisuals();
    }
  }

  function syncHandbrakeUI() {
    const on = !!busState.handbrakeOn;
    const releasing = !on && (busState.handbrakeEff > 0.05);
    if (handbrakeDashMat) handbrakeDashMat.color.setHex(on ? 0xf43f5e : (releasing ? 0xf59e0b : 0x450a0a));
    if (hudHandbrake) hudHandbrake.classList.toggle('hidden', !on && !releasing);
    if (btnHandbrake) {
      btnHandbrake.className = on
        ? 'w-full min-h-[38px] flex items-center justify-between px-3 rounded-xl bg-rose-700 hover:bg-rose-600 border border-rose-300 text-white text-xs font-extrabold shadow-[0_0_12px_rgba(244,63,94,0.65)] transition-colors'
        : (releasing
          ? 'w-full min-h-[38px] flex items-center justify-between px-3 rounded-xl bg-amber-700 hover:bg-amber-600 border border-amber-300 text-amber-50 text-xs font-extrabold shadow-[0_0_10px_rgba(245,158,11,0.55)] transition-colors'
          : 'w-full min-h-[38px] flex items-center justify-between px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-extrabold shadow-sm transition-colors');
    }
    if (handbrakeIcon) {
      handbrakeIcon.className = on
        ? 'inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-rose-950 border border-rose-200 text-[10px] font-extrabold text-rose-100'
        : (releasing
          ? 'inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-amber-950 border border-amber-200 text-[10px] font-extrabold text-amber-100'
          : 'inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-extrabold text-slate-300');
    }
    if (handbrakeBtnState) {
      handbrakeBtnState.textContent = on ? 'ENGAGED · [P]' : (releasing ? 'RELEASING...' : 'OFF · [P]');
      handbrakeBtnState.className = on
        ? 'text-[10px] font-mono font-extrabold text-rose-100'
        : (releasing ? 'text-[10px] font-mono font-extrabold text-amber-100' : 'text-[10px] font-mono text-slate-400');
    }
  }

  function setHandbrake(on, silent) {
    const next = !!on;
    const changed = next !== busState.handbrakeOn;
    const dyn = BUS.dynamics || VEHICLES.bus.dynamics;
    busState.handbrakeOn = next;
    if (silent) {
      busState.handbrakeEff = next ? 1 : 0;
      busState.hbReleaseTimer = 0;
    } else if (changed) {
      if (next) {
        busState.hbReleaseTimer = 0;
      } else {
        // Pneumatic spring-brake chamber pressurization delay before parking shoes begin retracting
        busState.hbReleaseTimer = dyn.hbReleaseDelay !== undefined ? dyn.hbReleaseDelay : 0.04;
      }
    }
    if (next && controls.cruiseOn) setCruise(false);
    if (changed && !silent) {
      const isAir = !!(BUS.dynamics && BUS.dynamics.airHiss);
      playHandbrakeSound(next, isAir);
    }
    syncHandbrakeUI();
  }

  function toggleHandbrake() {
    setHandbrake(!busState.handbrakeOn, false);
  }

  function handleHardwareAction(action) {
    if (wheelModalOpen) return;
    if (action === 'shiftUp') shiftGear(1);
    else if (action === 'shiftDown') shiftGear(-1);
    else if (action === 'signalLeft') toggleTurnSignal('left');
    else if (action === 'signalRight') toggleTurnSignal('right');
    else if (action === 'signalHazard') toggleTurnSignal('hazard');
    else if (action === 'toggleHandbrake') toggleHandbrake();
    else if (action === 'cycleCam') {
      const order = ['chase', 'driver', 'top'];
      setCameraMode(order[(order.indexOf(cameraMode) + 1) % order.length]);
    } else if (action === 'reset') resetScenario();
    else if (action === 'logRun') logCurrentRun();
    else if (action === 'toggleCruise') setCruise(!controls.cruiseOn);
  }

  function setCruise(on) {
    controls.cruiseOn = !!on;
    if (controls.cruiseOn && controls.gear !== 'D') setGear('D');
    if (controls.cruiseOn && busState.handbrakeOn) setHandbrake(false, false);
    if (!btnCruise) return;
    btnCruise.classList.toggle('cruise-active', controls.cruiseOn);
    const sub = btnCruise.querySelector('span:last-child');
    if (sub) sub.textContent = controls.cruiseOn ? 'Cruise · ON' : 'Cruise · OFF';
  }

  function updateSteerBtns() {
    steerBtns.forEach((btn) => {
      const val = parseFloat(btn.dataset.deg);
      btn.classList.toggle('active-btn', Math.abs(busState.steerDeg - val) < 2.5);
    });
  }

  function setBadge(el, dist) {
    if (!el) return;
    el.textContent = dist < 5 ? `${Math.round(dist * 100)}cm` : '>5m';
    el.className = dist < 0.2
      ? 'text-rose-400 font-extrabold tabular-nums'
      : dist < 0.45
        ? 'text-amber-300 font-extrabold tabular-nums'
        : 'text-emerald-300 font-bold tabular-nums';
  }

  function fmtMeters(d) {
    return Number.isFinite(d) ? `${d.toFixed(2)}m` : '--';
  }

  function minColorClass(d) {
    if (!Number.isFinite(d)) return 'text-right text-slate-400 font-bold tabular-nums';
    if (d <= 0.05) return 'text-right text-rose-400 font-extrabold tabular-nums';
    if (d < 0.5) return 'text-right text-amber-300 font-extrabold tabular-nums';
    return 'text-right text-emerald-300 font-bold tabular-nums';
  }

  function resetTelemetry() {
    telemetry.seeded = false;
    telemetry.curbHit = false;
    telemetry.curbHitAlerted = false;
    telemetry.trafficHit = false;
    telemetry.trafficHitAlerted = false;
    telemetry.yellowLineTouches = 0;
    telemetry.doubleWhiteTouches = 0;
    telemetry.onYellowLine = false;
    telemetry.onDoubleWhiteLine = false;
    telemetry.redLightViolations = 0;
    telemetry.redLightAlertTimer = 0;
    telemetry.leftMin = Infinity;
    telemetry.leftMax = -Infinity;
    telemetry.rightMin = Infinity;
    telemetry.rightMax = -Infinity;
    if (leftNowStat) leftNowStat.textContent = '--';
    if (leftMinStat) leftMinStat.textContent = '--';
    if (leftMaxStat) leftMaxStat.textContent = '--';
    if (rightNowStat) rightNowStat.textContent = '--';
    if (rightMinStat) rightMinStat.textContent = '--';
    if (rightMaxStat) rightMaxStat.textContent = '--';
    if (leftMirrorMinMax) leftMirrorMinMax.textContent = 'L -- / --';
    if (rightMirrorMinMax) rightMirrorMinMax.textContent = 'R -- / --';
    if (examSignalRow) examSignalRow.classList.add('hidden');
    if (roadData && roadData.trafficSignals) {
      roadData.trafficSignals.forEach((s) => { s.wasAhead = false; s.violatedCooldown = 0; });
    }
    clearTrafficOverlapNearBus();
    updateLineTouchUI();
  }

  function updateLineTouchUI() {
    const yCnt = telemetry.yellowLineTouches || 0;
    const dwCnt = telemetry.doubleWhiteTouches || 0;
    const rlCnt = telemetry.redLightViolations || 0;
    if (yellowTouchStat) {
      yellowTouchStat.textContent = String(yCnt);
      yellowTouchStat.className = telemetry.onYellowLine
        ? 'font-extrabold text-amber-300 tabular-nums animate-pulse'
        : yCnt > 0
          ? 'font-extrabold text-amber-300 tabular-nums'
          : 'font-bold text-emerald-300 tabular-nums';
    }
    if (doubleWhiteTouchStat) {
      doubleWhiteTouchStat.textContent = String(dwCnt);
      doubleWhiteTouchStat.className = telemetry.onDoubleWhiteLine
        ? 'font-extrabold text-rose-400 tabular-nums animate-pulse'
        : dwCnt > 0
          ? 'font-extrabold text-rose-400 tabular-nums'
          : 'font-bold text-emerald-300 tabular-nums';
    }
    if (yellowTouchLive) yellowTouchLive.classList.toggle('hidden', !telemetry.onYellowLine);
    if (doubleWhiteTouchLive) doubleWhiteTouchLive.classList.toggle('hidden', !telemetry.onDoubleWhiteLine);
    if (hudYellowBadge) {
      hudYellowBadge.textContent = `Y:${yCnt}`;
      hudYellowBadge.className = telemetry.onYellowLine
        ? 'font-extrabold px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 text-[10px] tabular-nums'
        : yCnt > 0
          ? 'font-extrabold px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-amber-300 text-[10px] tabular-nums'
          : 'font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] tabular-nums';
    }
    if (hudDoubleWhiteBadge) {
      hudDoubleWhiteBadge.textContent = `DW:${dwCnt}`;
      hudDoubleWhiteBadge.className = telemetry.onDoubleWhiteLine
        ? 'font-extrabold px-1.5 py-0.2 rounded bg-rose-500 text-white text-[10px] tabular-nums'
        : dwCnt > 0
          ? 'font-extrabold px-1.5 py-0.2 rounded bg-rose-500/25 border border-rose-400/60 text-rose-300 text-[10px] tabular-nums'
          : 'font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] tabular-nums';
    }
    if (hudRedLightBadge) {
      hudRedLightBadge.textContent = `RL:${rlCnt}`;
      hudRedLightBadge.className = telemetry.redLightAlertTimer > 0
        ? 'font-extrabold px-1.5 py-0.2 rounded bg-rose-600 text-white text-[10px] tabular-nums animate-pulse'
        : rlCnt > 0
          ? 'font-extrabold px-1.5 py-0.2 rounded bg-rose-500/25 border border-rose-400/60 text-rose-300 text-[10px] tabular-nums'
          : 'font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] tabular-nums';
    }
  }

  function updateTelemetryUI() {
    if (leftNowStat) leftNowStat.textContent = fmtMeters(telemetry.clearLeft);
    if (leftMinStat) {
      leftMinStat.textContent = fmtMeters(telemetry.leftMin);
      leftMinStat.className = minColorClass(telemetry.leftMin);
    }
    if (leftMaxStat) leftMaxStat.textContent = fmtMeters(telemetry.leftMax);

    if (rightNowStat) rightNowStat.textContent = fmtMeters(telemetry.clearRight);
    if (rightMinStat) {
      rightMinStat.textContent = fmtMeters(telemetry.rightMin);
      rightMinStat.className = minColorClass(telemetry.rightMin);
    }
    if (rightMaxStat) rightMaxStat.textContent = fmtMeters(telemetry.rightMax);

    if (leftMirrorMinMax) {
      leftMirrorMinMax.textContent = `L ${fmtMeters(telemetry.leftMin)} / ${fmtMeters(telemetry.leftMax)}`;
    }
    if (rightMirrorMinMax) {
      rightMirrorMinMax.textContent = `R ${fmtMeters(telemetry.rightMin)} / ${fmtMeters(telemetry.rightMax)}`;
    }
    updateLineTouchUI();
  }

  function renderRunLogs() {
    if (!runHistoryList) return;
    if (runLogs.length === 0) {
      runHistoryList.innerHTML = '<div class="text-slate-500 italic">No runs logged yet.</div>';
      return;
    }
    runHistoryList.innerHTML = runLogs.map((r, idx) => {
      const yCnt = r.yellowTouches || 0;
      const dwCnt = r.doubleWhiteTouches || 0;
      const hasLineFault = yCnt > 0 || dwCnt > 0;
      const tag = r.curbHit
        ? '<span class="text-rose-400 font-bold">HIT</span>'
        : hasLineFault
          ? '<span class="text-amber-300 font-bold">LINE</span>'
          : '<span class="text-emerald-300 font-bold">OK</span>';
      return `<div class="flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-slate-900/75">
        <span class="truncate max-w-[80px] text-slate-200">${runLogs.length - idx}. ${r.scenario}</span>
        <span class="text-amber-300">L:${r.leftMin.toFixed(2)}</span>
        <span class="text-cyan-300">R:${r.rightMin.toFixed(2)}</span>
        <span class="${yCnt > 0 ? 'text-amber-300 font-bold' : 'text-slate-400'}">Y:${yCnt}</span>
        <span class="${dwCnt > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}">DW:${dwCnt}</span>
        ${tag}
      </div>`;
    }).join('');
  }

  function logCurrentRun() {
    if (!telemetry.seeded || !roadData) return;
    runLogs.unshift({
      scenario: roadData.sc.name,
      leftMin: telemetry.leftMin,
      leftMax: telemetry.leftMax,
      rightMin: telemetry.rightMin,
      rightMax: telemetry.rightMax,
      curbHit: telemetry.curbHit,
      yellowTouches: telemetry.yellowLineTouches,
      doubleWhiteTouches: telemetry.doubleWhiteTouches
    });
    if (runLogs.length > 10) runLogs.pop();
    renderRunLogs();
  }

  function resizeMirrors() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [leftMirrorCanvas, rightMirrorCanvas, frontFisheyeCanvas].forEach((mc) => {
      if (!mc) return;
      const mr = mc.getBoundingClientRect();
      if (mr.width >= 4 && mr.height >= 4) {
        const w = Math.max(1, Math.round(mr.width * dpr));
        const h = Math.max(1, Math.round(mr.height * dpr));
        if (mc.width !== w) mc.width = w;
        if (mc.height !== h) mc.height = h;
      }
    });
  }

  function setFisheyeEnabled(on) {
    fisheyeEnabled = !!on;
    if (toggleFisheye) toggleFisheye.checked = fisheyeEnabled;
    if (frontFisheyeFrame) {
      frontFisheyeFrame.style.display = fisheyeEnabled ? 'block' : 'none';
    }
    if (fisheyeEnabled) requestAnimationFrame(resizeMirrors);
  }

  function applyMirrorSize(mode) {
    mirrorSizeMode = MIRROR_SIZES.includes(mode) ? mode : 'L';
    if (mirrorSizeBtn) mirrorSizeBtn.textContent = `Mirrors: ${mirrorSizeMode}`;
    const sizeCls = ['mirror-m', 'mirror-l', 'mirror-xl'];
    const shapeCls = ['mirror-shape-bus', 'mirror-shape-van', 'mirror-shape-car'];
    [leftMirrorFrame, rightMirrorFrame].forEach((frame) => {
      if (!frame) return;
      sizeCls.forEach((c) => frame.classList.remove(c));
      shapeCls.forEach((c) => frame.classList.remove(c));
      frame.classList.add(BUS.mirrorShapeClass || 'mirror-shape-bus');
      if (mirrorSizeMode !== 'Off') frame.classList.add(`mirror-${mirrorSizeMode.toLowerCase()}`);
      frame.style.display = mirrorSizeMode === 'Off' ? 'none' : 'block';
    });
    if (frontFisheyeFrame) {
      sizeCls.forEach((c) => frontFisheyeFrame.classList.remove(c));
      frontFisheyeFrame.classList.add(mirrorSizeMode === 'Off' ? 'mirror-l' : `mirror-${mirrorSizeMode.toLowerCase()}`);
      frontFisheyeFrame.style.display = fisheyeEnabled ? 'block' : 'none';
    }
    requestAnimationFrame(resizeMirrors);
  }

  function resizeViewport() {
    if (!viewportEl || !renderer || !mainCam) return;
    const r = viewportEl.getBoundingClientRect();
    cssW = r.width >= 60 ? Math.round(r.width) : window.innerWidth;
    cssH = r.height >= 60 ? Math.round(r.height) : Math.round(window.innerHeight * 0.52);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(cssW, cssH, false);
    mainCam.aspect = cssW / cssH;
    mainCam.updateProjectionMatrix();
    resizeMirrors();
  }

  // MOZA Modal UI Sync
  function syncModalFromProfile() {
    const p = moza.profile;
    const shortName = window.MOZA_SHORT_NAME;

    if (hwEnabledCheck) hwEnabledCheck.checked = !!p.enabled;
    if (steerInvertCheck) steerInvertCheck.checked = !!p.axes.steer.invert;
    if (throttleInvertCheck) throttleInvertCheck.checked = !!p.axes.throttle.invert;
    if (brakeInvertCheck) brakeInvertCheck.checked = !!p.axes.brake.invert;

    if (steerBindSummary) {
      steerBindSummary.textContent = `Axis ${p.axes.steer.axis} · ${shortName(p.axes.steer.deviceId)}`;
    }
    if (throttleBindSummary) {
      throttleBindSummary.textContent = `Axis ${p.axes.throttle.axis} (${p.axes.throttle.restVal}→${p.axes.throttle.fullVal}) · ${shortName(p.axes.throttle.deviceId)}`;
    }
    if (brakeBindSummary) {
      brakeBindSummary.textContent = `Axis ${p.axes.brake.axis} (${p.axes.brake.restVal}→${p.axes.brake.fullVal}) · ${shortName(p.axes.brake.deviceId)}`;
    }

    if (pitHouseLockSelect) pitHouseLockSelect.value = String(p.pitHouseLockDeg);
    if (pitHouseLockVal) pitHouseLockVal.textContent = `${p.pitHouseLockDeg}°`;
    if (simLockSelect) simLockSelect.value = String(p.simLockDeg);
    if (simLockVal) simLockVal.textContent = `${p.simLockDeg}°`;

    if (steerDzSlider) steerDzSlider.value = String((p.steerDeadzone * 100).toFixed(1));
    if (steerDzVal) steerDzVal.textContent = `${(p.steerDeadzone * 100).toFixed(1)}%`;

    if (pedalDzSlider) pedalDzSlider.value = String((p.pedalDeadzone * 100).toFixed(1));
    if (pedalDzVal) pedalDzVal.textContent = `${(p.pedalDeadzone * 100).toFixed(1)}%`;

    if (steerGammaSlider) steerGammaSlider.value = String(p.steerGamma);
    if (steerGammaVal) steerGammaVal.textContent = Number(p.steerGamma).toFixed(2);

    if (throttleGammaSlider) throttleGammaSlider.value = String(p.throttleGamma);
    if (throttleGammaVal) throttleGammaVal.textContent = Number(p.throttleGamma).toFixed(2);

    Object.keys(p.buttons).forEach((action) => {
      const el = document.getElementById(`btnLabel_${action}`);
      if (!el) return;
      const b = p.buttons[action];
      el.textContent = b ? `Btn ${b.button} · ${shortName(b.deviceId)}` : 'Unbound';
    });

    syncFfbFromProfile();
  }

  function syncFfbFromProfile() {
    if (!moza.profile.ffb) {
      moza.profile.ffb = Object.assign(
        { enabled: false, strength: 0.35, staticReturn: 0.08, damping: 0.15, curbJolt: 0.35, invert: false },
        window.MOZA_FFB_DEFAULT_CONFIG || {}
      );
    }
    const f = moza.profile.ffb;
    if (ffb) ffb.setConfig(f);

    if (ffbEnabledCheck) ffbEnabledCheck.checked = !!f.enabled;
    if (ffbInvertCheck) ffbInvertCheck.checked = !!f.invert;

    const strPct = Math.round((f.strength || 0) * 100);
    if (ffbStrengthSlider) ffbStrengthSlider.value = String(strPct);
    if (ffbStrengthVal) ffbStrengthVal.textContent = `${strPct}%`;

    const statPct = Math.round((f.staticReturn || 0) * 100);
    if (ffbStaticSlider) ffbStaticSlider.value = String(statPct);
    if (ffbStaticVal) ffbStaticVal.textContent = `${statPct}%`;

    const dampPct = Math.round((f.damping || 0) * 100);
    if (ffbDampingSlider) ffbDampingSlider.value = String(dampPct);
    if (ffbDampingVal) ffbDampingVal.textContent = `${dampPct}%`;

    const joltPct = Math.round((f.curbJolt || 0) * 100);
    if (ffbCurbJoltSlider) ffbCurbJoltSlider.value = String(joltPct);
    if (ffbCurbJoltVal) ffbCurbJoltVal.textContent = `${joltPct}%`;

    updateFfbStatusUI();
  }

  function updateFfbStatusUI() {
    if (!ffb) {
      if (ffbStatusPill) ffbStatusPill.textContent = 'Unavailable';
      if (ffbConnectBtn) ffbConnectBtn.disabled = true;
      return;
    }

    const ready = !!ffb.ready;
    const enabled = !!(moza.profile.ffb && moza.profile.ffb.enabled);
    if (ffbStatusPill) {
      if (ffb.testing) {
        ffbStatusPill.textContent = 'Testing…';
        ffbStatusPill.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-600/80 text-white border border-amber-400';
      } else if (ready && enabled) {
        ffbStatusPill.textContent = 'Active (FFB ON)';
        ffbStatusPill.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700/85 text-emerald-100 border border-emerald-400/70';
      } else if (ready) {
        ffbStatusPill.textContent = 'Connected (Standby)';
        ffbStatusPill.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-700/85 text-sky-100 border border-sky-400/70';
      } else if (ffb.statusMessage && ffb.statusMessage.startsWith('FFB Error')) {
        ffbStatusPill.textContent = 'Error';
        ffbStatusPill.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-800/90 text-rose-100 border border-rose-400/70';
      } else {
        ffbStatusPill.textContent = 'Disconnected';
        ffbStatusPill.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-700 text-slate-300 border border-slate-600';
      }
    }
    if (ffbStatusDetail) {
      ffbStatusDetail.textContent = ffb.statusMessage || 'Speed-sensitive return-to-center torque sent directly to your MOZA wheelbase.';
    }
    if (ffbConnectBtn) {
      ffbConnectBtn.textContent = ready ? 'Reconnect MOZA FFB' : 'Connect MOZA FFB';
    }
    if (ffbTestBtn) ffbTestBtn.disabled = !ready || ffb.testing;
    if (ffbStopBtn) ffbStopBtn.disabled = !ready;
    if (ffbDiagOutput) ffbDiagOutput.value = ffb.getDiagnostics();
  }

  function clearListeningButtons() {
    [bindSteerBtn, bindThrottleBtn, bindBrakeBtn].forEach((b) => {
      if (b) b.classList.remove('bind-listening');
    });
    btnBindActions.forEach((b) => b.classList.remove('bind-listening'));
  }

  function openWheelModal() {
    wheelModalOpen = true;
    if (ffb && !ffb.testing) ffb.setZero('modal-open');
    syncModalFromProfile();
    if (wheelModal) wheelModal.classList.remove('hidden');
  }

  function closeWheelModal() {
    wheelModalOpen = false;
    moza.cancelCapture();
    clearListeningButtons();
    moza.saveProfile();
    if (wheelModal) wheelModal.classList.add('hidden');
  }

  function updateModalLiveReadout(hw, now) {
    if (!wheelModalOpen) return;
    if (modalDeviceCount) modalDeviceCount.textContent = String(hw.connectedCount);

    if (modalSteerPreview) {
      const pct = Math.abs(hw.steerNorm) * 50;
      modalSteerPreview.style.left = hw.steerNorm >= 0 ? '50%' : `${50 - pct}%`;
      modalSteerPreview.style.width = `${pct}%`;
    }
    if (modalGasPreview) modalGasPreview.style.width = `${Math.round(hw.throttle * 100)}%`;
    if (modalBrakePreview) modalBrakePreview.style.width = `${Math.round(hw.brake * 100)}%`;

    if (ffb && ffbTorqueBar && ffbTorqueVal) {
      const f = ffb.lastOutputForce || 0;
      const pct = Math.min(50, Math.abs(f) * 50);
      ffbTorqueBar.style.left = f >= 0 ? '50%' : `${50 - pct}%`;
      ffbTorqueBar.style.width = `${pct}%`;
      ffbTorqueVal.textContent = `${f > 0.005 ? '+' : ''}${Math.round(f * 100)}%`;
    }

    // Throttle raw inspector DOM refresh to ~12 Hz for smooth rendering
    if (rawDeviceInspector && now - lastInspectorUpdate > 85) {
      lastInspectorUpdate = now;
      const gps = moza.gamepads;
      if (!gps || gps.length === 0) {
        rawDeviceInspector.innerHTML = '<div class="text-slate-500 italic">No USB devices detected yet. Move wheel or press a pedal to wake Windows Gamepad API.</div>';
      } else {
        rawDeviceInspector.innerHTML = gps.map((gp) => {
          const axesHtml = gp.axes.map((v, idx) => {
            const pct = Math.round(((v + 1) / 2) * 100);
            return `<div class="flex items-center gap-2">
              <span class="w-12 text-slate-400">Axis ${idx}</span>
              <div class="flex-1 h-2 rounded bg-slate-900 overflow-hidden">
                <div class="h-full bg-amber-400" style="width:${Math.max(0, Math.min(100, pct))}%"></div>
              </div>
              <span class="w-12 text-right tabular-nums">${v.toFixed(2)}</span>
            </div>`;
          }).join('');
          const pressedBtns = [];
          gp.buttons.forEach((b, bi) => {
            if (b && b.pressed) pressedBtns.push(`B${bi}`);
          });
          return `<div class="p-2 rounded-lg bg-slate-900/80 border border-slate-700 space-y-1">
            <div class="text-sky-300 font-bold truncate">[#${gp.index}] ${gp.id}</div>
            <div class="space-y-0.5">${axesHtml}</div>
            <div class="text-[10px] text-slate-400 pt-0.5">Pressed buttons: <span class="text-emerald-300">${pressedBtns.length ? pressedBtns.join(', ') : 'none'}</span></div>
          </div>`;
        }).join('');
      }
    }
  }

  // =========================================================================
  // 6. DYNAMIC 3D VEHICLE & MIRROR BUILDER (7m Bus / 12m DD / Van / 4-Door Car)
  // =========================================================================
  function buildBus() {
    if (busGroup) {
      scene.remove(busGroup);
      busGroup = null;
    }

    busGroup = new THREE.Group();
    scene.add(busGroup);

    cabShellGroup = new THREE.Group();
    busGroup.add(cabShellGroup);

    const glassMat = new THREE.MeshLambertMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.76,
      depthWrite: false
    });
    const windMat = new THREE.MeshLambertMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const chromeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    brakeLightMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
    leftSignalMat = new THREE.MeshBasicMaterial({ color: 0x78350f });
    rightSignalMat = new THREE.MeshBasicMaterial({ color: 0x78350f });
    leftDashSignalMat = new THREE.MeshBasicMaterial({ color: 0x14532d });
    rightDashSignalMat = new THREE.MeshBasicMaterial({ color: 0x14532d });
    handbrakeDashMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

    driverDashGroup = new THREE.Group();
    busTowelGeom = null;
    mirrorStalkGroup = new THREE.Group();
    cabShellGroup.add(mirrorStalkGroup);

    const addMirrorStalk = (sideSign, zCam, yCam, zMount, armOut, housingH, housingW) => {
      const zHousing = zCam - 0.06;
      const reach = Math.max(0.06, zMount - zHousing);
      const sideArm = new THREE.Mesh(new THREE.BoxGeometry(armOut, 0.04, 0.04), darkMat);
      sideArm.position.set(sideSign * (BUS.halfWidth + armOut / 2), yCam + 0.06, zMount);
      mirrorStalkGroup.add(sideArm);
      if (reach > 0.1) {
        const fwdArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, reach), darkMat);
        fwdArm.position.set(sideSign * (BUS.halfWidth + armOut), yCam + 0.06, zHousing + reach / 2);
        mirrorStalkGroup.add(fwdArm);
      }
      const housing = new THREE.Mesh(new THREE.BoxGeometry(housingW || 0.14, housingH || 0.50, 0.06), darkMat);
      housing.position.set(sideSign * (BUS.halfWidth + armOut), yCam - 0.10, zHousing);
      mirrorStalkGroup.add(housing);
    };

    if (currentVehicleId === 'dd12') {
      // -----------------------------------------------------------------------
      // 12m HK DOUBLE-DECK BUS (Enviro500 MMC / KMB Red & Gold 3-Axle)
      // -----------------------------------------------------------------------
      const ddRed = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
      const ddGold = new THREE.MeshLambertMaterial({ color: 0xeab308 });
      const ddRoof = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
      const ledMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

      const lower = new THREE.Mesh(new THREE.BoxGeometry(BUS.width, 1.95, BUS.length), ddRed);
      lower.position.set(0, 1.40, 0);
      cabShellGroup.add(lower);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.04, 1.95, BUS.length - 0.10), ddRed);
      upper.position.set(0, 3.35, 0);
      cabShellGroup.add(upper);

      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.08, 0.16, BUS.length - 0.16), ddRoof);
      roofCap.position.set(0, 4.36, 0);
      cabShellGroup.add(roofCap);

      const waistBand = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.025, 0.24, BUS.length - 0.04), ddGold);
      waistBand.position.set(0, 2.38, 0);
      cabShellGroup.add(waistBand);

      const skirtBand = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.02, 0.28, BUS.length - 0.04), ddGold);
      skirtBand.position.set(0, 0.58, 0);
      cabShellGroup.add(skirtBand);

      // Lower deck windows & upper deck panoramic windows
      for (let z = 4.9; z >= -4.2; z -= 1.5) {
        const lowWin = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.03, 0.88, 1.24), glassMat);
        lowWin.position.set(0, 1.72, z);
        cabShellGroup.add(lowWin);
        const upWin = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.03, 1.05, 1.32), glassMat);
        upWin.position.set(0, 3.48, z);
        cabShellGroup.add(upWin);
      }

      // Front windshields (lower + upper deck) & amber LED route sign
      const lowWind = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.20, 1.25, 0.06), windMat);
      lowWind.position.set(0, 1.68, BUS.zFront - 0.02);
      cabShellGroup.add(lowWind);
      const upWind = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.20, 1.15, 0.06), windMat);
      upWind.position.set(0, 3.55, BUS.zFront - 0.02);
      cabShellGroup.add(upWind);
      const ledBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.30, 0.08), darkMat);
      ledBox.position.set(0, 2.66, BUS.zFront - 0.03);
      cabShellGroup.add(ledBox);
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.14, 0.09), ledMat);
      ledBar.position.set(0, 2.66, BUS.zFront - 0.04);
      cabShellGroup.add(ledBar);

      // Roof AC pods
      const ac1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.26, 3.4), ddRoof);
      ac1.position.set(0, BUS.height + 0.14, -1.2);
      cabShellGroup.add(ac1);
      const ac2 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 2.6), ddRoof);
      ac2.position.set(0, BUS.height + 0.12, 2.8);
      cabShellGroup.add(ac2);

      // Left front entrance door & middle exit door
      [BUS.doorZ, -0.60].forEach((dz) => {
        const df = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.05, 1.10), darkMat);
        df.position.set(-BUS.halfWidth - 0.015, 1.38, dz);
        cabShellGroup.add(df);
        const ds = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.00, 0.05), ddGold);
        ds.position.set(-BUS.halfWidth - 0.02, 1.38, dz);
        cabShellGroup.add(ds);
      });

      // Headlights & brake lights
      [-0.92, 0.92].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.08), headMat);
        hl.position.set(lx, 0.78, BUS.zFront - 0.02);
        busGroup.add(hl);
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.08), brakeLightMat);
        bl.position.set(lx, 1.05, BUS.zRear + 0.02);
        busGroup.add(bl);
      });

      // Driver View Dashboard
      const dashLip = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.12, 0.12, 0.48), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      dashLip.position.set(0, 1.10, BUS.zFront + 0.28);
      driverDashGroup.add(dashLip);
      const leftCornerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 10), ddGold);
      leftCornerPin.position.set(-BUS.halfWidth + 0.14, 1.24, BUS.zFront + 0.10);
      driverDashGroup.add(leftCornerPin);

      // Long forward Enviro500 rabbit-ear stalks
      addMirrorStalk(-1, -6.50, 2.05, -5.92, 0.52, 0.62, 0.16);
      addMirrorStalk(1, -6.25, 2.05, -5.92, 0.46, 0.62, 0.16);

    } else if (currentVehicleId === 'van') {
      // -----------------------------------------------------------------------
      // VAN — HK Toyota HiAce LWB (Class 2 Light Goods Vehicle)
      // -----------------------------------------------------------------------
      const vanWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const vanSilver = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });

      const lower = new THREE.Mesh(new THREE.BoxGeometry(BUS.width, 0.78, BUS.length), vanWhite);
      lower.position.set(0, 0.72, 0);
      cabShellGroup.add(lower);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.04, 0.94, BUS.length - 0.18), vanWhite);
      upper.position.set(0, 1.56, 0.06);
      cabShellGroup.add(upper);

      // Front bumper & grille
      const fBumper = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.02, 0.34, 0.16), vanSilver);
      fBumper.position.set(0, 0.42, BUS.zFront + 0.02);
      cabShellGroup.add(fBumper);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.08), darkMat);
      grille.position.set(0, 0.74, BUS.zFront - 0.01);
      cabShellGroup.add(grille);

      // Sloped windshield + front cab side windows + dark cargo side glass
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.18, 0.78, 0.06), windMat);
      windshield.rotation.x = -0.26;
      windshield.position.set(0, 1.48, BUS.zFront + 0.22);
      cabShellGroup.add(windshield);

      const cabSideWin = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.025, 0.64, 0.92), glassMat);
      cabSideWin.position.set(0, 1.48, -1.25);
      cabShellGroup.add(cabSideWin);

      const cargoWin = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.02, 0.60, 2.35), glassMat);
      cargoWin.position.set(0, 1.48, 0.85);
      cabShellGroup.add(cargoWin);

      // Left sliding door seam & door handles (visible in side mirrors!)
      const slideSeam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.50, 0.03), darkMat);
      slideSeam.position.set(-BUS.halfWidth - 0.01, 1.15, -0.72);
      cabShellGroup.add(slideSeam);
      const slideTrack = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.65), darkMat);
      slideTrack.position.set(-BUS.halfWidth - 0.01, 1.02, 1.15);
      cabShellGroup.add(slideTrack);
      [-BUS.halfWidth - 0.02, BUS.halfWidth + 0.02].forEach((sx) => {
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.18), darkMat);
        h1.position.set(sx, 1.02, -0.88);
        cabShellGroup.add(h1);
      });
      const slideHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.18), darkMat);
      slideHandle.position.set(-BUS.halfWidth - 0.02, 1.02, -0.52);
      cabShellGroup.add(slideHandle);

      // Headlights & brake lights
      [-0.64, 0.64].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
        hl.position.set(lx, 0.72, BUS.zFront - 0.01);
        busGroup.add(hl);
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.42, 0.08), brakeLightMat);
        bl.position.set(lx + (lx < 0 ? -0.10 : 0.10), 1.02, BUS.zRear + 0.01);
        busGroup.add(bl);
      });

      // Driver View Dashboard
      const dashLip = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.10, 0.10, 0.36), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      dashLip.position.set(0, 0.96, BUS.zFront + 0.25);
      driverDashGroup.add(dashLip);
      const leftCornerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 10), stripeMat);
      leftCornerPin.position.set(-BUS.halfWidth + 0.10, 1.05, BUS.zFront + 0.12);
      driverDashGroup.add(leftCornerPin);

      // HiAce sturdy door-mounted vertical mirrors
      addMirrorStalk(-1, -1.78, 1.38, -1.70, 0.25, 0.36, 0.11);
      addMirrorStalk(1, -1.78, 1.38, -1.70, 0.25, 0.36, 0.11);

    } else if (currentVehicleId === 'car') {
      // -----------------------------------------------------------------------
      // 4-DOOR CAR — HK Private Saloon / Sedan (Class 1)
      // -----------------------------------------------------------------------
      const carPaint = new THREE.MeshLambertMaterial({ color: 0x2563eb });
      const carTrim = new THREE.MeshLambertMaterial({ color: 0x1e293b });

      // Lower body (front bonnet -> cabin -> rear trunk)
      const bodyLower = new THREE.Mesh(new THREE.BoxGeometry(BUS.width, 0.62, BUS.length), carPaint);
      bodyLower.position.set(0, 0.62, 0);
      cabShellGroup.add(bodyLower);

      // Sculpted hood bulge & rear trunk deck
      const hood = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.10, 0.08, 1.25), carPaint);
      hood.position.set(0, 0.94, -1.58);
      cabShellGroup.add(hood);

      // Cabin greenhouse (3-box saloon profile)
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.22, 0.56, 2.02), carPaint);
      cabin.position.set(0, 1.18, 0.08);
      cabShellGroup.add(cabin);

      // Side windows (4-door cabin windows)
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.18, 0.42, 1.72), glassMat);
      sideGlass.position.set(0, 1.17, 0.08);
      cabShellGroup.add(sideGlass);

      // B-Pillar & C-Pillar + 4 distinct door seams + 4 silver door handles (classic HK mirror reference!)
      [-BUS.halfWidth - 0.008, BUS.halfWidth + 0.008].forEach((sx) => {
        const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.95, 0.07), carTrim);
        bPillar.position.set(sx * 0.94, 0.96, 0.05);
        cabShellGroup.add(bPillar);
        // Front & rear door handles clearly visible in single-pane car wing mirrors
        [-0.22, 0.58].forEach((hz) => {
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.16), chromeMat);
          handle.position.set(sx, 0.86, hz);
          cabShellGroup.add(handle);
        });
      });

      // Sloped front windshield & rear glass
      const fWind = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.26, 0.64, 0.06), windMat);
      fWind.rotation.x = -0.58;
      fWind.position.set(0, 1.16, -0.96);
      cabShellGroup.add(fWind);
      const rWind = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.26, 0.58, 0.06), glassMat);
      rWind.rotation.x = 0.60;
      rWind.position.set(0, 1.16, 1.12);
      cabShellGroup.add(rWind);

      // Bumpers & grille
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.08), carTrim);
      grille.position.set(0, 0.56, BUS.zFront - 0.01);
      cabShellGroup.add(grille);

      // Headlights & brake lights
      [-0.64, 0.64].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.14, 0.08), headMat);
        hl.position.set(lx, 0.66, BUS.zFront - 0.01);
        busGroup.add(hl);
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), brakeLightMat);
        bl.position.set(lx, 0.72, BUS.zRear + 0.01);
        busGroup.add(bl);
      });

      // Driver View Hood/Bonnet + Low Dash (real sedan sightlines over the bonnet!)
      const driverHood = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.14, 0.08, 1.25), carPaint);
      driverHood.position.set(0, 0.88, -1.58);
      driverDashGroup.add(driverHood);
      const dashLip = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.20, 0.10, 0.34), carTrim);
      dashLip.position.set(0, 0.86, -0.88);
      driverDashGroup.add(dashLip);

      // Compact aerodynamic door-mounted car wing mirrors
      [-1, 1].forEach((sideSign) => {
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), carTrim);
        stem.position.set(sideSign * (BUS.halfWidth + 0.07), 0.96, -0.96);
        mirrorStalkGroup.add(stem);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.08), carPaint);
        cap.position.set(sideSign * (BUS.halfWidth + 0.16), 0.99, -0.98);
        mirrorStalkGroup.add(cap);
      });

    } else {
      // -----------------------------------------------------------------------
      // 7m BUS — Authentic HKSM Mercedes-Benz 7m Training Bus (YB 3570)
      // -----------------------------------------------------------------------
      const pearlWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const roofCrownMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
      const trimBlackMat = new THREE.MeshLambertMaterial({ color: 0x111827 });

      // Procedural high-res side livery (pearl white, continuous panoramic dark windows, HKSM orange/navy cab chevron & branding)
      const createHksm7mSideTex = (isLeft) => {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 384;
        const ctx = c.getContext('2d');
        const W = c.width, H = c.height;

        // Pearl white base & subtle lower skirt shadow
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, H - 22, W, 22);

        // Coordinate helper: fx in [0..1] where 0 = FRONT of bus, 1 = REAR of bus
        // Left plane (rotY = -PI/2): u=0 is FRONT, u=1 is REAR. Right plane (rotY = +PI/2): u=0 is REAR, u=1 is FRONT.
        const toX = (fx) => (isLeft ? fx * W : (1 - fx) * W);
        const spanRect = (fx0, fx1, y, h) => {
          const x0 = toX(fx0), x1 = toX(fx1);
          ctx.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), h);
        };

        // 1. Continuous glossy dark panoramic passenger window band (fx: 0.175 -> 0.965)
        const winTop = 28;
        const winH = 148;
        const winGrad = ctx.createLinearGradient(0, winTop, 0, winTop + winH);
        winGrad.addColorStop(0, '#0f172a');
        winGrad.addColorStop(0.55, '#1e293b');
        winGrad.addColorStop(1, '#0b1220');
        ctx.fillStyle = winGrad;
        spanRect(0.175, 0.965, winTop, winH);
        // Subtle blue-sky reflection highlight along upper glass
        ctx.fillStyle = 'rgba(148, 197, 255, 0.14)';
        spanRect(0.18, 0.96, winTop + 6, 46);
        // Window vertical pillars separating 5 panoramic panes
        ctx.fillStyle = '#090d16';
        [0.32, 0.48, 0.64, 0.80].forEach((pf) => spanRect(pf - 0.006, pf + 0.006, winTop, winH));

        // 2. Dropped front cab side window + black A/B pillar surround (fx: 0.015 -> 0.155)
        ctx.fillStyle = '#0f172a';
        spanRect(0.02, 0.155, winTop + 6, winH + 14);
        ctx.fillStyle = 'rgba(148, 197, 255, 0.18)';
        spanRect(0.03, 0.145, winTop + 14, 58);

        // 3. Iconic HKSM front diagonal chevron graphic (charcoal navy + vibrant orange-amber swoosh below cab window)
        const drawPoly = (pts, fill) => {
          ctx.fillStyle = fill;
          ctx.beginPath();
          pts.forEach(([fx, y], idx) => {
            if (idx === 0) ctx.moveTo(toX(fx), y);
            else ctx.lineTo(toX(fx), y);
          });
          ctx.closePath();
          ctx.fill();
        };
        // Dark charcoal-navy V-panel below cab door
        drawPoly([[0.008, 224], [0.068, 286], [0.165, 196], [0.165, 344], [0.008, 344]], '#1e293b');
        // Steel-grey upper accent ribbon
        drawPoly([[0.008, 212], [0.068, 272], [0.165, 182], [0.165, 200], [0.068, 288], [0.008, 228]], '#64748b');
        // Vibrant HKSM orange-amber bold chevron ribbon
        drawPoly([[0.008, 232], [0.068, 294], [0.165, 204], [0.165, 238], [0.068, 326], [0.008, 266]], '#f59e0b');

        // 4. White lower door/body panel seams, locker handles & wheel arch cutouts
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        [0.175, 0.34, 0.56, 0.89].forEach((sf) => {
          ctx.beginPath();
          ctx.moveTo(toX(sf), 184);
          ctx.lineTo(toX(sf), H - 14);
          ctx.stroke();
        });
        // Horizontal lower luggage-door crease line
        ctx.beginPath();
        ctx.moveTo(toX(0.34), 278);
        ctx.lineTo(toX(0.98), 278);
        ctx.stroke();
        // Small dark luggage locker latches along lower skirt (like YB 3570!)
        ctx.fillStyle = '#334155';
        [0.42, 0.49, 0.58, 0.65, 0.72].forEach((lf) => spanRect(lf - 0.004, lf + 0.004, 336, 18));

        // Subtle "90" speed-limit circle sticker on front window rear corner
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(toX(0.22), 152, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 12px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('90', toX(0.22), 153);

        // Amber side marker lamp + fuel flap detail on left flank
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(toX(0.265), 246, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 5. HKSM Brand Logo & "香港駕駛學院 / HK SCHOOL OF MOTORING · 2866 6682" (always readable left-to-right!)
        const logoCenterX = toX(0.56);
        // Stylized HKSM orange/navy ribbon emblem
        ctx.save();
        ctx.translate(logoCenterX - 120, 234);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 22, -Math.PI * 0.75, Math.PI * 0.55);
        ctx.stroke();
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-8, 12);
        ctx.quadraticCurveTo(6, -6, 16, 18);
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(4, -14, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 34px "Microsoft JhengHei", "PingFang HK", Arial, sans-serif';
        ctx.fillText('香港駕駛學院', logoCenterX - 84, 232);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 15px Arial, sans-serif';
        ctx.fillText('HK SCHOOL OF MOTORING', logoCenterX - 82, 254);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px Arial, sans-serif';
        ctx.fillText('2866 6682', logoCenterX + 135, 246);

        // Dark recessed wheel-arch shadow cutouts at front & rear axle positions
        const drawArchCutout = (fxCenter, rPx) => {
          ctx.fillStyle = '#0b1120';
          ctx.beginPath();
          ctx.arc(toX(fxCenter), H, rPx, Math.PI, 0, false);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(toX(fxCenter), H, rPx + 2, Math.PI, 0, false);
          ctx.stroke();
        };
        // Axle fractional positions along length 7.0m (zFront = -3.5 -> fx=0, zRear = +3.5 -> fx=1)
        drawArchCutout((BUS.zFrontAxle - BUS.zFront) / BUS.length, 62);
        drawArchCutout((BUS.zRearAxle - BUS.zFront) / BUS.length, 62);

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
      };

      // Procedural high-res front fascia matching YB 3570 (Mercedes-style grilles, swept LED headlights, fog lamps, YB 3570 plate)
      const createHksm7mFrontTex = () => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 384;
        const ctx = c.getContext('2d');
        const W = c.width, H = c.height;

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, W, H);
        // Subtle lower valance edge
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, H - 14, W, 14);

        // Small HKSM header crest above upper grille
        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'bold 18px "Microsoft JhengHei", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('香港駕駛學院', W * 0.44, 52);
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 10px Arial, sans-serif';
        ctx.fillText('HK SCHOOL OF MOTORING', W * 0.44, 66);

        // Upper black Mercedes-style trapezoidal grille
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(118, 92);
        ctx.lineTo(394, 92);
        ctx.lineTo(356, 178);
        ctx.lineTo(156, 178);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Chrome 3-pointed star emblem centered in upper grille
        const ex = W / 2, ey = 136, er = 26;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 4;
        [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6].forEach((a) => {
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex + Math.cos(a) * (er - 2), ey + Math.sin(a) * (er - 2));
          ctx.stroke();
        });

        // Lower black twin air-intake grilles
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(148, 204);
        ctx.lineTo(364, 204);
        ctx.lineTo(346, 268);
        ctx.lineTo(166, 268);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(156, 232, 200, 12); // Body-color horizontal divider bar

        // Swept-back angular LED headlights (left & right)
        const drawHeadlight = (mirror) => {
          ctx.save();
          if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
          // Swept outer lamp shell
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(18, 176);
          ctx.lineTo(128, 232);
          ctx.lineTo(116, 266);
          ctx.lineTo(24, 232);
          ctx.closePath();
          ctx.fill();
          // Bright crystal LED cluster inside
          const hlGrad = ctx.createLinearGradient(22, 185, 122, 255);
          hlGrad.addColorStop(0, '#f8fafc');
          hlGrad.addColorStop(0.5, '#e0f2fe');
          hlGrad.addColorStop(1, '#94a3b8');
          ctx.fillStyle = hlGrad;
          ctx.beginPath();
          ctx.moveTo(26, 186);
          ctx.lineTo(120, 236);
          ctx.lineTo(112, 258);
          ctx.lineTo(30, 226);
          ctx.closePath();
          ctx.fill();
          // Glowing diagonal white LED DRL strip
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(48, 272);
          ctx.lineTo(120, 294);
          ctx.stroke();
          // Black triangular lower fog-lamp pod + chrome fog ring
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(22, 278);
          ctx.lineTo(96, 314);
          ctx.lineTo(74, 346);
          ctx.lineTo(24, 336);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(54, 318, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        };
        drawHeadlight(false);
        drawHeadlight(true);

        // Authentic White HK Front License Plate ("YB 3570")
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(178, 326, 156, 40);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.strokeRect(178, 326, 156, 40);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('YB 3570', W / 2, 347);

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
      };

      // Procedural high-res rear fascia (tinted rear glass, HKSM title, 學 plate & yellow HK YB 3570 rear plate)
      const createHksm7mRearTex = () => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        const W = c.width, H = c.height;

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, H - 20, W, 20);

        // Rear panoramic window
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(42, 46, W - 84, 172);
        ctx.fillStyle = 'rgba(148, 197, 255, 0.14)';
        ctx.fillRect(50, 54, W - 100, 52);
        // High-mount center LED brake lamp
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(W / 2 - 48, 22, 96, 14);

        // HKSM rear header text
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 28px "Microsoft JhengHei", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('香港駕駛學院 · 訓練巴士', W / 2, 266);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(96, 280, W - 192, 6);

        // Rear HK "學" Learner Plate on left
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(52, 308, 92, 92);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 6;
        ctx.strokeRect(58, 314, 80, 80);
        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 58px "Microsoft JhengHei", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('學', 98, 358);

        // Authentic Yellow HK Rear License Plate ("YB 3570")
        ctx.fillStyle = '#facc15';
        ctx.fillRect(178, 356, 156, 44);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.strokeRect(178, 356, 156, 44);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px Arial, sans-serif';
        ctx.fillText('YB 3570', W / 2, 379);

        // Rear bumper seam
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(20, 424);
        ctx.lineTo(W - 20, 424);
        ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
      };

      // Sculpted main pearl-white body: lower body full-length + rear upper body behind hollow transparent front cab
      // (Hollow front cab lets the Front Fisheye Mirror genuinely see through the windshield onto the front-left dashboard towel!)
      const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(BUS.width, 1.19, BUS.length), pearlWhiteMat);
      lowerBody.position.set(0, 0.945, 0);
      cabShellGroup.add(lowerBody);

      const cabOpenDepth = 0.82; // Front cab hollow interior from z = -3.50 to -2.68
      const rearUpperLen = BUS.length - cabOpenDepth;
      const rearUpperBody = new THREE.Mesh(new THREE.BoxGeometry(BUS.width, 1.19, rearUpperLen), pearlWhiteMat);
      rearUpperBody.position.set(0, 2.135, cabOpenDepth * 0.5);
      cabShellGroup.add(rearUpperBody);

      // Dark matte dashboard shelf & roof ceiling behind the sloped panoramic windshield (z = -3.20..-2.68)
      const cabDashShelf = new THREE.Mesh(
        new THREE.BoxGeometry(BUS.width - 0.12, 0.06, cabOpenDepth),
        new THREE.MeshLambertMaterial({ color: 0x1e293b })
      );
      cabDashShelf.position.set(0, 1.515, BUS.zFront + cabOpenDepth * 0.5 + 0.01);
      cabShellGroup.add(cabDashShelf);

      // Sloped windshield runs from (y=1.54, z=-3.50) up-and-back to (y=2.68, z=-3.20) so brow-mounted fisheye sees cleanly over the towel's long front edge!
      const cabCeilingLen = 0.54; // z = -3.20 to -2.66
      const cabCeiling = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.04, 0.08, cabCeilingLen), pearlWhiteMat);
      cabCeiling.position.set(0, 2.69, -3.20 + cabCeilingLen * 0.5);
      cabShellGroup.add(cabCeiling);

      // Rounded aerodynamic roof crown & tapered front brow (starts cleanly at z = -3.20 behind frontFisheye lens at z = -3.26)
      const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.16, 0.15, BUS.length - 0.44), roofCrownMat);
      roofCrown.position.set(0, 2.79, 0.14);
      cabShellGroup.add(roofCrown);
      const frontBrow = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.10, 0.12, 0.18), pearlWhiteMat);
      frontBrow.position.set(0, 2.74, -3.11);
      frontBrow.rotation.x = 0.18;
      cabShellGroup.add(frontBrow);

      // Crisp Left & Right HKSM side livery panels
      const sidePanelL = new THREE.Mesh(
        new THREE.PlaneGeometry(BUS.length - 0.04, 2.36),
        new THREE.MeshLambertMaterial({ map: createHksm7mSideTex(true) })
      );
      sidePanelL.rotation.y = -Math.PI / 2;
      sidePanelL.position.set(-BUS.halfWidth - 0.006, 1.54, 0);
      cabShellGroup.add(sidePanelL);

      const sidePanelR = new THREE.Mesh(
        new THREE.PlaneGeometry(BUS.length - 0.04, 2.36),
        new THREE.MeshLambertMaterial({ map: createHksm7mSideTex(false) })
      );
      sidePanelR.rotation.y = Math.PI / 2;
      sidePanelR.position.set(BUS.halfWidth + 0.006, 1.54, 0);
      cabShellGroup.add(sidePanelR);

      // Front Fascia Panel (below panoramic windshield)
      const frontFascia = new THREE.Mesh(
        new THREE.PlaneGeometry(BUS.width - 0.04, 1.18),
        new THREE.MeshLambertMaterial({ map: createHksm7mFrontTex() })
      );
      frontFascia.rotation.y = Math.PI;
      frontFascia.position.set(0, 0.94, BUS.zFront - 0.008);
      cabShellGroup.add(frontFascia);

      // Front 3D Red-Bordered HK "學" Learner Driver Plate mounted below left windshield (exact YB 3570 placement!)
      const lPlateCanvas = document.createElement('canvas');
      lPlateCanvas.width = 128;
      lPlateCanvas.height = 128;
      const lpCtx = lPlateCanvas.getContext('2d');
      lpCtx.fillStyle = '#ffffff';
      lpCtx.fillRect(0, 0, 128, 128);
      lpCtx.strokeStyle = '#dc2626';
      lpCtx.lineWidth = 10;
      lpCtx.strokeRect(10, 10, 108, 108);
      lpCtx.fillStyle = '#dc2626';
      lpCtx.font = 'bold 82px "Microsoft JhengHei", serif';
      lpCtx.textAlign = 'center';
      lpCtx.textBaseline = 'middle';
      lpCtx.fillText('學', 64, 68);
      const lPlateTex = new THREE.CanvasTexture(lPlateCanvas);
      const lPlateFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.36, 0.03),
        new THREE.MeshBasicMaterial({ map: lPlateTex })
      );
      lPlateFront.position.set(-0.48, 1.32, BUS.zFront - 0.022);
      cabShellGroup.add(lPlateFront);

      // Tall Panoramic Sloped Open-Frame Front Windshield (14.7° YB 3570 rake: bottom z=-3.50 y=1.54 -> top z=-3.20 y=2.68)
      const wfW = BUS.width - 0.14;
      const windTiltX = Math.atan2(0.30, 1.14); // +X rotation tilts top (+y) backward to z=-3.20 and bottom (-y) forward to z=-3.50
      const windLen = Math.hypot(0.30, 1.14);
      const wfTop = new THREE.Mesh(new THREE.BoxGeometry(wfW, 0.055, 0.05), trimBlackMat);
      wfTop.position.set(0, 2.68, -3.20);
      cabShellGroup.add(wfTop);
      const wfBot = new THREE.Mesh(new THREE.BoxGeometry(wfW, 0.055, 0.05), trimBlackMat);
      wfBot.position.set(0, 1.535, BUS.zFront - 0.005);
      cabShellGroup.add(wfBot);
      [-wfW / 2 + 0.03, wfW / 2 - 0.03].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, windLen, 0.06), trimBlackMat);
        pillar.position.set(px, 2.11, -3.35);
        pillar.rotation.x = windTiltX;
        cabShellGroup.add(pillar);
      });
      const windshield = new THREE.Mesh(
        new THREE.PlaneGeometry(wfW - 0.10, windLen - 0.04),
        new THREE.MeshLambertMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide })
      );
      windshield.position.set(0, 2.11, -3.355);
      windshield.rotation.x = windTiltX;
      cabShellGroup.add(windshield);
      // Twin black windshield wipers parked low along bottom sill so they never obscure the dashboard towel
      [-0.42, 0.38].forEach((wx) => {
        const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.028, 0.028), trimBlackMat);
        wiper.position.set(wx, 1.545, BUS.zFront - 0.030);
        wiper.rotation.z = 0.05;
        cabShellGroup.add(wiper);
      });

      // Authentic HKSM Instructor Rectangular Folded Towel (車頭偏左、左邊與車中線中間，長邊兩隻角對石壆!)
      // Centered at x = -0.56 (halfway between left edge -1.125 and centerline 0), long front edge 48cm wide at z = -3.49:
      // Move 1: Long-edge Corner 1 (Right-Front, x=-0.32) touches right kerb -> unwind left; Corner 2 (Left-Front, x=-0.80) touches kerb -> STOP!
      const towelCanvas = document.createElement('canvas');
      towelCanvas.width = 256;
      towelCanvas.height = 128;
      const tCtx = towelCanvas.getContext('2d');
      tCtx.fillStyle = '#fffbeb'; // Bright warm cream terry towel
      tCtx.fillRect(0, 0, 256, 128);
      // Subtle terry cloth fold lines
      tCtx.strokeStyle = 'rgba(180, 150, 100, 0.28)';
      tCtx.lineWidth = 2;
      for (let ty = 16; ty < 128; ty += 16) {
        tCtx.beginPath(); tCtx.moveTo(0, ty); tCtx.lineTo(256, ty); tCtx.stroke();
      }
      // Crisp coral-orange stitched perimeter trim so the long front edge pops clearly in Front Fisheye Mirror
      tCtx.strokeStyle = '#f97316';
      tCtx.lineWidth = 10;
      tCtx.strokeRect(5, 5, 246, 118);
      // Long front edge Corner 1 (Top-Right = Front-Right, touches kerb FIRST -> unwind) & Corner 2 (Top-Left = Front-Left, touches kerb SECOND -> STOP)
      tCtx.fillStyle = '#ef4444';
      tCtx.fillRect(222, 0, 34, 34);
      tCtx.fillStyle = '#2563eb';
      tCtx.fillRect(0, 0, 34, 34);
      tCtx.fillStyle = '#ffffff';
      tCtx.font = 'bold 22px Arial, sans-serif';
      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'middle';
      tCtx.fillText('1', 239, 18);
      tCtx.fillText('2', 17, 18);
      const towelTex = new THREE.CanvasTexture(towelCanvas);
      towelTex.anisotropy = 4;
      const towelTopMat = new THREE.MeshBasicMaterial({ map: towelTex });
      const towelSideMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      const towelMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.032, 0.18),
        [towelSideMat, towelSideMat, towelTopMat, towelSideMat, towelSideMat, towelSideMat]
      );
      towelMesh.position.set(-0.56, 1.56, -3.40); // x: -0.80..-0.32 (mid-left!), z: -3.49..-3.31 (long front edge at z=-3.49)
      cabShellGroup.add(towelMesh); // Visible in Front Fisheye Mirror & exterior views; hidden in Driver View so forward sightline stays wide open!
      busTowelGeom = {
        c1: [-0.32, 1.56, -3.49], // 長邊第一隻角 (Right-Front corner -> touches right kerb first, start unwinding left)
        c2: [-0.80, 1.56, -3.49]  // 長邊第二隻角 (Left-Front corner -> touches right kerb second, STOP!)
      };

      // Rear Fascia Panel (with window, HKSM text, 學 plate & yellow YB 3570 plate)
      const rearFascia = new THREE.Mesh(
        new THREE.PlaneGeometry(BUS.width - 0.04, 2.34),
        new THREE.MeshLambertMaterial({ map: createHksm7mRearTex() })
      );
      rearFascia.position.set(0, 1.54, BUS.zRear + 0.008);
      cabShellGroup.add(rearFascia);

      // Sculpted Low-Profile White Roof A/C Unit (exact YB 3570 stepped aerodynamic profile)
      const acBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 2.35), pearlWhiteMat);
      acBase.position.set(0, BUS.height + 0.08, 0.35);
      cabShellGroup.add(acBase);
      const acCap = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 1.85), roofCrownMat);
      acCap.position.set(0, BUS.height + 0.21, 0.42);
      cabShellGroup.add(acCap);
      [-0.75, 0.75].forEach((ax) => {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 1.4), trimBlackMat);
        louver.position.set(ax, BUS.height + 0.09, 0.45);
        cabShellGroup.add(louver);
      });

      // Interior RHD Driver Seat & Steering Column (visible through windshield!)
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.78, 0.50), new THREE.MeshLambertMaterial({ color: 0x334155 }));
      seat.position.set(0.58, 1.48, -2.10);
      cabShellGroup.add(seat);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 8), darkMat);
      col.rotation.x = 0.45;
      col.position.set(0.58, 1.62, -2.65);
      cabShellGroup.add(col);

      // Live glowing 3D headlights & rear brake lights (aligned cleanly with front/rear fascia clusters)
      [-0.78, 0.78].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), headMat);
        hl.position.set(lx, 0.78, BUS.zFront - 0.014);
        busGroup.add(hl);
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.05), brakeLightMat);
        bl.position.set(lx * 1.12, 0.94, BUS.zRear + 0.016);
        busGroup.add(bl);
      });

      // Clean Low Driver View Dashboard & Subtle Left-Corner Reference Pin (keeps forward road view completely unobstructed)
      const dashLip = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.1, 0.1, 0.42), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      dashLip.position.set(0, 1.05, BUS.zFront + 0.22);
      driverDashGroup.add(dashLip);
      const leftCornerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.20, 10), stripeMat);
      leftCornerPin.position.set(-BUS.halfWidth + 0.12, 1.15, BUS.zFront + 0.08);
      driverDashGroup.add(leftCornerPin);

      // Authentic tall black HKSM commercial twin-pane wing mirrors on curved stalks
      addMirrorStalk(-1, -3.95, 1.72, -3.45, 0.44, 0.54, 0.14);
      addMirrorStalk(1, -3.80, 1.72, -3.45, 0.42, 0.54, 0.14);
    }

    // 3D Amber Turn-Signal Lamps (Front, Rear, Side Repeaters visible in Wing Mirrors) + Driver Dash Telltales
    const sigCfg = currentVehicleId === 'dd12'
      ? { fx: 1.14, fy: 0.78, rx: 1.14, ry: 1.38, highRy: 3.92, sideY: 1.24, sideZs: [-4.95, 0.25, 4.65], dashY: 1.18, dashZ: BUS.zFront + 0.34, dashX: 0.68 }
      : currentVehicleId === 'van'
        ? { fx: 0.80, fy: 0.72, rx: 0.80, ry: 0.76, highRy: null, sideY: 0.90, sideZs: [-1.72], dashY: 1.03, dashZ: BUS.zFront + 0.30, dashX: 0.44 }
        : currentVehicleId === 'car'
          ? { fx: 0.80, fy: 0.66, rx: 0.80, ry: 0.72, highRy: null, sideY: 0.74, sideZs: [-1.18], dashY: 0.93, dashZ: -0.84, dashX: 0.40 }
          : { fx: 1.00, fy: 0.72, rx: 1.00, ry: 0.85, highRy: null, sideY: 1.08, sideZs: [-2.65, 1.15], dashY: 1.12, dashZ: BUS.zFront + 0.28, dashX: 0.58 };

    [-1, 1].forEach((sideSign) => {
      const mat = sideSign < 0 ? leftSignalMat : rightSignalMat;
      // Front wrap-around corner amber lamp
      const frontSig = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.12), mat);
      frontSig.position.set(sideSign * sigCfg.fx, sigCfg.fy, BUS.zFront - 0.01);
      cabShellGroup.add(frontSig);

      // Rear amber turn lamp
      const rearSig = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.10), mat);
      rearSig.position.set(sideSign * sigCfg.rx, sigCfg.ry, BUS.zRear + 0.02);
      cabShellGroup.add(rearSig);

      // Upper rear high-mount amber corner lamp on 12m double-decker (authentic HK Enviro500!)
      if (sigCfg.highRy !== null) {
        const hiRear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), mat);
        hiRear.position.set(sideSign * (BUS.halfWidth - 0.16), sigCfg.highRy, BUS.zRear + 0.02);
        cabShellGroup.add(hiRear);
      }

      // Side-body amber repeater lamps (visible in side mirrors and chase view)
      sigCfg.sideZs.forEach((sz) => {
        const sideRep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.22), mat);
        sideRep.position.set(sideSign * (BUS.halfWidth + 0.02), sigCfg.sideY, sz);
        cabShellGroup.add(sideRep);
      });
    });

    // Subtle green left/right dashboard telltale LEDs visible in Driver View
    const dashLedL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.03), leftDashSignalMat);
    dashLedL.position.set(sigCfg.dashX - 0.12, sigCfg.dashY, sigCfg.dashZ);
    driverDashGroup.add(dashLedL);
    const dashLedR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.03), rightDashSignalMat);
    dashLedR.position.set(sigCfg.dashX + 0.12, sigCfg.dashY, sigCfg.dashZ);
    driverDashGroup.add(dashLedR);
    const dashLedP = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.03), handbrakeDashMat);
    dashLedP.position.set(sigCfg.dashX, sigCfg.dashY, sigCfg.dashZ);
    driverDashGroup.add(dashLedP);

    syncTurnSignalVisuals();
    syncHandbrakeUI();

    driverDashGroup.visible = (cameraMode === 'driver');
    cabShellGroup.visible = (cameraMode !== 'driver');
    busGroup.add(driverDashGroup);

    // Wheels (supports 2-axle Bus/Van/Car AND 3-axle 12m Double-Decker tandem bogie!)
    const tw = BUS.tireWidth || 0.28;
    const makeWheel = () => {
      const g = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(BUS.wheelRadius, BUS.wheelRadius, tw, 18), tireMat);
      tire.rotation.z = Math.PI / 2;
      g.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(BUS.wheelRadius * 0.56, BUS.wheelRadius * 0.56, tw + 0.02, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      g.add(rim);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.03, BUS.wheelRadius * 0.14, BUS.wheelRadius * 0.96), darkMat);
      g.add(spoke);
      return g;
    };

    wheelMeshes = [];
    const rearAxles = BUS.rearAxles || [BUS.zRearAxle];
    rearAxles.forEach((az) => {
      const rl = makeWheel();
      rl.position.set(-BUS.halfWidth - 0.01, BUS.wheelRadius, az);
      busGroup.add(rl);
      const rr = makeWheel();
      rr.position.set(BUS.halfWidth + 0.01, BUS.wheelRadius, az);
      busGroup.add(rr);
      wheelMeshes.push(rl, rr);
    });

    const flPivot = new THREE.Group();
    flPivot.position.set(-BUS.halfWidth - 0.03, BUS.wheelRadius, BUS.zFrontAxle);
    const flWheel = makeWheel();
    flPivot.add(flWheel);
    busGroup.add(flPivot);

    const frPivot = new THREE.Group();
    frPivot.position.set(BUS.halfWidth + 0.03, BUS.wheelRadius, BUS.zFrontAxle);
    const frWheel = makeWheel();
    frPivot.add(frWheel);
    busGroup.add(frPivot);

    frontWheelPivots = [flPivot, frPivot];
    wheelMeshes.push(flWheel, frWheel);

    // Authentic HKSM Rear Wheel Mudguard (clean black rubber flap behind rear wheel arch + crisp hi-vis lemon-yellow outer strip)
    // Distinct fluorescent lemon-yellow (#dcff1a) contrasts cleanly against warm golden road kerb & bay yellow lines (#facc15)
    // Calibrated on 7m Bus (YB 3570) for both 3-Pt Move 2 kerb cue & L-Park right-mirror back-yellow-line stop cue
    const mudRubberMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const mudYellowMat = new THREE.MeshBasicMaterial({ color: 0xdcff1a });
    const rW = BUS.wheelRadius;
    const rearmostAxleZ = rearAxles[rearAxles.length - 1];
    const flapZ = rearmostAxleZ + rW + (currentVehicleId === 'car' ? 0.06 : (currentVehicleId === 'van' ? 0.16 : (currentVehicleId === 'dd12' ? 0.30 : 0.28)));
    const flapBotY = currentVehicleId === 'car' ? 0.14 : (currentVehicleId === 'van' ? 0.17 : 0.20);
    const flapH = currentVehicleId === 'car' ? 0.14 : (currentVehicleId === 'van' ? 0.18 : 0.24);
    const flapMidY = flapBotY + flapH * 0.5;
    const tireOuterX = BUS.halfWidth + 0.01 + tw * 0.5;
    const flapW = tw + 0.04;
    const yellowOut = currentVehicleId === 'car' ? 0.036 : (currentVehicleId === 'van' ? 0.048 : 0.072);
    busMudguardGeom = {
      flapZ,
      flapBotY,
      flapTopY: flapBotY + flapH,
      mudX: tireOuterX + yellowOut * 0.5
    };

    [-1, 1].forEach((sideSign) => {
      // Dark rubber mudflap tucked cleanly behind the rear wheel arch (does not cover the wheel)
      const flap = new THREE.Mesh(new THREE.BoxGeometry(flapW, flapH, 0.026), mudRubberMat);
      flap.position.set(sideSign * (tireOuterX - flapW * 0.5), flapMidY, flapZ);
      busGroup.add(flap);

      // Sleek bright yellow outer edge strip just outside the tire line so L/R wing mirrors see it cleanly unobstructed
      const yellowEdge = new THREE.Mesh(new THREE.BoxGeometry(yellowOut, flapH, 0.030), mudYellowMat);
      yellowEdge.position.set(sideSign * (tireOuterX + yellowOut * 0.5), flapMidY, flapZ);
      busGroup.add(yellowEdge);
    });

    // Reference Lines (scaled to active vehicle shoulder & left door)
    refsGroup = new THREE.Group();
    const shoulderLine = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.04, 0.06), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
    shoulderLine.position.set(0, 0.05, BUS.driverEye.z);
    refsGroup.add(shoulderLine);

    const doorLine = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.04, 0.07), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    doorLine.position.set(-BUS.halfWidth - 2.4, 0.05, BUS.doorZ);
    refsGroup.add(doorLine);
    busGroup.add(refsGroup);

    // Build Vehicle-Matched Mirror Cameras (Dual Split for Bus/12m DD/Van, Single Landscape for 4-Door Car)
    // near = 0.45 gives 4.5x higher depth-buffer precision at 10-150m to eliminate mirror Z-fighting!
    const ms = BUS.mirrors;
    mirrorCams.lUpper = new THREE.PerspectiveCamera(ms.lUpper.fov, 1.0, 0.45, 220);
    mirrorCams.lUpper.position.set(...ms.lUpper.pos);
    mirrorCams.lUpper.up.set(0, 1, 0);
    busGroup.add(mirrorCams.lUpper);

    mirrorCams.rUpper = new THREE.PerspectiveCamera(ms.rUpper.fov, 1.0, 0.45, 220);
    mirrorCams.rUpper.position.set(...ms.rUpper.pos);
    mirrorCams.rUpper.up.set(0, 1, 0);
    busGroup.add(mirrorCams.rUpper);

    if (ms.lLower && ms.rLower) {
      mirrorCams.lLower = new THREE.PerspectiveCamera(ms.lLower.fov, 1.5, 0.45, 160);
      mirrorCams.lLower.position.set(...ms.lLower.pos);
      mirrorCams.lLower.up.set(0, 1, 0);
      busGroup.add(mirrorCams.lLower);

      mirrorCams.rLower = new THREE.PerspectiveCamera(ms.rLower.fov, 1.5, 0.45, 160);
      mirrorCams.rLower.position.set(...ms.rLower.pos);
      mirrorCams.rLower.up.set(0, 1, 0);
      busGroup.add(mirrorCams.rLower);
    } else {
      mirrorCams.lLower = null;
      mirrorCams.rLower = null;
    }

    if (ms.frontFisheye) {
      mirrorCams.frontFisheye = new THREE.PerspectiveCamera(ms.frontFisheye.fov, 1.0, 0.18, 140);
      mirrorCams.frontFisheye.position.set(...ms.frontFisheye.pos);
      // World forward (-Z) points UP in mirror -> TOP = road/kerb ahead, BOTTOM = front bumper, LEFT = left, RIGHT = right
      mirrorCams.frontFisheye.up.set(0, 0, -1);
      mirrorCams.frontFisheye.lookAt(...ms.frontFisheye.target);
      busGroup.add(mirrorCams.frontFisheye);
    } else {
      mirrorCams.frontFisheye = null;
    }

    // Exterior 3D HK Bus/Van Front-Left Overhead Convex Fisheye Mirror housing (hidden during mirror render passes)
    if (mirrorStalkGroup && currentVehicleId !== 'car') {
      const feArmMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const feDishMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const feGlassMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
      const feY = currentVehicleId === 'dd12' ? 2.85 : (currentVehicleId === 'van' ? 1.98 : 2.48);
      const feX = -BUS.halfWidth + 0.14;
      const feZ = BUS.zFront - 0.52;
      const feBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.62, 6), feArmMat);
      feBar.rotation.x = Math.PI / 2;
      feBar.position.set(feX, feY, BUS.zFront - 0.24);
      mirrorStalkGroup.add(feBar);
      const feDish = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.06, 14), feDishMat);
      feDish.rotation.x = 0.65;
      feDish.position.set(feX, feY - 0.04, feZ);
      mirrorStalkGroup.add(feDish);
      const feGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 14), feGlassMat);
      feGlass.rotation.x = 0.65;
      feGlass.position.set(feX, feY - 0.065, feZ + 0.015);
      mirrorStalkGroup.add(feGlass);
    }

    applyMirrorAim();
  }

  function applyMirrorAim() {
    if (!mirrorCams.lUpper || !BUS.mirrors) return;
    const aim = (moza.profile && moza.profile.mirrorAim) || { outIn: 0, upDown: 0 };
    const outIn = Number(aim.outIn) || 0;
    const upDown = Number(aim.upDown) || 0;
    const ms = BUS.mirrors;

    mirrorCams.lUpper.lookAt(ms.lUpper.target[0] + outIn, ms.lUpper.target[1] + upDown, ms.lUpper.target[2]);
    mirrorCams.rUpper.lookAt(ms.rUpper.target[0] - outIn, ms.rUpper.target[1] + upDown, ms.rUpper.target[2]);

    if (mirrorCams.lLower && ms.lLower) {
      mirrorCams.lLower.lookAt(ms.lLower.target[0] + outIn * 0.8, ms.lLower.target[1] + upDown * 0.6, ms.lLower.target[2]);
    }
    if (mirrorCams.rLower && ms.rLower) {
      mirrorCams.rLower.lookAt(ms.rLower.target[0] - outIn * 0.8, ms.rLower.target[1] + upDown * 0.6, ms.rLower.target[2]);
    }

    if (mirrorOutInSlider) mirrorOutInSlider.value = String(outIn);
    if (mirrorUpDownSlider) mirrorUpDownSlider.value = String(upDown);
    if (mirrorOutInVal) {
      mirrorOutInVal.textContent = Math.abs(outIn) < 0.02 ? 'HK Std' : (outIn > 0 ? `In +${Math.round(outIn * 100)}cm` : `Out ${Math.round(outIn * 100)}cm`);
    }
    if (mirrorUpDownVal) {
      mirrorUpDownVal.textContent = Math.abs(upDown) < 0.02 ? 'HK Std' : (upDown > 0 ? `Up +${Math.round(upDown * 100)}cm` : `Down ${Math.round(upDown * 100)}cm`);
    }
  }

  function setVehicleType(typeId, skipSave) {
    const nextId = VEHICLES[typeId] ? typeId : 'bus';
    currentVehicleId = nextId;
    Object.assign(BUS, VEHICLES[nextId]);

    if (vehicleBadge) vehicleBadge.textContent = BUS.badge;
    if (vehicleSelect) vehicleSelect.value = nextId;
    if (vehicleDynamicsSpec && BUS.dynamics) {
      vehicleDynamicsSpec.textContent = BUS.dynamics.specLabel;
    }
    if (toggleCreep) {
      const hasCreep = !!(BUS.dynamics && BUS.dynamics.creepKmh > 0.05);
      toggleCreep.disabled = !hasCreep;
      toggleCreep.checked = hasCreep ? userCreepPref : false;
      if (toggleCreepWrap) {
        toggleCreepWrap.classList.toggle('opacity-45', !hasCreep);
        toggleCreepWrap.classList.toggle('cursor-not-allowed', !hasCreep);
        toggleCreepWrap.classList.toggle('cursor-pointer', hasCreep);
        toggleCreepWrap.title = hasCreep
          ? 'Auto idle creep in D/R when releasing brake (arms after first pedal input)'
          : '7m Bus has no idle creep — press Gas to move';
      }
    }
    if (steerSlider) {
      steerSlider.min = String(-BUS.maxWheelAngleDeg);
      steerSlider.max = String(BUS.maxWheelAngleDeg);
    }

    resetPowertrainState();

    if (!skipSave && moza && moza.profile) {
      moza.profile.vehicleType = nextId;
      moza.saveProfile();
    }

    if (scene) {
      buildBus();
      applyMirrorSize(mirrorSizeMode);
      resetScenario();
    }
  }

  // =========================================================================
  // 7. ROAD SCENARIO BUILDER (INCLUDING HK GIVE WAY 讓路 CORNERS & TRAFFIC)
  // =========================================================================
  let cachedGiveWaySignTex = null;
  let cachedGiveWayRoadTex = null;

  function createGiveWaySignTexture() {
    if (cachedGiveWaySignTex) return cachedGiveWaySignTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Inverted equilateral triangle with bold HK red border
    ctx.beginPath();
    ctx.moveTo(22, 26);
    ctx.lineTo(234, 26);
    ctx.lineTo(128, 226);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText('GIVE', 128, 66);
    ctx.fillText('WAY', 128, 98);
    ctx.font = '800 34px "Microsoft JhengHei", "PingFang HK", sans-serif';
    ctx.fillText('讓路', 128, 144);

    cachedGiveWaySignTex = new THREE.CanvasTexture(c);
    return cachedGiveWaySignTex;
  }

  function createGiveWayRoadTexture() {
    if (cachedGiveWayRoadTex) return cachedGiveWayRoadTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // HK Road Users' Code inverted white Give Way triangle painted on asphalt
    ctx.beginPath();
    ctx.moveTo(28, 22);
    ctx.lineTo(228, 22);
    ctx.lineTo(128, 234);
    ctx.closePath();
    ctx.lineWidth = 24;
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();

    cachedGiveWayRoadTex = new THREE.CanvasTexture(c);
    return cachedGiveWayRoadTex;
  }

  function clearTraffic() {
    trafficCars = [];
    if (trafficGroup) {
      while (trafficGroup.children.length > 0) trafficGroup.remove(trafficGroup.children[0]);
    }
  }

  // Shared static materials for 60 FPS HK traffic fleet
  const _trGlassMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const _trWheelMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const _trHeadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const _trTaxiSignMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const _trRoofWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const _trMbGreenMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const _trLedAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  // Local frame: +X forward, -X rear, -Z left (kerbside HK RHD), +Z right (offside)
  function createTrafficVehicleMesh(vType, colorHex) {
    const g = new THREE.Group();
    const brakeMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const leftIndMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });
    const rightIndMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });
    const addWheels = (xs, halfZ, r) => {
      const geo = new THREE.CylinderGeometry(r, r, 0.24, 10);
      xs.forEach((wx) => {
        [-halfZ, halfZ].forEach((wz) => {
          const w = new THREE.Mesh(geo, _trWheelMat);
          w.rotation.x = Math.PI / 2;
          w.position.set(wx, r, wz);
          g.add(w);
        });
      });
    };
    const addLights = (xF, xR, yF, yR, zOff, szW) => {
      const w = szW || 0.28;
      [-zOff, zOff].forEach((z) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, w), _trHeadMat);
        hl.position.set(xF, yF, z);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, w), brakeMat);
        tl.position.set(xR, yR, z);
        g.add(tl);
      });
      // Left (-Z) and Right (+Z) front & rear amber turn indicators
      const indGeo = new THREE.BoxGeometry(0.10, 0.16, 0.22);
      [[xF, yF, -zOff - 0.16, leftIndMat], [xR, yR, -zOff - 0.16, leftIndMat],
       [xF, yF, zOff + 0.16, rightIndMat], [xR, yR, zOff + 0.16, rightIndMat]].forEach(([ix, iy, iz, mat]) => {
        const ind = new THREE.Mesh(indGeo, mat);
        ind.position.set(ix, iy, iz);
        g.add(ind);
      });
    };

    let halfLen = 2.20;
    let halfW = 0.89;
    if (vType === 'bus') {
      // Iconic HK KMB Double-Deck Bus (11.2m x 2.48m x 4.20m)
      halfLen = 5.60;
      halfW = 1.24;
      const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex || 0xd4a853 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(11.2, 3.65, 2.48), bodyMat);
      body.position.set(0, 2.22, 0);
      g.add(body);
      const lowWin = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.88, 2.51), _trGlassMat);
      lowWin.position.set(0.15, 1.55, 0);
      g.add(lowWin);
      const upWin = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.96, 2.51), _trGlassMat);
      upWin.position.set(0.05, 3.22, 0);
      g.add(upWin);
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.10, 2.26), _trGlassMat);
      frontWin.position.set(5.61, 1.58, 0);
      g.add(frontWin);
      const frontUpWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 2.26), _trGlassMat);
      frontUpWin.position.set(5.61, 3.24, 0);
      g.add(frontUpWin);
      // Amber LED route display front & rear + roof A/C pod
      const ledF = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.30, 1.45), _trLedAmberMat);
      ledF.position.set(5.62, 2.42, 0);
      g.add(ledF);
      const ledR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.85), _trLedAmberMat);
      ledR.position.set(-5.62, 3.72, 0);
      g.add(ledR);
      const acPod = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 1.85), _trRoofWhiteMat);
      acPod.position.set(-0.6, 4.16, 0);
      g.add(acPod);
      // Extra high-mount rear brake lights (visible over cars!)
      [-0.86, 0.86].forEach((z) => {
        const hiB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.30), brakeMat);
        hiB.position.set(-5.62, 3.72, z);
        g.add(hiB);
      });
      addLights(5.62, -5.62, 0.78, 0.92, 0.86, 0.34);
      addWheels([-3.45, -2.05, 3.35], 1.22, 0.48);
    } else if (vType === 'minibus') {
      // Iconic HK Green Public Light Bus (7.0m x 2.06m x 2.65m)
      halfLen = 3.50;
      halfW = 1.03;
      const creamMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
      const lower = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.48, 2.06), creamMat);
      lower.position.set(0, 1.12, 0);
      g.add(lower);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.03, 0.22, 2.09), _trMbGreenMat);
      stripe.position.set(0, 1.05, 0);
      g.add(stripe);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.68, 1.98), _trMbGreenMat);
      roof.position.set(-0.04, 2.20, 0);
      g.add(roof);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.62, 2.09), _trGlassMat);
      winBand.position.set(0.10, 1.68, 0);
      g.add(winBand);
      const routeBox = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 0.88), _trLedAmberMat);
      routeBox.position.set(3.48, 2.25, 0);
      g.add(routeBox);
      addLights(3.52, -3.52, 0.68, 0.78, 0.72, 0.28);
      addWheels([-2.05, 2.15], 1.02, 0.38);
    } else if (vType === 'van') {
      // HK HiAce-style Light Goods Van (4.9m x 1.84m x 2.02m)
      halfLen = 2.45;
      halfW = 0.92;
      const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex || 0xf1f5f9 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.9, 1.64, 1.84), bodyMat);
      body.position.set(0, 1.16, 0);
      g.add(body);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.56, 1.87), _trGlassMat);
      winBand.position.set(0.18, 1.48, 0);
      g.add(winBand);
      addLights(2.47, -2.47, 0.68, 0.78, 0.62, 0.28);
      addWheels([-1.52, 1.56], 0.90, 0.35);
    } else {
      // HK Red Taxi or Private Sedan (4.4m x 1.78m)
      const isHkTaxi = (vType === 'taxi');
      halfLen = 2.20;
      halfW = 0.89;
      const bodyMat = new THREE.MeshLambertMaterial({ color: isHkTaxi ? 0xdc2626 : (colorHex || 0xe2e8f0) });
      const cabinMat = new THREE.MeshLambertMaterial({ color: isHkTaxi ? 0xe2e8f0 : (colorHex || 0xe2e8f0) });
      const lower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.72, 1.78), bodyMat);
      lower.position.set(0, 0.62, 0);
      g.add(lower);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.56, 1.56), cabinMat);
      upper.position.set(-0.2, 1.24, 0);
      g.add(upper);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.39, 0.44, 1.59), _trGlassMat);
      glass.position.set(-0.2, 1.23, 0);
      g.add(glass);
      if (isHkTaxi) {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.56), _trTaxiSignMat);
        sign.position.set(-0.15, 1.60, 0);
        g.add(sign);
      }
      addLights(2.22, -2.22, 0.66, 0.68, 0.58, 0.28);
      addWheels([-1.35, 1.35], 0.88, 0.32);
    }

    return { group: g, brakeMat, leftIndMat, rightIndMat, halfLen, halfW, vType };
  }

  function createTrafficCarMesh(colorHex, isHkTaxi) {
    return createTrafficVehicleMesh(isHkTaxi ? 'taxi' : 'sedan', colorHex).group;
  }

  function spawnTrafficLane(originPt, dirVec, laneOffsetS, startD, endD, count, speedMps) {
    if (!trafficGroup) return;
    const nrmVec = { x: -dirVec.z, z: dirVec.x };
    const heading = Math.atan2(dirVec.z, dirVec.x);
    const totalLen = endD - startD;
    const spacing = totalLen / count;
    const palette = [
      { vType: 'taxi', color: 0xdc2626 },
      { vType: 'sedan', color: 0xe2e8f0 },
      { vType: 'van', color: 0xf1f5f9 },
      { vType: 'sedan', color: 0x2563eb }
    ];

    for (let i = 0; i < count; i++) {
      const style = palette[(trafficCars.length + i) % palette.length];
      const built = createTrafficVehicleMesh(style.vType, style.color);
      const mesh = built.group;
      trafficGroup.add(mesh);
      const d0 = startD + i * spacing + 4;
      const car = {
        mesh,
        vType: style.vType,
        brakeMat: built.brakeMat,
        leftIndMat: built.leftIndMat,
        rightIndMat: built.rightIndMat,
        halfLen: built.halfLen,
        halfW: built.halfW,
        originPt,
        dirVec,
        nrmVec,
        laneOffsetS,
        startD,
        endD,
        d: d0,
        speed: speedMps,
        v: speedMps,
        vMax: speedMps,
        heading,
        x: 0,
        z: 0
      };
      car.x = originPt.x + dirVec.x * car.d + nrmVec.x * laneOffsetS;
      car.z = originPt.z + dirVec.z * car.d + nrmVec.z * laneOffsetS;
      mesh.position.set(car.x, 0, car.z);
      mesh.rotation.y = -heading;
      trafficCars.push(car);
    }
  }

  function samplePathAtDist(path, dist) {
    if (!path || path.length < 2) return { x: 0, z: 0, heading: 0, turnInd: 0 };
    const total = path[path.length - 1].cumLen || 1;
    let d = dist % total;
    if (d < 0) d += total;
    // Binary search for fast O(log N) sampling on 5-7.5km exam routes
    let lo = 0;
    let hi = path.length - 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (path[mid + 1].cumLen < d) lo = mid + 1;
      else hi = mid;
    }
    const a = path[lo];
    const b = path[lo + 1];
    const seg = Math.max(1e-5, b.cumLen - a.cumLen);
    const t = Math.max(0, Math.min(1, (d - a.cumLen) / seg));
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      heading: Math.atan2(b.z - a.z, b.x - a.x),
      turnInd: a.turnInd || 0
    };
  }

  function spawnPathTraffic(rawPts, count, speedMps, opts) {
    if (!trafficGroup || !rawPts || rawPts.length < 2 || count <= 0) return;
    const cfgOpts = opts || {};
    const path = [];
    let acc = 0;
    for (let i = 0; i < rawPts.length; i++) {
      if (i > 0) acc += Math.hypot(rawPts[i].x - rawPts[i - 1].x, rawPts[i].z - rawPts[i - 1].z);
      path.push({ x: rawPts[i].x, z: rawPts[i].z, cumLen: acc, turnInd: rawPts[i].turnInd || 0 });
    }
    const totalLen = acc;
    if (totalLen < 5) return;

    const defaultMix = [
      { vType: 'taxi', color: 0xdc2626 },
      { vType: 'sedan', color: 0xe2e8f0 },
      { vType: 'van', color: 0xf1f5f9 },
      { vType: 'sedan', color: 0x2563eb },
      { vType: 'taxi', color: 0xdc2626 },
      { vType: 'sedan', color: 0x475569 }
    ];
    const mix = (cfgOpts.vehicleMix && cfgOpts.vehicleMix.length > 0) ? cfgOpts.vehicleMix : defaultMix;
    const phaseOff = cfgOpts.phaseOffset || 0;

    for (let i = 0; i < count; i++) {
      const style = mix[(trafficCars.length + i) % mix.length];
      const isBus = (style.vType === 'bus' || style.vType === 'minibus');
      const built = createTrafficVehicleMesh(style.vType, style.color);
      const mesh = built.group;
      trafficGroup.add(mesh);
      const jitter = (((i * 37 + trafficCars.length * 13) % 11) - 5) * 0.014;
      const d0 = (((i + 0.35 + phaseOff) / count) * totalLen) % totalLen;
      const pose = samplePathAtDist(path, d0);
      const vBase = speedMps * (style.vType === 'bus' ? 0.86 : style.vType === 'minibus' ? 0.94 : 1.0) * (1.0 + jitter);
      mesh.position.set(pose.x, 0, pose.z);
      mesh.rotation.y = -pose.heading;
      trafficCars.push({
        mesh,
        vType: style.vType,
        isBus,
        laneRole: cfgOpts.laneRole || 'general',
        closedLoop: !!cfgOpts.closedLoop,
        brakeMat: built.brakeMat,
        leftIndMat: built.leftIndMat,
        rightIndMat: built.rightIndMat,
        halfLen: built.halfLen,
        halfW: built.halfW,
        path,
        totalLen,
        d: d0,
        speed: vBase,
        v: vBase * 0.65,
        vMax: vBase,
        accel: 0,
        aMax: style.vType === 'bus' ? 1.20 : style.vType === 'minibus' ? 1.55 : 2.15,
        bComf: style.vType === 'bus' ? 2.40 : 3.00,
        bMax: style.vType === 'bus' ? 5.20 : 6.40,
        heading: pose.heading,
        x: pose.x,
        z: pose.z,
        latOffset: 0,
        stoppedAtRed: false,
        launchDelay: 0,
        yielding: false,
        indState: 0,
        busStops: isBus && cfgOpts.busStops ? cfgOpts.busStops : null,
        busStopState: 'cruising',
        targetStop: null,
        lastStopIdx: -1,
        dwellTimer: 0,
        pullOutWait: 0,
        pullOutDist: 0
      });
    }
  }

  // Push any AI vehicle clear of the player's bus right after spawn, reset, or checkpoint jump
  function clearTrafficOverlapNearBus() {
    if (!trafficCars || trafficCars.length === 0) return;
    const busC = getBusCenter();
    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      if (!car.path) continue;
      const minClear = (car.halfLen || 2.2) + BUS.length * 0.5 + 16.0;
      let tries = 0;
      while (Math.hypot(car.x - busC.x, car.z - busC.z) < minClear && tries < 5) {
        tries += 1;
        car.d = (car.d + 36.0) % car.totalLen;
        if (car.d < 0) car.d += car.totalLen;
        const pose = samplePathAtDist(car.path, car.d);
        car.x = pose.x;
        car.z = pose.z;
        car.heading = pose.heading;
        car.latOffset = 0;
        car.busStopState = 'cruising';
        car.targetStop = null;
        car.indState = 0;
        car.v = car.vMax * 0.55;
        car.mesh.visible = true;
        car.mesh.position.set(car.x, 0, car.z);
        car.mesh.rotation.y = -car.heading;
      }
    }
  }

  // =========================================================================
  // 7.1 HK TRANSPORT DEPARTMENT (TPDM VOL. 4) SHA TIN TRAFFIC SIGNAL TIMING
  //     Exact HK 4-stage sequence: GREEN -> AMBER (3s) -> RED -> RED+AMBER (2s)
  // =========================================================================
  const HK_SIGNAL_AMBER_SEC = 3.0;     // Statutory HK closing amber (TPDM Vol. 4)
  const HK_SIGNAL_RED_AMBER_SEC = 2.0; // Statutory HK starting red+amber (TPDM Vol. 4)

  const HK_SHATIN_SIGNAL_PLANS = {
    // Major 4-stage Sha Tin ATC arterial junctions (100–110s operating cycle)
    NT108: { cycle: 110, green: 36, label: 'NT108 大涌橋/沙田圍' },
    NT076: { cycle: 110, green: 38, label: 'NT076 麗豪/大涌橋' },
    NT050: { cycle: 110, green: 40, label: 'NT050 翠榕橋/大涌橋' },
    NT244: { cycle: 100, green: 32, label: 'NT244 威爾斯醫院' },
    NT068: { cycle: 95,  green: 30, label: 'NT068 沙田駕院/小瀝源' },
    NT059: { cycle: 95,  green: 34, label: 'NT059 新田圍/獅隧' },
    NT084: { cycle: 95,  green: 34, label: 'NT084 沙田頭/新田圍' },
    NT001: { cycle: 95,  green: 32, label: 'NT001 紅梅谷/新田圍' },
    // Standard 3-stage Sha Tin district junctions (90s TPDM Vol. 4 operating cycle)
    NT067: { cycle: 90,  green: 28, label: 'NT067 第一城站' },
    NT071: { cycle: 90,  green: 32, label: 'NT071 河畔花園' },
    NT156: { cycle: 90,  green: 30, label: 'NT156 銀城街/小瀝源' },
    NT069: { cycle: 90,  green: 30, label: 'NT069 小瀝源路' },
    NT368: { cycle: 90,  green: 30, label: 'NT368 源順圍' },
    NT154: { cycle: 90,  green: 30, label: 'NT154 牛皮沙/插桅杆' },
    NT025: { cycle: 90,  green: 28, label: 'NT025 插桅杆街' },
    NT038: { cycle: 90,  green: 28, label: 'NT038 愉翠苑/牛皮沙' },
    NT153: { cycle: 90,  green: 30, label: 'NT153 多石街' },
    NT075: { cycle: 90,  green: 32, label: 'NT075 沙田圍路' },
    NT697: { cycle: 90,  green: 28, label: 'NT697 銀城街' },
    NT804: { cycle: 90,  green: 28, label: 'NT804 小瀝源路' },
    NT010: { cycle: 90,  green: 30, label: 'NT010 沙角街' }
  };

  function getHkSignalTimingPlan(ref, kind, streetName, routeDist, seqIdx) {
    const cleanRef = (ref || '').trim().toUpperCase();
    // Spread junctions independently across the cycle using golden-ratio + controller hash
    // so driving across Sha Tin naturally encounters a real mix of RED, AMBER, RED+AMBER & GREEN
    // instead of riding an artificial 5.7km continuous green wave.
    const hashSeed = (seqIdx || 0) * 37 + cleanRef.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7) + Math.round((routeDist || 0) * 0.13);
    const makeOffset = (cycle) => ((Math.abs(hashSeed) % cycle) + cycle) % cycle;

    // Standalone mid-block pedestrian crossings (55s HK cycle: 26s green, 3s amber, 24s red, 2s red+amber)
    if (kind === 'C') {
      const cycle = 55;
      return {
        ref: cleanRef || 'PED',
        label: cleanRef ? `${cleanRef} 行人過路燈` : '行人過路燈',
        cycleSec: cycle,
        greenSec: 26,
        amberSec: HK_SIGNAL_AMBER_SEC,
        redAmberSec: HK_SIGNAL_RED_AMBER_SEC,
        offsetSec: makeOffset(cycle)
      };
    }
    const known = HK_SHATIN_SIGNAL_PLANS[cleanRef];
    if (known) {
      return {
        ref: cleanRef,
        label: known.label,
        cycleSec: known.cycle,
        greenSec: known.green,
        amberSec: HK_SIGNAL_AMBER_SEC,
        redAmberSec: HK_SIGNAL_RED_AMBER_SEC,
        offsetSec: makeOffset(known.cycle)
      };
    }
    const isMajorRoad = /大涌橋|沙田圍/.test(streetName || '');
    const cycle = isMajorRoad ? 100 : 90;
    const green = isMajorRoad ? 34 : 30;
    return {
      ref: cleanRef || 'ATC',
      label: cleanRef || (streetName || 'HK Signal'),
      cycleSec: cycle,
      greenSec: green,
      amberSec: HK_SIGNAL_AMBER_SEC,
      redAmberSec: HK_SIGNAL_RED_AMBER_SEC,
      offsetSec: makeOffset(cycle)
    };
  }

  function evaluateHkSignalPhase(ctrl, nowSec) {
    const c = ctrl.cycleSec || 90;
    const g = ctrl.greenSec || 30;
    const a = ctrl.amberSec || HK_SIGNAL_AMBER_SEC;
    const ra = ctrl.redAmberSec || HK_SIGNAL_RED_AMBER_SEC;
    const t = (((nowSec - (ctrl.offsetSec || 0)) % c) + c) % c;
    if (t < g) {
      return { phase: 'GREEN', remSec: Math.ceil(g - t), redOn: false, ambOn: false, grnOn: true };
    }
    if (t < g + a) {
      return { phase: 'AMBER', remSec: Math.ceil(g + a - t), redOn: false, ambOn: true, grnOn: false };
    }
    if (t < c - ra) {
      return { phase: 'RED', remSec: Math.ceil((c - ra) - t), redOn: true, ambOn: false, grnOn: false };
    }
    return { phase: 'RED_AMBER', remSec: Math.ceil(c - t), redOn: true, ambOn: true, grnOn: false };
  }

  function updateTrafficSignals(dt) {
    if (telemetry.redLightAlertTimer > 0) {
      telemetry.redLightAlertTimer = Math.max(0, telemetry.redLightAlertTimer - dt);
    }
    const signals = roadData && roadData.trafficSignals;
    if (!signals || signals.length === 0) {
      if (examSignalRow) examSignalRow.classList.add('hidden');
      return;
    }

    // Real-time HK wall clock in seconds (1:1 authentic timing!)
    const nowSec = Date.now() / 1000;
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);
    const frontPt = localToWorld(0, BUS.zFront);

    let nearestSig = null;
    let nearestAhead = Infinity;

    for (let i = 0; i < signals.length; i++) {
      const sig = signals[i];
      if (sig.violatedCooldown > 0) sig.violatedCooldown = Math.max(0, sig.violatedCooldown - dt);

      const st = evaluateHkSignalPhase(sig, nowSec);
      sig.phase = st.phase;
      sig.remSec = st.remSec;

      // Update 3D aspect bulb colors + active glowing halos (shared by primary + secondary poles)
      if (sig.redMat) sig.redMat.color.setHex(st.redOn ? 0xff1e1e : 0x260606);
      if (sig.ambMat) sig.ambMat.color.setHex(st.ambOn ? 0xffb300 : 0x261202);
      if (sig.grnMat) sig.grnMat.color.setHex(st.grnOn ? 0x18ff5c : 0x05220e);
      if (sig.redHalos) sig.redHalos.forEach((h) => { h.visible = st.redOn; });
      if (sig.ambHalos) sig.ambHalos.forEach((h) => { h.visible = st.ambOn; });
      if (sig.grnHalos) sig.grnHalos.forEach((h) => { h.visible = st.grnOn; });

      // Compute signed distance from front bumper to this signal's stop line along approach direction
      const dx = sig.stopX - frontPt.x;
      const dz = sig.stopZ - frontPt.z;
      const ahead = dx * sig.tx + dz * sig.tz; // >0 before stop line, <0 past stop line
      const lat = Math.abs(dx * sig.rx + dz * sig.rz);
      const align = fX * sig.tx + fZ * sig.tz;

      // HK Road Users' Code red-light stop-line check (crossing on RED or RED+AMBER is a violation)
      if (align > 0.60 && lat <= 8.5) {
        if (ahead > 0.35 && ahead < 26.0) {
          sig.wasAhead = true;
        } else if (sig.wasAhead && ahead <= -0.65 && ahead > -12.0 && busState.speed > 0.25) {
          sig.wasAhead = false;
          if ((st.phase === 'RED' || st.phase === 'RED_AMBER') && sig.violatedCooldown <= 0) {
            telemetry.redLightViolations += 1;
            telemetry.redLightAlertTimer = 3.5;
            sig.violatedCooldown = 12.0;
            playLineTouchBeep(true);
            updateLineTouchUI();
          }
        } else if (ahead < -15.0 || ahead > 40.0) {
          sig.wasAhead = false;
        }
      } else if (Math.abs(ahead) > 25.0 || lat > 14.0) {
        sig.wasAhead = false;
      }

      // Track nearest upcoming signal ahead (within 145m) for live HUD indicator
      if (align > 0.55 && lat <= 11.5 && ahead >= -1.5 && ahead <= 145.0 && ahead < nearestAhead) {
        nearestAhead = ahead;
        nearestSig = { sig, st, ahead };
      }
    }

    if (examSignalRow) {
      if (!nearestSig) {
        examSignalRow.classList.add('hidden');
      } else {
        examSignalRow.classList.remove('hidden');
        const { sig, st, ahead } = nearestSig;
        if (hudTlRed) {
          hudTlRed.className = st.redOn
            ? 'w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.95)]'
            : 'w-2 h-2 rounded-full bg-rose-950';
        }
        if (hudTlAmb) {
          hudTlAmb.className = st.ambOn
            ? 'w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.95)]'
            : 'w-2 h-2 rounded-full bg-amber-950';
        }
        if (hudTlGrn) {
          hudTlGrn.className = st.grnOn
            ? 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.95)]'
            : 'w-2 h-2 rounded-full bg-emerald-950';
        }
        if (hudTlLabel) {
          const phTxt = st.phase === 'RED_AMBER' ? 'RED+AMB' : st.phase;
          hudTlLabel.textContent = `${sig.ref} · ${phTxt} ${st.remSec}s`;
          hudTlLabel.className = st.phase === 'GREEN'
            ? 'font-extrabold text-emerald-300 truncate'
            : st.phase === 'AMBER' || st.phase === 'RED_AMBER'
              ? 'font-extrabold text-amber-300 truncate'
              : 'font-extrabold text-rose-400 truncate';
        }
        if (hudTlDist) {
          hudTlDist.textContent = ahead <= 0.5 ? 'LINE' : `${Math.round(ahead)}m`;
        }
      }
    }
  }

  function updateTraffic(dt) {
    const mode = getTrafficMode();
    const showTraffic = (mode !== 'off');
    if (trafficGroup) trafficGroup.visible = showTraffic;
    if (!showTraffic || trafficCars.length === 0) return;

    const stepDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
    const modeSpdScale = (mode === 'heavy') ? 0.90 : (mode === 'light') ? 1.04 : 1.0;
    const blinkOn = (Math.floor(Date.now() / 380) % 2 === 0);

    const busC = getBusCenter();
    const bfX = Math.cos(busState.heading);
    const bfZ = Math.sin(busState.heading);
    const pHW = BUS.halfWidth;
    // Exact 9-point player vehicle perimeter + center for reliable AI awareness even during diagonal turns
    const playerEnvPts = [
      localToWorld(-pHW, BUS.zFront),
      localToWorld(0, BUS.zFront),
      localToWorld(pHW, BUS.zFront),
      localToWorld(-pHW, 0),
      busC,
      localToWorld(pHW, 0),
      localToWorld(-pHW, BUS.zRear),
      localToWorld(0, BUS.zRear),
      localToWorld(pHW, BUS.zRear)
    ];
    // Slightly inset perimeter points for fair OBB collision scoring
    const hitHW = Math.max(0.5, pHW - 0.14);
    const spanCheckPts = [
      localToWorld(-hitHW, BUS.zFront + 0.18),
      localToWorld(0, BUS.zFront + 0.18),
      localToWorld(hitHW, BUS.zFront + 0.18),
      localToWorld(-hitHW, 0),
      busC,
      localToWorld(hitHW, 0),
      localToWorld(-hitHW, BUS.zRear - 0.18),
      localToWorld(0, BUS.zRear - 0.18),
      localToWorld(hitHW, BUS.zRear - 0.18)
    ];

    const signals = roadData && roadData.trafficSignals;
    const nCars = trafficCars.length;

    const wrapAngleDiff = (a) => {
      let d = a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    };
    const pathDeltaAhead = (fromD, toD, totalLen, isClosed) => {
      let dd = toD - fromD;
      if (isClosed) {
        if (dd < -totalLen * 0.5) dd += totalLen;
        else if (dd > totalLen * 0.5) dd -= totalLen;
      }
      return dd;
    };

    for (let i = 0; i < nCars; i++) {
      const car = trafficCars[i];
      if (car.path) {
        // Handle non-looping stretches waiting to respawn cleanly when start of stretch is clear
        if (car.waitingRespawn) {
          const p0 = car.path[0];
          let startBlocked = Math.hypot(busC.x - p0.x, busC.z - p0.z) < (car.halfLen + BUS.length * 0.5 + 16.0);
          if (!startBlocked) {
            for (let k = 0; k < nCars; k++) {
              if (k === i) continue;
              const o = trafficCars[k];
              if (o.waitingRespawn) continue;
              if (Math.hypot(o.x - p0.x, o.z - p0.z) < (car.halfLen + (o.halfLen || 2.2) + 12.0)) {
                startBlocked = true;
                break;
              }
            }
          }
          if (!startBlocked) {
            car.waitingRespawn = false;
            car.d = 0;
            const pose0 = samplePathAtDist(car.path, 0);
            car.x = pose0.x;
            car.z = pose0.z;
            car.heading = pose0.heading;
            car.latOffset = 0;
            car.v = (car.vMax || car.speed || 9.0) * 0.45;
            car.mesh.visible = true;
            car.mesh.position.set(car.x, 0, car.z);
            car.mesh.rotation.y = -car.heading;
          } else {
            car.mesh.visible = false;
            continue;
          }
        }

        const cfX = Math.cos(car.heading || 0);
        const cfZ = Math.sin(car.heading || 0);
        const crX = -cfZ;
        const crZ = cfX;
        const baseVMax = (car.vMax || car.speed || 9.0) * modeSpdScale;
        let vDes = baseVMax;

        // 1. Curve speed lookahead so AI buses & cars corner smoothly at authentic speeds
        const lookDist = car.isBus ? 16.0 : 12.0;
        const lookPose = samplePathAtDist(car.path, car.closedLoop ? (car.d + lookDist) : Math.min(car.totalLen - 0.5, car.d + lookDist));
        const turnAng = Math.abs(wrapAngleDiff(lookPose.heading - car.heading));
        if (turnAng > 0.14) {
          const minTurnSpd = car.isBus ? 4.2 : 5.0;
          vDes = Math.min(vDes, Math.max(minTurnSpd, baseVMax * (1.0 - turnAng * 0.60)));
        }

        let obsGap = Infinity;
        let obsSpd = vDes;
        let obsIsRed = false;
        let obsIsStop = false;
        let obsIsYield = false;
        let obsIsPlayer = false;
        let obsIsCar = false;
        const considerObs = (gap, spd, kind) => {
          if (gap < obsGap) {
            obsGap = gap;
            obsSpd = spd;
            obsIsRed = (kind === 'red');
            obsIsStop = (kind === 'stop');
            obsIsYield = (kind === 'yield');
            obsIsPlayer = (kind === 'player');
            obsIsCar = (kind === 'car' || kind === 'player' || kind === 'yield');
          }
        };

        // 2. Bus / Minibus Bus-Stop Pull-In, Boarding Dwell & Mirror-Checked Pull-Out
        let forceHold = false;
        let yawBias = 0;
        if (car.busStops && car.busStops.length > 0) {
          if (car.busStopState === 'cruising') {
            car.indState = 0;
            for (let si = 0; si < car.busStops.length; si++) {
              if (si === car.lastStopIdx) continue;
              const st = car.busStops[si];
              const aheadSt = pathDeltaAhead(car.d, st.d, car.totalLen, car.closedLoop);
              if (aheadSt > 26.0 && aheadSt < 52.0) {
                car.lastStopIdx = si;
                // Ensure no other AI bus is already occupying this stop bay
                let bayBusy = false;
                for (let k = 0; k < nCars; k++) {
                  if (k === i) continue;
                  const o = trafficCars[k];
                  if (o.busStopState && o.busStopState !== 'cruising' && o.targetStop && Math.hypot(o.x - st.x, o.z - st.z) < 28.0) {
                    bayBusy = true;
                    break;
                  }
                }
                const stopProb = (car.vType === 'bus') ? 0.72 : 0.62;
                if (!bayBusy && Math.random() < stopProb) {
                  car.busStopState = 'approaching';
                  car.targetStop = st;
                  car.indState = -1; // Left indicator ON approaching bus stop
                }
                break;
              }
            }
          } else if (car.busStopState === 'approaching' && car.targetStop) {
            const st = car.targetStop;
            const distToStop = pathDeltaAhead(car.d, st.d, car.totalLen, car.closedLoop);
            car.indState = -1;
            if (distToStop < -3.0 || distToStop > 70.0) {
              car.busStopState = 'cruising';
              car.targetStop = null;
              car.indState = 0;
            } else {
              // Smooth lateral pull-in over the final 24m before stopping
              const u = Math.max(0, Math.min(1, (24.0 - distToStop) / 20.0));
              const smoothU = u * u * (3 - 2 * u);
              const prevLat = car.latOffset || 0;
              car.latOffset = st.pullInLat * smoothU;
              if (car.v > 0.4) yawBias = Math.max(-0.14, Math.min(0.14, ((car.latOffset - prevLat) / Math.max(0.15, car.v * stepDt)) * 0.55));
              considerObs(Math.max(0.15, distToStop), 0, 'stop');
              if (distToStop <= 2.4 && car.v < 0.25) {
                car.busStopState = 'dwelling';
                car.dwellTimer = 6.5 + Math.random() * 4.5;
                car.v = 0;
              }
            }
          } else if (car.busStopState === 'dwelling') {
            forceHold = true;
            car.indState = -1;
            car.dwellTimer -= stepDt;
            if (car.dwellTimer <= 2.2) {
              car.busStopState = 'pulling_out_wait';
              car.indState = 1; // Right indicator ON warning passing traffic
              car.pullOutWait = 0;
            }
          } else if (car.busStopState === 'pulling_out_wait') {
            forceHold = true;
            car.indState = 1;
            car.dwellTimer -= stepDt;
            car.pullOutWait += stepDt;
            // Right-mirror check: yield if player bus or approaching Lane 1/2 traffic is alongside right flank
            let flankBlocked = false;
            let playerFlankBlocked = false;
            const pdx = busC.x - car.x;
            const pdz = busC.z - car.z;
            if (pdx * pdx + pdz * pdz < 529) {
              const pAlong = pdx * cfX + pdz * cfZ;
              const pLat = pdx * crX + pdz * crZ;
              const busOverlapSpan = car.halfLen + BUS.length * 0.5 + 2.0;
              if (pLat > -1.4 && pLat < 4.8 && (
                (pAlong > -18.0 && pAlong < 11.0 && Math.abs(busState.speed) > 0.35) ||
                (Math.abs(pAlong) < busOverlapSpan)
              )) {
                flankBlocked = true;
                playerFlankBlocked = true;
              }
            }
            if (!flankBlocked) {
              for (let k = 0; k < nCars; k++) {
                if (k === i) continue;
                const o = trafficCars[k];
                if (o.waitingRespawn) continue;
                const odx = o.x - car.x;
                const odz = o.z - car.z;
                if (odx * odx + odz * odz > 324) continue;
                const oAlong = odx * cfX + odz * cfZ;
                const oLat = odx * crX + odz * crZ;
                if (oAlong > -14.0 && oAlong < 7.0 && oLat > -0.8 && oLat < 3.6 && (o.v || 0) > 1.2) {
                  flankBlocked = true;
                  break;
                }
              }
            }
            if (car.dwellTimer <= 0 && !playerFlankBlocked && (!flankBlocked || car.pullOutWait > 5.0)) {
              car.busStopState = 'pulling_out';
              car.pullOutDist = 0;
              forceHold = false;
            }
          } else if (car.busStopState === 'pulling_out') {
            car.indState = (car.pullOutDist < 14.0) ? 1 : 0;
            car.pullOutDist += car.v * stepDt;
            const startLat = car.targetStop ? car.targetStop.pullInLat : car.latOffset;
            const u = Math.max(0, Math.min(1, 1.0 - car.pullOutDist / 18.0));
            const smoothU = u * u * (3 - 2 * u);
            const prevLat = car.latOffset || 0;
            car.latOffset = startLat * smoothU;
            if (car.v > 0.4) yawBias = Math.max(-0.14, Math.min(0.14, ((car.latOffset - prevLat) / Math.max(0.15, car.v * stepDt)) * 0.55));
            if (car.pullOutDist >= 18.0) {
              car.latOffset = 0;
              car.busStopState = 'cruising';
              car.targetStop = null;
              car.indState = 0;
            }
          }
        }

        // 3. Red / Amber Traffic Light Stop-Line Braking + Staggered Green Launch Delay
        let redBlockingNow = false;
        if (!forceHold && signals && signals.length > 0 && car.laneRole !== 'roundabout') {
          for (let s = 0; s < signals.length; s++) {
            const sig = signals[s];
            const isRedLike = (sig.phase === 'RED' || sig.phase === 'RED_AMBER');
            const isAmber = (sig.phase === 'AMBER');
            if (!isRedLike && !isAmber) continue;
            const dx = sig.stopX - car.x;
            const dz = sig.stopZ - car.z;
            if (dx * dx + dz * dz > 2600) continue;
            const ahead = dx * sig.tx + dz * sig.tz;
            if (ahead > 0.5 && ahead < 46.0) {
              const align = cfX * sig.tx + cfZ * sig.tz;
              const lat = Math.abs(dx * sig.rx + dz * sig.rz);
              if (align > 0.72 && lat <= 9.0) {
                if (isAmber && ahead < 10.5 && car.v > 5.0) continue; // Past dilemma zone on amber
                const stopGap = ahead - car.halfLen - 1.5;
                if (stopGap > -1.5) {
                  redBlockingNow = true;
                  considerObs(Math.max(0.15, stopGap), 0, 'red');
                }
              }
            }
          }
        }
        if (car.stoppedAtRed && !redBlockingNow) {
          car.launchDelay = 0.35 + ((i * 0.23) % 0.65);
        }
        car.stoppedAtRed = (redBlockingNow && car.v < 0.35 && obsGap < 4.5);

        // 4. Same-Lane AI Vehicle Queuing & Cross-Traffic Yielding
        if (!forceHold) {
          for (let k = 0; k < nCars; k++) {
            if (k === i) continue;
            const o = trafficCars[k];
            if (o.waitingRespawn) continue;
            const dx = o.x - car.x;
            const dz = o.z - car.z;
            const d2 = dx * dx + dz * dz;
            if (d2 > 2304) continue; // > 48m
            const along = dx * cfX + dz * cfZ;
            if (along <= 0.2) continue;
            const lat = dx * crX + dz * crZ;
            const hDot = cfX * Math.cos(o.heading || 0) + cfZ * Math.sin(o.heading || 0);
            if (hDot > 0.72) {
              // Same direction: check lateral lane overlap (accounts for bus pulled into bay!)
              if (Math.abs(lat) < (car.halfW + (o.halfW || 0.9) + 0.45)) {
                const gap = along - car.halfLen - (o.halfLen || 2.2);
                considerObs(gap, o.v || 0, 'car');
              }
            } else if (along < 15.0 && Math.abs(lat) < (car.halfW + (o.halfW || 0.9) + 1.35)) {
              // Crossing vehicle inside junction or roundabout
              const gap = along - car.halfLen - (o.halfW || 0.9) - 1.2;
              considerObs(gap, 0, 'yield');
            }
          }

          // 5. Player Bus Awareness (exact 9-point envelope + curved path lookahead so AI NEVER passes through!)
          const pdx = busC.x - car.x;
          const pdz = busC.z - car.z;
          const pDistSq = pdx * pdx + pdz * pdz;
          if (pDistSq < 3025) { // within 55m
            const pDot = cfX * bfX + cfZ * bfZ;
            const pSpdAlong = Math.max(0, busState.speed * pDot);
            let minPlayerGap = Infinity;

            // (a) Straight-ahead corridor across ALL 9 player body points (front/mid/rear x left/center/right)
            const latTol = car.halfW + 0.62;
            for (let pi = 0; pi < playerEnvPts.length; pi++) {
              const pt = playerEnvPts[pi];
              const ex = pt.x - car.x;
              const ez = pt.z - car.z;
              const along = ex * cfX + ez * cfZ;
              if (along <= -car.halfLen * 0.25) continue;
              const lat = ex * crX + ez * crZ;
              if (Math.abs(lat) < latTol) {
                const ptGap = along - car.halfLen - 0.65;
                if (ptGap < minPlayerGap) minPlayerGap = ptGap;
              }
            }

            // (b) Curved-path lookahead (catches player bus stopped/turning just around a corner or in roundabout!)
            const maxProbe = Math.min(28.0, car.halfLen + Math.max(12.0, car.v * 2.2));
            for (let probeD = 4.0; probeD <= maxProbe; probeD += 4.0) {
              if (!car.closedLoop && car.d + probeD >= car.totalLen) break;
              const lp = samplePathAtDist(car.path, car.d + probeD);
              const lRightX = -Math.sin(lp.heading);
              const lRightZ = Math.cos(lp.heading);
              const lpx = lp.x + lRightX * (car.latOffset || 0);
              const lpz = lp.z + lRightZ * (car.latOffset || 0);
              const probeRad = car.halfW + 0.72;
              const probeRadSq = probeRad * probeRad;
              let hitProbe = false;
              for (let pi = 0; pi < playerEnvPts.length; pi++) {
                const pt = playerEnvPts[pi];
                const ddx = pt.x - lpx;
                const ddz = pt.z - lpz;
                if (ddx * ddx + ddz * ddz < probeRadSq) {
                  hitProbe = true;
                  break;
                }
              }
              if (hitProbe) {
                const curveGap = probeD - car.halfLen - 1.15;
                if (curveGap < minPlayerGap) minPlayerGap = curveGap;
                break;
              }
            }

            if (minPlayerGap < Infinity) {
              considerObs(minPlayerGap, pSpdAlong, 'player');
            }
          }
        }

        // 6. Smooth IDM Longitudinal Acceleration + Emergency ABS & Hard Anti-Penetration Clamp
        let accel = 0;
        if (forceHold) {
          car.v = 0;
          accel = -1.5;
        } else if (car.launchDelay > 0) {
          car.launchDelay = Math.max(0, car.launchDelay - stepDt);
          car.v = 0;
          accel = -1.2;
        } else {
          const aMax = car.aMax || 2.0;
          const bComf = car.bComf || 2.8;
          let bMax = car.bMax || 6.4;
          const aFree = aMax * (1.0 - Math.pow(car.v / Math.max(1.0, vDes), 4));
          let aNet = aFree;
          if (obsGap < 46.0) {
            const s0 = (obsIsRed || obsIsStop) ? 0.55 : (obsIsPlayer ? (car.isBus ? 3.4 : 2.6) : (car.isBus ? 3.1 : 2.2));
            const T = (obsIsRed || obsIsStop) ? 0.85 : 1.35;
            const dv = car.v - obsSpd;
            const sStar = s0 + Math.max(0, car.v * T + (car.v * dv) / (2.0 * Math.sqrt(aMax * bComf)));
            const effGap = Math.max(0.18, obsGap);
            aNet = aFree - aMax * Math.pow(sStar / effGap, 2);
            // Emergency ABS braking if closing fast on a sudden cut-in or stopped player bus
            if ((obsIsPlayer || obsIsCar) && obsGap < 7.5 && dv > 1.2) {
              bMax = Math.max(bMax, 10.5);
              const reqDecel = (dv * dv) / Math.max(0.8, 2.0 * Math.max(0.4, obsGap - 0.8));
              aNet = Math.min(aNet, -Math.min(bMax, reqDecel * 1.15));
            }
            if (obsGap < 1.0 && obsSpd < 0.5) {
              aNet = -bMax;
            }
          }
          accel = Math.max(-bMax, Math.min(aMax, aNet));
          car.v = Math.max(0, Math.min(baseVMax * 1.05, car.v + accel * stepDt));

          // Hard anti-penetration barrier: NEVER allow an AI vehicle to drive through the player's bus or another car
          if (obsIsPlayer || obsIsCar) {
            const hardStopGap = obsIsPlayer ? 0.75 : 0.35;
            if (obsGap <= hardStopGap) {
              car.v = Math.min(car.v, obsSpd > 0.35 ? obsSpd * 0.75 : 0);
              if (obsSpd <= 0.35) {
                car.v = 0;
                accel = -bMax;
              }
            } else if (obsGap < hardStopGap + 1.4 && car.v > obsSpd) {
              const safeMaxV = obsSpd + (obsGap - hardStopGap) * 1.45;
              if (car.v > safeMaxV) {
                car.v = Math.max(0, safeMaxV);
                accel = -bMax;
              }
            }
          }
        }

        car.accel = accel;
        car.yielding = (obsIsYield || (obsIsPlayer && obsGap < 8.0)) && car.v < 1.0;

        let stepDist = car.v * stepDt;
        if ((obsIsPlayer || obsIsCar) && obsGap < stepDist + 0.30 && obsSpd < car.v) {
          stepDist = Math.max(0, obsGap - 0.30);
          if (stepDist <= 0.001) car.v = 0;
        }

        const rawNextD = car.d + stepDist;
        if (!car.closedLoop && rawNextD >= car.totalLen) {
          // Non-loop stretch reached its end: wrap cleanly only when start point is clear of player & other traffic
          const p0 = car.path[0];
          let startBlocked = Math.hypot(busC.x - p0.x, busC.z - p0.z) < (car.halfLen + BUS.length * 0.5 + 16.0);
          if (!startBlocked) {
            for (let k = 0; k < nCars; k++) {
              if (k === i) continue;
              const o = trafficCars[k];
              if (o.waitingRespawn) continue;
              if (Math.hypot(o.x - p0.x, o.z - p0.z) < (car.halfLen + (o.halfLen || 2.2) + 12.0)) {
                startBlocked = true;
                break;
              }
            }
          }
          if (startBlocked) {
            car.waitingRespawn = true;
            car.v = 0;
            car.mesh.visible = false;
            continue;
          }
          car.d = rawNextD - car.totalLen;
        } else {
          car.d = rawNextD % car.totalLen;
          if (car.d < 0) car.d += car.totalLen;
        }

        const pose = samplePathAtDist(car.path, car.d);
        const pRightX = -Math.sin(pose.heading);
        const pRightZ = Math.cos(pose.heading);
        const latOff = car.latOffset || 0;
        car.x = pose.x + pRightX * latOff;
        car.z = pose.z + pRightZ * latOff;
        car.heading = pose.heading + yawBias;
        car.mesh.visible = true;
        car.mesh.position.set(car.x, 0, car.z);
        car.mesh.rotation.y = -car.heading;

        // 7. Live Brake Lights & Blinking Left/Right Amber Turn Signals
        if (!car.busStops || car.busStopState === 'cruising') {
          car.indState = pose.turnInd || 0;
        }
        if (car.brakeMat) {
          const brakeLit = (car.accel < -0.55) || (car.v < 0.35 && (car.stoppedAtRed || forceHold || obsGap < 4.5));
          car.brakeMat.color.setHex(brakeLit ? 0xff2222 : 0x7f1d1d);
        }
        if (car.leftIndMat && car.rightIndMat) {
          const leftOn = blinkOn && (car.indState === -1 || car.indState === 2);
          const rightOn = blinkOn && (car.indState === 1 || car.indState === 2);
          car.leftIndMat.color.setHex(leftOn ? 0xfbbf24 : 0x451a03);
          car.rightIndMat.color.setHex(rightOn ? 0xfbbf24 : 0x451a03);
        }
      } else {
        // Linear lane traffic on Give Way practice courses (also brakes cleanly for player bus!)
        const targetSpd = (car.speed || 7.0) * modeSpdScale;
        const dfX = car.dirVec.x;
        const dfZ = car.dirVec.z;
        const drX = -dfZ;
        const drZ = dfX;
        let blockedGap = Infinity;
        for (let pi = 0; pi < playerEnvPts.length; pi++) {
          const pt = playerEnvPts[pi];
          const ex = pt.x - car.x;
          const ez = pt.z - car.z;
          const along = ex * dfX + ez * dfZ;
          if (along <= 0) continue;
          const lat = ex * drX + ez * drZ;
          if (Math.abs(lat) < (car.halfW || 0.9) + 0.65) {
            const g = along - (car.halfLen || 2.2) - 0.75;
            if (g < blockedGap) blockedGap = g;
          }
        }
        let curV = (car.v !== undefined) ? car.v : targetSpd;
        if (blockedGap < 18.0) {
          const safeV = blockedGap <= 0.75 ? 0 : Math.min(targetSpd, Math.sqrt(Math.max(0, 2 * 4.5 * (blockedGap - 0.75))));
          curV = Math.max(0, Math.min(curV, safeV));
        } else {
          curV = Math.min(targetSpd, curV + 2.5 * stepDt);
        }
        car.v = curV;
        car.d += curV * stepDt;
        if (car.d > car.endD) car.d = car.startD + (car.d - car.endD);
        car.x = car.originPt.x + car.dirVec.x * car.d + car.nrmVec.x * car.laneOffsetS;
        car.z = car.originPt.z + car.dirVec.z * car.d + car.nrmVec.z * car.laneOffsetS;
        car.mesh.position.set(car.x, 0, car.z);
        if (car.brakeMat) {
          car.brakeMat.color.setHex(blockedGap < 16.0 ? 0xff2222 : 0x7f1d1d);
        }
      }

      // Oriented Bounding-Box Collision Check (accurate for both 4.4m Taxis & 11.2m Double-Deck Buses!)
      if (!car.mesh.visible) continue;
      const chX = Math.cos(car.heading || 0);
      const chZ = Math.sin(car.heading || 0);
      const hitHalfL = (car.halfLen || 2.2) + 0.20;
      const hitHalfW = (car.halfW || 0.9) + 0.20;
      for (let j = 0; j < spanCheckPts.length; j++) {
        const bp = spanCheckPts[j];
        const rx = bp.x - car.x;
        const rz = bp.z - car.z;
        if (rx * rx + rz * rz > (hitHalfL + 1.5) * (hitHalfL + 1.5)) continue;
        const localX = rx * chX + rz * chZ;
        const localZ = -rx * chZ + rz * chX;
        if (Math.abs(localX) < hitHalfL && Math.abs(localZ) < hitHalfW) {
          telemetry.trafficHit = true;
          if (!telemetry.trafficHitAlerted) {
            telemetry.trafficHitAlerted = true;
            playCurbThump();
            moza.pulseCurbHaptic();
          }
          break;
        }
      }
    }
  }

  function addGiveWayMarkingsAndSign(stopZ, apprLeftX, whiteMat, signPos, signRotY) {
    // HK Double Broken White Give Way Lines (-- -- --) across approach left lane
    const dashW = 0.55;
    const dashStep = 0.88;
    [-0.17, 0.17].forEach((zOff) => {
      for (let x = apprLeftX + 0.35; x < -0.15; x += dashStep) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(dashW, 0.14), whiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.027, stopZ + zOff);
        roadGroup.add(dash);
      }
    });

    // Painted Inverted White Give Way Triangle (▽) on asphalt ahead of Give Way line
    const triMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 2.35),
      new THREE.MeshBasicMaterial({ map: createGiveWayRoadTexture(), transparent: true, depthWrite: false })
    );
    triMesh.rotation.x = -Math.PI / 2;
    triMesh.position.set(-LANE_W / 2, 0.028, stopZ + 3.4);
    roadGroup.add(triMesh);

    // 3D Roadside HK "GIVE WAY / 讓路" Triangular Sign on Metal Pole
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.55, 8), poleMat);
    pole.position.set(signPos.x, 1.275, signPos.z);
    roadGroup.add(pole);

    const signMat = new THREE.MeshBasicMaterial({
      map: createGiveWaySignTexture(),
      transparent: true,
      side: THREE.DoubleSide
    });
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), signMat);
    signBoard.position.set(signPos.x, 2.38, signPos.z + 0.06);
    signBoard.rotation.y = signRotY || 0;
    roadGroup.add(signBoard);
  }

  let cachedHkAsphaltTex = null;
  function getHkAsphaltTexture() {
    if (cachedHkAsphaltTex) return cachedHkAsphaltTex;
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;

    // Deterministic fast PRNG for crisp tileable Hong Kong hot-rolled dark charcoal asphalt
    let seed = 20260417;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Low-frequency tileable 2D periodic mottling (weathered tarmac & subtle rubber-wear tone)
    const TAU = Math.PI * 2;
    for (let y = 0; y < size; y++) {
      const ny = (y / size) * TAU;
      const sy1 = Math.sin(ny);
      const cy1 = Math.cos(ny);
      const sy2 = Math.sin(ny * 2 + 1.1);
      const sy3 = Math.sin(ny * 3 - 0.7);
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * TAU;
        const mottle =
          Math.sin(nx + 0.4) * sy1 * 4.5 +
          Math.cos(nx * 2 - 0.8) * cy1 * 3.5 +
          Math.sin(nx * 3 + sy2) * 2.5 +
          Math.cos(nx * 2 + sy3) * 2.0;

        // Crushed granite mineral aggregate micro-grain (high-frequency tactile tarmac feel)
        const r1 = rand();
        let grain = (r1 - 0.5) * 20;
        if (r1 > 0.945) grain += 18;      // bright quartz/granite speck
        else if (r1 < 0.055) grain -= 14; // dark basalt/bitumen pit

        // Authentic HK dark charcoal tarmac (#313740 average, balanced for daylight + mirror readability)
        const baseR = 49 + mottle + grain;
        const baseG = 54 + mottle + grain;
        const baseB = 62 + mottle + grain * 1.03;
        const idx = (y * size + x) * 4;
        d[idx] = Math.max(22, Math.min(110, baseR)) | 0;
        d[idx + 1] = Math.max(25, Math.min(116, baseG)) | 0;
        d[idx + 2] = Math.max(30, Math.min(126, baseB)) | 0;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle weathered aggregate micro-pitting & light bituminous sealant texture (seamless wrapped)
    ctx.fillStyle = 'rgba(20, 23, 28, 0.16)';
    for (let i = 0; i < 240; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 1.2 + rand() * 3.2;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(145, 154, 168, 0.12)';
    for (let i = 0; i < 180; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 0.8 + rand() * 2.0;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, TAU);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (typeof renderer !== 'undefined' && renderer && renderer.capabilities) {
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    tex.needsUpdate = true;
    cachedHkAsphaltTex = tex;
    return cachedHkAsphaltTex;
  }

  let cachedHkGraniteKerbTex = null;
  function getHkGraniteKerbTexture() {
    if (cachedHkGraniteKerbTex) return cachedHkGraniteKerbTex;
    const w = 256;
    const h = 128;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    let seed = 88421;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < h; y++) {
      // Slight weathering gradient from gutter bottom to weathered granite top
      const shade = 0.84 + 0.18 * (1 - y / h);
      for (let x = 0; x < w; x++) {
        const g = (rand() - 0.5) * 26;
        const r = Math.max(90, Math.min(220, (176 + g) * shade));
        const gr = Math.max(92, Math.min(222, (180 + g) * shade));
        const b = Math.max(96, Math.min(226, (185 + g) * shade));
        const idx = (y * w + x) * 4;
        d[idx] = r | 0;
        d[idx + 1] = gr | 0;
        d[idx + 2] = b | 0;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Authentic HK precast concrete/granite kerbstone 1m block expansion joints
    ctx.fillStyle = 'rgba(38, 44, 54, 0.52)';
    ctx.fillRect(0, 0, 4, h);
    ctx.fillRect(128, 0, 3, h);
    ctx.fillStyle = 'rgba(235, 240, 248, 0.25)';
    ctx.fillRect(4, 0, 2, h);
    ctx.fillRect(131, 0, 2, h);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (typeof renderer !== 'undefined' && renderer && renderer.capabilities) {
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    tex.needsUpdate = true;
    cachedHkGraniteKerbTex = tex;
    return cachedHkGraniteKerbTex;
  }

  let cachedHkPavingTex = null;
  function getHkPavingConcreteTexture() {
    if (cachedHkPavingTex) return cachedHkPavingTex;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    let seed = 44719;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < size * size; i++) {
      const g = (rand() - 0.5) * 18;
      const idx = i * 4;
      d[idx] = Math.max(100, Math.min(195, 152 + g)) | 0;
      d[idx + 1] = Math.max(104, Math.min(198, 156 + g)) | 0;
      d[idx + 2] = Math.max(108, Math.min(204, 162 + g)) | 0;
      d[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // HK concrete footway / traffic island paving slab grid
    ctx.strokeStyle = 'rgba(55, 65, 81, 0.34)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= size; p += 64) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (typeof renderer !== 'undefined' && renderer && renderer.capabilities) {
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    tex.needsUpdate = true;
    cachedHkPavingTex = tex;
    return cachedHkPavingTex;
  }

  let cachedKerbStoneMat = null;
  function getKerbStoneMaterial() {
    if (cachedKerbStoneMat) return cachedKerbStoneMat;
    cachedKerbStoneMat = new THREE.MeshLambertMaterial({
      map: getHkGraniteKerbTexture(),
      color: 0xd8dee6,
      side: THREE.DoubleSide
    });
    return cachedKerbStoneMat;
  }

  // Zero-z-fighting continuous ribbon builder for kerbs + sidewalks along any polyline
  function addCleanCurbAndSidewalk(rawPts, sideSign, curbH, outerEdge) {
    if (!rawPts || rawPts.length < 2) return;
    const walkOuter = typeof outerEdge === 'number' ? Math.max(0.32, outerEdge) : 2.40;
    // Deduplicate near-identical consecutive points so segment normals never collapse
    const pts = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      const prev = pts[pts.length - 1];
      if (Math.hypot(rawPts[i].x - prev.x, rawPts[i].z - prev.z) > 0.04) {
        pts.push(rawPts[i]);
      }
    }
    if (pts.length < 2) return;

    const n = pts.length;
    const norms = [];
    const cumDists = [0];
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        cumDists.push(cumDists[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      }
      const segNorm = (a, b) => {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        return { x: sideSign * (dz / len), z: sideSign * (-dx / len) };
      };
      let nx = 0;
      let nz = 0;
      if (i === 0) {
        const sn = segNorm(pts[0], pts[1]);
        nx = sn.x; nz = sn.z;
      } else if (i === n - 1) {
        const sn = segNorm(pts[n - 2], pts[n - 1]);
        nx = sn.x; nz = sn.z;
      } else {
        const nPrev = segNorm(pts[i - 1], pts[i]);
        const nNext = segNorm(pts[i], pts[i + 1]);
        const bx = nPrev.x + nNext.x;
        const bz = nPrev.z + nNext.z;
        const bl = Math.hypot(bx, bz);
        if (bl > 1e-4) {
          const ux = bx / bl;
          const uz = bz / bl;
          const dot = Math.max(0.72, ux * nNext.x + uz * nNext.z);
          const miter = Math.min(1.35, 1 / dot);
          nx = ux * miter;
          nz = uz * miter;
        } else {
          nx = nNext.x; nz = nNext.z;
        }
      }
      norms.push({ x: nx, z: nz });
    }

    const buildHorizontalStrip = (offA, offB, y, mat, withUv) => {
      const pos = new Float32Array(n * 2 * 3);
      const uvs = withUv ? new Float32Array(n * 2 * 2) : null;
      const idx = [];
      const flip = sideSign > 0;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const nm = norms[i];
        const base = i * 6;
        pos[base] = p.x + nm.x * offA;
        pos[base + 1] = y;
        pos[base + 2] = p.z + nm.z * offA;
        pos[base + 3] = p.x + nm.x * offB;
        pos[base + 4] = y;
        pos[base + 5] = p.z + nm.z * offB;
        if (uvs) {
          const ub = i * 4;
          const vCoord = cumDists[i] / 2.2;
          uvs[ub] = 0; uvs[ub + 1] = vCoord;
          uvs[ub + 2] = 1; uvs[ub + 3] = vCoord;
        }
        if (i < n - 1) {
          const v0 = i * 2;
          const v1 = v0 + 1;
          const v2 = v0 + 2;
          const v3 = v0 + 3;
          if (flip) idx.push(v0, v2, v1, v1, v2, v3);
          else idx.push(v0, v1, v2, v1, v3, v2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (uvs) geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };

    const buildVerticalStrip = (off, y0, y1, mat) => {
      const pos = new Float32Array(n * 2 * 3);
      const idx = [];
      const flip = sideSign > 0;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const nm = norms[i];
        const px = p.x + nm.x * off;
        const pz = p.z + nm.z * off;
        const base = i * 6;
        pos[base] = px; pos[base + 1] = y0; pos[base + 2] = pz;
        pos[base + 3] = px; pos[base + 4] = y1; pos[base + 5] = pz;
        if (i < n - 1) {
          const v0 = i * 2;
          const v1 = v0 + 1;
          const v2 = v0 + 2;
          const v3 = v0 + 3;
          if (flip) idx.push(v0, v1, v2, v1, v3, v2);
          else idx.push(v0, v2, v1, v1, v2, v3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };

    const kerbMat = getKerbStoneMaterial();
    const walkMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8, side: THREE.DoubleSide });
    const faceMat = new THREE.MeshLambertMaterial({ color: 0x64748b, side: THREE.DoubleSide });
    const kerbLipY = curbH + 0.012;

    // Non-overlapping kerbstone cap [0..0.30m] + sidewalk/median top [0.30..walkOuter] + vertical faces
    roadGroup.add(buildHorizontalStrip(0.0, 0.30, kerbLipY, kerbMat, true));
    roadGroup.add(buildHorizontalStrip(0.30, walkOuter, curbH, walkMat, false));
    roadGroup.add(buildVerticalStrip(0.0, 0.0, kerbLipY, faceMat));
    roadGroup.add(buildVerticalStrip(0.30, curbH, kerbLipY, faceMat));
    roadGroup.add(buildVerticalStrip(walkOuter, 0.0, curbH, faceMat));
  }

  function buildGiveWayScenario(sc) {
    const apprLeftX = -LANE_W;
    const apprRightX = LANE_W;
    const stopZ = 2.0;
    const apprStartZ = 48.0;

    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.65 });
    const curbH = 0.24;

    const buildCurbArc = (pStart, corner, pEnd, radius) => {
      const v1 = { x: pStart.x - corner.x, z: pStart.z - corner.z };
      const v2 = { x: pEnd.x - corner.x, z: pEnd.z - corner.z };
      const l1 = Math.hypot(v1.x, v1.z) || 1;
      const l2 = Math.hypot(v2.x, v2.z) || 1;
      const u1 = { x: v1.x / l1, z: v1.z / l1 };
      const u2 = { x: v2.x / l2, z: v2.z / l2 };
      const dot = Math.max(-0.99, Math.min(0.99, u1.x * u2.x + u1.z * u2.z));
      const tanLen = Math.min(radius / Math.max(Math.tan(Math.acos(dot) / 2), 0.25), l1 * 0.45, l2 * 0.45);
      const t1 = { x: corner.x + u1.x * tanLen, z: corner.z + u1.z * tanLen };
      const t2 = { x: corner.x + u2.x * tanLen, z: corner.z + u2.z * tanLen };
      const pts = [pStart];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const mt = 1 - t;
        pts.push({
          x: mt * mt * t1.x + 2 * mt * t * corner.x + t * t * t2.x,
          z: mt * mt * t1.z + 2 * mt * t * corner.z + t * t * t2.z
        });
      }
      pts.push(pEnd);
      return pts;
    };

    const addCurbMesh = (pts, sideSign) => {
      addCleanCurbAndSidewalk(pts, sideSign, curbH);
    };

    // Common Approach Road markings (centerline, distance bars, arrows)
    for (let z = apprStartZ - 1; z > stopZ + 6.5; z -= 3.2) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.5), whiteMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.025, z);
      roadGroup.add(dash);
    }
    [-0.14, 0.14].forEach((ox) => {
      const dbl = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 6.5), whiteMat);
      dbl.rotation.x = -Math.PI / 2;
      dbl.position.set(ox, 0.025, stopZ + 3.25);
      roadGroup.add(dbl);
    });
    [12, 17, 22].forEach((mz) => {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), markerMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(apprLeftX + 0.4, 0.026, mz);
      roadGroup.add(bar);
    });
    [12, 22, 32].forEach((az) => {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.9), markerMat);
      shaft.rotation.x = -Math.PI / 2;
      shaft.position.set(-LANE_W / 2, 0.026, az);
      roadGroup.add(shaft);
      const hL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), markerMat);
      hL.rotation.x = -Math.PI / 2;
      hL.rotation.z = -0.58;
      hL.position.set(-LANE_W / 2 - 0.18, 0.026, az - 0.88);
      roadGroup.add(hL);
      const hR = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), markerMat);
      hR.rotation.x = -Math.PI / 2;
      hR.rotation.z = 0.58;
      hR.position.set(-LANE_W / 2 + 0.18, 0.026, az - 0.88);
      roadGroup.add(hR);
    });

    const lampMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    [
      { x: apprLeftX - 1.2, z: 14 }, { x: apprRightX + 1.2, z: 14 },
      { x: apprLeftX - 1.2, z: 28 }, { x: apprRightX + 1.2, z: 28 },
      { x: apprLeftX - 1.2, z: 42 }, { x: apprRightX + 1.2, z: 42 }
    ].forEach((lp) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), lampMat);
      pole.position.set(lp.x, 2.6, lp.z);
      roadGroup.add(pole);
    });

    if (sc.giveWayType === 't-left' || sc.giveWayType === 't-right') {
      // Authentic HK 2-Lane Main Road T-Junction
      const mainHalfLen = 48;
      const southCurbZ = stopZ;          // z = 2.0
      const centerZ = stopZ - LANE_W;    // z = -1.5
      const northCurbZ = stopZ - 2 * LANE_W; // z = -5.0

      const apprRoad = new THREE.Mesh(new THREE.PlaneGeometry(apprRightX - apprLeftX + 1.2, apprStartZ - centerZ + 4), asphaltMat);
      apprRoad.rotation.x = -Math.PI / 2;
      apprRoad.position.set(0, 0.0, (apprStartZ + centerZ) / 2);
      roadGroup.add(apprRoad);

      const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(mainHalfLen * 2, LANE_W * 2), asphaltMat);
      mainRoad.rotation.x = -Math.PI / 2;
      mainRoad.position.set(0, 0.005, centerZ);
      roadGroup.add(mainRoad);

      // Main road center broken line
      for (let x = -mainHalfLen + 2; x <= mainHalfLen - 2; x += 3.6) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.15), whiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.025, centerZ);
        roadGroup.add(dash);
      }

      // Target exit lane highlight patch
      const isLeft = sc.giveWayType === 't-left';
      const targetPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(16, LANE_W - 0.15),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.28 })
      );
      targetPatch.rotation.x = -Math.PI / 2;
      targetPatch.position.set(isLeft ? -18 : 18, 0.015, isLeft ? (southCurbZ - LANE_W / 2) : (northCurbZ + LANE_W / 2));
      roadGroup.add(targetPatch);

      // Curbs with rounded T-junction fillets + continuous far kerb across T-top
      const leftCurb = buildCurbArc({ x: apprLeftX, z: apprStartZ }, { x: apprLeftX, z: southCurbZ }, { x: -mainHalfLen, z: southCurbZ }, sc.curbRadius);
      const rightCurb = buildCurbArc({ x: apprRightX, z: apprStartZ }, { x: apprRightX, z: southCurbZ }, { x: mainHalfLen, z: southCurbZ }, 2.8);
      const farCurb = [{ x: -mainHalfLen, z: northCurbZ }, { x: mainHalfLen, z: northCurbZ }];

      addCurbMesh(leftCurb, 1);
      addCurbMesh(rightCurb, -1);
      addCurbMesh(farCurb, 1);

      // Give Way double dashed line, road triangle, and HK sign
      addGiveWayMarkingsAndSign(stopZ, apprLeftX, whiteMat, { x: apprLeftX - 0.85, z: stopZ + 1.4 }, 0);

      // Opposite T-junction chevron warning posts along far kerb
      [-6, 0, 6].forEach((cx) => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.85, 0.08),
          new THREE.MeshLambertMaterial({ color: 0xfbbf24 })
        );
        post.position.set(cx, 0.55, northCurbZ - 0.45);
        roadGroup.add(post);
      });

      // Spawn HK Left-Hand Traffic along Main Road
      // Near lane (z = +0.25): oncoming from RIGHT -> LEFT (-X)
      spawnTrafficLane({ x: 0, z: southCurbZ - LANE_W / 2 }, { x: -1, z: 0 }, 0, -44, 44, 2, 24 / 3.6);
      // Far lane (z = -3.25): oncoming from LEFT -> RIGHT (+X)
      spawnTrafficLane({ x: 0, z: northCurbZ + LANE_W / 2 }, { x: 1, z: 0 }, 0, -44, 44, isLeft ? 1 : 2, 26 / 3.6);

      const gwDoubleWhite = [[{ x: 0, z: stopZ }, { x: 0, z: stopZ + 6.5 }]];
      return { sc, leftCurb, rightCurb, extraCurbs: [farCurb], yellowLines: [], doubleWhiteLines: gwDoubleWhite };
    }

    // Scenario 8: HK Give Way Left — Angled Slip Road / Merge (讓路左轉匯入)
    const exitHeading = -Math.PI / 2 + (sc.turnDeg * Math.PI) / 180; // -142°
    const dir = { x: Math.cos(exitHeading), z: Math.sin(exitHeading) };
    const nrm = { x: -dir.z, z: dir.x };
    const origin = { x: 0, z: -1.5 };
    const sLeftCurb = -2 * LANE_W;
    const sRightCurb = LANE_W;
    const exitPt = (d, s) => ({
      x: origin.x + dir.x * d + nrm.x * s,
      z: origin.z + dir.z * d + nrm.z * s
    });
    const intersectV = (vx, p, v) => {
      if (Math.abs(v.x) < 1e-5) return { x: vx, z: p.z };
      const t = (vx - p.x) / v.x;
      return { x: vx, z: p.z + v.z * t };
    };

    const leftCorner = intersectV(apprLeftX, exitPt(0, sLeftCurb), dir);
    const rightCorner = intersectV(apprRightX, exitPt(0, sRightCurb), dir);

    const apprRoad = new THREE.Mesh(new THREE.PlaneGeometry(apprRightX - apprLeftX + 1.0, apprStartZ - leftCorner.z + 10), asphaltMat);
    apprRoad.rotation.x = -Math.PI / 2;
    apprRoad.position.set(0, 0.0, (apprStartZ + leftCorner.z) / 2);
    roadGroup.add(apprRoad);

    // Main road extends BOTH behind (-38m) and ahead (+42m) so oncoming traffic flows from right-rear
    const mainLen = 84;
    const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(mainLen, sRightCurb - sLeftCurb), asphaltMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.rotation.z = -exitHeading;
    const mainMid = exitPt(2, (sLeftCurb + sRightCurb) / 2);
    mainRoad.position.set(mainMid.x, 0.005, mainMid.z);
    roadGroup.add(mainRoad);

    // Main road lane dashes
    for (let d = -36; d <= 38; d += 3.4) {
      const p = exitPt(d, sLeftCurb + LANE_W);
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.14), whiteMat);
      dash.rotation.x = -Math.PI / 2;
      dash.rotation.z = -exitHeading;
      dash.position.set(p.x, 0.025, p.z);
      roadGroup.add(dash);
    }

    // Target merge lane patch
    const laneMid = exitPt(18, sLeftCurb + LANE_W / 2);
    const targetPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(16, LANE_W - 0.15),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.28 })
    );
    targetPatch.rotation.x = -Math.PI / 2;
    targetPatch.rotation.z = -exitHeading;
    targetPatch.position.set(laneMid.x, 0.015, laneMid.z);
    roadGroup.add(targetPatch);

    const rightGore = intersectV(apprRightX, exitPt(0, sLeftCurb), dir);
    const leftCurb = buildCurbArc({ x: apprLeftX, z: apprStartZ }, leftCorner, exitPt(40, sLeftCurb), sc.curbRadius);
    const rightCurb = buildCurbArc({ x: apprRightX, z: apprStartZ }, rightGore, exitPt(-38, sLeftCurb), 2.4);
    const farSlipCurb = [exitPt(-38, sRightCurb), exitPt(40, sRightCurb)];

    addCurbMesh(leftCurb, 1);
    addCurbMesh(rightCurb, -1);
    addCurbMesh(farSlipCurb, -1);

    // Outward sidewalk bisector from actual rounded gore kerb apex so bollard sits cleanly behind the curb
    const goreArcMid = rightCurb[Math.floor(rightCurb.length / 2)];
    const gBx = 1 - nrm.x;
    const gBz = -nrm.z;
    const gBl = Math.hypot(gBx, gBz) || 1;
    const goreBollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.9, 10),
      new THREE.MeshLambertMaterial({ color: 0xfbbf24 })
    );
    goreBollard.position.set(goreArcMid.x + (gBx / gBl) * 1.15, 0.45, goreArcMid.z + (gBz / gBl) * 1.15);
    roadGroup.add(goreBollard);

    // Place Give Way sign strictly on left sidewalk south of leftCorner (never on slip-road asphalt)
    addGiveWayMarkingsAndSign(stopZ, apprLeftX, whiteMat, {
      x: apprLeftX - 1.0,
      z: Math.max(stopZ + 2.5, leftCorner.z + 1.8)
    }, 0);

    // Oncoming traffic flowing from right-rear along the main road
    spawnTrafficLane(origin, dir, sLeftCurb + LANE_W / 2, -38, 40, 2, 24 / 3.6);
    spawnTrafficLane(origin, dir, sLeftCurb + LANE_W * 1.5, -38, 40, 1, 28 / 3.6);

    const slipDoubleWhite = [[{ x: 0, z: stopZ }, { x: 0, z: stopZ + 6.5 }]];
    return { sc, leftCurb, rightCurb, extraCurbs: [farSlipCurb], yellowLines: [], doubleWhiteLines: slipDoubleWhite };
  }

  function createChevronTexture(turnSign) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);

    // Classic HK black chevron arrows pointing in curve direction
    ctx.fillStyle = '#0f172a';
    const isLeft = turnSign < 0;
    [52, 134].forEach((cx) => {
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(cx + 42, 22);
        ctx.lineTo(cx + 12, 22);
        ctx.lineTo(cx - 22, 64);
        ctx.lineTo(cx + 12, 106);
        ctx.lineTo(cx + 42, 106);
        ctx.lineTo(cx + 8, 64);
      } else {
        ctx.moveTo(cx - 12, 22);
        ctx.lineTo(cx + 18, 22);
        ctx.lineTo(cx + 52, 64);
        ctx.lineTo(cx + 18, 106);
        ctx.lineTo(cx - 12, 106);
        ctx.lineTo(cx + 22, 64);
      }
      ctx.closePath();
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function buildLargeSCurveScenario(sc) {
    const R = sc.curveRadius || 14.5;
    const sweepRad = ((sc.curveSweepDeg || 105) * Math.PI) / 180;
    const transLen = sc.transitionLen || 10.0;
    const s1 = sc.turnDir < 0 ? -1 : 1; // -1 = Left first, +1 = Right first
    const s2 = -s1;
    const curbH = 0.24;

    // 1. Sample C1-continuous 5-segment centerline: Approach -> Arc 1 -> Transition -> Arc 2 -> Exit
    const samples = [];
    const pushPt = (x, z, h, segTag) => {
      const tx = Math.cos(h);
      const tz = Math.sin(h);
      const rx = -tz;
      const rz = tx;
      let dist = 0;
      if (samples.length > 0) {
        const prev = samples[samples.length - 1];
        const step = Math.hypot(x - prev.x, z - prev.z);
        if (step < 1e-4) return;
        dist = prev.dist + step;
      }
      samples.push({ x, z, h, tx, tz, rx, rz, dist, seg: segTag });
    };

    const h0 = -Math.PI / 2; // Straight North (-Z)
    const apprStartZ = 48.0;
    const apprEndZ = 8.0;

    // Segment 1: Approach straight (40m)
    for (let i = 0; i <= 20; i++) {
      const z = apprStartZ + (apprEndZ - apprStartZ) * (i / 20);
      pushPt(0, z, h0, 'approach');
    }

    // Segment 2: Arc 1 (R = 14.5m, 105 deg sweep)
    const c1 = { x: s1 * R, z: apprEndZ };
    const arcSteps = 40;
    for (let i = 1; i <= arcSteps; i++) {
      const a = (sweepRad * i) / arcSteps;
      const h = h0 + s1 * a;
      const rx = -Math.sin(h);
      const rz = Math.cos(h);
      pushPt(c1.x - s1 * R * rx, c1.z - s1 * R * rz, h, 'arc1');
    }

    // Segment 3: Transition straight (10m) — smooth unwind through 0 deg
    const p1 = samples[samples.length - 1];
    const h1 = h0 + s1 * sweepRad;
    for (let i = 1; i <= 6; i++) {
      const d = (transLen * i) / 6;
      pushPt(p1.x + Math.cos(h1) * d, p1.z + Math.sin(h1) * d, h1, 'transition');
    }

    // Segment 4: Arc 2 (R = 14.5m, opposite 105 deg sweep back to heading -pi/2)
    const p2 = samples[samples.length - 1];
    const c2 = { x: p2.x + s2 * R * p2.rx, z: p2.z + s2 * R * p2.rz };
    for (let i = 1; i <= arcSteps; i++) {
      const a = (sweepRad * i) / arcSteps;
      const h = h1 + s2 * a;
      const rx = -Math.sin(h);
      const rz = Math.cos(h);
      pushPt(c2.x - s2 * R * rx, c2.z - s2 * R * rz, h, 'arc2');
    }

    // Segment 5: Exit straight (36m North)
    const p3 = samples[samples.length - 1];
    const exitLen = 36.0;
    for (let i = 1; i <= 18; i++) {
      const d = (exitLen * i) / 18;
      pushPt(p3.x, p3.z - d, h0, 'exit');
    }

    // Helper: Continuous flat horizontal ribbon mesh from lateral offset sA to sB at elevation y
    const buildFlatRibbon = (pts, sA, sB, y, mat) => {
      const n = pts.length;
      const pos = new Float32Array(n * 2 * 3);
      const idx = [];
      for (let i = 0; i < n; i++) {
        const s = pts[i];
        const ax = s.x + s.rx * sA;
        const az = s.z + s.rz * sA;
        const bx = s.x + s.rx * sB;
        const bz = s.z + s.rz * sB;
        const base = i * 6;
        pos[base] = ax; pos[base + 1] = y; pos[base + 2] = az;
        pos[base + 3] = bx; pos[base + 4] = y; pos[base + 5] = bz;
        if (i < n - 1) {
          const v0 = i * 2;
          const v1 = v0 + 1;
          const v2 = v0 + 2;
          const v3 = v0 + 3;
          idx.push(v0, v1, v2, v1, v3, v2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };

    // Helper: Continuous vertical kerb face ribbon at lateral offset sOff from y0 to y1
    const buildVertRibbon = (pts, sOff, y0, y1, flipWinding, mat) => {
      const n = pts.length;
      const pos = new Float32Array(n * 2 * 3);
      const idx = [];
      for (let i = 0; i < n; i++) {
        const s = pts[i];
        const px = s.x + s.rx * sOff;
        const pz = s.z + s.rz * sOff;
        const base = i * 6;
        pos[base] = px; pos[base + 1] = y0; pos[base + 2] = pz;
        pos[base + 3] = px; pos[base + 4] = y1; pos[base + 5] = pz;
        if (i < n - 1) {
          const v0 = i * 2;
          const v1 = v0 + 1;
          const v2 = v0 + 2;
          const v3 = v0 + 3;
          if (flipWinding) idx.push(v0, v2, v1, v1, v2, v3);
          else idx.push(v0, v1, v2, v1, v3, v2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };

    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.65 });

    // 2. Continuous Road Asphalt + Zero-Z-Fighting Kerbstones & Sidewalks
    roadGroup.add(buildFlatRibbon(samples, -LANE_W, LANE_W, 0.004, asphaltMat));

    const leftCurb = [];
    const rightCurb = [];
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      leftCurb.push({ x: s.x - s.rx * LANE_W, z: s.z - s.rz * LANE_W });
      rightCurb.push({ x: s.x + s.rx * LANE_W, z: s.z + s.rz * LANE_W });
    }
    addCleanCurbAndSidewalk(leftCurb, 1, curbH);
    addCleanCurbAndSidewalk(rightCurb, -1, curbH);

    // 3. Curved Centerline (solid double white through the S-curves, dashed on straights) + Curbside Yellow Guide Lines
    roadGroup.add(buildFlatRibbon(samples, -LANE_W + 0.18, -LANE_W + 0.28, 0.02, yellowLineMat));
    roadGroup.add(buildFlatRibbon(samples, LANE_W - 0.28, LANE_W - 0.18, 0.02, yellowLineMat));

    // Sample centerline at uniform arc-length steps for crisp dashes & double-line curves
    const totalLen = samples[samples.length - 1].dist;
    const sampleCenter = (d) => {
      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        if (d <= b.dist || i === samples.length - 2) {
          const span = Math.max(1e-5, b.dist - a.dist);
          const t = Math.max(0, Math.min(1, (d - a.dist) / span));
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          const h = Math.atan2(b.z - a.z, b.x - a.x);
          const rx = -Math.sin(h);
          const rz = Math.cos(h);
          return { x, z, h, rx, rz, seg: a.seg };
        }
      }
      return samples[0];
    };

    // Double white centerline through both arcs + transition
    const curveOnlySamples = samples.filter((s) => s.seg === 'arc1' || s.seg === 'transition' || s.seg === 'arc2');
    if (curveOnlySamples.length >= 2) {
      roadGroup.add(buildFlatRibbon(curveOnlySamples, -0.17, -0.07, 0.025, whiteMat));
      roadGroup.add(buildFlatRibbon(curveOnlySamples, 0.07, 0.17, 0.025, whiteMat));
    }

    // Dashed centerline on approach & exit straights
    for (let d = 2.0; d < totalLen - 2.0; d += 3.4) {
      const st = sampleCenter(d);
      if (st.seg === 'approach' || st.seg === 'exit') {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.15), whiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.rotation.z = -st.h;
        dash.position.set(st.x, 0.025, st.z);
        roadGroup.add(dash);
      }
    }

    // Approach forward arrows & distance bars
    [14, 24, 34].forEach((az) => {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.9), markerMat);
      shaft.rotation.x = -Math.PI / 2;
      shaft.position.set(-LANE_W / 2, 0.026, az);
      roadGroup.add(shaft);
      const hL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), markerMat);
      hL.rotation.x = -Math.PI / 2;
      hL.rotation.z = -0.58;
      hL.position.set(-LANE_W / 2 - 0.18, 0.026, az - 0.88);
      roadGroup.add(hL);
      const hR = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), markerMat);
      hR.rotation.x = -Math.PI / 2;
      hR.rotation.z = 0.58;
      hR.position.set(-LANE_W / 2 + 0.18, 0.026, az - 0.88);
      roadGroup.add(hR);
    });

    // Green Target Exit Zone at end of S-Curve (left HK lane)
    const exitSamples = samples.filter((s) => s.seg === 'exit' && s.dist >= totalLen - 24 && s.dist <= totalLen - 4);
    if (exitSamples.length >= 2) {
      roadGroup.add(
        buildFlatRibbon(
          exitSamples,
          -LANE_W + 0.18,
          -0.18,
          0.018,
          new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.28 })
        )
      );
    }

    // 4. HK Black-and-Yellow Chevron Boards strictly OUTSIDE the outer kerb of Arc 1 & Arc 2
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const addArcChevrons = (segName, turnSign) => {
      const segPts = samples.filter((s) => s.seg === segName);
      if (segPts.length < 6) return;
      const chevMat = new THREE.MeshBasicMaterial({
        map: createChevronTexture(turnSign),
        side: THREE.DoubleSide
      });
      // Outer side of a Left turn (turnSign = -1) is Right (+1); outer side of a Right turn (turnSign = +1) is Left (-1)
      const outerSide = -turnSign;
      const offS = outerSide * (LANE_W + 1.35); // Strictly 1.35m outside kerb
      [0.22, 0.50, 0.78].forEach((frac) => {
        const pt = segPts[Math.floor(frac * (segPts.length - 1))];
        const px = pt.x + pt.rx * offS;
        const pz = pt.z + pt.rz * offS;

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 8), poleMat);
        post.position.set(px, 0.675, pz);
        roadGroup.add(post);

        const board = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.72), chevMat);
        board.position.set(px, 1.28, pz);
        // Face directly back toward approaching driver along -tangent
        board.rotation.y = Math.atan2(-pt.tx, -pt.tz);
        roadGroup.add(board);
      });
    };
    addArcChevrons('arc1', s1);
    addArcChevrons('arc2', s2);

    // 5. Roadside Streetlamps strictly 1.55m outside left & right kerbs (never on road asphalt)
    const lampMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    for (let d = 12; d < totalLen - 6; d += 18) {
      const st = sampleCenter(d);
      [-1, 1].forEach((side) => {
        const lx = st.x + st.rx * side * (LANE_W + 1.55);
        const lz = st.z + st.rz * side * (LANE_W + 1.55);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), lampMat);
        pole.position.set(lx, 2.6, lz);
        roadGroup.add(pole);
      });
    }

    // 6. Optional Oncoming HK Traffic cruising in the opposite lane (s = +LANE_W / 2, reverse direction)
    const oppLanePts = [];
    for (let i = samples.length - 1; i >= 0; i--) {
      const s = samples[i];
      oppLanePts.push({ x: s.x + s.rx * (LANE_W / 2), z: s.z + s.rz * (LANE_W / 2) });
    }
    spawnPathTraffic(oppLanePts, 2, 22 / 3.6);

    const yellowLines = [
      samples.map((s) => ({ x: s.x - s.rx * (LANE_W - 0.23), z: s.z - s.rz * (LANE_W - 0.23) })),
      samples.map((s) => ({ x: s.x + s.rx * (LANE_W - 0.23), z: s.z + s.rz * (LANE_W - 0.23) }))
    ];
    const doubleWhiteLines = curveOnlySamples.length >= 2
      ? [curveOnlySamples.map((s) => ({ x: s.x, z: s.z }))]
      : [];

    return { sc, leftCurb, rightCurb, extraCurbs: [], yellowLines, doubleWhiteLines };
  }

  // =========================================================================
  // 7.5 HKSM SHA TIN SAFETY DRIVING CENTRE (沙田安全駕駛中心 場內訓練場)
  // =========================================================================
  function createCanvasSignTexture(lines, opts) {
    const cfg = opts || {};
    const c = document.createElement('canvas');
    c.width = cfg.w || 512;
    c.height = cfg.h || 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = cfg.bg || '#0f2f6b';
    ctx.fillRect(0, 0, c.width, c.height);
    if (cfg.border) {
      ctx.strokeStyle = cfg.border;
      ctx.lineWidth = cfg.borderW || 8;
      ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
    }
    if (cfg.accentBar) {
      ctx.fillStyle = cfg.accentBar;
      ctx.fillRect(0, c.height - 18, c.width, 18);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const count = lines.length;
    for (let i = 0; i < count; i++) {
      const ln = typeof lines[i] === 'string' ? { text: lines[i] } : lines[i];
      ctx.fillStyle = ln.color || '#ffffff';
      ctx.font = ln.font || 'bold 42px "Segoe UI", "Microsoft JhengHei", Arial, sans-serif';
      const y = ((i + 0.5) / count) * (cfg.accentBar ? c.height - 18 : c.height);
      ctx.fillText(ln.text, c.width / 2, y);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createGroundLabelTexture(mainText, subText, color) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#f8fafc';
    ctx.font = '900 62px "Segoe UI", "Microsoft JhengHei", Arial, sans-serif';
    ctx.fillText(mainText, 256, subText ? 68 : 96);
    if (subText) {
      ctx.font = '800 44px "Segoe UI", "Microsoft JhengHei", Arial, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(subText, 256, 138);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createRoundaboutSignTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Three clockwise HK roundabout arrows
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a0 = (i * Math.PI * 2) / 3 - Math.PI / 2 + 0.22;
      const a1 = a0 + 1.32;
      ctx.beginPath();
      ctx.arc(128, 128, 62, a0, a1, false);
      ctx.stroke();
      const tipX = 128 + Math.cos(a1 + 0.16) * 62;
      const tipY = 128 + Math.sin(a1 + 0.16) * 62;
      const tx = -Math.sin(a1);
      const ty = Math.cos(a1);
      const rx = Math.cos(a1);
      const ry = Math.sin(a1);
      ctx.beginPath();
      ctx.moveTo(tipX + tx * 16, tipY + ty * 16);
      ctx.lineTo(tipX - tx * 12 + rx * 16, tipY - ty * 12 + ry * 16);
      ctx.lineTo(tipX - tx * 12 - rx * 16, tipY - ty * 12 - ry * 16);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  let cachedHazardKerbMat = null;
  function getHazardKerbMaterial() {
    if (cachedHazardKerbMat) return cachedHazardKerbMat;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(64, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    tex.needsUpdate = true;
    cachedHazardKerbMat = new THREE.MeshLambertMaterial({ map: tex });
    return cachedHazardKerbMat;
  }

  function buildHksmShatinScenario(sc) {
    const roadHalf = 3.7; // 7.4m wide two-way compound road (fits 12m double-deck bus comfortably)
    const curbH = 0.22;
    const extraCurbs = [];

    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const kerbConcreteMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const turfMat = new THREE.MeshLambertMaterial({ color: 0x2f6f44 });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const redMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const hksmBlueMat = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const hazardMat = getHazardKerbMaterial();

    // 1. Unified single compound tarmac yard (zero overlapping asphalt strips -> zero z-fighting!)
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(148, 108), asphaltMat);
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(0, 0.002, -2.0); // x: -74..+74, z: -56..+52
    roadGroup.add(yard);

    // Subtle colored zone tarmac tints at y = 0.008 (non-overlapping inside the 4 quadrants)
    const addZoneTint = (cx, cz, w, d, hex) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.14 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, 0.008, cz);
      roadGroup.add(m);
    };
    addZoneTint(-34.0, 21.5, 48.0, 28.5, 0x38bdf8);  // SW: S & L Parking
    addZoneTint(-34.0, -20.5, 48.0, 27.0, 0xf59e0b); // NW: 3-Point Turn
    addZoneTint(34.0, -20.5, 48.0, 27.0, 0x10b981);  // NE: Bus & Heavy Bays
    addZoneTint(34.0, 21.5, 48.0, 28.5, 0x818cf8);   // SE: Staging & Hill/Stop

    // Helper: Flat painted line / strip at y = 0.016
    const addPaintRect = (cx, cz, w, d, mat, rotY, y) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      if (rotY) m.rotation.z = rotY;
      m.position.set(cx, y || 0.016, cz);
      roadGroup.add(m);
    };

    // Helper: Painted ground label at y = 0.022
    const addGroundLabel = (cx, cz, w, d, mainTxt, subTxt, rotY, color) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          map: createGroundLabelTexture(mainTxt, subTxt, color),
          transparent: true,
          depthWrite: false
        })
      );
      m.rotation.x = -Math.PI / 2;
      if (rotY) m.rotation.z = rotY;
      m.position.set(cx, 0.022, cz);
      roadGroup.add(m);
    };

    // Helper: Clean non-overlapping raised kerb bar (with optional inset green turf top) + curb telemetry
    const addCurbBar = (x1, z1, x2, z2, halfThick, height, withTurf, isHazard) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const ang = Math.atan2(dz, dx);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const h = height || curbH;
      const ht = halfThick || 0.5;
      const mat = isHazard ? hazardMat : kerbConcreteMat;

      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, h, ht * 2), mat);
      bar.position.set(cx, h / 2, cz);
      bar.rotation.y = -ang;
      roadGroup.add(bar);

      if (withTurf && len > 0.8 && ht >= 0.4) {
        const turf = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.02, Math.max(0.2, ht * 2 - 0.28)), turfMat);
        turf.position.set(cx, h + 0.012, cz);
        turf.rotation.y = -ang;
        roadGroup.add(turf);
      }

      // Register both long kerb edges for live Left/Right mirror clearance & FFB jolt
      const nx = -dz / len;
      const nz = dx / len;
      extraCurbs.push([
        { x: x1 + nx * ht, z: z1 + nz * ht },
        { x: x2 + nx * ht, z: z2 + nz * ht }
      ]);
      extraCurbs.push([
        { x: x1 - nx * ht, z: z1 - nz * ht },
        { x: x2 - nx * ht, z: z2 - nz * ht }
      ]);
    };

    // Helper: Thin HKSM red-and-white parking sight pole (1.55m tall, placed strictly outside bay lines)
    const addSightPole = (px, pz) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.14, 8), poleMat);
      base.position.set(px, 0.07, pz);
      roadGroup.add(base);
      for (let k = 0; k < 5; k++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.28, 8),
          k % 2 === 0 ? redMat : whiteMat
        );
        seg.position.set(px, 0.28 + k * 0.28, pz);
        roadGroup.add(seg);
      }
    };

    // Helper: 3D HK Give Way markings + sign at an arbitrary position & heading (heading = direction vehicle drives toward Give Way line)
    const addDirectionalGiveWay = (lineX, lineZ, heading, laneHalf) => {
      const tx = Math.cos(heading);
      const tz = Math.sin(heading);
      const rx = -tz;
      const rz = tx;
      // HK left lane spans lateral offset [-laneHalf, 0] along r
      const dashCount = 4;
      for (let r = 0; r < 2; r++) {
        const along = r === 0 ? -0.17 : 0.17;
        for (let i = 0; i < dashCount; i++) {
          const lat = -laneHalf + 0.45 + (i / (dashCount - 1)) * (laneHalf - 0.9);
          addPaintRect(
            lineX + tx * along + rx * lat,
            lineZ + tz * along + rz * lat,
            0.14,
            0.54,
            whiteMat,
            -heading,
            0.017
          );
        }
      }
      // Inverted white Give Way triangle 3.4m upstream of the Give Way line
      const triMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 2.15),
        new THREE.MeshBasicMaterial({ map: createGiveWayRoadTexture(), transparent: true, depthWrite: false })
      );
      triMesh.rotation.x = -Math.PI / 2;
      triMesh.rotation.z = -(heading + Math.PI / 2);
      triMesh.position.set(
        lineX - tx * 3.4 - rx * (laneHalf / 2),
        0.020,
        lineZ - tz * 3.4 - rz * (laneHalf / 2)
      );
      roadGroup.add(triMesh);

      // 3D Give Way sign 1.35m left of kerb (strictly off the asphalt!)
      const sx = lineX - tx * 1.4 - rx * (laneHalf + 1.35);
      const sz = lineZ - tz * 1.4 - rz * (laneHalf + 1.35);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.4, 8), poleMat);
      pole.position.set(sx, 1.2, sz);
      roadGroup.add(pole);
      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.88, 0.88),
        new THREE.MeshBasicMaterial({ map: createGiveWaySignTexture(), transparent: true, side: THREE.DoubleSide })
      );
      signBoard.position.set(sx, 2.25, sz);
      signBoard.rotation.y = Math.atan2(-tx, -tz);
      roadGroup.add(signBoard);
    };

    // =========================================================================
    // 2. CLOSED C1-CONTINUOUS OUTER PERIMETER LOOP (Clockwise, 440m circuit)
    // =========================================================================
    const loopPts = [];
    const pushLoop = (x, z, segTag) => {
      if (loopPts.length > 0) {
        const p = loopPts[loopPts.length - 1];
        if (Math.hypot(x - p.x, z - p.z) < 0.05) return;
      }
      loopPts.push({ x, z, seg: segTag });
    };

    // South Straight: (+54, +42) -> (-54, +42)
    for (let i = 0; i <= 54; i++) pushLoop(54 - (108 * i) / 54, 42.0, 'south');
    // SW Quarter-Arc (R = 10, center (-54, +32))
    for (let i = 1; i <= 14; i++) {
      const a = Math.PI / 2 + (Math.PI / 2) * (i / 14);
      pushLoop(-54 + 10 * Math.cos(a), 32 + 10 * Math.sin(a), 'sw');
    }
    // West Straight: (-64, +32) -> (-64, -33.0)
    for (let i = 1; i <= 32; i++) pushLoop(-64.0, 32.0 - (65.0 * i) / 32, 'west');
    // NW Quarter-Arc (R = 12, center (-52, -33.0))
    for (let i = 1; i <= 16; i++) {
      const a = Math.PI + (Math.PI / 2) * (i / 16);
      pushLoop(-52 + 12 * Math.cos(a), -33.0 + 12 * Math.sin(a), 'nw');
    }
    // North Sweeping S-Curve: x from -52 to +52, C1-zero-slope at both ends!
    for (let i = 1; i <= 64; i++) {
      const u = i / 64;
      const x = -52 + 104 * u;
      const z = -45.0 - 4.8 * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * u);
      pushLoop(x, z, 'north-scurve');
    }
    // NE Quarter-Arc (R = 12, center (+52, -33.0))
    for (let i = 1; i <= 16; i++) {
      const a = -Math.PI / 2 + (Math.PI / 2) * (i / 16);
      pushLoop(52 + 12 * Math.cos(a), -33.0 + 12 * Math.sin(a), 'ne');
    }
    // East Straight: (+64, -33.0) -> (+64, +32)
    for (let i = 1; i <= 32; i++) pushLoop(64.0, -33.0 + (65.0 * i) / 32, 'east');
    // SE Quarter-Arc (R = 10, center (+54, +32))
    for (let i = 1; i <= 14; i++) {
      const a = (Math.PI / 2) * (i / 14);
      pushLoop(54 + 10 * Math.cos(a), 32 + 10 * Math.sin(a), 'se');
    }

    // Compute smooth tangents, outward normals, and cumulative distance on loopPts
    let loopLen = 0;
    for (let i = 0; i < loopPts.length; i++) {
      const prev = loopPts[(i - 1 + loopPts.length) % loopPts.length];
      const next = loopPts[(i + 1) % loopPts.length];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const l = Math.hypot(dx, dz) || 1;
      loopPts[i].tx = dx / l;
      loopPts[i].tz = dz / l;
      loopPts[i].h = Math.atan2(dz, dx);
      // Clockwise loop -> outward normal = (tz, -tx) (to the LEFT of clockwise travel!)
      loopPts[i].outX = loopPts[i].tz;
      loopPts[i].outZ = -loopPts[i].tx;
      if (i > 0) loopLen += Math.hypot(loopPts[i].x - loopPts[i - 1].x, loopPts[i].z - loopPts[i - 1].z);
      loopPts[i].dist = loopLen;
    }

    // Build ONE continuous outer perimeter kerb with a 14m Main Gate opening at x in [12, 26] on South Straight
    const outerKerbOpen = [];
    // Find first index west of gate (x <= 12 on south) and wrap around to last index east of gate (x >= 26 on south)
    let startIdx = 0;
    for (let i = 0; i < loopPts.length; i++) {
      if (loopPts[i].seg === 'south' && loopPts[i].x <= 12.01) { startIdx = i; break; }
    }
    for (let k = 0; k < loopPts.length; k++) {
      const p = loopPts[(startIdx + k) % loopPts.length];
      if (p.seg === 'south' && p.x > 12.1 && p.x < 25.9) break;
      outerKerbOpen.push({
        x: p.x + p.outX * roadHalf,
        z: p.z + p.outZ * roadHalf
      });
    }
    addCleanCurbAndSidewalk(outerKerbOpen, 1, curbH);
    extraCurbs.push(outerKerbOpen);

    // Centerline markings along outer perimeter loop (double solid white on North S-Curve, dashed elsewhere)
    for (let i = 0; i < loopPts.length - 1; i++) {
      const a = loopPts[i];
      const b = loopPts[i + 1];
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const segL = Math.hypot(b.x - a.x, b.z - a.z);
      const h = Math.atan2(b.z - a.z, b.x - a.x);
      // Skip T-junction center overlaps
      const nearNS = Math.abs(mx) < 4.5 && (mz > 37 || mz < -37);
      const nearEW = Math.abs(mz) < 4.5 && Math.abs(mx) > 58;
      if (nearNS || nearEW) continue;

      if (a.seg === 'north-scurve') {
        // Double solid white along North S-Curve
        [-0.12, 0.12].forEach((off) => {
          addPaintRect(mx + a.outX * off, mz + a.outZ * off, segL + 0.05, 0.11, whiteMat, -h, 0.016);
        });
      } else if (Math.floor(a.dist / 3.4) % 2 === 0) {
        addPaintRect(mx, mz, segL * 0.9, 0.14, whiteMat, -h, 0.016);
      }

      // Outer yellow edge guide line (skip Main Gate)
      const inGate = a.seg === 'south' && mx > 11.5 && mx < 26.5;
      if (!inGate) {
        addPaintRect(mx + a.outX * (roadHalf - 0.22), mz + a.outZ * (roadHalf - 0.22), segL + 0.05, 0.10, yellowMat, -h, 0.015);
      }
    }

    // HK Black-and-Yellow Chevron Boards strictly OUTSIDE outer kerb of NW, North S-Curve, NE bends
    const addOuterChevron = (pt, turnSign, sideMult) => {
      const off = sideMult * (roadHalf + 1.45);
      const px = pt.x + pt.outX * off;
      const pz = pt.z + pt.outZ * off;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.35, 8), poleMat);
      post.position.set(px, 0.675, pz);
      roadGroup.add(post);
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(1.35, 0.68),
        new THREE.MeshBasicMaterial({ map: createChevronTexture(turnSign), side: THREE.DoubleSide })
      );
      board.position.set(px, 1.25, pz);
      board.rotation.y = Math.atan2(-pt.tx, -pt.tz);
      roadGroup.add(board);
    };
    const nwPts = loopPts.filter((p) => p.seg === 'nw');
    const nePts = loopPts.filter((p) => p.seg === 'ne');
    const scPts = loopPts.filter((p) => p.seg === 'north-scurve');
    if (nwPts.length > 6) {
      addOuterChevron(nwPts[Math.floor(nwPts.length * 0.35)], 1, 1);
      addOuterChevron(nwPts[Math.floor(nwPts.length * 0.72)], 1, 1);
    }
    if (nePts.length > 6) {
      addOuterChevron(nePts[Math.floor(nePts.length * 0.35)], 1, 1);
      addOuterChevron(nePts[Math.floor(nePts.length * 0.72)], 1, 1);
    }
    if (scPts.length > 10) {
      addOuterChevron(scPts[Math.floor(scPts.length * 0.25)], 1, 1);
      addOuterChevron(scPts[Math.floor(scPts.length * 0.50)], 1, 1);
      addOuterChevron(scPts[Math.floor(scPts.length * 0.75)], -1, 1);
    }

    // =========================================================================
    // 3. CENTRAL ROUNDABOUT (0, 0) & INTERNAL CROSS ROADS + GIVE WAYS
    // =========================================================================
    const rIsland = 5.0;
    const rOuter = 13.0;

    // Raised circular central island (zero z-fighting: turf top sits cleanly above concrete cylinder)
    const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(rIsland, rIsland, 0.24, 36), kerbConcreteMat);
    islandBase.position.set(0, 0.12, 0);
    roadGroup.add(islandBase);

    const islandTurf = new THREE.Mesh(new THREE.CylinderGeometry(rIsland - 0.32, rIsland - 0.32, 0.03, 36), turfMat);
    islandTurf.position.set(0, 0.255, 0);
    roadGroup.add(islandTurf);

    // Register roundabout island kerb ring in extraCurbs
    const islandCurbRing = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      islandCurbRing.push({ x: Math.cos(a) * rIsland, z: Math.sin(a) * rIsland });
    }
    extraCurbs.push(islandCurbRing);

    // Central ornamental tree + 4 blue HK clockwise roundabout signs inside the island (r = 3.5m)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 2.2, 8), new THREE.MeshLambertMaterial({ color: 0x78350f }));
    trunk.position.set(0, 1.35, 0);
    roadGroup.add(trunk);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), new THREE.MeshLambertMaterial({ color: 0x15803d }));
    canopy.position.set(0, 3.1, 0);
    roadGroup.add(canopy);

    const rSignMat = new THREE.MeshBasicMaterial({ map: createRoundaboutSignTexture(), transparent: true, side: THREE.DoubleSide });
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((ang) => {
      const sx = Math.cos(ang) * 3.85;
      const sz = Math.sin(ang) * 3.85;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.55, 8), poleMat);
      post.position.set(sx, 0.24 + 0.775, sz);
      roadGroup.add(post);
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), rSignMat);
      disc.position.set(sx, 1.72, sz);
      disc.rotation.y = Math.atan2(sx, sz);
      roadGroup.add(disc);
    });

    // Circulating dashed lane ring (r = 9.0m) & clockwise directional dashes
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = Math.cos(a) * 9.0;
      const z = Math.sin(a) * 9.0;
      const tangH = a + Math.PI / 2;
      addPaintRect(x, z, 1.25, 0.14, whiteMat, -tangH, 0.016);
    }

    // Internal Cross Road center dashes (N-S Spine & E-W Avenue)
    for (let z = 17.0; z <= 36.0; z += 3.4) addPaintRect(0, z, 0.14, 1.6, whiteMat, 0, 0.016);
    for (let z = -36.5; z <= -17.0; z += 3.4) addPaintRect(0, z, 0.14, 1.6, whiteMat, 0, 0.016);
    for (let x = 17.0; x <= 57.0; x += 3.4) addPaintRect(x, 0, 1.6, 0.14, whiteMat, 0, 0.016);
    for (let x = -57.0; x <= -17.0; x += 3.4) addPaintRect(x, 0, 1.6, 0.14, whiteMat, 0, 0.016);

    // 4 Give Way approaches entering the Central Roundabout (all 4 directions!)
    addDirectionalGiveWay(0, 13.6, -Math.PI / 2, roadHalf);  // From South heading North
    addDirectionalGiveWay(0, -13.6, Math.PI / 2, roadHalf);  // From North heading South
    addDirectionalGiveWay(13.6, 0, Math.PI, roadHalf);       // From East heading West
    addDirectionalGiveWay(-13.6, 0, 0, roadHalf);            // From West heading East

    // 4 Give Way junctions where internal cross roads meet the outer perimeter loop
    addDirectionalGiveWay(0, 38.0, Math.PI / 2, roadHalf);   // Central Spine -> South Blvd
    addDirectionalGiveWay(0, -40.7, -Math.PI / 2, roadHalf); // Central Spine -> North S-Curve
    addDirectionalGiveWay(-59.8, 0, Math.PI, roadHalf);      // Central Ave -> West Road
    addDirectionalGiveWay(59.8, 0, 0, roadHalf);             // Central Ave -> East Road

    // =========================================================================
    // 4. QUADRANT DIVIDER KERB ISLANDS (Wide 13-14m Drive-In Openings!)
    // =========================================================================
    // Helper: Quarter-arc kerb chamfer hugging the roundabout outer circle (r = 13.5m)
    const addRoundaboutCornerArc = (aStart, aEnd) => {
      const arcPts = [];
      for (let i = 0; i <= 10; i++) {
        const a = aStart + (aEnd - aStart) * (i / 10);
        arcPts.push({ x: Math.cos(a) * 13.5, z: Math.sin(a) * 13.5 });
      }
      for (let i = 0; i < arcPts.length - 1; i++) {
        addCurbBar(arcPts[i].x, arcPts[i].z, arcPts[i + 1].x, arcPts[i + 1].z, 0.42, curbH, false, false);
      }
    };
    // 4 corner arcs around roundabout (between +-3.9m road edges -> angles ~17deg..73deg in each quadrant)
    addRoundaboutCornerArc(0.32, 1.25);                  // SE
    addRoundaboutCornerArc(Math.PI / 2 + 0.32, Math.PI - 0.32); // SW
    addRoundaboutCornerArc(Math.PI + 0.32, 1.5 * Math.PI - 0.32); // NW
    addRoundaboutCornerArc(-Math.PI / 2 + 0.32, -0.32);  // NE

    // --- SW QUADRANT DIVIDERS (S & L Parking Arena: x in [-59.5, -4.3], z in [4.3, 37.8]) ---
    // North border along z = +4.4 (13m entrance gap at x in [-41, -28])
    addCurbBar(-59.5, 4.4, -41.0, 4.4, 0.55, curbH, true, false);
    addCurbBar(-28.0, 4.4, -12.9, 4.4, 0.55, curbH, true, false);
    // East border along x = -4.4 (continuous from roundabout corner to South Blvd)
    addCurbBar(-4.4, 12.9, -4.4, 37.6, 0.55, curbH, true, false);
    // South border along z = +37.6 (13m entrance gap at x in [-26, -13])
    addCurbBar(-54.5, 37.6, -26.0, 37.6, 0.55, curbH, true, false);
    addCurbBar(-13.0, 37.6, -4.4, 37.6, 0.55, curbH, true, false);
    // West border along x = -59.5 (continuous from NW-of-SW down to SW arc)
    addCurbBar(-59.5, 4.4, -59.5, 32.5, 0.55, curbH, true, false);

    // --- NW QUADRANT DIVIDERS (3-Point Turn Arena: x in [-59.5, -4.3], z in [-35.5, -4.3]) ---
    // South border along z = -4.4 (13m entrance gap at x in [-40, -27])
    addCurbBar(-59.5, -4.4, -40.0, -4.4, 0.55, curbH, true, false);
    addCurbBar(-27.0, -4.4, -12.9, -4.4, 0.55, curbH, true, false);
    // East border along x = -4.4
    addCurbBar(-4.4, -35.5, -4.4, -12.9, 0.55, curbH, true, false);
    // North border along z = -35.5 (stays cleanly south of North S-Curve!)
    addCurbBar(-52.5, -35.5, -4.4, -35.5, 0.55, curbH, true, false);
    // West border along x = -59.5 (13m entrance gap at z in [-28.5, -15.5] directly aligned with 3-Point Turn lane!)
    addCurbBar(-59.5, -15.5, -59.5, -4.4, 0.55, curbH, true, false);
    addCurbBar(-59.5, -31.0, -59.5, -28.5, 0.55, curbH, true, false);

    // --- NE QUADRANT DIVIDERS (Bus & Heavy Vehicle Bays: x in [4.3, 59.5], z in [-35.5, -4.3]) ---
    // South border along z = -4.4 (15m wide Bus Entrance gap at x in [28, 43]!)
    addCurbBar(12.9, -4.4, 28.0, -4.4, 0.55, curbH, true, false);
    addCurbBar(43.0, -4.4, 59.5, -4.4, 0.55, curbH, true, false);
    // West border along x = +4.4
    addCurbBar(4.4, -35.5, 4.4, -12.9, 0.55, curbH, true, false);
    // North border along z = -35.5
    addCurbBar(4.4, -35.5, 52.5, -35.5, 0.55, curbH, true, false);
    // East border along x = +59.5 (15m Bus Lay-By / Entrance gap at z in [-24, -9])
    addCurbBar(59.5, -9.0, 59.5, -4.4, 0.55, curbH, true, false);
    addCurbBar(59.5, -31.5, 59.5, -24.0, 0.55, curbH, true, false);

    // --- SE QUADRANT DIVIDERS (Test Staging & Stop/Hill-Start: x in [4.3, 59.5], z in [4.3, 37.8]) ---
    // North border along z = +4.4 (13m gap at x in [28, 41])
    addCurbBar(12.9, 4.4, 28.0, 4.4, 0.55, curbH, true, false);
    addCurbBar(41.0, 4.4, 59.5, 4.4, 0.55, curbH, true, false);
    // West border along x = +4.4 (12m gap at z in [16, 28])
    addCurbBar(4.4, 12.9, 4.4, 16.0, 0.55, curbH, true, false);
    addCurbBar(4.4, 28.0, 4.4, 37.6, 0.55, curbH, true, false);
    // South border along z = +37.6 (14m Gate Exit gap at x in [28, 42])
    addCurbBar(4.4, 37.6, 28.0, 37.6, 0.55, curbH, true, false);
    addCurbBar(42.0, 37.6, 54.5, 37.6, 0.55, curbH, true, false);
    // East border along x = +59.5
    addCurbBar(59.5, 4.4, 59.5, 32.5, 0.55, curbH, true, false);

    // =========================================================================
    // 5. AUTHENTIC HKSM PART B PRACTICE ZONES INSIDE THE 4 QUADRANTS
    // =========================================================================

    // --- 5A. SW QUADRANT: 3x Parallel S-Parking Bays (S1-S3) + 4x Reverse L-Parking Bays (L1-L4) ---
    addGroundLabel(-22.0, 21.5, 11.5, 4.2, 'S / L PARKING', '乙部泊車區', 0, '#f8fafc');

    // 3 Parallel S-Parking Bays along south edge (z in [32.4, 35.2], each 7.0m x 2.8m)
    addCurbBar(-56.0, 35.6, -34.0, 35.6, 0.24, 0.20, false, true); // Rear hazard kerb
    addCurbBar(-56.2, 32.5, -56.2, 35.6, 0.20, 0.18, false, true); // West end stopper
    addCurbBar(-33.8, 32.5, -33.8, 35.6, 0.20, 0.18, false, true); // East end stopper
    for (let i = 0; i < 3; i++) {
      const bx0 = -55.8 + i * 7.2;
      const bx1 = bx0 + 6.9;
      addPaintRect((bx0 + bx1) / 2, 32.5, 6.9, 0.14, whiteMat, 0, 0.016); // Front dashed/solid bay edge
      addPaintRect(bx0, 33.95, 0.14, 2.9, whiteMat, 0, 0.016);
      addPaintRect(bx1, 33.95, 0.14, 2.9, whiteMat, 0, 0.016);
      addGroundLabel((bx0 + bx1) / 2, 33.9, 4.2, 1.6, `S${i + 1}`, '', 0, '#fde047');
      addSightPole(bx0, 35.7);
      addSightPole(bx1, 35.7);
    }

    // 4 Perpendicular L-Parking Bays along north edge (z in [7.2, 13.4], each 3.4m x 6.2m, opening South)
    addCurbBar(-56.0, 6.9, -41.4, 6.9, 0.24, 0.20, false, true); // Rear wheel-stop kerb
    addCurbBar(-56.2, 6.9, -56.2, 13.3, 0.20, 0.18, false, true); // West side kerb
    addCurbBar(-41.2, 6.9, -41.2, 13.3, 0.20, 0.18, false, true); // East side kerb
    for (let i = 0; i < 4; i++) {
      const lx = -55.9 + i * 3.6;
      addPaintRect(lx, 10.2, 0.14, 6.4, whiteMat, 0, 0.016);
      addPaintRect(lx + 3.6, 10.2, 0.14, 6.4, whiteMat, 0, 0.016);
      addGroundLabel(lx + 1.8, 10.8, 2.8, 1.5, `L${i + 1}`, '', 0, '#38bdf8');
      addSightPole(lx, 6.8);
    }
    addSightPole(-41.5, 6.8);

    // --- 5B. NW QUADRANT: Narrow-Road 3-Point Turn Zone (Car/Van 7.8m + 7m Bus 11.6m) ---
    // Car/Van 7.8m-wide 3-Point Turn corridor: x in [-54, -33], z in [-25.9, -18.1]
    addCurbBar(-54.0, -26.2, -33.0, -26.2, 0.25, 0.20, false, true);
    addCurbBar(-54.0, -17.8, -33.0, -17.8, 0.25, 0.20, false, true);
    addPaintRect(-43.5, -25.8, 21.0, 0.12, yellowMat, 0, 0.016);
    addPaintRect(-43.5, -18.2, 21.0, 0.12, yellowMat, 0, 0.016);
    addGroundLabel(-43.5, -22.0, 12.0, 3.8, '3-POINT TURN', '窄路掉頭 7.8m', 0, '#fde047');

    // Bus 11.6m-wide Tight Turning Box: x in [-30, -8.5], z in [-24.8, -13.2]
    addCurbBar(-30.0, -25.1, -8.5, -25.1, 0.25, 0.20, false, true);
    addCurbBar(-30.0, -12.9, -8.5, -12.9, 0.25, 0.20, false, true);
    addPaintRect(-19.25, -24.7, 21.5, 0.12, yellowMat, 0, 0.016);
    addPaintRect(-19.25, -13.3, 21.5, 0.12, yellowMat, 0, 0.016);
    addGroundLabel(-19.25, -19.0, 12.0, 4.0, 'BUS 3-PT TURN', '巴士掉頭 11.6m', 0, '#f8fafc');

    // --- 5C. NE QUADRANT: 7m & 12m Bus Reverse Bays (B1-B3) + HK Bus Stop Lay-By ---
    // Rear hazard kerb at z = -33.6
    addCurbBar(13.5, -33.8, 35.5, -33.8, 0.26, 0.22, false, true);
    addCurbBar(13.3, -33.8, 13.3, -19.2, 0.22, 0.20, false, true); // West wall of B1

    // 2x 12m Double-Deck Bus Bays (B1, B2: 4.0m wide x 14.5m deep)
    for (let i = 0; i < 2; i++) {
      const bx = 13.6 + i * 4.4;
      addPaintRect(bx, -26.3, 0.16, 14.5, yellowMat, 0, 0.016);
      addPaintRect(bx + 4.0, -26.3, 0.16, 14.5, yellowMat, 0, 0.016);
      addGroundLabel(bx + 2.0, -26.0, 3.4, 2.2, `B${i + 1}`, '12m BUS', 0, '#fde047');
      addSightPole(bx, -33.9);
      addSightPole(bx + 4.0, -33.9);
    }
    // 1x 7m Bus Bay (B3: 3.5m wide x 10.2m deep)
    addPaintRect(23.5, -28.4, 0.16, 10.2, whiteMat, 0, 0.016);
    addPaintRect(27.0, -28.4, 0.16, 10.2, whiteMat, 0, 0.016);
    addGroundLabel(25.25, -28.5, 3.0, 2.0, 'B3', '7m BUS', 0, '#34d399');
    addSightPole(23.5, -33.9);
    addSightPole(27.0, -33.9);

    addGroundLabel(40.0, -20.0, 12.0, 4.2, 'BUS TRAINING PAD', '巴士泊位及轉彎區', 0, '#a7f3d0');

    // HK Bus Stop Lay-By on East Road Southbound Left Lane (x in [64.2, 67.5], z in [-22, -10])
    addPaintRect(65.85, -22.0, 3.1, 0.16, yellowMat, 0, 0.016);
    addPaintRect(65.85, -10.0, 3.1, 0.16, yellowMat, 0, 0.016);
    addPaintRect(64.3, -16.0, 0.14, 12.0, yellowMat, 0, 0.016);
    addGroundLabel(65.85, -16.0, 8.8, 2.4, 'BUS STOP', '巴士站', Math.PI / 2, '#fde047');
    // Bus shelter canopy strictly outside East Road kerb on the outer sidewalk (x = 69.6)
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 5.2), hksmBlueMat);
    shelterRoof.position.set(69.6, 2.65, -16.0);
    roadGroup.add(shelterRoof);
    [-18.2, -13.8].forEach((sz) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.65, 8), poleMat);
      p.position.set(70.1, 1.325, sz);
      roadGroup.add(p);
    });

    // --- 5D. SE QUADRANT: Test Staging Bays, Hill/Stop Practice & Examiner Kiosk ---
    addGroundLabel(46.0, 21.0, 12.0, 4.2, 'STOP / HILL TEST', '停車起步測試區', 0, '#f8fafc');
    // Painted STOP bar & lane
    addPaintRect(46.0, 14.0, 8.0, 0.36, whiteMat, 0, 0.017);
    addGroundLabel(46.0, 16.4, 5.0, 2.0, 'STOP 停', '', 0, '#f8fafc');
    addPaintRect(42.0, 21.5, 0.14, 20.0, whiteMat, 0, 0.016);
    addPaintRect(50.0, 21.5, 0.14, 20.0, whiteMat, 0, 0.016);

    // 4 Staging Departure Bays (z in [28.0, 34.5], x in [12.0, 26.0])
    for (let i = 0; i < 4; i++) {
      const sx = 12.0 + i * 3.5;
      addPaintRect(sx, 31.2, 0.12, 6.2, whiteMat, 0, 0.016);
      addPaintRect(sx + 3.5, 31.2, 0.12, 6.2, whiteMat, 0, 0.016);
      addGroundLabel(sx + 1.75, 31.8, 2.4, 1.3, `T${i + 1}`, '', 0, '#e2e8f0');
    }
    addGroundLabel(19.0, 25.5, 10.5, 2.8, 'TEST STAGING', '考試候命區', 0, '#93c5fd');

    // Examiner Control Kiosk & Waiting Canopy inside SE corner (x in [10..22], z in [11..18], clear of lanes)
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.0, 3.6), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
    kiosk.position.set(15.0, 1.5, 14.0);
    roadGroup.add(kiosk);
    const kioskRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.25, 4.6), hksmBlueMat);
    kioskRoof.position.set(15.0, 3.12, 14.0);
    roadGroup.add(kioskRoof);
    const kioskSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 0.9),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '運輸署考試中心 · 沙田駕院', font: 'bold 34px "Microsoft JhengHei", Arial, sans-serif', color: '#fde047' },
          { text: 'DRIVING TEST CONTROL KIOSK', font: 'bold 24px Arial, sans-serif', color: '#ffffff' }
        ], { w: 512, h: 112, bg: '#1e3a8a', border: '#60a5fa' }),
        side: THREE.DoubleSide
      })
    );
    kioskSign.position.set(15.0, 3.55, 16.35);
    roadGroup.add(kioskSign);

    // =========================================================================
    // 6. HKSM SHA TIN MAIN BUILDING, GATEHOUSE, PERIMETER WALL & SHA TIN HILLS
    // =========================================================================
    // 3-Storey HKSM Sha Tin Main Building along South edge (x: -28..+8, z: +54..+66)
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(36, 10.5, 12), new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }));
    bldg.position.set(-10, 5.25, 60.0);
    roadGroup.add(bldg);
    const bldgStripe = new THREE.Mesh(new THREE.BoxGeometry(36.2, 1.2, 12.2), hksmBlueMat);
    bldgStripe.position.set(-10, 9.4, 60.0);
    roadGroup.add(bldgStripe);
    const bldgRedTrim = new THREE.Mesh(new THREE.BoxGeometry(36.2, 0.35, 12.2), redMat);
    bldgRedTrim.position.set(-10, 8.6, 60.0);
    roadGroup.add(bldgRedTrim);

    // Building windows facing North (into compound)
    const winMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    for (let floor = 0; floor < 2; floor++) {
      for (let wx = -24; wx <= 4; wx += 4.6) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8), winMat);
        w.position.set(wx, 2.8 + floor * 3.1, 53.95);
        w.rotation.y = Math.PI;
        roadGroup.add(w);
      }
    }

    // Main HKSM Building Signboard facing the compound (-Z)
    const mainBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(24.0, 3.0),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '香港駕駛學院 · 沙田安全駕駛中心', font: 'bold 46px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
          { text: 'THE HONG KONG SCHOOL OF MOTORING — SHA TIN', font: 'bold 26px Arial, sans-serif', color: '#fde047' }
        ], { w: 1024, h: 160, bg: '#1e3a8a', border: '#f8fafc', accentBar: '#dc2626' }),
        side: THREE.DoubleSide
      })
    );
    mainBanner.position.set(-10, 11.4, 53.92);
    mainBanner.rotation.y = Math.PI;
    roadGroup.add(mainBanner);

    // Main Entrance Gantry at Gate cutout (x in [12, 26], z = 50.5, beam clearance 5.6m > 4.4m double-decker!)
    [11.6, 26.4].forEach((gx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.8, 0.65), hksmBlueMat);
      col.position.set(gx, 2.9, 50.5);
      roadGroup.add(col);
    });
    const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.25, 0.7), hksmBlueMat);
    gantryBeam.position.set(19.0, 5.95, 50.5);
    roadGroup.add(gantryBeam);
    const gantrySign = new THREE.Mesh(
      new THREE.PlaneGeometry(14.6, 1.05),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '沙田圍路 138 號 · 138 SHA TIN WAI RD (出入口 GATE)', font: 'bold 34px "Microsoft JhengHei", Arial, sans-serif', color: '#fde047' }
        ], { w: 1024, h: 96, bg: '#0f172a', border: '#facc15' }),
        side: THREE.DoubleSide
      })
    );
    gantrySign.position.set(19.0, 5.95, 50.12);
    gantrySign.rotation.y = Math.PI;
    roadGroup.add(gantrySign);

    // Perimeter Boundary Walls strictly outside compound tarmac (x = +-74.5, z = -56.5)
    const addPerimWall = (cx, cz, w, d) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, d), wallMat);
      wall.position.set(cx, 1.0, cz);
      roadGroup.add(wall);
    };
    addPerimWall(0, -56.5, 149, 0.45);    // North wall
    addPerimWall(-74.5, -2.0, 0.45, 109); // West wall
    addPerimWall(74.5, -2.0, 0.45, 109);  // East wall
    addPerimWall(-51.5, 52.5, 46, 0.45);  // SW wall
    addPerimWall(51.0, 52.5, 47, 0.45);   // SE wall

    // Stadium floodlight poles strictly outside perimeter walls (never on asphalt!)
    [
      { x: -75.5, z: -48 }, { x: -75.5, z: 0 }, { x: -75.5, z: 46 },
      { x: 75.5, z: -48 }, { x: 75.5, z: 0 }, { x: 75.5, z: 46 },
      { x: -35, z: -57.5 }, { x: 35, z: -57.5 }
    ].forEach((lp) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 10.5, 8), poleMat);
      p.position.set(lp.x, 5.25, lp.z);
      roadGroup.add(p);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.6), whiteMat);
      head.position.set(lp.x, 10.5, lp.z);
      roadGroup.add(head);
    });

    // Green Siu Lek Yuen / Sha Tin backdrop hills & trees strictly outside campus (|x| > 86 or |z| > 68)
    const hillMat = new THREE.MeshLambertMaterial({ color: 0x2d5a3c });
    const treeTopMat = new THREE.MeshLambertMaterial({ color: 0x166534 });
    const treeTrunkMat = new THREE.MeshLambertMaterial({ color: 0x713f12 });
    [
      { x: -118, z: -85, r: 44, h: 28 },
      { x: -35, z: -102, r: 52, h: 36 },
      { x: 65, z: -98, r: 48, h: 32 },
      { x: 122, z: -60, r: 42, h: 25 },
      { x: 124, z: 22, r: 40, h: 22 },
      { x: -120, z: 18, r: 42, h: 24 }
    ].forEach((hl) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(hl.r, hl.h, 7), hillMat);
      m.position.set(hl.x, hl.h * 0.45, hl.z);
      roadGroup.add(m);
    });
    for (let i = 0; i < 16; i++) {
      const tx = -68 + i * 9.0;
      const tz = -61.5 - (i % 3) * 2.2;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6), treeTrunkMat);
      tr.position.set(tx, 1.1, tz);
      roadGroup.add(tr);
      const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 + (i % 2) * 0.4, 0), treeTopMat);
      lf.position.set(tx, 3.2, tz);
      roadGroup.add(lf);
    }

    // =========================================================================
    // 7. OPTIONAL COMPOUND LEARNER TRAFFIC (2 slow HK cars on counter-clockwise inner lane)
    // =========================================================================
    const innerTrafficPts = [];
    for (let i = loopPts.length - 1; i >= 0; i--) {
      const p = loopPts[i];
      innerTrafficPts.push({
        x: p.x - p.outX * (roadHalf / 2),
        z: p.z - p.outZ * (roadHalf / 2)
      });
    }
    if (innerTrafficPts.length > 2) {
      innerTrafficPts.push({ x: innerTrafficPts[0].x, z: innerTrafficPts[0].z });
      spawnPathTraffic(innerTrafficPts, 2, 15 / 3.6);
      // Add HK yellow "學 / L" roof plates to compound learner traffic cars!
      const lPlateTex = createCanvasSignTexture([
        { text: '學  L', font: 'bold 46px "Microsoft JhengHei", Arial, sans-serif', color: '#0f172a' }
      ], { w: 128, h: 72, bg: '#facc15', border: '#0f172a', borderW: 5 });
      const lPlateMat = new THREE.MeshBasicMaterial({ map: lPlateTex, side: THREE.DoubleSide });
      trafficCars.forEach((tc) => {
        if (!tc || !tc.mesh) return;
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.46), lPlateMat);
        sign.position.set(0, 1.56, 0);
        tc.mesh.add(sign);
      });
    }

    // Collect yellow edge/bay lines & North S-Curve double white lines for rear-wheel touch counting
    const shatinYellowLines = [];
    const shatinDoubleWhiteLines = [];
    let curY = [];
    let curDW = [];
    for (let i = 0; i < loopPts.length; i++) {
      const a = loopPts[i];
      const b = loopPts[(i + 1) % loopPts.length];
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const nearNS = Math.abs(mx) < 4.5 && (mz > 37 || mz < -37);
      const nearEW = Math.abs(mz) < 4.5 && Math.abs(mx) > 58;
      if (nearNS || nearEW) {
        if (curY.length >= 2) shatinYellowLines.push(curY);
        curY = [];
        if (curDW.length >= 2) shatinDoubleWhiteLines.push(curDW);
        curDW = [];
        continue;
      }
      if (a.seg === 'north-scurve') {
        if (curDW.length === 0) curDW.push({ x: a.x, z: a.z });
        curDW.push({ x: b.x, z: b.z });
      } else {
        if (curDW.length >= 2) shatinDoubleWhiteLines.push(curDW);
        curDW = [];
      }
      const inGate = a.seg === 'south' && mx > 11.5 && mx < 26.5;
      if (!inGate) {
        if (curY.length === 0) {
          curY.push({ x: a.x + a.outX * (roadHalf - 0.22), z: a.z + a.outZ * (roadHalf - 0.22) });
        }
        curY.push({ x: b.x + b.outX * (roadHalf - 0.22), z: b.z + b.outZ * (roadHalf - 0.22) });
      } else {
        if (curY.length >= 2) shatinYellowLines.push(curY);
        curY = [];
      }
    }
    if (curY.length >= 2) shatinYellowLines.push(curY);
    if (curDW.length >= 2) shatinDoubleWhiteLines.push(curDW);
    // NW 3-Point Turn & NE Bus Bay / Bus Stop yellow lines
    shatinYellowLines.push(
      [{ x: -54.0, z: -25.8 }, { x: -33.0, z: -25.8 }],
      [{ x: -54.0, z: -18.2 }, { x: -33.0, z: -18.2 }],
      [{ x: -30.0, z: -24.7 }, { x: -8.5, z: -24.7 }],
      [{ x: -30.0, z: -13.3 }, { x: -8.5, z: -13.3 }],
      [{ x: 13.6, z: -33.55 }, { x: 13.6, z: -19.05 }],
      [{ x: 17.6, z: -33.55 }, { x: 17.6, z: -19.05 }],
      [{ x: 18.0, z: -33.55 }, { x: 18.0, z: -19.05 }],
      [{ x: 22.0, z: -33.55 }, { x: 22.0, z: -19.05 }],
      [{ x: 64.3, z: -22.0 }, { x: 67.4, z: -22.0 }],
      [{ x: 64.3, z: -10.0 }, { x: 67.4, z: -10.0 }],
      [{ x: 64.3, z: -22.0 }, { x: 64.3, z: -10.0 }]
    );

    return {
      sc,
      leftCurb: outerKerbOpen,
      rightCurb: islandCurbRing,
      extraCurbs,
      yellowLines: shatinYellowLines,
      doubleWhiteLines: shatinDoubleWhiteLines,
      shatinLoopPts: loopPts
    };
  }

  function getShatinZoneLabel(x, z) {
    if (Math.hypot(x, z) <= 16.5) return 'Central Roundabout 迴旋處';
    if (z <= -35.5) return 'North S-Curve 大S彎';
    if (z >= 37.5) return (x >= 10 && x <= 28) ? 'Main Gate 主出入口' : 'South Blvd 南直路';
    if (x <= -59.5) return 'West Circuit 西直路';
    if (x >= 59.5) return 'East Circuit 東直路';
    if (Math.abs(x) <= 5.5) return 'Central Spine 中軸路';
    if (Math.abs(z) <= 5.5) return 'Central Ave 橫貫路';
    if (x < 0 && z > 0) return 'S & L Parking 乙部泊位';
    if (x < 0 && z < 0) return '3-Point Turn 窄路掉頭';
    if (x > 0 && z < 0) return 'Bus Bay 巴士訓練區';
    return 'Test Staging 考試候命區';
  }

  function drawCompoundMinimap() {
    if (!compoundMinimapCtx || !compoundMinimapCanvas || !roadData || !roadData.sc || !roadData.sc.isHksmShatin) return;
    const ctx = compoundMinimapCtx;
    const w = compoundMinimapCanvas.width;
    const h = compoundMinimapCanvas.height;

    // World bounds: x in [-78, 78], z in [-58, 56]
    const mapX = (wx) => ((wx + 78) / 156) * w;
    const mapY = (wz) => ((wz + 58) / 114) * h;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Compound tarmac outline
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mapX(-73), mapY(-54), mapX(73) - mapX(-73), mapY(50) - mapY(-54));

    // 4 colored training quadrant pads
    const drawPad = (x0, z0, x1, z1, fill, lbl) => {
      const px = mapX(x0);
      const py = mapY(z0);
      const pw = mapX(x1) - px;
      const ph = mapY(z1) - py;
      ctx.fillStyle = fill;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = 'rgba(241,245,249,0.85)';
      ctx.font = 'bold 8px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, px + pw / 2, py + ph / 2);
    };
    drawPad(-58, 6, -6, 36, 'rgba(56,189,248,0.18)', 'S / L PARK');
    drawPad(-58, -34, -6, -6, 'rgba(245,158,11,0.18)', '3-PT TURN');
    drawPad(6, -34, 58, -6, 'rgba(16,185,129,0.18)', 'BUS BAY');
    drawPad(6, 6, 58, 36, 'rgba(129,140,248,0.18)', 'STAGE/STOP');

    // Outer perimeter circuit road
    if (roadData.shatinLoopPts && roadData.shatinLoopPts.length > 2) {
      ctx.beginPath();
      roadData.shatinLoopPts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(mapX(p.x), mapY(p.z));
        else ctx.lineTo(mapX(p.x), mapY(p.z));
      });
      ctx.closePath();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248,250,252,0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Internal Cross Roads
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(mapX(0), mapY(-42));
    ctx.lineTo(mapX(0), mapY(42));
    ctx.moveTo(mapX(-64), mapY(0));
    ctx.lineTo(mapX(64), mapY(0));
    ctx.stroke();

    // Central Roundabout ring & green island
    const rx = mapX(0);
    const ry = mapY(0);
    const rOutPx = (13.0 / 156) * w;
    const rInPx = (5.0 / 156) * w;
    ctx.beginPath();
    ctx.arc(rx, ry, rOutPx, 0, Math.PI * 2);
    ctx.fillStyle = '#64748b';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx, ry, rInPx, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // HKSM Building & Gate marker at South
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(mapX(-28), mapY(51), mapX(8) - mapX(-28), 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(mapX(13), mapY(48.5), mapX(25) - mapX(13), 4);

    // Learner traffic cars (yellow dots)
    if (isTrafficEnabled() && trafficCars.length > 0) {
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < trafficCars.length; i++) {
        ctx.beginPath();
        ctx.arc(mapX(trafficCars[i].x), mapY(trafficCars[i].z), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player Vehicle directional arrow
    const c = getBusCenter();
    const px = mapX(c.x);
    const py = mapY(c.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(busState.heading);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7.5, 0);
    ctx.lineTo(-5.0, -4.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5.0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (compoundZoneLabel) {
      compoundZoneLabel.textContent = getShatinZoneLabel(c.x, c.z);
    }
  }

  function spawnAtCompoundZone(zoneId) {
    const zCfg = SHATIN_ZONES[zoneId] || SHATIN_ZONES.gate;
    activeShatinZone = zCfg.id;

    // For 3-Point Turn, place buses inside the wider 11.6m Bus Turning Box automatically
    const isLargeBus = currentVehicleId === 'bus' || currentVehicleId === 'dd12';
    const cx = (zCfg.id === 'turn3pt' && isLargeBus && typeof zCfg.busX === 'number') ? zCfg.busX : zCfg.x;
    const cz = (zCfg.id === 'turn3pt' && isLargeBus && typeof zCfg.busZ === 'number') ? zCfg.busZ : zCfg.z;
    const h = zCfg.heading;

    busState.heading = h;
    busState.rx = cx - Math.cos(h) * BUS.zRearAxle;
    busState.rz = cz - Math.sin(h) * BUS.zRearAxle;
    busState.speed = 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear('D');

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('zone-spawn');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
    drawCompoundMinimap();

    zoneSpawnBtns.forEach((btn) => {
      btn.classList.toggle('zone-active', btn.dataset.zone === activeShatinZone);
    });
  }

  // =========================================================================
  // 7.6 HKSM SHA TIN BUS EXAM ROUTES (OFFICIAL APR 2025 MAPS: 麗豪線 & 新田圍線)
  // =========================================================================
  const BUS_EXAM_ROUTES = {
    laiho: {
      id: 'laiho',
      badge: '麗豪線',
      tag: '麗豪線 · REGAL RIVERSIDE (5.7km · HK CSDI 1:1000 REAL SURVEY)',
      panelTitle: '麗豪線 Checkpoints',
      bounds: { minX: -1780, maxX: 160, minZ: -780, maxZ: 700 },
      // Real diagonal SW–NE Shing Mun River centerline shifted cleanly NW of Tai Chung Kiu Rd
      riverPts: [
        [-1000, -817],
        [-1309, -472],
        [-1618, -127],
        [-1927, 218]
      ],
      riverWidth: 92,
      // Real perpendicular crossroads where Chap Wai Kon St crosses Siu Lek Yuen Rd WB
      junctionCutouts: [
        { x: -334, z: -275, half: 12.5, label: '插桅杆街 / 小瀝源路' }
      ],
      legSpecs: [
        { match: '沙田圍路', nextTurn: '↱ 燈位右轉 牛皮沙街 · Right → Ngau Pei Sha St', tip: '3線單程 (直/左 | 直/右 | 右轉 · 3.3m)：出沙田駕院靠左線，提早切入右轉線入牛皮沙街' },
        { match: '牛皮沙街', nextTurn: '↱ 擴闊3線後右轉 源順圍 (2+2雙向) · Right → Yuen Shun Circuit', tip: '接駁2線→擴闊3線 (直 | 直 | 右轉)：靠右線準備右轉入雙向2+2源順圍' },
        { match: '源順圍', nextTurn: '↱ 過巴士廠真實90°左彎後右轉 源康街 · Bus Depot Bend → Right → Yuen Hong St', tip: '雙向2+2 (左邊2條前行線 · 3.3m/線)：右邊雙白線對面為對頭車！收慢過九巴沙田車廠彎位後右轉源康街' },
        { match: '源康街', nextTurn: '↰ 燈位左轉 小瀝源路西行 (3線接駁) · Left → Siu Lek Yuen Rd W', tip: '雙向3+2 (3前行線 + 安全島 + 對行2線)：過安全島保持左邊3條前行線，燈位左轉入小瀝源路西行3線大道' },
        { match: '小瀝源路', nextTurn: '↰ 第一城4線路口 (雙左轉線) 入2線左轉支路 → 大涌橋路 · 2L Slip Rd → Tai Chung Kiu Rd', tip: '3線→4線單程 (左 | 左 | 直/右 | 右)：經沙田第一城，靠最左線駛入2線左轉支路' },
        { match: '小瀝源路左轉支路', nextTurn: '↰ 順暢匯入 大涌橋路南行（左邊巴士線收窄成3線 → 右線分出第4線）· Merge → Tai Chung Kiu Rd', tip: '2線左轉支路 (3.55m/線)：轉出大涌橋路後左邊巴士線先收窄成3線 (直/左 | 直 | 直/右)，再於右線分出第4線 (右轉)' },
        { match: '大涌橋路', nextTurn: '↰ 經麗豪酒店、河畔花園5線路口入1線左轉支路 → 沙田圍路 · 1L Slip Rd → Sha Tin Wai Rd', tip: '4→5→3→4→5線大道 (左 | 直 | 直 | 右 | 右)：沿城門河畔保持左線，入最左1線支路' },
        { match: '大涌橋路左轉支路', nextTurn: '↰ 匯入 沙田圍路東行 (3線接駁) · Merge → Sha Tin Wai Rd E (3L)', tip: '1線左轉支路 (4.2m闊彎道)：收慢車速留意左尾轆內輪差，平穩匯入沙田圍路3線' },
        { match: '沙田圍路', nextTurn: '↰ 過威院彎位 (2→3→4→5線 · 雙左轉線) 左轉 銀城街* · Left → Ngan Shing St', tip: '真實OSM線數 (3→4→3→2線大彎→3→4→5線 左|左|直|直|右)：威院燈位靠左轉入銀城街*' },
        { match: '銀城街', nextTurn: '↱ 擴闊3線靠最右線右轉 插桅杆街 (第一城站) · Rightmost Lane → Chap Wai Kon St', tip: '2→3線分隔 (直/左 | 直 | 右轉)：過威院後擴闊3線，只限最右線右轉入插桅杆街' },
        { match: '插桅杆街', nextTurn: '↱ 擴闊3+2 (雙右轉線) 過黃格右轉 小瀝源路東行 · Right 2 Lanes → Siu Lek Yuen Rd E', tip: '2+2→3+2雙向 (直/左 | 右 | 右 · 右邊2線可右轉)：經港鐵第一城站，選右2線右轉小瀝源路東行' },
        { match: '小瀝源路', nextTurn: '🏁 4線路口右轉 沙田圍路返學院 · Right → HKSM Gate', tip: '3線→4線單程 (左 | 直 | 直/右 | 右)：沿小瀝源路往廣源村方向，右轉沙田圍路返學院！' }
      ],
      quickJumps: [
        { label: '1. 出學院 沙田圍路(3L)', legIdx: 0 },
        { label: '2. 源順圍 巴士廠(2+2雙)', legIdx: 2 },
        { label: '3. 小瀝源 2線支路(3→4L)', legIdx: 4 },
        { label: '4. 大涌橋 麗豪酒店(4→5L)', legIdx: 6 },
        { label: '5. 沙田圍 威院銀城(2→5L)', legIdx: 8 },
        { label: '6. 插桅杆 小瀝源東(3→4L)', legIdx: 10 }
      ],
      landmarks: [
        { x: 52, z: 38, w: 42, d: 58, h: 11.0, color: 0xf1f5f9, accent: 0x1e3a8a, title: '香港駕駛學院 沙田安全駕駛中心', sub: 'HKSM SHA TIN · 138 SHA TIN WAI RD', mapLabel: 'HKSM' },
        { x: 68, z: -65, w: 34, d: 26, h: 7.0, color: 0xe2e8f0, accent: 0x0f766e, title: '往廣源村 →', sub: 'TO KWONG YUEN ESTATE', mapLabel: '往廣源村→' },
        { x: -245, z: 65, w: 44, d: 52, h: 10.0, color: 0xfef3c7, accent: 0xdc2626, title: '九巴沙田車廠 MOTOR BUS DEPOT', sub: '源順圍 1 YUEN SHUN CIRCUIT', mapLabel: '巴士廠' },
        { x: -640, z: -315, w: 110, d: 95, h: 32, color: 0xf1f5f9, accent: 0x0ea5e9, title: '沙田第一城 CITY ONE SHATIN', sub: '小瀝源路 / 插桅杆街', mapLabel: '第一城' },
        { x: -715, z: 0, w: 52, d: 38, h: 9.0, color: 0xe0f2fe, accent: 0x991b1b, title: '港鐵第一城站 CITY ONE STATION', sub: '插桅杆街 CHAP WAI KON ST', mapLabel: '第一城站' },
        { x: -1315, z: 125, w: 60, d: 80, h: 34, color: 0xf8fafc, accent: 0xd97706, title: '麗豪酒店 REGAL RIVERSIDE HOTEL', sub: '大涌橋路 34–36 TAI CHUNG KIU RD', mapLabel: '麗豪酒店' },
        { x: -1495, z: 270, w: 56, d: 68, h: 28, color: 0xe2e8f0, accent: 0x0284c7, title: '河畔花園 GARDEN RIVERA', sub: '大涌橋路 20–30 TAI CHUNG KIU RD', mapLabel: '河畔花園' },
        { x: -855, z: 385, w: 115, d: 90, h: 26, color: 0xf8fafc, accent: 0x1d4ed8, title: '威爾斯親王醫院 PRINCE OF WALES HOSPITAL', sub: '沙田圍路 / 銀城街', mapLabel: '威爾斯醫院' }
      ],
      busLayBys: []
    },
    suntinwai: {
      id: 'suntinwai',
      badge: '新田圍線',
      tag: '新田圍線 · SUN TIN WAI (7.5km · HK CSDI 1:1000 REAL SURVEY)',
      panelTitle: '新田圍線 Checkpoints',
      bounds: { minX: -2680, maxX: 160, minZ: -420, maxZ: 1410 },
      riverPts: [
        [-1000, -817],
        [-1309, -472],
        [-1618, -127],
        [-1927, 218],
        [-2235, 564],
        [-2544, 909]
      ],
      riverWidth: 92,
      // Exact OSM surveyed center & radius of Sun Tin Wai Roundabout (沙田頭路×盛田街): Ø 20.7m, 2 lanes × 3.55m, island r=6.15m
      roundabout: { x: -2450.0, z: 1204.4, r: 6.15, ringR: 10.35, laneW: 3.55, label: '新田圍迴旋處' },
      junctionCutouts: [
        { x: -1620, z: 262, half: 14.0, label: '大涌橋路 / 沙田圍路' }
      ],
      legSpecs: [
        { match: '沙田圍路', nextTurn: '↰ 經沙角邨5線路口 (雙左轉線) 入2線支路 → 大涌橋路 · 2L Slip Rd → Tai Chung Kiu Rd', tip: '真實OSM線數 (3→4→3→2→3→4→5線 左|左|直|直|直/右)：經威院及沙角邨靠左線入2線支路' },
        { match: '沙田圍路左轉支路', nextTurn: '↰ 匯入 大涌橋路南行 (3線接駁) · Merge → Tai Chung Kiu Rd S (3L)', tip: '2線左轉支路 (左 | 左 · 3.55m/線)：順暢匯入大涌橋路南行3線大道' },
        { match: '大涌橋路', nextTurn: '▲ 經乙明邨5線路口直去接駁 車公廟路 · Continue → Che Kung Miu Rd', tip: '3→5線大道 (左 | 直 | 直 | 直/右 | 右)：保持左2直行線接駁車公廟路' },
        { match: '車公廟路', nextTurn: '↰ 4線路口左轉 沙田頭路 (2線接駁) · Left → Sha Tin Tau Rd (2L)', tip: '3→4線大道 (左 | 直/左 | 直 | 直)：靠最左線左轉入沙田頭路南行2線彎道' },
        { match: '沙田頭路', nextTurn: '⟳ 沿2線彎路收慢進入 新田圍迴旋處 (真實Ø20.7m) · Enter Roundabout', tip: '2線單程彎道 (直/左 | 直/右 · 3.3m)：收慢車速讓右車，準備駛入真實20.7m直徑迴旋處' },
        { match: '新田圍迴旋處', nextTurn: '↱ 順時針繞行後打左燈駛出 沙田頭路北行 (3線接駁) · Exit → Sha Tin Tau Rd N', tip: '真實OSM 2線迴旋處 (中線半徑10.35m · 島6.75m)：車身長，留意左右鏡及黃線！' },
        { match: '沙田頭路', nextTurn: '↱ 4線路口 (雙右轉線) 右轉 車公廟路東行 · Right → Che Kung Miu Rd E', tip: '3→4線單程 (左 | 左 | 右 | 右 · OSM真實線數)：選定右轉線右轉車公廟路東行' },
        { match: '車公廟路', nextTurn: '▲ 5線路口沿直行線接駁 大涌橋路北行 · Continue → Tai Chung Kiu Rd N', tip: '3→4→5線大道 (左 | 左 | 直 | 直 | 直/右)：靠中線直行接駁大涌橋路北行' },
        { match: '大涌橋路', nextTurn: '↱ 經5→4線路口 (雙右轉線) 右轉 沙田圍路東行 · Right → Sha Tin Wai Rd E', tip: '3→4→5→4線 (直 | 直 | 右 | 右 · OSM雙右轉線)：切入右轉線右轉沙田圍路東行' },
        { match: '沙田圍路', nextTurn: '↰ 過威院彎位 (2→3→4→5線 · 雙左轉線) 左轉 銀城街* · Left → Ngan Shing St', tip: '真實OSM線數 (3→4→3→2線大彎→3→4→5線 左|左|直|直|右)：威院燈位左轉入銀城街*' },
        { match: '銀城街', nextTurn: '↱ 擴闊3線靠最右線右轉 插桅杆街 (第一城站) · Rightmost Lane → Chap Wai Kon St', tip: '2→3線分隔 (直/左 | 直 | 右轉)：過威院後擴闊3線，只限最右線右轉入插桅杆街' },
        { match: '插桅杆街', nextTurn: '↱ 擴闊3+2 (雙右轉線) 右轉 小瀝源路東行 · Right 2 Lanes → Siu Lek Yuen Rd E', tip: '2+2→3+2雙向 (直/左 | 右 | 右 · 右邊2線可右轉)：經第一城站及第一城，選右2線右轉小瀝源路東行' },
        { match: '小瀝源路', nextTurn: '🏁 4線路口右轉 沙田圍路返學院 · Right → HKSM Gate', tip: '3線→4線單程 (左 | 直 | 直/右 | 右)：沿小瀝源路往廣源村方向，右轉返沙田駕院！' }
      ],
      quickJumps: [
        { label: '1. 出學院 沙田圍路(3→5L)', legIdx: 0 },
        { label: '2. 大涌橋 乙明邨(3→5L)', legIdx: 2 },
        { label: '3. 沙田頭 迴旋處(Ø20.7m)', legIdx: 4 },
        { label: '4. 沙田頭北 車公廟(3→5L)', legIdx: 6 },
        { label: '5. 大涌橋北 沙田圍(4→5L)', legIdx: 8 },
        { label: '6. 威院銀城 小瀝源(2→4L)', legIdx: 10 }
      ],
      landmarks: [
        { x: 52, z: 38, w: 42, d: 58, h: 11.0, color: 0xf1f5f9, accent: 0x1e3a8a, title: '香港駕駛學院 沙田安全駕駛中心', sub: 'HKSM SHA TIN · 138 SHA TIN WAI RD', mapLabel: 'HKSM' },
        { x: 68, z: -65, w: 34, d: 26, h: 7.0, color: 0xe2e8f0, accent: 0x0f766e, title: '往廣源村 →', sub: 'TO KWONG YUEN ESTATE', mapLabel: '往廣源村→' },
        { x: -640, z: -315, w: 110, d: 95, h: 32, color: 0xf1f5f9, accent: 0x0ea5e9, title: '沙田第一城 CITY ONE SHATIN', sub: '插桅杆街 / 小瀝源路', mapLabel: '第一城' },
        { x: -715, z: 0, w: 52, d: 38, h: 9.0, color: 0xe0f2fe, accent: 0x991b1b, title: '港鐵第一城站 CITY ONE STATION', sub: '插桅杆街 CHAP WAI KON ST', mapLabel: '第一城站' },
        { x: -855, z: 385, w: 115, d: 90, h: 26, color: 0xf8fafc, accent: 0x1d4ed8, title: '威爾斯親王醫院 PRINCE OF WALES HOSPITAL', sub: '沙田圍路 / 銀城街', mapLabel: '威爾斯醫院' },
        { x: -1580, z: 625, w: 105, d: 88, h: 26, color: 0xe2e8f0, accent: 0x0284c7, title: '沙角邨 SHA KOK ESTATE', sub: '沙田圍路 / 大涌橋路', mapLabel: '沙角邨' },
        { x: -1995, z: 985, w: 95, d: 100, h: 26, color: 0xfef3c7, accent: 0x059669, title: '乙明邨 JAT MIN CHUEN', sub: '大涌橋路 TAI CHUNG KIU RD', mapLabel: '乙明邨' },
        { x: -2345, z: 1270, w: 72, d: 88, h: 24, color: 0xe2e8f0, accent: 0x0d9488, title: '新田圍邨 SUN TIN WAI ESTATE', sub: '沙田頭路 29 SHA TIN TAU RD', mapLabel: '新田圍邨' }
      ],
      busLayBys: []
    }
  };

  BUS_EXAM_ROUTES.laiho_1lane = Object.assign({}, BUS_EXAM_ROUTES.laiho, {
    id: 'laiho_1lane',
    osmRouteId: 'laiho',
    simplifiedPractice: true,
    badge: '麗豪線 2線專練',
    tag: '麗豪線 · 2-LANE TURNING PRACTICE (REAL SHA TIN CORNERS & RADII)',
    panelTitle: '麗豪線 轉彎專練 Jump (38m前)',
    quickJumps: [
      { label: '1. 駕院起點 沙田圍路', legIdx: 0 },
      { label: '2. 沙田圍→牛皮沙 右彎', legIdx: 1 },
      { label: '3. 源順圍 巴士廠真實彎', legIdx: 2 },
      { label: '4. 小瀝源 左轉支路彎', legIdx: 5 },
      { label: '5. 大涌橋 左轉支路彎', legIdx: 7 },
      { label: '6. 威院→銀城→插桅杆', legIdx: 9 }
    ]
  });

  BUS_EXAM_ROUTES.suntinwai_1lane = Object.assign({}, BUS_EXAM_ROUTES.suntinwai, {
    id: 'suntinwai_1lane',
    osmRouteId: 'suntinwai',
    simplifiedPractice: true,
    badge: '新田圍線 2線專練',
    tag: '新田圍線 · 2-LANE TURNING PRACTICE (BUS-OPTIMIZED CORNERS & Ø26.0m ROUNDABOUT)',
    panelTitle: '新田圍線 轉彎專練 Jump (38m前)',
    roundabout: { x: -2450.0, z: 1204.4, r: 7.60, ringR: 13.00, laneW: 4.20, label: '新田圍迴旋處 (2線)' },
    quickJumps: [
      { label: '1. 駕院起點 沙田圍路', legIdx: 0 },
      { label: '2. 沙角邨 左轉支路彎', legIdx: 1 },
      { label: '3. 車公廟→沙田頭 左彎', legIdx: 4 },
      { label: '4. 新田圍 Ø26.0m迴旋處', legIdx: 5 },
      { label: '5. 沙田頭→車公廟 右彎', legIdx: 7 },
      { label: '6. 大涌橋→沙田圍 右彎', legIdx: 9 }
    ]
  });

  const cachedLaneArrowMats = {};
  function getLaneArrowMaterial(kind) {
    if (cachedLaneArrowMats[kind]) return cachedLaneArrowMats[kind];
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    const drawStraight = (cx) => {
      ctx.fillRect(cx - 18, 128, 36, 336);
      ctx.beginPath();
      ctx.moveTo(cx, 28);
      ctx.lineTo(cx - 56, 152);
      ctx.lineTo(cx + 56, 152);
      ctx.closePath();
      ctx.fill();
    };
    const drawTurn = (cx, dir) => {
      // dir: -1 = left, +1 = right
      ctx.fillRect(cx - 18, 224, 36, 240);
      ctx.beginPath();
      ctx.lineWidth = 34;
      ctx.moveTo(cx, 240);
      ctx.quadraticCurveTo(cx, 158, cx + dir * 56, 158);
      ctx.stroke();
      const tipX = cx + dir * 102;
      ctx.beginPath();
      ctx.moveTo(tipX, 158);
      ctx.lineTo(tipX - dir * 58, 108);
      ctx.lineTo(tipX - dir * 58, 208);
      ctx.closePath();
      ctx.fill();
    };

    if (kind === 'S') {
      drawStraight(128);
    } else if (kind === 'L') {
      drawTurn(156, -1);
    } else if (kind === 'R') {
      drawTurn(100, 1);
    } else if (kind === 'SL') {
      drawStraight(156);
      drawTurn(156, -1);
    } else if (kind === 'SR') {
      drawStraight(100);
      drawTurn(100, 1);
    } else if (kind === 'LR') {
      drawTurn(128, -1);
      drawTurn(128, 1);
    } else if (kind === 'SLR') {
      drawStraight(128);
      drawTurn(128, -1);
      drawTurn(128, 1);
    } else {
      drawStraight(128);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    cachedLaneArrowMats[kind] = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    return cachedLaneArrowMats[kind];
  }

  function parseOsmTurnLanes(tlStr) {
    if (!tlStr || typeof tlStr !== 'string') return null;
    return tlStr.split('|').map((laneTok) => {
      const parts = laneTok.split(';').map((s) => s.trim().toLowerCase());
      const hasL = parts.some((p) => p === 'left' || p === 'slight_left' || p === 'sharp_left');
      const hasR = parts.some((p) => p === 'right' || p === 'slight_right' || p === 'sharp_right');
      const hasS = parts.some((p) => p === 'through' || p === 'none' || p === '');
      if (hasL && hasS && hasR) return 'SLR';
      if (hasL && hasR) return 'LR';
      if (hasL && hasS) return 'SL';
      if (hasR && hasS) return 'SR';
      if (hasL) return 'L';
      if (hasR) return 'R';
      return 'S';
    });
  }

  function buildBusExamRouteScenario(sc) {
    const cfg = BUS_EXAM_ROUTES[sc.examRouteId] || BUS_EXAM_ROUTES.laiho;
    const isSimplified = !!cfg.simplifiedPractice;
    const csdiData = (!isSimplified && typeof window !== 'undefined' && window.SHATIN_CSDI_DATA) ? window.SHATIN_CSDI_DATA : null;
    const useCsdi = !!csdiData;
    const useOpen3DhkWorld = !isSimplified && typeof window !== 'undefined' && window.Open3DhkV22Loader && window.Open3DhkV22Loader.hasBundledWorld();
    const osmWays = (window.SHATIN_OSM_ROUTES && window.SHATIN_OSM_ROUTES[cfg.osmRouteId || cfg.id]) || [];
    const curbH = useCsdi ? 0.15 : 0.20;

    const hkAsphaltTex = getHkAsphaltTexture();
    const asphaltMat = new THREE.MeshLambertMaterial({ map: hkAsphaltTex, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xeef2f6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf0bc18, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });

    const cutouts = cfg.junctionCutouts || [];
    const rbCfg = cfg.roundabout || null;
    const rbOuterR = rbCfg ? ((rbCfg.ringR || 10.35) + (rbCfg.laneW || 3.55)) : 0;
    const isInsideRoundabout = (x, z, extraPad) => {
      if (!rbCfg) return false;
      const rad = rbOuterR + (extraPad || 0);
      const dx = x - rbCfg.x;
      const dz = z - rbCfg.z;
      return (dx * dx + dz * dz) < (rad * rad);
    };
    const isInsideCutout = (x, z, extraPad) => {
      const pad = extraPad || 0;
      for (let i = 0; i < cutouts.length; i++) {
        const jc = cutouts[i];
        if (Math.max(Math.abs(x - jc.x), Math.abs(z - jc.z)) < jc.half + pad) return true;
      }
      return false;
    };
    const splitOutsideCutouts = (pts, extraPad, extraExcludeFn) => {
      const chunks = [];
      let cur = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const excluded = p.isOpenRightCorner || p.openRight || isInsideCutout(p.x, p.z, extraPad) || (extraExcludeFn && extraExcludeFn(p));
        if (excluded) {
          if (cur.length >= 2) chunks.push(cur);
          cur = [];
        } else {
          cur.push(p);
        }
      }
      if (cur.length >= 2) chunks.push(cur);
      return chunks;
    };

    // 1. Parse real ordered OSM ways into arc-length metadata table + leg assignments
    const legSpecs = cfg.legSpecs || [];
    const matchesSpec = (nm, matchStr) => {
      if (!nm || !matchStr) return false;
      if (matchStr === '小瀝源路' || matchStr === '大涌橋路' || matchStr === '沙田圍路') {
        return nm.includes(matchStr) && !nm.includes('支路');
      }
      return nm.includes(matchStr);
    };
    const getLaneWidthForWay = (way) => {
      if (isSimplified) {
        if (way.j === 'roundabout') return 4.20;
        return 3.85;
      }
      const fl = way.fl || 2;
      const ol = way.ol || 0;
      const tot = fl + ol;
      if (way.hw === 'primary_link' && fl === 1) return 4.20;
      if (way.j === 'roundabout' || (way.hw === 'primary_link' && fl === 2)) return 3.55;
      if (ol > 0 && tot >= 4) return 3.20;
      if (tot >= 4) return 3.15;
      return 3.30;
    };

    const wayLegIdx = [];
    let curSpec = 0;
    for (let wi = 0; wi < osmWays.length; wi++) {
      const nm = osmWays[wi].nm || '';
      if (curSpec === legSpecs.length - 1 && matchesSpec(nm, legSpecs[0].match)) {
        // Final return connector onto Sha Tin Wai Rd belongs to Leg 0
        wayLegIdx.push(0);
        continue;
      }
      if (curSpec + 1 < legSpecs.length && !matchesSpec(nm, legSpecs[curSpec].match) && matchesSpec(nm, legSpecs[curSpec + 1].match)) {
        curSpec++;
      }
      wayLegIdx.push(curSpec);
    }

    // Flatten raw OSM GPS polyline & record exact arc-length span for every OSM way
    const rawOsmPts = [];
    const waySpans = [];
    let rawCumDist = 0;
    for (let wi = 0; wi < osmWays.length; wi++) {
      const way = osmWays[wi];
      const fl = isSimplified ? 2 : (way.fl || 2);
      const ol = isSimplified ? 0 : (way.ol || 0);
      const tot = fl + ol;
      const laneW = getLaneWidthForWay(way);
      const halfW = (tot * laneW) / 2;
      const legIdx = wayLegIdx[wi] || 0;
      const spanStart = rawCumDist;

      for (let pi = 0; pi < way.pts.length; pi++) {
        let px = way.pts[pi][0];
        let pz = way.pts[pi][1];
        // Smooth OSM's 21m median-gap lateral jog on Ngau Pei Sha St (w:1472847043..1472847041) into a clean straight line
        if (way.w === 1472847043 && pi === 1) { px = -317.8; pz = 258.2; }
        if (way.w === 1472847044 && pi === 0) { px = -317.8; pz = 258.2; }
        if (way.w === 1472847044 && pi === 1) { px = -329.0; pz = 242.7; }
        if (way.w === 1472847041 && pi === 0) { px = -329.0; pz = 242.7; }
        if (way.w === 1472847041 && pi === 1) { px = -336.4; pz = 232.5; }
        if (way.w === 727336373 && pi === 0) { px = -336.4; pz = 232.5; }

        if (rawOsmPts.length > 0) {
          const prev = rawOsmPts[rawOsmPts.length - 1];
          const d = Math.hypot(px - prev.x, pz - prev.z);
          if (d < 0.25) continue;
          rawCumDist += d;
        }
        rawOsmPts.push({
          x: px,
          z: pz,
          rawDist: rawCumDist,
          wayIdx: wi,
          legIdx,
          halfW,
          hw: way.hw,
          j: way.j
        });
      }
      waySpans.push({
        wayIdx: wi,
        legIdx,
        startDist: spanStart,
        endDist: rawCumDist,
        w: way.w,
        nm: way.nm,
        hw: way.hw,
        ow: way.ow,
        fl,
        ol,
        nLanes: tot,
        tl: way.tl,
        j: way.j,
        laneW,
        halfW
      });
    }
    // Remove duplicate closing point if loop already closed
    if (rawOsmPts.length > 2 && Math.hypot(rawOsmPts[0].x - rawOsmPts[rawOsmPts.length - 1].x, rawOsmPts[0].z - rawOsmPts[rawOsmPts.length - 1].z) < 0.8) {
      rawOsmPts.pop();
    }
    const rawTotalDist = rawCumDist || 1;

    const lookupWayAtDist = (d) => {
      const wd = ((d % rawTotalDist) + rawTotalDist) % rawTotalDist;
      for (let i = 0; i < waySpans.length; i++) {
        if (wd <= waySpans[i].endDist + 0.01) return waySpans[i];
      }
      return waySpans[waySpans.length - 1];
    };

    // 2. Simplify purely collinear junction-connector vertices using exact Douglas-Peucker
    // Full routes use 0.85m; simplified 2-lane bus practice uses 1.85m + stub pruning so short OSM connectors never crush corner radii!
    const nRaw = rawOsmPts.length;
    const keepMask = new Uint8Array(nRaw);
    keepMask[0] = 1;
    keepMask[nRaw - 1] = 1;
    for (let i = 0; i < nRaw; i++) {
      if (rawOsmPts[i].j === 'roundabout') keepMask[i] = 1;
    }
    const ptSegDist = (p, a, b) => {
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-6) return Math.hypot(p.x - a.x, p.z - a.z);
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
      return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
    };
    const dpTol = isSimplified ? 1.85 : 0.85;
    const dpStack = [[0, nRaw - 1]];
    while (dpStack.length > 0) {
      const [sIdx, eIdx] = dpStack.pop();
      if (eIdx <= sIdx + 1) continue;
      let maxD = 0;
      let maxI = -1;
      for (let i = sIdx + 1; i < eIdx; i++) {
        const d = ptSegDist(rawOsmPts[i], rawOsmPts[sIdx], rawOsmPts[eIdx]);
        if (d > maxD) { maxD = d; maxI = i; }
      }
      if (maxD > dpTol && maxI > 0) {
        keepMask[maxI] = 1;
        dpStack.push([sIdx, maxI], [maxI, eIdx]);
      }
    }
    let geoVerts = [];
    for (let i = 0; i < nRaw; i++) {
      if (!keepMask[i]) continue;
      const p0 = rawOsmPts[(i - 1 + nRaw) % nRaw];
      const p1 = rawOsmPts[i];
      const p2 = rawOsmPts[(i + 1) % nRaw];
      geoVerts.push({
        x: p1.x,
        z: p1.z,
        rawDist: p1.rawDist,
        maxHalfW: Math.max(p0.halfW, p1.halfW, p2.halfW),
        isLocal: (p1.hw === 'tertiary' || p1.hw === 'unclassified' || p1.hw === 'residential'),
        isRoundabout: (p1.j === 'roundabout' || p0.j === 'roundabout'),
        onRoundabout: (p1.j === 'roundabout')
      });
    }

    if (isSimplified) {
      // 2a. Replace polygonized roundabout run with evenly spaced points on the exact bus-optimized circle
      if (cfg.roundabout) {
        const rb = cfg.roundabout;
        const targetR = rb.ringR || 10.50;
        let rbStart = -1;
        let rbEnd = -1;
        for (let i = 0; i < geoVerts.length; i++) {
          if (geoVerts[i].onRoundabout) {
            if (rbStart < 0) rbStart = i;
            rbEnd = i;
          }
        }
        if (rbStart > 0 && rbEnd > rbStart) {
          const firstRb = geoVerts[rbStart];
          const lastRb = geoVerts[rbEnd];
          const aStart = Math.atan2(firstRb.z - rb.z, firstRb.x - rb.x);
          const aEnd = Math.atan2(lastRb.z - rb.z, lastRb.x - rb.x);
          let da = aEnd - aStart;
          // Sun Tin Wai roundabout is clockwise in XZ (+angle)
          while (da < 0) da += Math.PI * 2;
          if (da < 0.5) da += Math.PI * 2;
          const nSteps = 12;
          const rbArcVerts = [];
          for (let k = 0; k <= nSteps; k++) {
            const f = k / nSteps;
            const ang = aStart + da * f;
            rbArcVerts.push({
              x: rb.x + Math.cos(ang) * targetR,
              z: rb.z + Math.sin(ang) * targetR,
              rawDist: firstRb.rawDist + (lastRb.rawDist - firstRb.rawDist) * f,
              maxHalfW: firstRb.maxHalfW,
              isLocal: firstRb.isLocal,
              isRoundabout: true,
              onRoundabout: true
            });
          }
          // Trim any close approach/exit kink within 18m of the roundabout ring
          let preEnd = rbStart;
          while (preEnd > 1 && Math.hypot(geoVerts[preEnd - 1].x - rbArcVerts[0].x, geoVerts[preEnd - 1].z - rbArcVerts[0].z) < 18) {
            preEnd--;
          }
          let postStart = rbEnd + 1;
          const lastArcPt = rbArcVerts[rbArcVerts.length - 1];
          while (postStart < geoVerts.length - 1 && Math.hypot(geoVerts[postStart].x - lastArcPt.x, geoVerts[postStart].z - lastArcPt.z) < 18) {
            postStart++;
          }
          geoVerts = geoVerts.slice(0, preEnd).concat(rbArcVerts, geoVerts.slice(postStart));
        }
      }
      // 2b. Merge adjacent short same-direction curve chords (<18m, e.g. slip roads & Yuen Shun elbow) into one clean corner apex
      for (let pass = 0; pass < 3; pass++) {
        let mergedAny = false;
        const nextVerts = [];
        const m = geoVerts.length;
        for (let i = 0; i < m; i++) {
          const curr = geoVerts[i];
          const nxt = geoVerts[(i + 1) % m];
          if (i > 0 && i < m - 2 && !curr.onRoundabout && !curr.isRoundabout && !nxt.onRoundabout && !nxt.isRoundabout) {
            const chord = Math.hypot(nxt.x - curr.x, nxt.z - curr.z);
            if (chord < 18.0) {
              const pPrev = geoVerts[i - 1];
              const pNext2 = geoVerts[i + 2];
              const d1x = curr.x - pPrev.x, d1z = curr.z - pPrev.z;
              const d2x = pNext2.x - nxt.x, d2z = pNext2.z - nxt.z;
              const l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
              const c1 = d1x * (nxt.z - curr.z) - d1z * (nxt.x - curr.x);
              const c2 = (nxt.x - curr.x) * d2z - (nxt.z - curr.z) * d2x;
              const denom = d1x * d2z - d1z * d2x;
              if (c1 * c2 > 0 && Math.abs(denom) > l1 * l2 * 0.25) {
                const t = ((nxt.x - curr.x) * d2z - (nxt.z - curr.z) * d2x) / denom;
                const ix = curr.x + d1x * t;
                const iz = curr.z + d1z * t;
                if (t > -0.2 && Math.hypot(ix - curr.x, iz - curr.z) < 28 && Math.hypot(ix - nxt.x, iz - nxt.z) < 28) {
                  nextVerts.push({
                    x: ix,
                    z: iz,
                    rawDist: (curr.rawDist + nxt.rawDist) * 0.5,
                    maxHalfW: Math.max(curr.maxHalfW, nxt.maxHalfW),
                    isLocal: curr.isLocal || nxt.isLocal,
                    isRoundabout: false,
                    onRoundabout: false
                  });
                  i++;
                  mergedAny = true;
                  continue;
                }
              }
            }
          }
          nextVerts.push(curr);
        }
        geoVerts = nextVerts;
        if (!mergedAny) break;
      }
      // 2c. Prune minor stub vertices (<26° bend within 24m of a sharp corner) so every real turn gets full bus fillet space
      for (let pass = 0; pass < 2; pass++) {
        const m = geoVerts.length;
        if (m < 6) break;
        const vDefl = new Float64Array(m);
        const eLen = new Float64Array(m);
        for (let i = 0; i < m; i++) {
          const prev = geoVerts[(i - 1 + m) % m];
          const curr = geoVerts[i];
          const next = geoVerts[(i + 1) % m];
          const l1 = Math.hypot(prev.x - curr.x, prev.z - curr.z) || 1;
          const l2 = Math.hypot(next.x - curr.x, next.z - curr.z) || 1;
          eLen[i] = l2;
          const dot = Math.max(-0.9999, Math.min(0.9999,
            ((prev.x - curr.x) * (next.x - curr.x) + (prev.z - curr.z) * (next.z - curr.z)) / (l1 * l2)));
          vDefl[i] = Math.PI - Math.acos(dot);
        }
        const pruned = [];
        for (let i = 0; i < m; i++) {
          const prevIdx = (i - 1 + m) % m;
          const nextIdx = (i + 1) % m;
          const isStub = i > 0 && !geoVerts[i].onRoundabout && !geoVerts[i].isRoundabout && vDefl[i] < 0.45 && (
            (eLen[prevIdx] < 24 && vDefl[prevIdx] > 0.62) ||
            (eLen[i] < 24 && vDefl[nextIdx] > 0.62)
          );
          if (!isStub) pruned.push(geoVerts[i]);
        }
        if (pruned.length === geoVerts.length) break;
        geoVerts = pruned;
      }
    }

    // 3. Build C1-smooth true circular-arc polyline across every real Sha Tin junction & curve
    const computeCornerGeom = (pPrev, pCurr, pNext) => {
      const v1x = pPrev.x - pCurr.x;
      const v1z = pPrev.z - pCurr.z;
      const v2x = pNext.x - pCurr.x;
      const v2z = pNext.z - pCurr.z;
      const l1 = Math.hypot(v1x, v1z) || 1;
      const l2 = Math.hypot(v2x, v2z) || 1;
      const u1x = v1x / l1;
      const u1z = v1z / l1;
      const u2x = v2x / l2;
      const u2z = v2z / l2;
      const dot = Math.max(-0.9999, Math.min(0.9999, u1x * u2x + u1z * u2z));
      const ang = Math.acos(dot);
      const defl = Math.PI - ang;
      const bx = u1x + u2x;
      const bz = u1z + u2z;
      const bl = Math.hypot(bx, bz);
      if (bl < 0.015 || defl < 0.12) {
        return { isStraight: true, t1: { x: pCurr.x, z: pCurr.z }, t2: { x: pCurr.x, z: pCurr.z }, effR: Infinity, tanLen: 0, defl };
      }
      const halfAng = ang / 2;
      const tanHalf = Math.max(Math.tan(halfAng), 0.12);
      let reqR;
      if (pCurr.isRoundabout) {
        reqR = (isSimplified && cfg.roundabout && cfg.roundabout.ringR) ? cfg.roundabout.ringR : 10.35;
      } else if (defl > 0.65) {
        // Full map: 6.2m local / 7.8m arterial; Simplified Bus Practice: 12m-bus-verified kerb radius (11.0m local / 12.5m arterial)
        reqR = pCurr.maxHalfW + (isSimplified ? (pCurr.isLocal ? 11.0 : 12.5) : (pCurr.isLocal ? 6.2 : 7.8));
      } else {
        // Gentle road bend or slip road curve
        reqR = pCurr.maxHalfW + (isSimplified ? 15.0 : 12.0);
      }
      return { isStraight: false, pCurr, l1, l2, u1x, u1z, u2x, u2z, bx, bz, bl, halfAng, tanHalf, reqR, defl };
    };

    const finalizeCornerArc = (g, tanLen) => {
      if (g.isStraight || tanLen <= 0.05) {
        return { isStraight: true, t1: { x: g.t1 ? g.t1.x : g.pCurr.x, z: g.t1 ? g.t1.z : g.pCurr.z }, t2: { x: g.t2 ? g.t2.x : g.pCurr.x, z: g.t2 ? g.t2.z : g.pCurr.z }, effR: Infinity, tanLen: 0, defl: g.defl };
      }
      const effR = tanLen * g.tanHalf;
      const distO = effR / Math.max(Math.sin(g.halfAng), 0.08);
      const ox = g.pCurr.x + (g.bx / g.bl) * distO;
      const oz = g.pCurr.z + (g.bz / g.bl) * distO;
      const t1 = { x: g.pCurr.x + g.u1x * tanLen, z: g.pCurr.z + g.u1z * tanLen };
      const t2 = { x: g.pCurr.x + g.u2x * tanLen, z: g.pCurr.z + g.u2z * tanLen };
      const a1 = Math.atan2(t1.z - oz, t1.x - ox);
      const a2 = Math.atan2(t2.z - oz, t2.x - ox);
      let da = a2 - a1;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      return { isStraight: false, t1, t2, ox, oz, effR, a1, da, tanLen, defl: g.defl };
    };

    const nG = geoVerts.length;
    const rawGeom = [];
    const wantTan = new Float64Array(nG);
    for (let i = 0; i < nG; i++) {
      const g = computeCornerGeom(geoVerts[(i - 1 + nG) % nG], geoVerts[i], geoVerts[(i + 1) % nG]);
      rawGeom.push(g);
      if (!g.isStraight) {
        wantTan[i] = isSimplified
          ? (g.reqR / g.tanHalf)
          : Math.min(g.reqR / g.tanHalf, g.l1 * 0.45, g.l2 * 0.45);
      }
    }
    if (isSimplified) {
      // Allocate shared edge budget proportionally so corners next to straight legs get their FULL unconstrained radius
      for (let i = 0; i < nG; i++) {
        const next = (i + 1) % nG;
        const edgeL = Math.hypot(geoVerts[next].x - geoVerts[i].x, geoVerts[next].z - geoVerts[i].z);
        const sumT = wantTan[i] + wantTan[next];
        if (sumT > edgeL * 0.94 && sumT > 1e-4) {
          const scT = (edgeL * 0.94) / sumT;
          wantTan[i] *= scT;
          wantTan[next] *= scT;
        }
      }
    }
    const gArcs = [];
    for (let i = 0; i < nG; i++) {
      gArcs.push(finalizeCornerArc(rawGeom[i], wantTan[i]));
    }

    const samples = [];
    const pushMappedSample = (px, pz, rawD, isSharpCorner) => {
      if (samples.length > 0 && Math.hypot(px - samples[samples.length - 1].x, pz - samples[samples.length - 1].z) < 0.35) {
        return;
      }
      const sp = lookupWayAtDist(rawD);
      samples.push({
        x: px,
        z: pz,
        rawDist: rawD,
        isCorner: !!isSharpCorner,
        wayIdx: sp.wayIdx,
        legIdx: sp.legIdx,
        nm: sp.nm,
        hw: sp.hw,
        j: sp.j,
        tl: sp.tl,
        fwdLanes: sp.fl,
        oppLanes: sp.ol,
        nLanes: sp.nLanes,
        laneW: sp.laneW,
        targetHalfW: sp.halfW,
        halfW: sp.halfW,
        isTaper: false,
        isJunctionMouth: false,
        narrowRightMedian: false
      });
    };

    for (let i = 0; i < nG; i++) {
      const curr = geoVerts[i];
      const next = geoVerts[(i + 1) % nG];
      const arc = gArcs[i];
      const nextArc = gArcs[(i + 1) % nG];
      const edgeRawStart = curr.rawDist;
      const edgeRawEnd = i === nG - 1 ? rawTotalDist : next.rawDist;
      const edgeRawSpan = Math.max(0.1, edgeRawEnd - edgeRawStart);
      const edgeChord = Math.hypot(next.x - curr.x, next.z - curr.z) || 1;

      if (!arc.isStraight) {
        const isSharpCorner = arc.defl > 0.65 && !curr.isRoundabout;
        const arcLen = Math.abs(arc.da) * arc.effR;
        const steps = Math.max(5, Math.min(24, Math.round(arcLen / 2.2)));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const a = arc.a1 + arc.da * t;
          const px = arc.ox + Math.cos(a) * arc.effR;
          const pz = arc.oz + Math.sin(a) * arc.effR;
          const dRaw = curr.rawDist + (t - 0.5) * 2 * (arc.tanLen || 0);
          pushMappedSample(px, pz, dRaw, isSharpCorner);
        }
      } else {
        pushMappedSample(curr.x, curr.z, curr.rawDist, false);
      }

      const t2 = arc.t2;
      const nextT1 = nextArc.t1;
      const straightLen = Math.hypot(nextT1.x - t2.x, nextT1.z - t2.z);
      const straightSteps = Math.max(1, Math.round(straightLen / 4.5));
      const fStart = Math.min(0.49, (arc.tanLen || 0) / edgeChord);
      const fEnd = Math.max(fStart, 1 - Math.min(0.49, (nextArc.tanLen || 0) / edgeChord));
      for (let k = 1; k < straightSteps; k++) {
        const f = k / straightSteps;
        const px = t2.x + (nextT1.x - t2.x) * f;
        const pz = t2.z + (nextT1.z - t2.z) * f;
        const dRaw = edgeRawStart + (fStart + (fEnd - fStart) * f) * edgeRawSpan;
        pushMappedSample(px, pz, dRaw, false);
      }
    }
    // Close loop seamlessly
    samples.push(Object.assign({}, samples[0]));

    // 4. Smooth lane-count transitions (10m crisp ramp around every real OSM lane flare/drop!)
    const nS = samples.length;
    const nLoop = nS - 1;
    let totalLen = 0;
    for (let i = 0; i < nS; i++) {
      if (i > 0) totalLen += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
      samples[i].dist = totalLen;
    }

    const changeIndices = [];
    for (let i = 0; i < nLoop; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % nLoop];
      if (a.nLanes !== b.nLanes || a.oppLanes !== b.oppLanes || Math.abs(a.targetHalfW - b.targetHalfW) > 0.25) {
        changeIndices.push(i);
      }
    }
    const baseHalfWArr = new Float32Array(nLoop);
    for (let i = 0; i < nLoop; i++) baseHalfWArr[i] = samples[i].targetHalfW;
    const blendedHalfW = new Float32Array(baseHalfWArr);

    changeIndices.forEach((ci) => {
      const wBefore = baseHalfWArr[ci];
      const wAfter = baseHalfWArr[(ci + 1) % nLoop];
      const rampDist = 9.0;
      let accBack = 0;
      for (let step = 0; step < 8; step++) {
        const idx = (ci - step + nLoop) % nLoop;
        if (step > 0) accBack += Math.hypot(samples[(idx + 1) % nLoop].x - samples[idx].x, samples[(idx + 1) % nLoop].z - samples[idx].z);
        if (accBack > rampDist) break;
        const u = 0.5 - 0.5 * (accBack / rampDist);
        const sm = u * u * (3 - 2 * u);
        blendedHalfW[idx] = wBefore + (wAfter - wBefore) * sm;
        samples[idx].isTaper = true;
      }
      let accFwd = 0;
      for (let step = 1; step <= 8; step++) {
        const idx = (ci + step) % nLoop;
        accFwd += Math.hypot(samples[idx].x - samples[(idx - 1 + nLoop) % nLoop].x, samples[idx].z - samples[(idx - 1 + nLoop) % nLoop].z);
        if (accFwd > rampDist) break;
        const u = 0.5 + 0.5 * (accFwd / rampDist);
        const sm = u * u * (3 - 2 * u);
        blendedHalfW[idx] = wBefore + (wAfter - wBefore) * sm;
        samples[idx].isTaper = true;
      }
    });
    for (let i = 0; i < nLoop; i++) samples[i].halfW = blendedHalfW[i];
    samples[nS - 1].halfW = samples[0].halfW;

    // 5. Compute initial tangents & 1-pass dual-carriageway central median separation
    const recomputeTangents = () => {
      let acc = 0;
      for (let i = 0; i < nS; i++) {
        const prev = samples[i === 0 ? nS - 2 : i - 1];
        const next = samples[i === nS - 1 ? 1 : i + 1];
        const dx = next.x - prev.x;
        const dz = next.z - prev.z;
        const l = Math.hypot(dx, dz) || 1;
        samples[i].tx = dx / l;
        samples[i].tz = dz / l;
        samples[i].h = Math.atan2(dz, dx);
        samples[i].rx = -samples[i].tz; // Right-hand normal (median side in HK LHT)
        samples[i].rz = samples[i].tx;
        if (i > 0) acc += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
        samples[i].dist = acc;
      }
      totalLen = acc;
    };
    recomputeTangents();

    // Detect opposite-direction parallel carriageways (e.g. Sha Tin Wai Rd, Tai Chung Kiu Rd, Che Kung Miu Rd & Sha Tin Tau Rd)
    // so central medians never overlap and CSDI routes never double-draw opposite lanes on top of the return leg!
    const nudgeX = new Float32Array(nLoop);
    const nudgeZ = new Float32Array(nLoop);
    for (let i = 0; i < nLoop; i++) {
      const a = samples[i];
      a.hasRouteOppositePass = false;
      a.oppCenterDist = Infinity;
      a.oppHalfW = a.halfW;
      if (a.j === 'roundabout' || isInsideRoundabout(a.x, a.z, 0.5) || isInsideCutout(a.x, a.z, 2.0)) continue;
      let maxPush = 0;
      for (let j = 0; j < nLoop; j++) {
        const idxDiff = Math.min(Math.abs(i - j), nLoop - Math.abs(i - j));
        if (idxDiff < 6) continue;
        const b = samples[j];
        if (b.j === 'roundabout' || isInsideRoundabout(b.x, b.z, 0.5)) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        const maxOppR = Math.max(a.halfW + b.halfW + 4.8, 26.0);
        if (d2 > maxOppR * maxOppR) continue;
        const dotH = a.tx * b.tx + a.tz * b.tz;
        if (dotH < -0.45 && (idxDiff >= 16 || dotH < -0.58)) {
          // Opposite-direction dual carriageway alongside our right (median) side!
          const rightProj = dx * a.rx + dz * a.rz;
          const alongProj = Math.abs(dx * a.tx + dz * a.tz);
          if (rightProj > 0.5 && alongProj < 8.5) {
            a.hasRouteOppositePass = true;
            if (rightProj < a.oppCenterDist) {
              a.oppCenterDist = rightProj;
              a.oppHalfW = b.halfW;
            }
          }
          const checkR = a.halfW + b.halfW + 4.8;
          if (rightProj > -1.0 && d2 <= checkR * checkR) {
            a.narrowRightMedian = true;
            if (!useCsdi) {
              const d = Math.sqrt(d2);
              const minCenterDist = a.halfW + b.halfW + 1.05;
              if (d < minCenterDist) {
                const push = Math.min(2.6, (minCenterDist - d) * 0.56);
                if (push > maxPush) maxPush = push;
              }
            }
          }
        }
      }
      if (!useCsdi && maxPush > 0) {
        nudgeX[i] = -a.rx * maxPush;
        nudgeZ[i] = -a.rz * maxPush;
      }
    }
    if (!useCsdi) {
      for (let i = 0; i < nLoop; i++) {
        const p = (i - 1 + nLoop) % nLoop;
        const nx = (i + 1) % nLoop;
        samples[i].x += 0.25 * nudgeX[p] + 0.5 * nudgeX[i] + 0.25 * nudgeX[nx];
        samples[i].z += 0.25 * nudgeZ[p] + 0.5 * nudgeZ[i] + 0.25 * nudgeZ[nx];
      }
      samples[nS - 1].x = samples[0].x;
      samples[nS - 1].z = samples[0].z;
      recomputeTangents();
    }

    // 6. Build legMeta, legSpawnSamples, and legTurnDists for Examiner HUD & Quick-Jumps
    const nL = legSpecs.length;
    const legMeta = [];
    const legSpawnSamples = [];
    const legTurnDists = [];

    for (let l = 0; l < nL; l++) {
      const spec = legSpecs[l];
      const legWays = waySpans.filter((ws) => ws.legIdx === l);
      const minF = legWays.length ? Math.min(...legWays.map((w) => w.fl)) : 2;
      const maxF = legWays.length ? Math.max(...legWays.map((w) => w.fl)) : 2;
      const maxO = legWays.length ? Math.max(...legWays.map((w) => w.ol)) : 0;
      const streetName = legWays.length ? legWays[0].nm : spec.match;
      const laneBadge = isSimplified
        ? '2-Lane Bus (3.85m)'
        : (maxO > 0
          ? `${maxF}+${maxO} Two-Way`
          : (maxF > minF ? `${minF}→${maxF}L One-Way` : `${minF}L One-Way`));

      legMeta.push({
        legIdx: l,
        street: streetName,
        nextTurn: spec.nextTurn,
        tip: spec.tip,
        fwdLanes: minF,
        oppLanes: maxO,
        speedLimit: 50,
        laneBadge
      });

      // Pick first clean non-corner, non-taper sample on this leg for checkpoint spawn
      let firstLegSample = -1;
      for (let i = 0; i < nLoop; i++) {
        if (samples[i].legIdx === l) { firstLegSample = i; break; }
      }
      let spawnIdx = -1;
      if (isSimplified && l > 0 && firstLegSample > 0) {
        // In 2-Lane Turning Practice mode, jump 38m BEFORE entering this corner / slip road / roundabout!
        const targetDist = Math.max(0, samples[firstLegSample].dist - 38);
        let bestIdx = firstLegSample;
        let bestDiff = Infinity;
        for (let i = 0; i < firstLegSample; i++) {
          const s = samples[i];
          if (s.isCorner || isInsideCutout(s.x, s.z, 3.0)) continue;
          const diff = Math.abs(s.dist - targetDist);
          if (diff < bestDiff) { bestDiff = diff; bestIdx = i; }
        }
        spawnIdx = bestIdx;
      } else {
        for (let i = 0; i < nLoop; i++) {
          const s = samples[i];
          if (s.legIdx === l && !s.isCorner && !s.isTaper && !isInsideCutout(s.x, s.z, 3.0)) {
            spawnIdx = i;
            break;
          }
        }
      }
      if (spawnIdx < 0) spawnIdx = firstLegSample >= 0 ? firstLegSample : 0;
      legSpawnSamples[l] = spawnIdx;

      // Turn distance = start of next leg
      const nextL = (l + 1) % nL;
      const legStartDist = firstLegSample >= 0 ? samples[firstLegSample].dist : 0;
      let turnDist = totalLen;
      for (let i = 0; i < nLoop; i++) {
        if (samples[i].legIdx === nextL && samples[i].dist > legStartDist + 10) {
          turnDist = samples[i].dist;
          break;
        }
      }
      legTurnDists[l] = turnDist;
    }
    legSpawnSamples[0] = 0;

    // 6b. Open Right-Turn Junctions (HK RHD): on simplified 2-lane practice routes, right turns cross an OPEN intersection box
    // instead of a closed curved tunnel, so bus drivers can pull straight forward into the junction before turning right!
    const openRightJunctions = [];
    if (isSimplified) {
      let ri = 0;
      while (ri < nLoop) {
        if (!samples[ri].isCorner) { ri++; continue; }
        const startI = ri;
        while (ri < nLoop && samples[ri].isCorner) ri++;
        const endI = ri - 1;
        if (endI - startI < 4) continue;
        const entry = samples[startI];
        const exit = samples[endI];
        const cross = entry.tx * exit.tz - entry.tz * exit.tx;
        if (cross > 0.35) {
          // Right turn (~45°..120°): compute intersection apex of straight incoming & outgoing tangents
          const denom = entry.tx * exit.tz - entry.tz * exit.tx;
          const t1 = ((exit.x - entry.x) * exit.tz - (exit.z - entry.z) * exit.tx) / denom;
          const apexX = entry.x + entry.tx * t1;
          const apexZ = entry.z + entry.tz * t1;
          const hw = entry.halfW;
          const stubExt = hw + 8.5;
          for (let k = startI; k <= endI; k++) {
            samples[k].isOpenRightCorner = true;
          }
          // Keep closed loop closing point consistent if startI === 0
          if (startI === 0 && samples[nLoop]) samples[nLoop].isOpenRightCorner = true;
          openRightJunctions.push({
            startI,
            endI,
            entry,
            exit,
            apexX,
            apexZ,
            hw,
            stubExt,
            clearR: Math.hypot(entry.x - apexX, entry.z - apexZ) + stubExt + 1.5
          });
        }
      }
    }

    // Spatial helper: verify a roadside pole/sign/traffic light never intrudes onto ANY road segment, bus bay, opposite carriageway, roundabout, or junction apron!
    const isTooCloseToAnyRoad = (px, pz, extraPad) => {
      const pad = extraPad !== undefined ? extraPad : 0.85;
      for (let i = 0; i < nLoop; i++) {
        const s = samples[i];
        const dx = px - s.x;
        const dz = pz - s.z;
        const d2 = dx * dx + dz * dz;
        if (useCsdi && s.csdiLeft !== undefined) {
          if (d2 > 676) continue; // > 26m fast reject
          const along = dx * s.tx + dz * s.tz;
          if (Math.abs(along) <= 3.6 + pad) {
            const lat = dx * s.rx + dz * s.rz;
            const asphL = Math.min(s.csdiLeft, s.laneLeft !== undefined ? s.laneLeft : -s.halfW);
            const asphR = Math.max(s.csdiRight, s.laneRight !== undefined ? s.laneRight : s.halfW);
            if (lat >= asphL - pad && lat <= asphR + pad) return true;
            if (s.oppAsphL !== null && s.oppAsphL !== undefined && lat >= s.oppAsphL - pad && lat <= s.oppAsphR + pad) return true;
          }
        } else {
          const minClear = s.halfW + pad;
          if (d2 < minClear * minClear) return true;
        }
      }
      if (cfg.roundabout) {
        const rb = cfg.roundabout;
        const dr = Math.hypot(px - rb.x, pz - rb.z);
        const outerR = (rb.ringR || 10.35) + (rb.laneW || 3.55);
        if (dr >= rb.r - 0.3 && dr <= outerR + pad) return true;
      }
      if (useCsdi && (cfg.id === 'laiho' || cfg.id === 'suntinwai')) {
        if (px >= -1636 - pad && px <= -1600.5 && pz >= 228 - pad && pz <= 276 + pad) return true;
      }
      for (let j = 0; j < openRightJunctions.length; j++) {
        const rj = openRightJunctions[j];
        const dx = px - rj.apexX;
        const dz = pz - rj.apexZ;
        // Check straight-ahead arm, left-cross arm, and central open intersection box
        const fwdIn = dx * rj.entry.tx + dz * rj.entry.tz;
        const rightIn = dx * rj.entry.rx + dz * rj.entry.rz;
        if (fwdIn >= -rj.hw - 8 && fwdIn <= rj.stubExt + pad && Math.abs(rightIn) <= rj.hw + pad) return true;
        const fwdOut = dx * rj.exit.tx + dz * rj.exit.tz;
        const rightOut = dx * rj.exit.rx + dz * rj.exit.rz;
        if (fwdOut >= -rj.stubExt - pad && fwdOut <= rj.hw + 8 && Math.abs(rightOut) <= rj.hw + pad) return true;
        if (dx * dx + dz * dz < (rj.hw + 4.5 + pad) * (rj.hw + 4.5 + pad)) return true;
      }
      return false;
    };

    // 7. Variable-width asphalt ribbon & batched quad builder (with world-space UVs for seamless HK asphalt grain)
    const buildVariableRibbon = (pts, offFnA, offFnB, baseY, mat, uvTileM) => {
      const n = pts.length;
      if (n < 2) return null;
      const tile = uvTileM || 7.5;
      const pos = new Float32Array(n * 2 * 3);
      const uvs = new Float32Array(n * 2 * 2);
      const idx = [];
      for (let i = 0; i < n; i++) {
        const s = pts[i];
        const sA = offFnA(s);
        const sB = offFnB(s);
        const base = i * 6;
        const x0 = s.x + s.rx * sA;
        const z0 = s.z + s.rz * sA;
        const x1 = s.x + s.rx * sB;
        const z1 = s.z + s.rz * sB;
        pos[base] = x0;
        pos[base + 1] = baseY;
        pos[base + 2] = z0;
        pos[base + 3] = x1;
        pos[base + 4] = baseY;
        pos[base + 5] = z1;
        const ub = i * 4;
        uvs[ub] = x0 / tile;
        uvs[ub + 1] = z0 / tile;
        uvs[ub + 2] = x1 / tile;
        uvs[ub + 3] = z1 / tile;
        if (i < n - 1) {
          const v0 = i * 2;
          const v1 = v0 + 1;
          const v2 = v0 + 2;
          const v3 = v0 + 3;
          idx.push(v0, v1, v2, v1, v3, v2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };

    const addMergedQuadsMesh = (quads, mat, uvMode) => {
      if (!quads || quads.length === 0) return;
      const pos = new Float32Array(quads.length * 4 * 3);
      const uvs = new Float32Array(quads.length * 4 * 2);
      const idx = [];
      const tile = 7.5;
      for (let q = 0; q < quads.length; q++) {
        const item = quads[q];
        const base = q * 12;
        const ub = q * 8;
        if (uvMode === 'kerbSide') {
          const len = Math.hypot(item[2].x - item[0].x, item[2].z - item[0].z) / 1.8;
          const vA = item[0].y > item[1].y ? 1 : 0;
          const vB = 1 - vA;
          uvs[ub] = 0; uvs[ub + 1] = vA;
          uvs[ub + 2] = 0; uvs[ub + 3] = vB;
          uvs[ub + 4] = len; uvs[ub + 5] = vA;
          uvs[ub + 6] = len; uvs[ub + 7] = vB;
        } else if (uvMode === 'kerbTop') {
          const len = Math.hypot(item[2].x - item[0].x, item[2].z - item[0].z) / 1.8;
          uvs[ub] = 0; uvs[ub + 1] = 0;
          uvs[ub + 2] = 0; uvs[ub + 3] = 0.25;
          uvs[ub + 4] = len; uvs[ub + 5] = 0;
          uvs[ub + 6] = len; uvs[ub + 7] = 0.25;
        }
        for (let v = 0; v < 4; v++) {
          pos[base + v * 3] = item[v].x;
          pos[base + v * 3 + 1] = item[v].y;
          pos[base + v * 3 + 2] = item[v].z;
          if (!uvMode) {
            uvs[ub + v * 2] = item[v].x / tile;
            uvs[ub + v * 2 + 1] = item[v].z / tile;
          }
        }
        const v0 = q * 4;
        idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      roadGroup.add(new THREE.Mesh(geo, mat));
    };

    // Helper: fast 2D ear-clipping triangulator & batched triangle mesh builder for CSDI 1:1000 polygons
    const triangulatePoly2D = (ring) => {
      if (!ring || ring.length < 3) return [];
      const pts = [];
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i];
        if (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 0.05) {
          pts.push([p[0], p[1]]);
        }
      }
      if (pts.length >= 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.08) {
        pts.pop();
      }
      if (pts.length < 3) return [];
      // Compute signed area in XZ; force positive winding so ear test is consistent
      let area2 = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        area2 += a[0] * b[1] - b[0] * a[1];
      }
      if (Math.abs(area2) < 0.05) return [];
      if (area2 < 0) pts.reverse();

      const idxList = [];
      for (let i = 0; i < pts.length; i++) idxList.push(i);
      const tris = [];
      const ptInTri = (px, pz, ax, az, bx, bz, cx, cz) => {
        const d1 = (px - bx) * (az - bz) - (ax - bx) * (pz - bz);
        const d2 = (px - cx) * (bz - cz) - (bx - cx) * (pz - cz);
        const d3 = (px - ax) * (cz - az) - (cx - ax) * (pz - az);
        const hasNeg = (d1 < -1e-6) || (d2 < -1e-6) || (d3 < -1e-6);
        const hasPos = (d1 > 1e-6) || (d2 > 1e-6) || (d3 > 1e-6);
        return !(hasNeg && hasPos);
      };
      let guard = pts.length * pts.length + 16;
      while (idxList.length > 3 && guard-- > 0) {
        let earFound = false;
        const m = idxList.length;
        for (let i = 0; i < m; i++) {
          const prev = pts[idxList[(i - 1 + m) % m]];
          const curr = pts[idxList[i]];
          const next = pts[idxList[(i + 1) % m]];
          const cross = (curr[0] - prev[0]) * (next[1] - prev[1]) - (curr[1] - prev[1]) * (next[0] - prev[0]);
          if (cross <= 1e-5) continue;
          let contains = false;
          for (let j = 0; j < m; j++) {
            if (j === i || j === (i - 1 + m) % m || j === (i + 1) % m) continue;
            const tp = pts[idxList[j]];
            if (ptInTri(tp[0], tp[1], prev[0], prev[1], curr[0], curr[1], next[0], next[1])) {
              contains = true;
              break;
            }
          }
          if (!contains) {
            // Order (prev, next, curr) gives +Y upward normal in Three.js XZ plane
            tris.push(prev, next, curr);
            idxList.splice(i, 1);
            earFound = true;
            break;
          }
        }
        if (!earFound) break;
      }
      if (idxList.length === 3) {
        tris.push(pts[idxList[0]], pts[idxList[2]], pts[idxList[1]]);
      }
      return tris;
    };

    const addMergedTrisMesh = (triCoords, mat, uvTileM) => {
      if (!triCoords || triCoords.length < 9) return null;
      const tile = uvTileM || 3.2;
      const nVerts = triCoords.length / 3;
      const uvs = new Float32Array(nVerts * 2);
      for (let i = 0; i < nVerts; i++) {
        uvs[i * 2] = triCoords[i * 3] / tile;
        uvs[i * 2 + 1] = triCoords[i * 3 + 2] / tile;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(triCoords), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      roadGroup.add(mesh);
      return mesh;
    };

    // Fast route spatial grid for filtering CSDI 1:1000 corridor layers to THIS exam route
    const csdiRouteGrid = new Map();
    const CSDI_CELL = 40;
    if (useCsdi) {
      for (let i = 0; i < nLoop; i++) {
        const s = samples[i];
        const key = `${Math.floor(s.x / CSDI_CELL)},${Math.floor(s.z / CSDI_CELL)}`;
        let arr = csdiRouteGrid.get(key);
        if (!arr) { arr = []; csdiRouteGrid.set(key, arr); }
        arr.push(s);
      }
    }
    const distToThisRoute = (x, z, maxR) => {
      const rad = Math.ceil(maxR / CSDI_CELL);
      const cx = Math.floor(x / CSDI_CELL);
      const cz = Math.floor(z / CSDI_CELL);
      let best2 = maxR * maxR;
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          const arr = csdiRouteGrid.get(`${cx + dx},${cz + dz}`);
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const d2 = (x - arr[k].x) * (x - arr[k].x) + (z - arr[k].z) * (z - arr[k].z);
            if (d2 < best2) best2 = d2;
          }
        }
      }
      return Math.sqrt(best2);
    };

    let primaryLeftCurb = [];
    let primaryRightCurb = [];
    const extraCurbs = [];
    let sampleChunks = [];
    let csdiYellowLinesOut = null;

    if (useCsdi) {
      // 7A. HK Government CSDI iB1000 (1:1000) Real Surveyed Kerbs, Traffic Islands & Ray-Cast Carriageway Asphalt
      const kerbCell = 30;
      const kerbSegGrid = new Map();
      const addKerbSegToGrid = (ax, az, bx, bz) => {
        const seg = [ax, az, bx, bz];
        const x0 = Math.floor(Math.min(ax, bx) / kerbCell);
        const x1 = Math.floor(Math.max(ax, bx) / kerbCell);
        const z0 = Math.floor(Math.min(az, bz) / kerbCell);
        const z1 = Math.floor(Math.max(az, bz) / kerbCell);
        for (let gx = x0; gx <= x1; gx++) {
          for (let gz = z0; gz <= z1; gz++) {
            const k = `${gx},${gz}`;
            let a = kerbSegGrid.get(k);
            if (!a) { a = []; kerbSegGrid.set(k, a); }
            a.push(seg);
          }
        }
      };

      // Spatial grid of route centerline segments to reject 2D-projected elevated flyover/overpass kerbs (e.g. Sha Tin Rd viaduct crossing Sha Tin Wai Rd)
      const routeSegGrid = new Map();
      const segCell = 40;
      for (let i = 0; i < nLoop; i++) {
        const s0 = samples[i];
        const s1 = samples[(i + 1) % nLoop];
        const seg = [s0.x, s0.z, s1.x, s1.z, s0.nLanes || 2];
        const x0 = Math.floor(Math.min(s0.x, s1.x) / segCell);
        const x1 = Math.floor(Math.max(s0.x, s1.x) / segCell);
        const z0 = Math.floor(Math.min(s0.z, s1.z) / segCell);
        const z1 = Math.floor(Math.max(s0.z, s1.z) / segCell);
        for (let gx = x0; gx <= x1; gx++) {
          for (let gz = z0; gz <= z1; gz++) {
            const k = `${gx},${gz}`;
            let a = routeSegGrid.get(k);
            if (!a) { a = []; routeSegGrid.set(k, a); }
            a.push(seg);
          }
        }
      }
      const kerbSegCrossesRoute = (ax, az, bx, bz) => {
        const x0 = Math.floor(Math.min(ax, bx) / segCell);
        const x1 = Math.floor(Math.max(ax, bx) / segCell);
        const z0 = Math.floor(Math.min(az, bz) / segCell);
        const z1 = Math.floor(Math.max(az, bz) / segCell);
        const rX = bx - ax;
        const rZ = bz - az;
        for (let gx = x0; gx <= x1; gx++) {
          for (let gz = z0; gz <= z1; gz++) {
            const segs = routeSegGrid.get(`${gx},${gz}`);
            if (!segs) continue;
            for (let i = 0; i < segs.length; i++) {
              const sg = segs[i];
              const sX = sg[2] - sg[0];
              const sZ = sg[3] - sg[1];
              const denom = rX * sZ - rZ * sX;
              if (Math.abs(denom) < 1e-8) continue;
              const t = ((sg[0] - ax) * sZ - (sg[1] - az) * sX) / denom;
              if (t < 0 || t > 1) continue;
              const u = ((sg[0] - ax) * rZ - (sg[1] - az) * rX) / denom;
              if (u >= 0 && u <= 1) return true;
            }
          }
        }
        return false;
      };
      const isDeepInsideWideLane = (px, pz) => {
        const cx = Math.floor(px / CSDI_CELL);
        const cz = Math.floor(pz / CSDI_CELL);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const arr = csdiRouteGrid.get(`${cx + dx},${cz + dz}`);
            if (!arr) continue;
            for (let k = 0; k < arr.length; k++) {
              const s = arr[k];
              if ((s.nLanes || 2) < 3) continue;
              const vx = px - s.x;
              const vz = pz - s.z;
              if (Math.abs(vx * s.tx + vz * s.tz) <= 3.0 && Math.abs(vx * s.rx + vz * s.rz) < 2.35) {
                return true;
              }
            }
          }
        }
        return false;
      };

      // Centripetal Catmull-Rom (alpha = 0.5, Barry-Goldman) with clamped adjacent chord lengths:
      // mathematically guarantees ZERO overshoot/loops even when a 180m straight kerb meets a 2.5m corner arc!
      const smoothSubdivideCorner = (pts, startIdx, endIdx, segsPerSpan = 4) => {
        const s0 = Math.max(0, startIdx);
        const s1 = Math.min(pts.length - 1, endIdx);
        if (s1 <= s0) return pts;
        const distPow = (a, b) => Math.pow(Math.max(1e-4, Math.hypot(b[0] - a[0], b[1] - a[1])), 0.5);
        const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const out = pts.slice(0, s0);
        for (let i = s0; i < s1; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const segLen = Math.max(0.5, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
          let p0 = pts[Math.max(0, i - 1)];
          if (i === 0) {
            p0 = [p1[0] - (p2[0] - p1[0]), p1[1] - (p2[1] - p1[1])];
          } else {
            const d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            if (d0 > segLen * 1.5) {
              const sc = (segLen * 1.5) / d0;
              p0 = [p1[0] + (p0[0] - p1[0]) * sc, p1[1] + (p0[1] - p1[1]) * sc];
            }
          }
          let p3 = pts[Math.min(pts.length - 1, i + 2)];
          if (i + 1 === pts.length - 1) {
            p3 = [p2[0] + (p2[0] - p1[0]), p2[1] + (p2[1] - p1[1])];
          } else {
            const d3 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
            if (d3 > segLen * 1.5) {
              const sc = (segLen * 1.5) / d3;
              p3 = [p2[0] + (p3[0] - p2[0]) * sc, p2[1] + (p3[1] - p2[1]) * sc];
            }
          }
          const t0 = 0;
          const t1 = t0 + distPow(p0, p1);
          const t2 = t1 + distPow(p1, p2);
          const t3 = t2 + distPow(p2, p3);
          for (let k = 0; k < segsPerSpan; k++) {
            const t = t1 + (t2 - t1) * (k / segsPerSpan);
            const A1 = lerp2(p0, p1, (t - t0) / (t1 - t0));
            const A2 = lerp2(p1, p2, (t - t1) / (t2 - t1));
            const A3 = lerp2(p2, p3, (t - t2) / (t3 - t2));
            const B1 = lerp2(A1, A2, (t - t0) / (t2 - t0));
            const B2 = lerp2(A2, A3, (t - t1) / (t3 - t1));
            out.push(lerp2(B1, B2, (t - t1) / (t2 - t1)));
          }
        }
        for (let i = s1; i < pts.length; i++) out.push(pts[i]);
        return out;
      };

      const routeCsdiKerbs = [];
      const rbClipR = rbCfg ? (rbOuterR - 0.35) : 0;
      for (let ci = 0; ci < csdiData.kerbs.length; ci++) {
        let ch = csdiData.kerbs[ci];
        if (!ch || ch.length < 2) continue;
        // Skip incomplete 5-pt refuge nose K146 (replaced by full 2-part HK Pedestrian Refuge Island on 源康街),
        // loose 10m hospital-entrance spur K188, and fragmented Sha Tin Tau Rd median pieces K231/K232/K233
        // (replaced below by the complete exact LandsD B1000 central median polygons 1108688552 & 1108688533)
        if (ci === 146 || ci === 188 || ci === 231 || ci === 232 || ci === 233) continue;
        // Targeted 1:1000 CSDI kerb refinements for clean HK bus lane clearances & smooth turn fillets:
        // - Sha Kok Estate (沙角邨): keep pure real K34[13..17] (matches 2024 TD Y54/Y56 4L->5L flare) & smooth K34[7..13] slip road fillet; K33 juts into 4L NE Lane 1
        // - Tai Chung Kiu Rd (大涌橋路): K29[42..45] juts 3.6m into 4L Lane 1; K29[28..38] smooth left-turn slip road; K32[8] pinches 5L NB approach
        // - Yuen Hong St -> Siu Lek Yuen Rd (源康街→小瀝源路): K126[8..13] dense C1-smooth rounded left corner
        // - Garden Rivera (河畔花園): bridge K0[13]..K35[6] using exact 2024 TD Y97 arc (+0.48m east to real kerb face)
        // - Sha Tin Wai Rd -> Ngan Shing St (沙田圍路→銀城街): smooth K60[15..21] corner & extend along hospital hoarding; extend K66 along 2024 TD Y144 & hospital bus bay
        // - Che Kung Miu -> Sha Tin Tau Rd left turn (車公廟路→沙田頭路): exact 2024 TD kerb curve derived from Y180/Y197/Y22/Y96/Y129 (+0.55m outward)
        // - Che Kung Miu -> Tai Chung Kiu Rd (車公廟路→大涌橋路): replace outdated pre-widening K228 with exact 2024 TD Y117 corner kerb (+0.52m NW/SW)
        // - Sha Tin Tau Rd NB -> Che Kung Miu Rd (沙田頭路北行→車公廟路): align K242 north end & left corner to exact 2024 TD Y0/Y104 (+0.52m SW/W)
        if (ci === 34 && ch.length > 16) {
          ch = smoothSubdivideCorner(ch, 7, 13, 4);
        } else if (ci === 33) {
          ch = ch.map((p) => [p[0] - 1.15, p[1] - 1.05]);
        } else if (ci === 29 && ch.length > 45) {
          ch = ch.map((p, idx) => {
            if (idx === 42) return [-851.4, -585.6];
            if (idx === 43) return [-854.7, -582.0];
            if (idx === 44) return [-889.6, -543.5];
            if (idx === 45) return [-893.5, -539.4];
            return p;
          });
          ch = smoothSubdivideCorner(ch, 27, 39, 4);
        } else if (ci === 126 && ch.length > 14) {
          ch = smoothSubdivideCorner(ch, 8, 13, 4);
        } else if (ci === 0 && ch.length >= 14) {
          // Bridge Garden Rivera left-turn apex gap using exact 2024 TD Y97 arc (+0.48m east to real kerb face)
          ch = ch.concat([
            [-1597.70, 250.42], [-1598.23, 251.61], [-1598.54, 252.85], [-1598.62, 254.14],
            [-1598.49, 255.45], [-1598.34, 256.03], [-1597.88, 257.26], [-1597.45, 258.15]
          ]);
          ch = smoothSubdivideCorner(ch, 12, ch.length - 1, 3);
        } else if (ci === 35 && ch.length >= 7) {
          // Align K35[6] smoothly with the bridged Garden Rivera Y97 kerb endpoint [-1597.45, 258.15]
          ch = ch.map((p, idx) => (idx === 6 ? [-1597.45, 258.15] : p));
        } else if (ci === 60 && ch.length >= 22) {
          // Smooth Sha Tin Wai Rd -> Ngan Shing St rounded left corner & continue seamlessly along Prince of Wales Hospital left kerb
          ch = ch.concat([
            [-584.7, 459.2], [-591.2, 449.1], [-608.1, 424.3], [-630.8, 391.3], [-653.5, 358.4], [-673.4, 329.6]
          ]);
          ch = smoothSubdivideCorner(ch, 15, 23, 4);
        } else if (ci === 66 && ch.length >= 9) {
          // Extend Ngan Shing St SW corner kerb K66[8] along exact 2024 TD Y144 (+0.50m SW) & Prince of Wales Hospital bus bay (W96/W69 -> Y223)
          ch = ch.concat([
            [-764.54, 202.06], [-754.41, 216.55], [-749.04, 224.14],
            [-717.33, 270.51], [-711.20, 277.60], [-697.00, 293.40], [-695.60, 298.00]
          ]);
        } else if (ci === 32 && ch.length > 8) {
          ch = ch.map((p, idx) => (idx === 8 ? [-1699.6, 316.2] : p));
        } else if (ci === 225 && ch.length >= 14) {
          // Extend K225[13] (-2510.5, 993.5) with exact 2024 TD surveyed kerb curve (Y180+Y197+Y22+Y96+Y129 +0.55m outward, matching DTAD_RAILING_LINE)
          ch = ch.concat([
            [-2512.65, 992.83], [-2515.59, 993.45], [-2518.27, 994.79], [-2519.81, 996.03],
            [-2521.19, 997.38], [-2522.27, 998.94], [-2523.06, 1000.68], [-2523.51, 1002.52],
            [-2525.93, 1024.40], [-2526.65, 1032.76], [-2527.03, 1041.86], [-2527.05, 1046.74],
            [-2526.78, 1055.84], [-2525.79, 1064.34], [-2524.20, 1072.75], [-2522.04, 1081.03],
            [-2517.81, 1093.52], [-2515.23, 1100.02], [-2512.32, 1106.01], [-2508.10, 1113.58],
            [-2501.23, 1124.07], [-2493.71, 1133.62], [-2489.16, 1139.12], [-2477.24, 1153.06],
            [-2464.10, 1167.42], [-2451.61, 1180.11]
          ]);
          ch = smoothSubdivideCorner(ch, 13, 22, 3);
        } else if (ci === 228) {
          // Replace outdated pre-widening K228 (which cut 4m across 5L Che Kung Miu -> Tai Chung Kiu left-turn lanes)
          // with exact 2024 TD Y117[22..39] (+0.52m NW/SW outward) corner kerb tapering smoothly to Y64[3]
          ch = [
            [-2312.25, 844.21], [-2299.15, 861.79], [-2295.78, 866.45], [-2293.25, 870.39],
            [-2290.69, 874.64], [-2284.49, 884.34], [-2283.24, 886.62], [-2282.67, 888.35],
            [-2282.17, 890.75], [-2282.23, 893.04], [-2282.58, 895.32], [-2283.23, 897.52],
            [-2284.15, 899.62], [-2285.36, 901.58], [-2286.79, 903.37], [-2288.43, 904.92],
            [-2299.38, 911.69], [-2311.55, 918.81], [-2323.50, 926.20], [-2334.30, 933.60]
          ];
          ch = smoothSubdivideCorner(ch, 5, 16, 2);
        } else if (ci === 242 && ch.length >= 4) {
          // Align Sha Tin Tau Rd NB 4L left kerb & NW corner to exact 2024 TD Y0[29..43] + Y104 (+0.52m SW/W outward)
          const rest = ch.slice(1).map((p, idx) => (idx === 0 ? [-2547.60, 1026.80] : p));
          ch = [
            [-2563.71, 980.68], [-2553.34, 982.78], [-2552.00, 983.11], [-2550.72, 983.59],
            [-2549.32, 984.34], [-2548.20, 985.14], [-2547.05, 986.23], [-2546.17, 987.30],
            [-2545.42, 988.46], [-2544.83, 989.71], [-2544.52, 990.82], [-2544.19, 992.78],
            [-2544.12, 994.90], [-2544.20, 995.91], [-2544.59, 998.28], [-2545.46, 1005.92]
          ].concat(rest);
          ch = smoothSubdivideCorner(ch, 1, 15, 2);
        }
        const mid = ch[Math.floor(ch.length / 2)];
        if (distToThisRoute(mid[0], mid[1], 62) > 60 && distToThisRoute(ch[0][0], ch[0][1], 62) > 60 && distToThisRoute(ch[ch.length - 1][0], ch[ch.length - 1][1], 62) > 60) {
          continue;
        }
        // Reject short isolated kerb stubs sitting deep inside a 3+ lane carriageway (e.g. mid-road refuge noses on Sha Tin Wai Rd)
        let chainLen = 0;
        for (let k = 0; k < ch.length - 1; k++) chainLen += Math.hypot(ch[k + 1][0] - ch[k][0], ch[k + 1][1] - ch[k][1]);
        if (chainLen <= 32.0) {
          let intrudesLane = false;
          for (let k = 0; k < ch.length; k++) {
            if (isDeepInsideWideLane(ch[k][0], ch[k][1])) { intrudesLane = true; break; }
          }
          if (intrudesLane) continue;
        }
        // Clip out any segment crossing the drivable route centerline (elevated flyover/viaduct kerbs) or protruding inside the roundabout ring
        const subChains = [];
        let sub = [];
        const ptBlocked = (p) => (rbCfg && Math.hypot(p[0] - rbCfg.x, p[1] - rbCfg.z) < rbClipR);
        for (let k = 0; k < ch.length - 1; k++) {
          const pA = ch[k];
          const pB = ch[k + 1];
          if (ptBlocked(pA) || ptBlocked(pB) || kerbSegCrossesRoute(pA[0], pA[1], pB[0], pB[1])) {
            if (sub.length >= 2) subChains.push(sub);
            sub = [];
          } else {
            if (sub.length === 0) sub.push(pA);
            sub.push(pB);
          }
        }
        if (sub.length >= 2) subChains.push(sub);
        for (let scIdx = 0; scIdx < subChains.length; scIdx++) {
          const sch = subChains[scIdx];
          routeCsdiKerbs.push(sch);
          for (let i = 0; i < sch.length - 1; i++) {
            addKerbSegToGrid(sch[i][0], sch[i][1], sch[i + 1][0], sch[i + 1][1]);
          }
        }
      }

      // Add exact 2024 TD surveyed SW kerb along Sha Tin Tau Rd NB south of side street (Y153+Y130 +0.55m SW)
      if (cfg.id === 'suntinwai') {
        const shttNbSouthKerb = smoothSubdivideCorner([
          [-2472.62, 1183.75], [-2493.89, 1160.45], [-2508.77, 1144.07], [-2515.42, 1135.85],
          [-2523.62, 1124.80], [-2530.07, 1114.06], [-2533.48, 1107.73], [-2535.17, 1106.09],
          [-2537.36, 1105.42], [-2539.89, 1105.56], [-2542.56, 1107.55]
        ], 5, 10, 3);
        routeCsdiKerbs.push(shttNbSouthKerb);
        for (let i = 0; i < shttNbSouthKerb.length - 1; i++) {
          addKerbSegToGrid(shttNbSouthKerb[i][0], shttNbSouthKerb[i][1], shttNbSouthKerb[i + 1][0], shttNbSouthKerb[i + 1][1]);
        }
      }

      const routeCsdiIslands = [];
      for (let ii = 0; ii < csdiData.islands.length; ii++) {
        let ring = csdiData.islands[ii];
        if (!ring || ring.length < 3) continue;
        if (distToThisRoute(ring[0][0], ring[0][1], 62) > 60) continue;
        if (rbCfg && ring.some((p) => Math.hypot(p[0] - rbCfg.x, p[1] - rbCfg.z) < rbClipR)) continue;
        // Channelizing island nose trims:
        // - Sha Kok Estate (沙角邨): I13 north edge protrudes into 4L NW Lane 1; I19 south nose protrudes into 4L SE Lane 1
        // - Tai Chung Kiu Rd (大涌橋路): I5 west edge pinches 5L SW Lane 1
        if (ii === 13 && ring.length >= 9) {
          ring = ring.map((p, idx) => (idx >= 4 && idx <= 8) ? [p[0] + 0.55, p[1] + 1.35] : p);
        } else if (ii === 19 && ring.length >= 13) {
          ring = ring.map((p, idx) => (idx >= 9 && idx <= 12) ? [p[0] - 0.85, p[1] - 1.65] : p);
        } else if (ii === 5 && ring.length >= 6) {
          ring = ring.map((p, idx) => (idx >= 1 && idx <= 5) ? [p[0] + 0.85, p[1] + 0.85] : p);
        }
        routeCsdiIslands.push(ring);
        for (let i = 0; i < ring.length; i++) {
          const nxt = ring[(i + 1) % ring.length];
          addKerbSegToGrid(ring[i][0], ring[i][1], nxt[0], nxt[1]);
        }
      }

      // Add exact LandsD B1000 surveyed central median islands on Sha Tin Tau Rd (T7-SW-20B 1108688552 & 1108688533)
      if (cfg.id === 'suntinwai') {
        const shttMedNorth = [
          [-2528.60, 1090.82], [-2525.86, 1098.30], [-2520.98, 1109.59], [-2517.06, 1117.06],
          [-2512.81, 1124.04], [-2507.37, 1132.16], [-2501.54, 1139.94], [-2496.23, 1146.36],
          [-2490.18, 1153.06], [-2487.28, 1156.06], [-2485.97, 1154.82], [-2488.85, 1151.88],
          [-2494.88, 1145.30], [-2500.62, 1138.46], [-2505.64, 1131.92], [-2511.40, 1123.73],
          [-2517.03, 1114.42], [-2521.66, 1105.10], [-2525.70, 1094.99], [-2528.61, 1086.11],
          [-2531.14, 1076.26], [-2532.61, 1068.99], [-2533.48, 1062.80], [-2534.21, 1054.49],
          [-2534.67, 1043.32], [-2534.37, 1034.11], [-2533.73, 1025.97], [-2532.86, 1017.95],
          [-2531.78, 1009.37], [-2530.67, 1000.03], [-2529.44, 991.02], [-2529.54, 989.86],
          [-2530.10, 989.62], [-2530.64, 989.86], [-2530.80, 990.16], [-2532.16, 1000.07],
          [-2533.26, 1008.95], [-2534.38, 1017.69], [-2535.53, 1029.93], [-2536.14, 1042.12],
          [-2536.16, 1048.16], [-2535.32, 1059.76], [-2534.45, 1067.31], [-2532.99, 1074.91],
          [-2531.28, 1082.02], [-2529.14, 1089.15]
        ];
        const shttMedSouth = [
          [-2484.16, 1159.31], [-2484.90, 1158.48], [-2483.87, 1157.52], [-2482.11, 1159.45],
          [-2466.43, 1176.64], [-2455.62, 1185.34], [-2455.37, 1186.10], [-2455.49, 1186.60],
          [-2456.73, 1187.83], [-2457.52, 1188.15], [-2458.21, 1187.88]
        ];
        [shttMedNorth, shttMedSouth].forEach((ring) => {
          routeCsdiIslands.push(ring);
          for (let i = 0; i < ring.length; i++) {
            const nxt = ring[(i + 1) % ring.length];
            addKerbSegToGrid(ring[i][0], ring[i][1], nxt[0], nxt[1]);
          }
        });
      }

      // Add exact LandsD B1000 surveyed 2-part Pedestrian Refuge Island at Yuen Shun Circuit entrance (T7-SE-12C 1108689077 & 1108689080)
      if (cfg.id === 'laiho') {
        const ysIslSw = [
          [-326.65, 207.98], [-327.52, 206.86], [-328.49, 207.53], [-328.82, 207.91],
          [-328.83, 208.42], [-328.52, 208.81], [-328.03, 208.91], [-327.58, 208.67]
        ];
        const ysIslNe = [
          [-321.54, 202.64], [-320.69, 203.78], [-319.71, 203.13], [-319.37, 202.76],
          [-319.35, 202.26], [-319.65, 201.86], [-320.14, 201.74], [-320.59, 201.97]
        ];
        [ysIslSw, ysIslNe].forEach((ring) => {
          routeCsdiIslands.push(ring);
          for (let i = 0; i < ring.length; i++) {
            const nxt = ring[(i + 1) % ring.length];
            addKerbSegToGrid(ring[i][0], ring[i][1], nxt[0], nxt[1]);
          }
        });
      }

      // Ray-cast left & right from every route sample against real 1:1000 surveyed kerbs & islands
      const rayCastKerbDist = (ox, oz, dx, dz, maxDist) => {
        const rad = Math.ceil(maxDist / kerbCell);
        const cx = Math.floor(ox / kerbCell);
        const cz = Math.floor(oz / kerbCell);
        let best = Infinity;
        for (let gx = cx - rad; gx <= cx + rad; gx++) {
          for (let gz = cz - rad; gz <= cz + rad; gz++) {
            const segs = kerbSegGrid.get(`${gx},${gz}`);
            if (!segs) continue;
            for (let i = 0; i < segs.length; i++) {
              const s = segs[i];
              const vx = s[2] - s[0];
              const vz = s[3] - s[1];
              const denom = dx * vz - dz * vx;
              if (Math.abs(denom) < 1e-8) continue;
              const rx = s[0] - ox;
              const rz = s[1] - oz;
              const t = (rx * vz - rz * vx) / denom;
              if (t < 0 || t >= best || t > maxDist) continue;
              const u = (rx * dz - rz * dx) / denom;
              if (u >= 0 && u <= 1) best = t;
            }
          }
        }
        return best;
      };

      const rayCastKerbHits = (ox, oz, dx, dz, maxDist) => {
        const rad = Math.ceil(maxDist / kerbCell);
        const cx = Math.floor(ox / kerbCell);
        const cz = Math.floor(oz / kerbCell);
        const hits = [];
        for (let gx = cx - rad; gx <= cx + rad; gx++) {
          for (let gz = cz - rad; gz <= cz + rad; gz++) {
            const segs = kerbSegGrid.get(`${gx},${gz}`);
            if (!segs) continue;
            for (let i = 0; i < segs.length; i++) {
              const s = segs[i];
              const vx = s[2] - s[0];
              const vz = s[3] - s[1];
              const denom = dx * vz - dz * vx;
              if (Math.abs(denom) < 1e-8) continue;
              const rx = s[0] - ox;
              const rz = s[1] - oz;
              const t = (rx * vz - rz * vx) / denom;
              if (t < 0 || t > maxDist) continue;
              const u = (rx * dz - rz * dx) / denom;
              if (u >= 0 && u <= 1) hits.push(t);
            }
          }
        }
        hits.sort((a, b) => a - b);
        const dedup = [];
        for (let i = 0; i < hits.length; i++) {
          if (dedup.length === 0 || hits[i] - dedup[dedup.length - 1] > 0.25) dedup.push(hits[i]);
        }
        return dedup;
      };

      for (let i = 0; i < nS; i++) {
        const s = samples[i];
        const dL = rayCastKerbDist(s.x, s.z, -s.rx, -s.rz, 24.0);
        const hitsR = rayCastKerbHits(s.x, s.z, s.rx, s.rz, 24.0);
        const dR = hitsR.length > 0 ? hitsR[0] : Infinity;
        const minSpanL = Math.max(1.8, s.halfW * 0.42);
        const minSpanR = Math.max(1.6, s.halfW * 0.36);
        const minSpan = minSpanR;
        const maxTight = s.halfW + 9.0;
        const maxTightR = (s.nm || '').includes('牛皮沙街') ? 22.0 : maxTight;
        const openExp = s.isCorner ? 3.2 : 3.6;
        if (dL >= minSpanL && dL <= maxTight) {
          s.csdiLeft = -(dL + 0.12);
          s.csdiHitL = true;
          s.csdiRawL = dL;
        } else if (dL > maxTight) {
          s.csdiLeft = -(s.halfW + openExp);
          s.csdiHitL = false;
          s.csdiRawL = null;
        } else {
          s.csdiLeft = -Math.max(s.halfW, dL + 0.12);
          s.csdiHitL = false;
          s.csdiRawL = null;
        }
        if (dR >= minSpanR && dR <= maxTightR) {
          s.csdiRight = dR + 0.12;
          s.csdiHitR = true;
          s.csdiRawR = dR;
        } else if (dR > maxTightR) {
          s.csdiRight = s.halfW + openExp;
          s.csdiHitR = false;
          s.csdiRawR = null;
        } else {
          s.csdiRight = Math.max(s.halfW, dR + 0.12);
          s.csdiHitR = false;
          s.csdiRawR = null;
        }

        // Prevent outbound & inbound carriageways from overlapping ONLY where real CSDI median kerb is missing or overshoots opposite road;
        // preserve real 1:1000 surveyed CSDI median kerbs so shared stretches (e.g. Sha Tin Wai Rd) match 麗豪線 identically!
        if (s.hasRouteOppositePass && Number.isFinite(s.oppCenterDist)) {
          const share = s.halfW / Math.max(2.0, s.halfW + (s.oppHalfW || s.halfW));
          const propRightCap = Math.max(2.8, s.oppCenterDist * share - 0.25);
          if (!s.csdiHitR || s.csdiRight > s.oppCenterDist - 1.2) {
            if (s.csdiRight > propRightCap) s.csdiRight = propRightCap;
            if (s.csdiRawR === null || s.csdiRawR > propRightCap) s.csdiRawR = propRightCap;
          }
        }
        // Inside roundabout apron, clamp inner-right edge strictly outside the circular central island
        if (rbCfg && isInsideRoundabout(s.x, s.z, 1.5)) {
          const distCenter = Math.hypot(s.x - rbCfg.x, s.z - rbCfg.z);
          const innerCap = Math.max(1.2, distCenter - rbCfg.r);
          if (s.csdiRight > innerCap) s.csdiRight = innerCap;
          if (s.csdiRawR === null || s.csdiRawR > innerCap) s.csdiRawR = innerCap;
        }

        // Always detect physical central median (oppMedL..oppMedR) for median caps & right-side traffic light poles!
        // Only synthesize opposite-carriageway asphalt/dashes (oppAsphL..oppAsphR) where the route itself doesn't already drive the opposite leg.
        s.oppMedL = null;
        s.oppMedR = null;
        s.oppAsphL = null;
        s.oppAsphR = null;
        if (
          (s.oppLanes || 0) === 0 &&
          !s.isCorner &&
          !isInsideRoundabout(s.x, s.z, 6.0) &&
          hitsR.length >= 2 &&
          dR >= minSpan
        ) {
          const medW = hitsR[1] - hitsR[0];
          if (medW >= 0.55 && medW <= 5.5 && (!s.hasRouteOppositePass || hitsR[1] < s.oppCenterDist - 1.5)) {
            s.oppMedL = hitsR[0];
            s.oppMedR = hitsR[1];
            if (!s.narrowRightMedian && !s.hasRouteOppositePass && hitsR.length >= 3) {
              const oppW = hitsR[2] - hitsR[1];
              if (oppW >= 4.8 && oppW <= 16.5) {
                s.oppAsphL = hitsR[1] - 0.12;
                s.oppAsphR = hitsR[2] + 0.12;
              }
            }
          }
        }
      }

      // Straight-Lane Taut-String Corridor Solver (per contiguous road & lane-count block):
      // Keeps running traffic lanes dead straight at standard HK widths past recessed bus stop bays, lay-bys & side-street openings,
      // while strictly staying inside real 1:1000 surveyed kerbs so Lane 1 is never pinched.
      {
        let bStart = 0;
        while (bStart < nLoop) {
          const s0 = samples[bStart];
          let bEnd = bStart + 1;
          while (
            bEnd < nLoop &&
            samples[bEnd].nLanes === s0.nLanes &&
            (samples[bEnd].oppLanes || 0) === (s0.oppLanes || 0) &&
            (samples[bEnd].nm || '') === (s0.nm || '')
          ) {
            bEnd++;
          }
          const bLen = bEnd - bStart;
          const nL = s0.nLanes || 1;
          const nomW = nL * (s0.laneW || 3.30);
          const minPerLane = nL === 1 ? 3.60 : 3.08;
          const maxPerLane = nL === 1 ? 4.40 : 3.55;

          // Estimate true running carriageway width using 25th percentile of two-sided kerb spans (immune to 25-65m bus stop bay bulges)
          const validSpans = [];
          for (let k = 0; k < bLen; k++) {
            const s = samples[bStart + k];
            if (s.csdiRawL !== null && s.csdiRawR !== null) {
              const span = s.csdiRawL + s.csdiRawR;
              if (span >= nL * 2.95) validSpans.push(span);
            }
          }
          let blockW = nomW;
          if (validSpans.length >= 3) {
            validSpans.sort((a, b) => a - b);
            const p25 = validSpans[Math.floor(validSpans.length * 0.25)];
            blockW = p25;
          } else if (validSpans.length > 0) {
            validSpans.sort((a, b) => a - b);
            blockW = validSpans[0];
          }
          blockW = Math.max(nL * minPerLane, Math.min(nL * maxPerLane, blockW));

          const wArr = new Float64Array(bLen);
          const lo = new Float64Array(bLen);
          const hi = new Float64Array(bLen);
          const mid = new Float64Array(bLen);

          for (let k = 0; k < bLen; k++) {
            const s = samples[bStart + k];
            const rawL = s.csdiRawL;
            const rawR = s.csdiRawR;
            let w = blockW;
            if (rawL !== null && rawR !== null) {
              const physAvail = Math.max(nL * 2.85, (rawL - 0.10) + (rawR - 0.10));
              if (physAvail < w) w = physAvail;
            }
            wArr[k] = w;
          }
          // Gently smooth local pinch width variations
          for (let pass = 0; pass < 4; pass++) {
            for (let k = 1; k < bLen - 1; k++) {
              wArr[k] = wArr[k - 1] * 0.25 + wArr[k] * 0.5 + wArr[k + 1] * 0.25;
            }
          }

          for (let k = 0; k < bLen; k++) {
            const s = samples[bStart + k];
            const halfWLoc = wArr[k] * 0.5;
            const rawL = s.csdiRawL;
            const rawR = s.csdiRawR;
            let lBound = rawL !== null ? (-(rawL - 0.10) + halfWLoc) : -99;
            let rBound = rawR !== null ? ((rawR - 0.10) - halfWLoc) : 99;
            if (lBound > rBound) {
              // Keep left kerb clean (protect Lane 1 bus lane) rather than pushing laneLeft behind the physical left kerb
              const c = 0.5 * (lBound + rBound);
              lBound = c;
              rBound = c;
            }
            lo[k] = lBound;
            hi[k] = rBound;
            mid[k] = Math.max(lBound, Math.min(rBound, 0));
          }

          // Taut-string Gauss-Seidel relaxation inside [lo, hi]:
          // Pulls lane centerline completely straight across bus stop bays, lay-bys & open junctions while respecting every physical kerb.
          if (bLen >= 2) {
            for (let iter = 0; iter < 160; iter++) {
              mid[0] = Math.max(lo[0], Math.min(hi[0], mid[1]));
              for (let k = 1; k < bLen - 1; k++) {
                const avg = 0.5 * (mid[k - 1] + mid[k + 1]);
                mid[k] = Math.max(lo[k], Math.min(hi[k], avg));
              }
              mid[bLen - 1] = Math.max(lo[bLen - 1], Math.min(hi[bLen - 1], mid[bLen - 2]));
              for (let k = bLen - 2; k >= 1; k--) {
                const avg = 0.5 * (mid[k - 1] + mid[k + 1]);
                mid[k] = Math.max(lo[k], Math.min(hi[k], avg));
              }
            }
          }

          for (let k = 0; k < bLen; k++) {
            const s = samples[bStart + k];
            const halfWLoc = wArr[k] * 0.5;
            s.laneLeft = mid[k] - halfWLoc;
            s.laneRight = mid[k] + halfWLoc;
            if (s.hasRouteOppositePass && Number.isFinite(s.oppCenterDist)) {
              const share = s.halfW / Math.max(2.0, s.halfW + (s.oppHalfW || s.halfW));
              const propCap = Math.max(2.8, s.oppCenterDist * share - 0.25);
              const capR = (s.csdiHitR && s.csdiRawR !== null && s.csdiRawR < s.oppCenterDist - 1.2)
                ? (s.csdiRawR - 0.10)
                : propCap;
              if (s.laneRight > capR) {
                const excess = s.laneRight - capR;
                s.laneRight = capR;
                s.laneLeft -= Math.min(excess, 1.8);
              }
            }
            // Hard-protect Lane 1 from ever starting behind a physical left kerb!
            if (s.csdiHitL && s.csdiRawL !== null) {
              const minSafeLeft = -(s.csdiRawL - 0.10);
              if (s.laneLeft < minSafeLeft) {
                s.laneLeft = minSafeLeft;
              }
            }
            // Hard-protect rightmost lane from ever extending past a physical right/median kerb!
            if (s.csdiHitR && s.csdiRawR !== null) {
              const maxSafeRight = s.csdiRawR - 0.10;
              if (s.laneRight > maxSafeRight) {
                const shift = s.laneRight - maxSafeRight;
                s.laneRight = maxSafeRight;
                if (!s.csdiHitL || s.csdiRawL === null) {
                  s.laneLeft -= shift;
                } else {
                  const minSafeLeft = -(s.csdiRawL - 0.10);
                  s.laneLeft = Math.max(minSafeLeft, s.laneLeft - shift);
                }
              }
            }
            // Ensure asphalt always covers the full running lane span cleanly without crossing median boundary
            if (s.csdiLeft > s.laneLeft - 0.15) s.csdiLeft = s.laneLeft - 0.15;
            if (s.csdiRight < s.laneRight + 0.15) s.csdiRight = s.laneRight + 0.15;
            if (s.hasRouteOppositePass && Number.isFinite(s.oppCenterDist)) {
              const share = s.halfW / Math.max(2.0, s.halfW + (s.oppHalfW || s.halfW));
              const propAsphCap = Math.max(2.95, s.oppCenterDist * share - 0.15);
              const asphCapR = (s.csdiHitR && s.csdiRawR !== null && s.csdiRawR < s.oppCenterDist - 1.2)
                ? (s.csdiRawR + 0.14)
                : propAsphCap;
              if (s.csdiRight > asphCapR) s.csdiRight = asphCapR;
            }
            if (rbCfg && isInsideRoundabout(s.x, s.z, 1.5)) {
              const innerCap = Math.max(1.2, Math.hypot(s.x - rbCfg.x, s.z - rbCfg.z) - rbCfg.r);
              if (s.csdiRight > innerCap) s.csdiRight = innerCap;
            }
          }
          bStart = bEnd;
        }
        // Sync closing loop sample
        if (nS > nLoop) {
          samples[nLoop].laneLeft = samples[0].laneLeft;
          samples[nLoop].laneRight = samples[0].laneRight;
          if (samples[nLoop].csdiLeft > samples[nLoop].laneLeft - 0.15) samples[nLoop].csdiLeft = samples[nLoop].laneLeft - 0.15;
          if (samples[nLoop].csdiRight < samples[nLoop].laneRight + 0.15) samples[nLoop].csdiRight = samples[nLoop].laneRight + 0.15;
        }
      }

      // Smooth short open-kerb asphalt gaps (<=24m, e.g. pedestrian crossings on slip roads like Garden Rivera 河畔花園)
      // so mainAsphalt hugs the real kerb line instead of shooting an 11m black spike onto the sidewalk!
      {
        const smoothAsphSide = (isLeft) => {
          let gStart = 0;
          while (gStart < nLoop) {
            const hit = isLeft ? samples[gStart].csdiHitL : samples[gStart].csdiHitR;
            if (hit) { gStart++; continue; }
            let gEnd = gStart + 1;
            while (gEnd < nLoop && !(isLeft ? samples[gEnd].csdiHitL : samples[gEnd].csdiHitR)) gEnd++;
            const prevIdx = gStart - 1;
            const nextIdx = gEnd < nLoop ? gEnd : -1;
            if (prevIdx >= 0 && nextIdx >= 0) {
              const gapLen = samples[nextIdx].dist - samples[prevIdx].dist;
              const isSlip = (samples[gStart].nm || '').includes('支路');
              let hasJTag = false;
              let hasNmChg = false;
              for (let k = gStart; k < gEnd; k++) {
                if (samples[k].j === 'intersection') hasJTag = true;
                if (k > prevIdx && (samples[k].nm || '') !== (samples[prevIdx].nm || '')) hasNmChg = true;
              }
              // Interpolate cleanly across slip-road pedestrian crossings & short non-crossroads kerb breaks
              if ((isSlip && gapLen <= 32) || (!hasJTag && !hasNmChg && gapLen <= 22)) {
                const v0 = isLeft ? samples[prevIdx].csdiLeft : samples[prevIdx].csdiRight;
                const v1 = isLeft ? samples[nextIdx].csdiLeft : samples[nextIdx].csdiRight;
                for (let k = gStart; k < gEnd; k++) {
                  const t = (samples[k].dist - samples[prevIdx].dist) / Math.max(0.01, gapLen);
                  const interp = v0 + (v1 - v0) * t;
                  if (isLeft) {
                    samples[k].csdiLeft = Math.min(interp, samples[k].laneLeft - 0.15);
                  } else {
                    samples[k].csdiRight = Math.max(interp, samples[k].laneRight + 0.15);
                  }
                }
              }
            }
            gStart = gEnd;
          }
        };
        smoothAsphSide(true);
        smoothAsphSide(false);
        if (nS > nLoop) {
          samples[nLoop].csdiLeft = samples[0].csdiLeft;
          samples[nLoop].csdiRight = samples[0].csdiRight;
        }
      }

      // Automatic Junction & Intersection Box Detector (useCsdi):
      // Stops all lane dividers, double white lines & yellow lines cleanly outside every intersection box (no stray lines inside junctions!).
      {
        const isRoundaboutArea = (s) => (s.nm || '').includes('迴旋處');
        for (let i = 0; i < nS; i++) {
          samples[i].inJunctionBox = false;
          samples[i].junctionStopEntry = false;
        }

        // 1. Explicit OSM junction=intersection tags (+ 1 sample padding to reach stop line)
        for (let i = 0; i < nLoop; i++) {
          const s = samples[i];
          if (s.j === 'intersection' && !isRoundaboutArea(s)) {
            s.inJunctionBox = true;
            if (i > 0 && !isRoundaboutArea(samples[i - 1])) samples[i - 1].inJunctionBox = true;
            if (i + 1 < nLoop && !isRoundaboutArea(samples[i + 1])) samples[i + 1].inJunctionBox = true;
          }
        }

        // 2. Real CSDI 1:1000 open intersection boxes (both left & right kerbs open, length <= 42m so bridges/underpasses stay marked)
        let oStart = 0;
        while (oStart < nLoop) {
          if (samples[oStart].csdiHitL || samples[oStart].csdiHitR || isRoundaboutArea(samples[oStart])) { oStart++; continue; }
          let oEnd = oStart + 1;
          while (oEnd < nLoop && !samples[oEnd].csdiHitL && !samples[oEnd].csdiHitR && !isRoundaboutArea(samples[oEnd])) oEnd++;
          const runLen = samples[Math.min(nLoop - 1, oEnd)].dist - samples[Math.max(0, oStart - 1)].dist;
          if (runLen <= 44) {
            for (let k = oStart; k < oEnd; k++) samples[k].inJunctionBox = true;
          }
          oStart = oEnd;
        }

        // 3. Street-to-street turning junctions & slip-road merge mouths (e.g. Garden Rivera slip road -> Sha Tin Wai Rd)
        for (let i = 0; i < nLoop - 1; i++) {
          const a = samples[i];
          const b = samples[i + 1];
          if ((a.nm || '') === (b.nm || '')) continue;
          if (isRoundaboutArea(a) || isRoundaboutArea(b)) continue;
          const isSlySlip = (a.nm || '').includes('小瀝源路左轉支路') || (b.nm || '').includes('小瀝源路左轉支路');
          const isSlipTransition = (a.nm || '').includes('支路') || (b.nm || '').includes('支路');
          const dCenter = a.dist;
          const halfPad = isSlySlip ? 4.0 : (isSlipTransition ? 10.5 : 13.5);
          for (let k = Math.max(0, i - 8); k <= Math.min(nLoop - 1, i + 8); k++) {
            const sk = samples[k];
            if (isRoundaboutArea(sk)) continue;
            if (Math.abs(sk.dist - dCenter) <= halfPad || (!isSlySlip && sk.isCorner && Math.abs(sk.dist - dCenter) <= 20)) {
              sk.inJunctionBox = true;
            }
          }
        }

        // 4. Explicit junctionCutouts
        for (let i = 0; i < nLoop; i++) {
          if (isInsideCutout(samples[i].x, samples[i].z, 0)) samples[i].inJunctionBox = true;
        }

        // 5. Mark clean HK white stop-bar positions right before entering each major intersection box
        let jStart = 0;
        while (jStart < nLoop) {
          if (!samples[jStart].inJunctionBox) { jStart++; continue; }
          let jEnd = jStart + 1;
          while (jEnd < nLoop && samples[jEnd].inJunctionBox) jEnd++;
          const boxLen = samples[Math.min(nLoop - 1, jEnd - 1)].dist - samples[jStart].dist;
          let hasMajor = boxLen >= 8.0;
          for (let k = jStart; k < jEnd && !hasMajor; k++) {
            if (samples[k].j === 'intersection') hasMajor = true;
            if (k > jStart && (samples[k].nm || '') !== (samples[k - 1].nm || '')) hasMajor = true;
          }
          const entryIdx = jStart - 1;
          if (
            hasMajor &&
            entryIdx >= 0 &&
            !samples[entryIdx].isTaper &&
            !(samples[entryIdx].nm || '').includes('支路') &&
            !isRoundaboutArea(samples[entryIdx])
          ) {
            samples[entryIdx].junctionStopEntry = true;
          }
          jStart = jEnd;
        }

        if (nS > nLoop) {
          samples[nLoop].inJunctionBox = samples[0].inJunctionBox;
          samples[nLoop].junctionStopEntry = samples[0].junctionStopEntry;
        }
      }

      // Clamp non-junction missing-kerb roadsides (e.g. Ngan Shing St hospital hoarding, Sha Tin Tau Rd, Tai Chung Kiu Rd riverbank)
      // tightly to the running lane edge instead of spilling 9m of unbound asphalt onto sidewalks/buildings!
      for (let i = 0; i < nS; i++) {
        const s = samples[i];
        s.synthKerbL = false;
        s.synthKerbR = false;
        if (!s.inJunctionBox) {
          if (!s.csdiHitL || s.csdiLeft < s.laneLeft - 4.6) {
            s.csdiHitL = false;
            s.csdiLeft = s.laneLeft - 0.16;
          }
          const maxRightPad = (s.nm || '').includes('牛皮沙街') ? 14.0 : 4.6;
          if (!s.csdiHitR || s.csdiRight > s.laneRight + maxRightPad) {
            s.csdiHitR = false;
            s.csdiRight = s.laneRight + 0.16;
          }
        }
      }

      // Official HKSAR Real Government Road-Width Kerb Alignment (Courses 13 & 14):
      // Preserves 100% of genuine LandsD CSDI 1:1000 narrow road widths (including tight 2.65-3.10 m real HK exam lanes)
      // with ZERO artificial widening. Only fixes genuine map-data gaps/mismatches using 2024 TD dTAD survey coordinates:
      //  (1) Missing CSDI kerbs (!csdiHitL / !csdiHitR): places road edge at surveyed 2024 TD yellow kerb line (DTAD_RST_ZONE_LINE +/- 0.28 m),
      //      or local measured TD lane-divider spacing if no yellow line exists (eliminating fake 0.44m synthetic kerb pinches).
      //  (2) Outdated CSDI kerbs physically crossed by 2024 TD surveyed yellow kerb lines (yLat strictly outside old CSDI kerb)
      //      or physically impassable (< 1.25 m from a forward painted arrow center): aligns strictly to the exact 2024 surveyed edge.
      if (!isSimplified && typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.whiteLines) {
        const tdData = window.SHATIN_TD_MARKINGS;
        const tdCell = 28;
        const addSegToGrid = (grid, x1, z1, x2, z2, tag) => {
          const dx = x2 - x1;
          const dz = z2 - z1;
          const len = Math.hypot(dx, dz);
          if (len < 0.25) return;
          const seg = [x1, z1, x2, z2, dx / len, dz / len, tag];
          const gx0 = Math.floor(Math.min(x1, x2) / tdCell);
          const gx1 = Math.floor(Math.max(x1, x2) / tdCell);
          const gz0 = Math.floor(Math.min(z1, z2) / tdCell);
          const gz1 = Math.floor(Math.max(z1, z2) / tdCell);
          for (let gx = gx0; gx <= gx1; gx++) {
            for (let gz = gz0; gz <= gz1; gz++) {
              const key = `${gx},${gz}`;
              let bucket = grid.get(key);
              if (!bucket) { bucket = []; grid.set(key, bucket); }
              bucket.push(seg);
            }
          }
        };

        // 1. Official 2024 TD yellow kerbside lines (DTAD_RST_ZONE_LINE: painted ~0.28 m inside actual 2024 kerb)
        const tdYellowGrid = new Map();
        const tdYellowLines = tdData.yellowLines || [];
        for (let yi = 0; yi < tdYellowLines.length; yi++) {
          const pts = tdYellowLines[yi][1];
          if (!pts || pts.length < 2) continue;
          for (let k = 0; k < pts.length - 1; k++) {
            addSegToGrid(tdYellowGrid, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], tdYellowLines[yi][0]);
          }
        }

        // 2. Official 2024 TD interior lane dividers (ONLY true running-lane dashed dividers N/N2/W — never kerbside S/BAY/B/DW)
        const tdDivGrid = new Map();
        const tdWhiteLines = tdData.whiteLines || [];
        for (let wi = 0; wi < tdWhiteLines.length; wi++) {
          const st = tdWhiteLines[wi][0];
          if (st !== 'N' && st !== 'N2' && st !== 'W') continue;
          const pts = tdWhiteLines[wi][1];
          if (!pts || pts.length < 2) continue;
          for (let k = 0; k < pts.length - 1; k++) {
            addSegToGrid(tdDivGrid, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], st);
          }
        }

        // 3. Official 2024 TD forward directional arrows (used strictly to catch physically impassable < 1.25 m kerb overlaps)
        const tdArrGrid = new Map();
        const tdArrows = tdData.arrows || [];
        const VALID_ARR = { S: 1, L: 1, R: 1, SL: 1, SR: 1, LR: 1, SLR: 1, ML: 1, MR: 1 };
        for (let ai = 0; ai < tdArrows.length; ai++) {
          const a = tdArrows[ai];
          if (!VALID_ARR[a[2]]) continue;
          const rad = a[3] * (Math.PI / 180.0);
          const entry = [a[0], a[1], Math.cos(rad), -Math.sin(rad)];
          const key = `${Math.floor(a[0] / tdCell)},${Math.floor(a[1] / tdCell)}`;
          let bucket = tdArrGrid.get(key);
          if (!bucket) { bucket = []; tdArrGrid.set(key, bucket); }
          bucket.push(entry);
        }

        const isCustomSvCorner = (x, z) => (
          (x >= -248 && x <= -168 && z >= -125 && z <= -25) ||
          (x >= -334 && x <= -315 && z >= 198 && z <= 214) ||
          (x >= -760 && x <= -720 && z >= -668 && z <= -640) ||
          (x >= -1610 && x <= -1588 && z >= 240 && z <= 270) ||
          (x >= -590 && x <= -555 && z >= 455 && z <= 495)
        );

        const rayParallelSegs = (grid, s, minLat, maxLat, minPar) => {
          const gx = Math.floor(s.x / tdCell);
          const gz = Math.floor(s.z / tdCell);
          const hits = [];
          for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const segs = grid.get(`${gx + ox},${gz + oz}`);
              if (!segs) continue;
              for (let k = 0; k < segs.length; k++) {
                const seg = segs[k];
                if (Math.abs(seg[4] * s.tx + seg[5] * s.tz) < minPar) continue;
                const vx = seg[2] - seg[0];
                const vz = seg[3] - seg[1];
                const denom = s.rx * vz - s.rz * vx;
                if (Math.abs(denom) < 1e-8) continue;
                const rx = seg[0] - s.x;
                const rz = seg[1] - s.z;
                const t = (rx * vz - rz * vx) / denom;
                if (t < minLat || t > maxLat) continue;
                const u = (rx * s.rz - rz * s.rx) / denom;
                if (u >= -0.02 && u <= 1.02) hits.push(t);
              }
            }
          }
          hits.sort((a, b) => a - b);
          const dedup = [];
          for (let i = 0; i < hits.length; i++) {
            if (dedup.length === 0 || hits[i] - dedup[dedup.length - 1] > 0.20) dedup.push(hits[i]);
          }
          return dedup;
        };

        const expL = new Float64Array(nLoop);
        const expR = new Float64Array(nLoop);

        for (let i = 0; i < nLoop; i++) {
          const s = samples[i];
          if (s.inJunctionBox || (s.nm || '').includes('迴旋處') || isInsideRoundabout(s.x, s.z, 3.0) || isInsideCutout(s.x, s.z, 0.5) || isCustomSvCorner(s.x, s.z)) {
            continue;
          }
          const cL = s.csdiLeft;
          const cR = s.csdiRight;
          const allowRight = ((s.oppLanes || 0) === 0);

          let maxR = cR + 3.6;
          if (s.oppAsphL !== null) maxR = Math.min(maxR, s.oppAsphL - 0.55);
          if (s.oppMedR !== null) maxR = Math.min(maxR, s.oppMedR - 0.45);
          if (s.hasRouteOppositePass && Number.isFinite(s.oppCenterDist)) {
            const oppShare = Math.max(0.50, s.halfW / Math.max(2.0, s.halfW + (s.oppHalfW || s.halfW)));
            const oppClearCap = Math.max(s.oppCenterDist * oppShare - 0.25, s.oppCenterDist - Math.max(4.4, (s.oppHalfW || 3.3) + 0.65));
            maxR = Math.min(maxR, oppClearCap);
          }

          let rightSearchCap = Math.min(cR + 0.45, maxR);
          if (allowRight && s.oppMedL !== null) rightSearchCap = Math.min(rightSearchCap, s.oppMedL + 0.35);
          const leftSearchCap = cL - 0.45;

          // Surveyed interior dashed lane dividers inside this carriageway & local real lane spacing
          const divs = rayParallelSegs(tdDivGrid, s, leftSearchCap, rightSearchCap, 0.82);
          let localLaneW = 3.05;
          if (divs.length >= 2) {
            const spans = [];
            for (let k = 1; k < divs.length; k++) {
              const sp = divs[k] - divs[k - 1];
              if (sp >= 2.65 && sp <= 4.10) spans.push(sp);
            }
            if (spans.length > 0) {
              spans.sort((a, b) => a - b);
              localLaneW = Math.max(2.85, Math.min(3.30, spans[Math.floor(spans.length / 2)]));
            }
          }

          // Surveyed 2024 TD yellow kerbside lines strictly outside old/missing kerb (within 3.4m so unrelated streets are ignored)
          const yHitsL = rayParallelSegs(tdYellowGrid, s, cL - 3.4, cL - 0.08, 0.80);
          const yHitsR = allowRight ? rayParallelSegs(tdYellowGrid, s, cR + 0.08, Math.min(cR + 3.4, maxR - 0.28), 0.80) : [];

          // Forward directional arrows inside carriageway (only to guard against physically impassable < 1.25 m kerb cuts)
          const gx = Math.floor(s.x / tdCell);
          const gz = Math.floor(s.z / tdCell);
          let minArrLat = Infinity;
          let maxArrLat = -Infinity;
          for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const arrs = tdArrGrid.get(`${gx + ox},${gz + oz}`);
              if (!arrs) continue;
              for (let k = 0; k < arrs.length; k++) {
                const a = arrs[k];
                if (a[2] * s.tx + a[3] * s.tz < 0.82) continue;
                const dx = a[0] - s.x;
                const dz = a[1] - s.z;
                if (Math.abs(dx * s.tx + dz * s.tz) > 5.0) continue;
                const lat = dx * s.rx + dz * s.rz;
                if (lat < leftSearchCap || lat > rightSearchCap) continue;
                if (lat < minArrLat) minArrLat = lat;
                if (lat > maxArrLat) maxArrLat = lat;
              }
            }
          }

          // --- LEFT SIDE (pure real data: ZERO widening on valid real CSDI kerbs!) ---
          let reqL = cL;
          // 1. If 2024 government yellow kerb line sits strictly outside old/missing left edge -> exact 2024 kerb = yLat - 0.50 m
          //    (TD 1:1000 cartographic DTAD_RST_ZONE_LINE sits median 0.55 m inward from LandsD B1000 kerbs)
          if (yHitsL.length > 0) {
            // Take the yellow line closest to the carriageway edge (highest lat < cL - 0.08)
            const yOutL = yHitsL[yHitsL.length - 1];
            // Only accept if reasonably adjacent to our leftmost lane (never jump across a green strip to a side street)
            const refInnerL = divs.length > 0 ? divs[0] : (minArrLat < Infinity ? minArrLat + 1.5 : 0);
            if (refInnerL - yOutL <= 4.35) {
              reqL = Math.min(reqL, yOutL - 0.50);
            }
          }
          // 2. If CSDI kerb is MISSING (!csdiHitL), prevent synthetic kerb from cutting into a real TD outer lane
          if (!s.csdiHitL) {
            if (divs.length > 0) reqL = Math.min(reqL, divs[0] - localLaneW);
            if (minArrLat < Infinity) reqL = Math.min(reqL, minArrLat - (localLaneW * 0.5));
          } else {
            // Real CSDI kerb exists: NEVER artificially widen valid narrow lanes (>= 2.50 m)!
            // Only fix physically impassable data glitches where a 2024 painted arrow center is < 1.25 m from old kerb
            if (minArrLat < Infinity && (minArrLat - reqL) < 1.25) {
              reqL = Math.min(reqL, minArrLat - 1.45);
            }
          }
          reqL = Math.max(reqL, cL - 3.6);

          // --- RIGHT SIDE (pure real data: ZERO widening on valid real CSDI kerbs!) ---
          let reqR = cR;
          if (yHitsR.length > 0) {
            const yOutR = yHitsR[0];
            const refInnerR = divs.length > 0 ? divs[divs.length - 1] : (maxArrLat > -Infinity ? maxArrLat - 1.5 : 0);
            if (yOutR - refInnerR <= 4.35) {
              reqR = Math.max(reqR, yOutR + 0.50);
            }
          }
          if (!s.csdiHitR) {
            if (divs.length > 0) reqR = Math.max(reqR, divs[divs.length - 1] + localLaneW);
            if (maxArrLat > -Infinity) reqR = Math.max(reqR, maxArrLat + (localLaneW * 0.5));
          } else {
            if (maxArrLat > -Infinity && (reqR - maxArrLat) < 1.25) {
              reqR = Math.max(reqR, maxArrLat + 1.45);
            }
          }
          reqR = Math.min(reqR, maxR);

          if (reqL < cL - 0.05) expL[i] = cL - reqL;
          if (reqR > cR + 0.05) expR[i] = reqR - cR;
        }

        // Light 1-pass feathering ONLY at entry/exit of real alignment patches so transitions stay smooth without widening neighbors
        const smoothExp = (arr) => {
          const tmp = new Float64Array(nLoop);
          for (let i = 0; i < nLoop; i++) {
            const s = samples[i];
            if (s.inJunctionBox || (s.nm || '').includes('迴旋處') || isCustomSvCorner(s.x, s.z)) {
              tmp[i] = 0;
              continue;
            }
            const v = arr[i];
            const p = (i > 0 && (samples[i - 1].nm || '') === (s.nm || '') && !samples[i - 1].inJunctionBox) ? arr[i - 1] : 0;
            const n = (i + 1 < nLoop && (samples[i + 1].nm || '') === (s.nm || '') && !samples[i + 1].inJunctionBox) ? arr[i + 1] : 0;
            tmp[i] = Math.max(v, 0.45 * Math.max(p, n));
          }
          for (let i = 0; i < nLoop; i++) arr[i] = tmp[i];
        };
        smoothExp(expL);
        smoothExp(expR);

        // Apply exact real-data alignment to samples (strictly preserving physical medians & opposite carriageways)
        const calibGrid = new Map();
        const calibCell = 22;
        for (let i = 0; i < nLoop; i++) {
          const s = samples[i];
          let dL = expL[i];
          let dR = expR[i];
          if (dR > 0) {
            let maxR = s.csdiRight + 3.6;
            if (s.oppAsphL !== null) maxR = Math.min(maxR, s.oppAsphL - 0.55);
            if (s.oppMedR !== null) maxR = Math.min(maxR, s.oppMedR - 0.45);
            if (s.hasRouteOppositePass && Number.isFinite(s.oppCenterDist)) {
              const oppShare = Math.max(0.50, s.halfW / Math.max(2.0, s.halfW + (s.oppHalfW || s.halfW)));
              const oppClearCap = Math.max(s.oppCenterDist * oppShare - 0.25, s.oppCenterDist - Math.max(4.4, (s.oppHalfW || 3.3) + 0.65));
              maxR = Math.min(maxR, oppClearCap);
            }
            dR = Math.max(0, Math.min(dR, maxR - s.csdiRight));
          }
          s.tdExpL = dL;
          s.tdExpR = dR;
          s.tdSafeL = s.csdiLeft - dL;
          s.tdSafeR = s.csdiRight + dR;
          if (dL > 0.02) {
            s.csdiLeft = s.tdSafeL;
            if (s.laneLeft > s.tdSafeL + 0.16) s.laneLeft = s.tdSafeL + 0.16;
          }
          if (dR > 0.02) {
            s.csdiRight = s.tdSafeR;
            if (s.laneRight < s.tdSafeR - 0.16) s.laneRight = s.tdSafeR - 0.16;
            if (s.oppMedL !== null && s.oppMedR !== null && s.csdiRight > s.oppMedL) {
              s.oppMedL = Math.min(s.oppMedR - 0.30, s.csdiRight);
            }
          }
          if (dL > 0.02 || dR > 0.02) {
            const key = `${Math.floor(s.x / calibCell)},${Math.floor(s.z / calibCell)}`;
            let bucket = calibGrid.get(key);
            if (!bucket) { bucket = []; calibGrid.set(key, bucket); }
            bucket.push(s);
          }
        }
        if (nS > nLoop) {
          samples[nLoop].csdiLeft = samples[0].csdiLeft;
          samples[nLoop].csdiRight = samples[0].csdiRight;
          samples[nLoop].laneLeft = samples[0].laneLeft;
          samples[nLoop].laneRight = samples[0].laneRight;
        }

        // Push ONLY intruding older CSDI kerb & island vertices cleanly outside calibrated [tdSafeL, tdSafeR]
        if (calibGrid.size > 0) {
          const findCalibSample = (px, pz, maxAlong) => {
            const gx = Math.floor(px / calibCell);
            const gz = Math.floor(pz / calibCell);
            let bestS = null;
            let bestLat = 0;
            let bestD2 = Infinity;
            for (let ox = -1; ox <= 1; ox++) {
              for (let oz = -1; oz <= 1; oz++) {
                const bucket = calibGrid.get(`${gx + ox},${gz + oz}`);
                if (!bucket) continue;
                for (let k = 0; k < bucket.length; k++) {
                  const s = bucket[k];
                  const dx = px - s.x;
                  const dz = pz - s.z;
                  const along = dx * s.tx + dz * s.tz;
                  if (Math.abs(along) > maxAlong) continue;
                  const lat = dx * s.rx + dz * s.rz;
                  if (lat <= s.tdSafeL + 0.02 || lat >= s.tdSafeR - 0.02) continue;
                  const d2 = dx * dx + dz * dz;
                  if (d2 < bestD2) {
                    bestD2 = d2;
                    bestS = s;
                    bestLat = lat;
                  }
                }
              }
            }
            return bestS ? { s: bestS, lat: bestLat } : null;
          };

          const nearAnyCalib = (px, pz) => {
            const gx = Math.floor(px / calibCell);
            const gz = Math.floor(pz / calibCell);
            for (let ox = -1; ox <= 1; ox++) {
              for (let oz = -1; oz <= 1; oz++) {
                if (calibGrid.has(`${gx + ox},${gz + oz}`)) return true;
              }
            }
            return false;
          };

          const pushVertexIfIntruding = (p) => {
            if (isCustomSvCorner(p[0], p[1])) return p;
            const hit = findCalibSample(p[0], p[1], 3.8);
            if (!hit) return p;
            const s = hit.s;
            const lat = hit.lat;
            const mid = 0.5 * (s.tdSafeL + s.tdSafeR);
            if (lat < mid && s.tdExpL > 0.02) {
              const shift = (s.tdSafeL - 0.08) - lat;
              return [p[0] + s.rx * shift, p[1] + s.rz * shift];
            }
            if (lat >= mid && s.tdExpR > 0.02) {
              const targetR = s.tdSafeR + 0.08;
              if (s.oppAsphL !== null && targetR >= s.oppAsphL - 0.35) return p;
              if (s.oppMedR !== null && targetR >= s.oppMedR - 0.30) return p;
              const shift = targetR - lat;
              return [p[0] + s.rx * shift, p[1] + s.rz * shift];
            }
            return p;
          };

          // Subdivide long CSDI kerb segments near calibrated stretches so mid-spans never sag into widened outer lanes
          for (let ci = 0; ci < routeCsdiKerbs.length; ci++) {
            const ch = routeCsdiKerbs[ci];
            if (!ch || ch.length < 2) continue;
            let touched = false;
            const sub = [ch[0]];
            for (let k = 0; k < ch.length - 1; k++) {
              const a = ch[k];
              const b = ch[k + 1];
              const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
              if (segLen > 4.5 && nearAnyCalib(0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1]))) {
                const steps = Math.ceil(segLen / 3.5);
                for (let st = 1; st < steps; st++) {
                  const t = st / steps;
                  sub.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
                }
                touched = true;
              }
              sub.push(b);
            }
            const dispX = new Float64Array(sub.length);
            const dispZ = new Float64Array(sub.length);
            let anyMoved = false;
            for (let k = 0; k < sub.length; k++) {
              const np = pushVertexIfIntruding(sub[k]);
              if (np !== sub[k]) {
                dispX[k] = np[0] - sub[k][0];
                dispZ[k] = np[1] - sub[k][1];
                anyMoved = true;
                touched = true;
              }
            }
            if (anyMoved && sub.length >= 3) {
              // Feather displacement transitions into adjacent unpushed kerb vertices so kerbs never make sharp steps
              for (let pass = 0; pass < 2; pass++) {
                const nx = new Float64Array(dispX);
                const nz = new Float64Array(dispZ);
                for (let k = 1; k < sub.length - 1; k++) {
                  const mCur = Math.hypot(dispX[k], dispZ[k]);
                  if (mCur < 0.02) {
                    const ax = 0.35 * (dispX[k - 1] + dispX[k + 1]);
                    const az = 0.35 * (dispZ[k - 1] + dispZ[k + 1]);
                    nx[k] = ax;
                    nz[k] = az;
                  }
                }
                dispX.set(nx);
                dispZ.set(nz);
              }
            }
            const out = new Array(sub.length);
            for (let k = 0; k < sub.length; k++) {
              out[k] = (dispX[k] !== 0 || dispZ[k] !== 0)
                ? [sub[k][0] + dispX[k], sub[k][1] + dispZ[k]]
                : sub[k];
            }
            if (touched) routeCsdiKerbs[ci] = out;
          }

          // Push intruding CSDI island edges cleanly outside calibrated outer lanes while preserving valid non-collapsed islands
          for (let ii = 0; ii < routeCsdiIslands.length; ii++) {
            const ring = routeCsdiIslands[ii];
            if (!ring || ring.length < 3) continue;
            if (!nearAnyCalib(ring[0][0], ring[0][1])) continue;
            let changed = false;
            const sub = [];
            for (let k = 0; k < ring.length; k++) {
              const a = ring[k];
              const b = ring[(k + 1) % ring.length];
              sub.push(a);
              const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
              if (segLen > 4.5) {
                const steps = Math.ceil(segLen / 3.5);
                for (let st = 1; st < steps; st++) {
                  const t = st / steps;
                  sub.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
                }
              }
            }
            const out = sub.map((p) => {
              const np = pushVertexIfIntruding(p);
              if (np !== p) changed = true;
              return np;
            });
            if (changed) {
              let aOrig = 0, aNew = 0;
              for (let k = 0; k < ring.length; k++) {
                const p1 = ring[k], p2 = ring[(k + 1) % ring.length];
                aOrig += p1[0] * p2[1] - p2[0] * p1[1];
              }
              for (let k = 0; k < out.length; k++) {
                const p1 = out[k], p2 = out[(k + 1) % out.length];
                aNew += p1[0] * p2[1] - p2[0] * p1[1];
              }
              if (aOrig * aNew > 0 && Math.abs(aNew) > 1.5) {
                routeCsdiIslands[ii] = out;
              }
            }
          }
        }
      }

      // Single flat non-overlapping concrete urban basin plane (only when Open3Dhk TERRAIN is not bundled)
      if (!useOpen3DhkWorld) {
        const bnd = cfg.bounds || { minX: -2800, maxX: 300, minZ: -900, maxZ: 1500 };
        const cityW = (bnd.maxX - bnd.minX) + 500;
        const cityD = (bnd.maxZ - bnd.minZ) + 500;
        const cityGround = new THREE.Mesh(
          new THREE.PlaneGeometry(cityW, cityD),
          new THREE.MeshLambertMaterial({ color: 0x9ca3af, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 })
        );
        cityGround.rotation.x = -Math.PI / 2;
        cityGround.position.set((bnd.minX + bnd.maxX) / 2, -0.06, (bnd.minZ + bnd.maxZ) / 2);
        roadGroup.add(cityGround);
      }

      // Exact surveyed-width dark asphalt carriageway
      const mainAsphalt = buildVariableRibbon(samples, (s) => s.csdiLeft, (s) => s.csdiRight, 0.004, asphaltMat);
      if (mainAsphalt) roadGroup.add(mainAsphalt);

      // Clean paved merge aprons & Street-View-accurate 3D junction details across 5 key Sha Tin junctions:
      // 1) 源順圍 × 源康街 (3+2 + 安全島 + HK Keep-Left bollards + tactile crossing)
      // 2) 源康街 → 小瀝源路西行 (smooth K126 corner, junction crossing island, yellow crossing, double yellow lines)
      // 3) 小瀝源路左轉支路 → 大涌橋路 (wide seamless merge apron, curved dashed merge line, yellow crossing, railing & bus stop)
      // 4) 河畔花園左轉支路 → 沙田圍路 (bridged smooth left kerb, W-beam guardrail, white stop line & merge chevron island)
      // 5) 沙田圍路 → 銀城街 (smooth K60 corner, double yellow lines, railing, yellow crossing & stop line)
      if (cfg.id === 'laiho' || cfg.id === 'suntinwai') {
        const apronMat = new THREE.MeshLambertMaterial({ map: hkAsphaltTex, color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
        const islandTopMat = new THREE.MeshLambertMaterial({ map: getHkPavingConcreteTexture(), color: 0xe2e8f0 });
        const islandSideMat = new THREE.MeshLambertMaterial({ map: getHkGraniteKerbTexture(), color: 0xb8c2cf });
        const tactileYellowMat = new THREE.MeshLambertMaterial({ color: 0xf0bc18 });
        const railSteelMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
        const brickWalkMat = new THREE.MeshLambertMaterial({ color: 0x9f4a3c, side: THREE.DoubleSide });
        const bollardAmberMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
        const bollardDarkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
        const bollardYellowMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
        const bollardWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        const bollardBlueMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });

        const addApronQuad = (pts, mat = apronMat, y = 0.001) => {
          const tile = 7.5;
          const pos = new Float32Array([
            pts[0][0], y, pts[0][1], pts[1][0], y, pts[1][1], pts[2][0], y, pts[2][1],
            pts[0][0], y, pts[0][1], pts[2][0], y, pts[2][1], pts[3][0], y, pts[3][1]
          ]);
          const uvs = new Float32Array([
            pts[0][0] / tile, pts[0][1] / tile, pts[1][0] / tile, pts[1][1] / tile, pts[2][0] / tile, pts[2][1] / tile,
            pts[0][0] / tile, pts[0][1] / tile, pts[2][0] / tile, pts[2][1] / tile, pts[3][0] / tile, pts[3][1] / tile
          ]);
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
          geo.computeVertexNormals();
          roadGroup.add(new THREE.Mesh(geo, mat));
        };

        const addFlatStrip = (x1, z1, x2, z2, w, mat, y = 0.029) => {
          const len = Math.hypot(x2 - x1, z2 - z1);
          if (len < 0.05) return;
          const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
          m.rotation.x = -Math.PI / 2;
          m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
          m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
          roadGroup.add(m);
        };

        // Paint HK yellow-striped pedestrian crossing (黃間行人過路處) + white stud dots from pA to pB across the carriageway
        const addYellowPedCrossing = (pA, pB, crossWidth = 3.4) => {
          const dx = pB[0] - pA[0];
          const dz = pB[1] - pA[1];
          const span = Math.hypot(dx, dz);
          if (span < 2.0) return;
          const ux = dx / span;
          const uz = dz / span;
          const nx = -uz;
          const nz = ux;
          const pitch = 0.80;
          const count = Math.floor(span / pitch);
          for (let i = 0; i < count; i++) {
            const d = (i + 0.5) * pitch;
            const cx = pA[0] + ux * d;
            const cz = pA[1] + uz * d;
            addFlatStrip(cx - nx * (crossWidth * 0.48), cz - nz * (crossWidth * 0.48), cx + nx * (crossWidth * 0.48), cz + nz * (crossWidth * 0.48), 0.38, yellowMat, 0.029);
          }
          // Flanking white metal crossing stud dots
          for (let d = 0.4; d <= span - 0.3; d += 0.95) {
            const cx = pA[0] + ux * d;
            const cz = pA[1] + uz * d;
            [-1, 1].forEach((sgn) => {
              const sx = cx + nx * (sgn * (crossWidth * 0.5 + 0.16));
              const sz = cz + nz * (sgn * (crossWidth * 0.5 + 0.16));
              const stud = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), whiteMat);
              stud.rotation.x = -Math.PI / 2;
              stud.position.set(sx, 0.030, sz);
              roadGroup.add(stud);
            });
          }
        };

        // Offset polyline by signed lateral distance (+right / -left along chain direction)
        const offsetPolyline = (pts, off) => pts.map((p, i) => {
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(pts.length - 1, i + 1)];
          const tx = next[0] - prev[0];
          const tz = next[1] - prev[1];
          const l = Math.hypot(tx, tz) || 1;
          return [p[0] + (-tz / l) * off, p[1] + (tx / l) * off];
        });

        const addLineAlongPoly = (pts, w, mat, y = 0.028) => {
          for (let i = 0; i < pts.length - 1; i++) {
            addFlatStrip(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, mat, y);
          }
        };

        // Tubular HK grey pedestrian steel railing along a polyline (strictly behind kerb!)
        const addPedRailing = (pts, height = 0.95) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (segL < 0.25) continue;
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
            [height, height * 0.55].forEach((ry) => {
              const bar = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.04, 0.05, 0.05), railSteelMat);
              bar.position.set((a[0] + b[0]) / 2, ry, (a[1] + b[1]) / 2);
              bar.rotation.y = -ang;
              roadGroup.add(bar);
            });
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, height, 6), railSteelMat);
            post.position.set(a[0], height / 2, a[1]);
            roadGroup.add(post);
          }
        };

        // W-beam metal highway guardrail behind curved slip-road kerb (e.g. Garden Rivera)
        const addWBeamGuardrail = (pts) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (segL < 0.25) continue;
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
            const beam = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.06, 0.26, 0.08), railSteelMat);
            beam.position.set((a[0] + b[0]) / 2, 0.62, (a[1] + b[1]) / 2);
            beam.rotation.y = -ang;
            roadGroup.add(beam);
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), islandSideMat);
            post.position.set(a[0], 0.36, a[1]);
            roadGroup.add(post);
          }
        };

        // Authentic HK Illuminated Keep-Left Bollard (amber/white column + blue Keep-Left disc) or Yellow Refuge Bollard
        const addHkRefugeBollard = (bx, bz, facingYaw, style = 'keepLeft') => {
          const g = new THREE.Group();
          if (style === 'keepLeft') {
            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.62, 12), bollardAmberMat);
            base.position.y = 0.51;
            g.add(base);
            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.18, 12), bollardWhiteMat);
            collar.position.y = 0.88;
            g.add(collar);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.175, 0.10, 12), bollardDarkMat);
            cap.position.y = 1.02;
            g.add(cap);
            const disc = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), bollardBlueMat);
            disc.position.set(0, 0.88, 0.182);
            g.add(disc);
            const arrow = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.042), bollardWhiteMat);
            arrow.position.set(0, 0.88, 0.186);
            arrow.rotation.z = Math.PI / 4;
            g.add(arrow);
          } else {
            // Sleek yellow/black HK refuge island shield bollard (photo-1 & photo-3)
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.26), bollardDarkMat);
            foot.position.y = 0.24;
            g.add(foot);
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.26), bollardDarkMat);
            body.position.y = 0.66;
            g.add(body);
            const panel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.20), bollardYellowMat);
            panel.position.y = 0.68;
            g.add(panel);
          }
          g.position.set(bx, 0, bz);
          g.rotation.y = facingYaw;
          roadGroup.add(g);
        };

        // Helper: Rounded concrete pedestrian refuge island (安全島) with registered curb polygon
        const addRefugeIslandSection = (ox, oz, ux, uz, s0, s1, latCenter, width = 1.40, h = 0.20) => {
          const rx = -uz;
          const rz = ux;
          const len = Math.max(0.8, s1 - s0);
          const sm = (s0 + s1) * 0.5;
          const cx = ox + ux * sm + rx * latCenter;
          const cz = oz + uz * sm + rz * latCenter;
          const yaw = -Math.atan2(uz, ux);
          const halfW = width * 0.5;
          const coreLen = Math.max(0.2, len - width);
          const g = new THREE.Group();
          const body = new THREE.Mesh(new THREE.BoxGeometry(coreLen, h, width), [islandSideMat, islandSideMat, islandTopMat, islandSideMat, islandSideMat, islandSideMat]);
          body.position.y = h / 2;
          g.add(body);
          [-coreLen * 0.5, coreLen * 0.5].forEach((endX) => {
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(halfW, halfW, h, 14), [islandSideMat, islandTopMat, islandSideMat]);
            cap.position.set(endX, h / 2, 0);
            g.add(cap);
          });
          g.position.set(cx, 0, cz);
          g.rotation.y = yaw;
          roadGroup.add(g);
          // Register bounding rectangle in extraCurbs for live mirror clearance & curb-hit detection
          const c0 = { x: ox + ux * s0 + rx * (latCenter - halfW), z: oz + uz * s0 + rz * (latCenter - halfW) };
          const c1 = { x: ox + ux * s1 + rx * (latCenter - halfW), z: oz + uz * s1 + rz * (latCenter - halfW) };
          const c2 = { x: ox + ux * s1 + rx * (latCenter + halfW), z: oz + uz * s1 + rz * (latCenter + halfW) };
          const c3 = { x: ox + ux * s0 + rx * (latCenter + halfW), z: oz + uz * s0 + rz * (latCenter + halfW) };
          extraCurbs.push([c0, c1, c2, c3, c0]);
        };

        const hasTdFullWhite = !!(typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.whiteLines && window.SHATIN_TD_MARKINGS.whiteLines.length > 0);
        const hasTdFullYellow = !!(typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.yellowLines && window.SHATIN_TD_MARKINGS.yellowLines.length > 0);
        const hasTdSignals = !!(typeof window !== 'undefined' && window.SHATIN_TD_SIGNALS);

        // ===== 4. GARDEN RIVERA (河畔花園左轉支路 → 沙田圍路) — shared by 麗豪線 & 新田圍線 =====
        // Tai Chung Kiu Rd continuing SW past the splitter island (strictly west of Garden Rivera kerb)
        addApronQuad([[-1603.5, 232.0], [-1618.5, 226.5], [-1636.0, 266.0], [-1611.0, 269.0]]);
        // Sha Tin Wai Rd arriving from NW into the slip-road merge mouth (strictly west of Garden Rivera kerb)
        addApronQuad([[-1636.0, 240.0], [-1602.5, 249.0], [-1599.5, 270.0], [-1632.0, 278.0]]);
        // Seamless asphalt fill along the bridged Garden Rivera left-turn curve (K0[13] -> K35[6])
        addApronQuad([[-1596.0, 244.0], [-1605.0, 246.0], [-1604.5, 263.5], [-1592.0, 266.5]]);
        {
          const grLeftCurve = smoothSubdivideCorner([
            [-1593.5, 243.6], [-1597.70, 249.70], [-1597.70, 250.42], [-1598.23, 251.61],
            [-1598.54, 252.85], [-1598.62, 254.14], [-1598.49, 255.45], [-1598.34, 256.03],
            [-1597.88, 257.26], [-1597.45, 258.15], [-1596.50, 260.60], [-1591.40, 266.80]
          ], 0, 11, 2);
          // Single yellow kerbside line on asphalt (skip when official TD yellow lines loaded) & W-beam guardrail behind kerb (-0.55m)
          if (!hasTdFullYellow) {
            addLineAlongPoly(offsetPolyline(grLeftCurve, 0.26), 0.14, yellowMat, 0.028);
          }
          addWBeamGuardrail(offsetPolyline(grLeftCurve, -0.55));
          // Crisp white stop line across the 1-lane slip road right at NT050 traffic light (skip if official TD RM1011 loaded)
          if (!hasTdSignals) {
            addFlatStrip(-1598.6, 251.0, -1603.4, 251.8, 0.34, whiteMat, 0.029);
          }
          // Painted white hatched merge chevron outline on Sha Tin Wai Rd right outside slip-road mouth (Photo 5)
          addFlatStrip(-1604.0, 259.2, -1599.2, 264.8, 0.20, whiteMat, 0.028);
          addFlatStrip(-1604.0, 259.2, -1601.5, 266.5, 0.20, whiteMat, 0.028);
          addFlatStrip(-1601.5, 266.5, -1599.2, 264.8, 0.20, whiteMat, 0.028);
        }

        if (cfg.id === 'laiho') {
          // ===== 0. 牛皮沙街 → 轉入 源順圍 安全島 (Yuen Shun Circuit Entrance Staggered Pedestrian Refuge Island) =====
          // Raised SW & NE island halves (T7-SE-12C 1108689077 & 1108689080) are in routeCsdiIslands; add dropped tactile pad & HK Keep-Left bollards
          {
            const ysUx = 0.8088, ysUz = -0.5880;
            const ysRx = -ysUz, ysRz = ysUx;
            const ysPt = (s, lat) => [-336.5 + ysUx * s + ysRx * lat, 215.6 + ysUz * s + ysRz * lat];
            // Flush concrete refuge corridor + yellow tactile paving strips between SW island (s=12.45) and NE island (s=19.72)
            addApronQuad([ysPt(12.45, -1.78), ysPt(12.45, -0.34), ysPt(19.72, -0.28), ysPt(19.72, -1.72)], islandTopMat, 0.024);
            addApronQuad([ysPt(13.20, -1.76), ysPt(13.20, -1.36), ysPt(15.80, -1.34), ysPt(15.80, -1.74)], tactileYellowMat, 0.032);
            addApronQuad([ysPt(16.40, -0.72), ysPt(16.40, -0.32), ysPt(19.00, -0.30), ysPt(19.00, -0.70)], tactileYellowMat, 0.032);
            // Iconic HK Illuminated Keep-Left Bollards on both island noses (SW facing entering traffic, NE facing exiting traffic)
            const ysBolSw = ysPt(11.35, -1.08);
            addHkRefugeBollard(ysBolSw[0], ysBolSw[1], Math.atan2(-ysUx, -ysUz), 'keepLeft');
            const ysBolNe = ysPt(20.75, -0.96);
            addHkRefugeBollard(ysBolNe[0], ysBolNe[1], Math.atan2(ysUx, ysUz), 'keepLeft');
          }

          // ===== 1. 源順圍 × 源康街 (3 Forward + 中間安全島 + 2 Opposite · Photo 1) =====
          const yhA = [-248.7, -32.5];
          const yhB = [-171.6, -115.2];
          const yhLen = Math.hypot(yhB[0] - yhA[0], yhB[1] - yhA[1]);
          const yhUx = (yhB[0] - yhA[0]) / yhLen;
          const yhUz = (yhB[1] - yhA[1]) / yhLen;
          const yhRx = -yhUz;
          const yhRz = yhUx;
          const yhPt = (s, lat) => [yhA[0] + yhUx * s + yhRx * lat, yhA[1] + yhUz * s + yhRz * lat];

          // Seamless asphalt apron across the Yuen Shun Circuit -> Yuen Hong St junction mouth
          addApronQuad([yhPt(-12, -15), yhPt(-12, 13), yhPt(20, 8), yhPt(20, -14)]);
          // Dashed white give-way / junction mouth line across Yuen Shun Circuit entering Yuen Hong St (bottom of Photo 1)
          for (let lat = -11.5; lat <= 3.5; lat += 1.6) {
            const p1 = yhPt(5.5, lat);
            const p2 = yhPt(5.5, Math.min(4.2, lat + 0.9));
            addFlatStrip(p1[0], p1[1], p2[0], p2[1], 0.16, whiteMat, 0.029);
          }
          // 2-Part Raised HK Pedestrian Refuge Island (安全島) at exact CSDI K146 alignment (lat = -2.2, width = 1.40m)
          // Left side (lat -12.7..-2.9) = 3 forward lanes (9.8m); Right side (lat -1.5..+5.4) = 2 opposite lanes (6.9m)
          addRefugeIslandSection(yhA[0], yhA[1], yhUx, yhUz, 11.5, 16.2, -2.2, 1.40, 0.20);
          addRefugeIslandSection(yhA[0], yhA[1], yhUx, yhUz, 20.2, 24.9, -2.2, 1.40, 0.20);
          // Dropped flush pedestrian crossing pad with bright yellow tactile paving tiles between the two island halves
          addApronQuad([yhPt(16.2, -2.88), yhPt(16.2, -1.52), yhPt(20.2, -1.52), yhPt(20.2, -2.88)], tactileYellowMat, 0.032);
          // Iconic HK Orange-White Illuminated Keep-Left Bollard (facing approaching SW traffic) + Far Yellow Refuge Bollard
          const bNear = yhPt(12.5, -2.2);
          addHkRefugeBollard(bNear[0], bNear[1], Math.atan2(-yhUx, -yhUz), 'keepLeft');
          const bFar = yhPt(23.8, -2.2);
          addHkRefugeBollard(bFar[0], bFar[1], Math.atan2(yhUx, yhUz), 'yellowShield');
          // White painted taper lines closing out the far nose of the refuge island into the 3+2 divider
          {
            const nL = yhPt(25.0, -2.85);
            const nR = yhPt(25.0, -1.55);
            const tip = yhPt(30.5, -2.20);
            addFlatStrip(nL[0], nL[1], tip[0], tip[1], 0.14, whiteMat, 0.029);
            addFlatStrip(nR[0], nR[1], tip[0], tip[1], 0.14, whiteMat, 0.029);
          }

          // ===== 2. 源康街 → 左轉 小瀝源路西行 (1 源康街 · Photo 3) =====
          // Seamless full-junction dark asphalt apron so ZERO concrete gap appears inside the smooth K126[8..13] corner!
          addApronQuad([[-192.5, -106.0], [-161.0, -98.5], [-168.5, -132.0], [-196.0, -130.5]]);
          // Double yellow lines wrapping smoothly around K126[8..13] left corner (skip when official TD yellow lines loaded)
          if (!hasTdFullYellow && csdiData.kerbs[126] && csdiData.kerbs[126].length > 13) {
            const yhCorner = smoothSubdivideCorner(csdiData.kerbs[126].slice(8, 14), 0, 5, 4);
            addLineAlongPoly(offsetPolyline(yhCorner, 0.22), 0.11, yellowMat, 0.029);
            addLineAlongPoly(offsetPolyline(yhCorner, 0.40), 0.11, yellowMat, 0.029);
          }
          // Crisp white stop line across Yuen Hong St 3 outbound lanes (skip when official TD RM1011 loaded)
          if (!hasTdSignals) {
            const sl1 = yhPt(94.5, -10.8);
            const sl2 = yhPt(94.5, -1.3);
            addFlatStrip(sl1[0], sl1[1], sl2[0], sl2[1], 0.36, whiteMat, 0.029);
          }
          // Rounded junction pedestrian crossing island (安全島) + Traffic Light Pole + Keep-Left Bollard (Photo 3)
          // At s=98m K126 is at lat=-10.9 & K142 is at lat=+6.9, so the 3+2 divider sits cleanly at lat=-0.50 (3 outbound lanes = 9.6m!)
          addRefugeIslandSection(yhA[0], yhA[1], yhUx, yhUz, 96.8, 101.6, -0.50, 1.45, 0.20);
          addApronQuad([yhPt(101.6, -1.20), yhPt(101.6, 0.20), yhPt(105.0, 0.20), yhPt(105.0, -1.20)], tactileYellowMat, 0.032);
          {
            const bolP = yhPt(97.7, -0.50);
            addHkRefugeBollard(bolP[0], bolP[1], Math.atan2(-yhUx, -yhUz), 'yellowShield');
            if (!hasTdSignals) {
              const sigP = yhPt(99.2, -0.50);
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 4.2, 10), railSteelMat);
              pole.position.set(sigP[0], 2.1, sigP[1]);
              roadGroup.add(pole);
              const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.05, 0.34), bollardDarkMat);
              head.position.set(sigP[0], 3.45, sigP[1]);
              head.rotation.y = Math.atan2(-yhUx, -yhUz);
              roadGroup.add(head);
            }
          }
          // Yellow-striped pedestrian crossing across Siu Lek Yuen Rd WB (3 lanes) right past the smooth left corner
          {
            const slyB = [-171.6, -115.2];
            const slyC = [-278.5, -218.1];
            const slyL = Math.hypot(slyC[0] - slyB[0], slyC[1] - slyB[1]);
            const sux = (slyC[0] - slyB[0]) / slyL;
            const suz = (slyC[1] - slyB[1]) / slyL;
            const srx = -suz;
            const srz = sux;
            const slyPt = (s, lat) => [slyB[0] + sux * s + srx * lat, slyB[1] + suz * s + srz * lat];
            addYellowPedCrossing(slyPt(18.5, -5.2), slyPt(18.5, 6.2), 3.6);
          }

          // ===== 3. 小瀝源路左轉支路 → 大涌橋路 (Photo 2) =====
          // Wide seamless open-merge asphalt apron bridging the 8m merge zone between Slip Rd and Tai Chung Kiu Rd main lanes (K18/I55)
          addApronQuad([[-728.0, -647.5], [-735.5, -660.0], [-765.0, -660.5], [-757.5, -647.0]]);
          addApronQuad([[-744.0, -668.5], [-774.0, -656.5], [-795.0, -646.5], [-756.0, -646.5]]);
          // Smooth curved dashed white merge line (use exact official TD RM1107/RM1102 lane dividers when loaded)
          if (!hasTdFullWhite) {
            const mergeCurve = smoothSubdivideCorner([
              [-735.6, -659.4], [-745.0, -659.2], [-756.0, -657.2], [-768.0, -653.4], [-782.0, -646.8], [-796.0, -638.8]
            ], 0, 5, 3);
            for (let i = 0; i < mergeCurve.length - 1; i++) {
              if (i % 2 === 0) addFlatStrip(mergeCurve[i][0], mergeCurve[i][1], mergeCurve[i + 1][0], mergeCurve[i + 1][1], 0.14, whiteMat, 0.029);
            }
          }
          // Yellow-striped pedestrian crossing across the 2-lane slip road entry (bottom of Photo 2)
          addYellowPedCrossing([-723.6, -645.8], [-723.3, -655.6], 3.4);
          // Smooth double yellow lines (skip if official TD yellow lines loaded), red-brick sidewalk, grey steel railing & bus stop shelter along K29[28..38] (Photo 2)
          if (csdiData.kerbs[29] && csdiData.kerbs[29].length > 38) {
            const slipLeft = smoothSubdivideCorner(csdiData.kerbs[29].slice(28, 39), 0, 10, 4);
            // Note: K29[28..38] runs along travel direction, so +off = right side (asphalt), -off = left side (sidewalk)
            if (!hasTdFullYellow) {
              addLineAlongPoly(offsetPolyline(slipLeft, 0.22), 0.11, yellowMat, 0.029);
              addLineAlongPoly(offsetPolyline(slipLeft, 0.40), 0.11, yellowMat, 0.029);
            }
            const railPoly = smoothSubdivideCorner(csdiData.kerbs[29].slice(28, 36), 0, 7, 2);
            addPedRailing(offsetPolyline(railPoly, -0.55), 0.95);
            // Red-brick sidewalk strip strictly behind kerb K29[29..36]
            const innerWalk = offsetPolyline(railPoly, -0.18);
            const outerWalk = offsetPolyline(railPoly, -3.40);
            for (let i = 0; i < innerWalk.length - 1; i++) {
              addApronQuad([innerWalk[i], outerWalk[i], outerWalk[i + 1], innerWalk[i + 1]], brickWalkMat, curbH - 0.02);
            }
            // Bus stop shelter strictly behind the Tai Chung Kiu Rd left kerb around K29[35..36]
            const bsPt = offsetPolyline(csdiData.kerbs[29].slice(35, 37), -1.85);
            if (bsPt.length >= 2) {
              const bx = (bsPt[0][0] + bsPt[1][0]) * 0.5;
              const bz = (bsPt[0][1] + bsPt[1][1]) * 0.5;
              const bang = -Math.atan2(bsPt[1][1] - bsPt[0][1], bsPt[1][0] - bsPt[0][0]);
              const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.45), islandSideMat);
              roof.position.set(bx, 2.55, bz);
              roof.rotation.y = bang;
              roadGroup.add(roof);
              [-2.2, 2.2].forEach((ox) => {
                const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), railSteelMat);
                col.position.set(bx + Math.cos(-bang) * ox, 1.25, bz + Math.sin(-bang) * ox);
                roadGroup.add(col);
              });
            }
          }

          // ===== 5. 沙田圍路 → 左轉 銀城街 (Prince of Wales Hospital · Photo 4) =====
          // Seamless full-junction dark asphalt apron covering the rounded K60 corner & crossing mouth
          addApronQuad([[-586.5, 484.0], [-554.0, 494.0], [-555.0, 456.0], [-586.0, 458.0]]);
          // Smooth double yellow lines (skip if official TD yellow lines loaded) & grey steel pedestrian railing hugging K60[15..21] rounded left corner (Photo 4)
          if (csdiData.kerbs[60] && csdiData.kerbs[60].length >= 22) {
            const nsCorner = smoothSubdivideCorner(csdiData.kerbs[60].slice(15, 22).concat([[-584.7, 459.2], [-591.2, 449.1]]), 0, 8, 4);
            if (!hasTdFullYellow) {
              addLineAlongPoly(offsetPolyline(nsCorner, 0.22), 0.11, yellowMat, 0.029);
              addLineAlongPoly(offsetPolyline(nsCorner, 0.40), 0.11, yellowMat, 0.029);
            }
            const nsRailPts = smoothSubdivideCorner(csdiData.kerbs[60].slice(15, 21), 0, 5, 2);
            addPedRailing(offsetPolyline(nsRailPts, -0.55), 0.95);
          }
          // Yellow-striped pedestrian crossing across Ngan Shing St right past the smooth left corner (Photo 4)
          {
            const nsA = [-564.9, 479.5];
            const nsB = [-683.7, 307.0];
            const nsL = Math.hypot(nsB[0] - nsA[0], nsB[1] - nsA[1]);
            const nux = (nsB[0] - nsA[0]) / nsL;
            const nuz = (nsB[1] - nsA[1]) / nsL;
            const nrx = -nuz;
            const nrz = nux;
            const nsPt = (s, lat) => [nsA[0] + nux * s + nrx * lat, nsA[1] + nuz * s + nrz * lat];
            addYellowPedCrossing(nsPt(15.5, -5.6), nsPt(15.5, 2.5), 3.6);
            // Crisp white stop line on Sha Tin Wai Rd right before the left-turn corner (skip when official TD NT071 loaded)
            if (!hasTdSignals) {
              addFlatStrip(-584.5, 482.5, -571.5, 495.0, 0.36, whiteMat, 0.029);
            }
          }
        }

        // ===== 6. 插桅杆街 (Chap Wai Kon St · 第一城站) Official HKSAR TD Central Reservation Barrier (309.5m) =====
        // Shared across BOTH 麗豪線 & 新田圍線! Official DTAD_RAILING_LINE surveyed coordinates (1000305 HCAIL2 + 1000304 CRAIL1):
        // Physical narrow raised concrete central divider + HK steel central reservation railing + Keep-Left bollards
        // separating 2->3 forward lanes from 2 opposite lanes all the way from Ngan Shing St to Siu Lek Yuen Rd!
        {
          const cwkCenterPts = [
            [-565.53, -34.57],
            [-559.22, -41.05],
            [-513.61, -87.82],
            [-399.44, -204.14],
            [-366.48, -237.21],
            [-348.52, -255.27]
          ];
          const plinthHalfW = 0.24;
          const plinthH = 0.20;
          const leftEdgePts = offsetPolyline(cwkCenterPts, -plinthHalfW);
          const rightEdgePts = offsetPolyline(cwkCenterPts, plinthHalfW);
          const cwkTopQuads = [];
          const cwkSideQuads = [];
          for (let k = 0; k < cwkCenterPts.length - 1; k++) {
            const l0 = leftEdgePts[k], l1 = leftEdgePts[k + 1];
            const r0 = rightEdgePts[k], r1 = rightEdgePts[k + 1];
            cwkTopQuads.push([
              { x: l0[0], y: plinthH, z: l0[1] },
              { x: r0[0], y: plinthH, z: r0[1] },
              { x: l1[0], y: plinthH, z: l1[1] },
              { x: r1[0], y: plinthH, z: r1[1] }
            ]);
            cwkSideQuads.push([
              { x: l0[0], y: 0, z: l0[1] },
              { x: l0[0], y: plinthH, z: l0[1] },
              { x: l1[0], y: 0, z: l1[1] },
              { x: l1[0], y: plinthH, z: l1[1] }
            ]);
            cwkSideQuads.push([
              { x: r0[0], y: plinthH, z: r0[1] },
              { x: r0[0], y: 0, z: r0[1] },
              { x: r1[0], y: plinthH, z: r1[1] },
              { x: r1[0], y: 0, z: r1[1] }
            ]);
          }
          addMergedQuadsMesh(cwkTopQuads, islandTopMat);
          addMergedQuadsMesh(cwkSideQuads, islandSideMat);

          // Solid white median edge markings flanking both sides of the central divider plinth
          addLineAlongPoly(offsetPolyline(cwkCenterPts, -(plinthHalfW + 0.16)), 0.12, whiteMat, 0.028);
          addLineAlongPoly(offsetPolyline(cwkCenterPts, plinthHalfW + 0.16), 0.12, whiteMat, 0.028);

          // Authentic HK silver-grey steel central reservation railing (CRAIL1/HCAIL2) along the plinth centerline
          const denseRail = [];
          for (let k = 0; k < cwkCenterPts.length - 1; k++) {
            const a = cwkCenterPts[k], b = cwkCenterPts[k + 1];
            const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const steps = Math.max(1, Math.round(segLen / 3.0));
            for (let st = 0; st < steps; st++) {
              const t = st / steps;
              denseRail.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
          }
          denseRail.push(cwkCenterPts[cwkCenterPts.length - 1]);
          for (let k = 0; k < cwkCenterPts.length - 1; k++) {
            const a = cwkCenterPts[k], b = cwkCenterPts[k + 1];
            const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (segL < 0.25) continue;
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
            [0.98, 0.62].forEach((ry) => {
              const bar = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.04, 0.055, 0.055), railSteelMat);
              bar.position.set((a[0] + b[0]) / 2, ry, (a[1] + b[1]) / 2);
              bar.rotation.y = -ang;
              roadGroup.add(bar);
            });
          }
          const postGeo = new THREE.CylinderGeometry(0.032, 0.035, 0.82, 6);
          for (let k = 0; k < denseRail.length; k++) {
            const p = denseRail[k];
            const post = new THREE.Mesh(postGeo, railSteelMat);
            post.position.set(p[0], plinthH + 0.41, p[1]);
            roadGroup.add(post);
          }

          // HK Keep-Left illuminated island bollards at both ends of the central divider
          const cwkYawFwd = Math.atan2(-(cwkCenterPts[1][0] - cwkCenterPts[0][0]), -(cwkCenterPts[1][1] - cwkCenterPts[0][1]));
          addHkRefugeBollard(cwkCenterPts[0][0], cwkCenterPts[0][1], cwkYawFwd, 'keepLeft');
          const lastIdx = cwkCenterPts.length - 1;
          const cwkYawBack = Math.atan2(cwkCenterPts[lastIdx][0] - cwkCenterPts[lastIdx - 1][0], cwkCenterPts[lastIdx][1] - cwkCenterPts[lastIdx - 1][1]);
          addHkRefugeBollard(cwkCenterPts[lastIdx][0], cwkCenterPts[lastIdx][1], cwkYawBack, 'keepLeft');

          // Register both faces of the physical central divider in extraCurbs for live mirror clearance & curb-hit scoring
          extraCurbs.push(leftEdgePts.map((p) => ({ x: p[0], z: p[1] })));
          extraCurbs.push(rightEdgePts.map((p) => ({ x: p[0], z: p[1] })));
        }
      }

      // Opposite carriageway asphalt, raised central median cap & dashed white lane dividers on divided dual carriageways
      {
        const oppAsphQuads = [];
        const oppMedQuads = [];
        const oppDashQuads = [];
        const pushBandQuad = (arr, a, b, lA, rA, lB, rB, y) => {
          arr.push([
            { x: a.x + a.rx * lA, y, z: a.z + a.rz * lA },
            { x: a.x + a.rx * rA, y, z: a.z + a.rz * rA },
            { x: b.x + b.rx * lB, y, z: b.z + b.rz * lB },
            { x: b.x + b.rx * rB, y, z: b.z + b.rz * rB }
          ]);
        };
        const hasTdFullWhiteOpp = !isSimplified && !!(typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.whiteLines && window.SHATIN_TD_MARKINGS.whiteLines.length > 0);
        // 1. Opposite carriageway asphalt & dashes (only where the route does NOT already drive the opposite leg)
        let oStart = 0;
        while (oStart < nLoop) {
          if (samples[oStart].oppAsphL === null) { oStart++; continue; }
          let oEnd = oStart + 1;
          while (
            oEnd < nLoop &&
            samples[oEnd].oppAsphL !== null &&
            (samples[oEnd].nm || '') === (samples[oStart].nm || '') &&
            Math.abs(samples[oEnd].oppMedR - samples[oEnd - 1].oppMedR) < 2.2
          ) {
            oEnd++;
          }
          if (oEnd - oStart >= 2) {
            // Compute robust opposite lane count (25th-percentile width immune to opposite bus bays)
            const spans = [];
            for (let k = oStart; k < oEnd; k++) spans.push((samples[k].oppAsphR - 0.12) - (samples[k].oppAsphL + 0.12));
            spans.sort((x, y) => x - y);
            const p25 = spans[Math.floor(spans.length * 0.25)];
            const oppN = Math.max(2, Math.min(4, Math.round(p25 / 3.45)));
            const effOppW = Math.min(p25, oppN * 3.55);
            for (let k = oStart; k < oEnd - 1; k++) {
              const a = samples[k];
              const b = samples[k + 1];
              const mx = (a.x + b.x) * 0.5;
              const mz = (a.z + b.z) * 0.5;
              if (isInsideCutout(mx, mz, 0)) continue;
              pushBandQuad(oppAsphQuads, a, b, a.oppAsphL, a.oppAsphR, b.oppAsphL, b.oppAsphR, 0.002);
              if (hasTdFullWhiteOpp || a.inJunctionBox || b.inJunctionBox) continue;
              if (Math.floor(a.dist / 4.8) % 2 === 0) {
                const lw = effOppW / oppN;
                for (let ln = 1; ln < oppN; ln++) {
                  const offA = a.oppMedR + ln * lw;
                  const offB = b.oppMedR + ln * lw;
                  if (offA < a.oppAsphR - 0.5 && offB < b.oppAsphR - 0.5) {
                    pushBandQuad(oppDashQuads, a, b, offA - 0.065, offA + 0.065, offB - 0.065, offB + 0.065, 0.026);
                  }
                }
              }
            }
          }
          oStart = oEnd;
        }
        // 2. Raised concrete central median cap (drawn cleanly once per median, including shared two-way corridors!)
        for (let k = 0; k < nLoop - 1; k++) {
          const a = samples[k];
          const b = samples[k + 1];
          if (a.oppMedL === null || b.oppMedL === null) continue;
          if ((a.nm || '') !== (b.nm || '')) continue;
          if (Math.abs(a.oppMedR - b.oppMedR) >= 2.2) continue;
          if (a.inJunctionBox || b.inJunctionBox) continue;
          if (a.hasRouteOppositePass && a.dist >= totalLen * 0.52) continue;
          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          if (isInsideCutout(mx, mz, 0)) continue;
          pushBandQuad(oppMedQuads, a, b, a.oppMedL, a.oppMedR, b.oppMedL, b.oppMedR, curbH);
        }
        if (oppAsphQuads.length > 0) {
          addMergedQuadsMesh(oppAsphQuads, new THREE.MeshLambertMaterial({ color: 0x1e293b, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
        }
        if (oppMedQuads.length > 0) {
          addMergedQuadsMesh(oppMedQuads, new THREE.MeshLambertMaterial({ color: 0x94a3b8, side: THREE.DoubleSide }));
        }
        if (oppDashQuads.length > 0) {
          addMergedQuadsMesh(oppDashQuads, whiteMat);
        }
      }

      // Batch ALL real 1:1000 surveyed kerbstones (0.26m wide x 0.22m tall) into 2 single-draw-call meshes!
      const kerbTopQuads = [];
      const kerbSideQuads = [];
      const pushKerbWallChain = (pts, isClosed, hKerb, halfThick) => {
        const n = pts.length;
        const segCount = isClosed ? n : n - 1;
        for (let i = 0; i < segCount; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % n];
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const l = Math.hypot(dx, dz);
          if (l < 0.08) continue;
          const nx = (-dz / l) * halfThick;
          const nz = (dx / l) * halfThick;
          // Top cap
          kerbTopQuads.push([
            { x: a[0] - nx, y: hKerb, z: a[1] - nz },
            { x: a[0] + nx, y: hKerb, z: a[1] + nz },
            { x: b[0] - nx, y: hKerb, z: b[1] - nz },
            { x: b[0] + nx, y: hKerb, z: b[1] + nz }
          ]);
          // Left & right vertical kerb faces
          kerbSideQuads.push([
            { x: a[0] - nx, y: 0, z: a[1] - nz },
            { x: a[0] - nx, y: hKerb, z: a[1] - nz },
            { x: b[0] - nx, y: 0, z: b[1] - nz },
            { x: b[0] - nx, y: hKerb, z: b[1] - nz }
          ]);
          kerbSideQuads.push([
            { x: a[0] + nx, y: hKerb, z: a[1] + nz },
            { x: a[0] + nx, y: 0, z: a[1] + nz },
            { x: b[0] + nx, y: hKerb, z: b[1] + nz },
            { x: b[0] + nx, y: 0, z: b[1] + nz }
          ]);
        }
      };

      const islandConcreteTris = [];
      const islandGreenTris = [];
      for (let ci = 0; ci < routeCsdiKerbs.length; ci++) {
        const ch = routeCsdiKerbs[ci];
        pushKerbWallChain(ch, false, curbH, 0.08);
        const objPoly = ch.map((p) => ({ x: p[0], z: p[1] }));
        if (primaryLeftCurb.length === 0) primaryLeftCurb = objPoly;
        else if (primaryRightCurb.length === 0) primaryRightCurb = objPoly;
        else extraCurbs.push(objPoly);
      }

      for (let ii = 0; ii < routeCsdiIslands.length; ii++) {
        const ring = routeCsdiIslands[ii];
        pushKerbWallChain(ring, true, curbH + 0.015, 0.08);
        let area2 = 0;
        for (let k = 0; k < ring.length; k++) {
          const p1 = ring[k], p2 = ring[(k + 1) % ring.length];
          area2 += p1[0] * p2[1] - p2[0] * p1[1];
        }
        const area = Math.abs(area2) * 0.5;
        const tris = triangulatePoly2D(ring);
        const target = area >= 120 ? islandGreenTris : islandConcreteTris;
        const capY = curbH + 0.015;
        for (let t = 0; t < tris.length; t++) {
          target.push(tris[t][0], capY, tris[t][1]);
        }
        const closedObj = ring.map((p) => ({ x: p[0], z: p[1] }));
        closedObj.push({ x: ring[0][0], z: ring[0][1] });
        extraCurbs.push(closedObj);
      }

      // Synthesize real 3D kerbstones & curb bounds along long non-junction missing-kerb stretches
      // (e.g. Ngan Shing St past Prince of Wales Hospital construction hoarding, Sha Tin Tau Rd, Tai Chung Kiu Rd riverbank)
      {
        const synthMissingKerbSide = (isLeft) => {
          const minRunLen = isLeft ? 12.0 : 18.0;
          let i = 0;
          while (i < nLoop) {
            const s = samples[i];
            const nearRb = isInsideRoundabout(s.x, s.z, 3.0) || (s.nm || '').includes('迴旋處');
            const isOpenMergeSlip = !isLeft && ((s.nm || '').includes('小瀝源路左轉支路') || (s.nm || '').includes('牛皮沙街'));
            const isMissing = isLeft
              ? (!s.csdiHitL && !s.inJunctionBox && !nearRb)
              : (!s.csdiHitR && !s.inJunctionBox && !s.narrowRightMedian && !s.hasRouteOppositePass && !nearRb && !isOpenMergeSlip);
            if (!isMissing) { i++; continue; }
            let j = i + 1;
            while (j < nLoop) {
              const sj = samples[j];
              const nearRbJ = isInsideRoundabout(sj.x, sj.z, 3.0) || (sj.nm || '').includes('迴旋處');
              const isOpenMergeSlipJ = !isLeft && ((sj.nm || '').includes('小瀝源路左轉支路') || (sj.nm || '').includes('牛皮沙街'));
              const m = isLeft
                ? (!sj.csdiHitL && !sj.inJunctionBox && !nearRbJ)
                : (!sj.csdiHitR && !sj.inJunctionBox && !sj.narrowRightMedian && !sj.hasRouteOppositePass && !nearRbJ && !isOpenMergeSlipJ);
              if (!m || (sj.nm || '') !== (s.nm || '')) break;
              j++;
            }
            const runLen = samples[j - 1].dist - samples[i].dist;
            if (j - i >= 2 && runLen >= minRunLen) {
              const pts = [];
              const objPoly = [];
              for (let k = i; k < j; k++) {
                const sk = samples[k];
                const off = isLeft ? (sk.csdiLeft - 0.06) : (sk.csdiRight + 0.06);
                const px = sk.x + sk.rx * off;
                const pz = sk.z + sk.rz * off;
                pts.push([px, pz]);
                objPoly.push({ x: px, z: pz });
                if (isLeft) sk.synthKerbL = true;
                else sk.synthKerbR = true;
              }
              pushKerbWallChain(pts, false, curbH, 0.08);
              extraCurbs.push(objPoly);
            }
            i = j;
          }
        };
        synthMissingKerbSide(true);
        synthMissingKerbSide(false);
      }

      const hkKerbTex = getHkGraniteKerbTexture();
      addMergedQuadsMesh(kerbTopQuads, new THREE.MeshLambertMaterial({ map: hkKerbTex, color: 0xe6ebf2, side: THREE.DoubleSide }), 'kerbTop');
      addMergedQuadsMesh(kerbSideQuads, new THREE.MeshLambertMaterial({ map: hkKerbTex, color: 0xadb6c4, side: THREE.DoubleSide }), 'kerbSide');
      addMergedTrisMesh(islandConcreteTris, new THREE.MeshLambertMaterial({ map: getHkPavingConcreteTexture(), color: 0xd8dfe8, side: THREE.DoubleSide }), 3.2);
      addMergedTrisMesh(islandGreenTris, new THREE.MeshLambertMaterial({ color: 0x4d7c0f, side: THREE.DoubleSide }));

      // Paint yellow kerbside lines alongside actual & synthesized kerbs (skip when official TD DTAD_RST_ZONE_LINE single/double yellow lines are loaded)
      csdiYellowLinesOut = [];
      const hasTdFullYellowKerb = !isSimplified && !!(typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.yellowLines && window.SHATIN_TD_MARKINGS.yellowLines.length > 0);
      if (!hasTdFullYellowKerb) {
        const emitCsdiYellowSide = (isLeft) => {
          let cur = [];
          for (let i = 0; i < nS; i++) {
            const s = samples[i];
            const hit = isLeft
              ? (s.csdiHitL || s.synthKerbL)
              : (s.synthKerbR || (s.csdiHitR && (s.csdiRawR === null || s.csdiRawR <= s.laneRight + 2.5)));
            const inRb = isInsideRoundabout(s.x, s.z, 0.8) || (s.nm || '').includes('迴旋處');
            if (hit && !s.inJunctionBox && !inRb && !isInsideCutout(s.x, s.z, -0.5)) {
              cur.push(s);
            } else {
              if (cur.length >= 2) {
                const rib = buildVariableRibbon(
                  cur,
                  (p) => isLeft ? (p.csdiLeft + 0.24) : (p.csdiRight - 0.34),
                  (p) => isLeft ? (p.csdiLeft + 0.34) : (p.csdiRight - 0.24),
                  0.026,
                  yellowMat
                );
                if (rib) roadGroup.add(rib);
                csdiYellowLinesOut.push(cur.map((p) => {
                  const off = isLeft ? (p.csdiLeft + 0.29) : (p.csdiRight - 0.29);
                  return { x: p.x + p.rx * off, z: p.z + p.rz * off };
                }));
              }
              cur = [];
            }
          }
          if (cur.length >= 2) {
            const rib = buildVariableRibbon(
              cur,
              (p) => isLeft ? (p.csdiLeft + 0.24) : (p.csdiRight - 0.34),
              (p) => isLeft ? (p.csdiLeft + 0.34) : (p.csdiRight - 0.24),
              0.026,
              yellowMat
            );
            if (rib) roadGroup.add(rib);
            csdiYellowLinesOut.push(cur.map((p) => {
              const off = isLeft ? (p.csdiLeft + 0.29) : (p.csdiRight - 0.29);
              return { x: p.x + p.rx * off, z: p.z + p.rz * off };
            }));
          }
        };
        emitCsdiYellowSide(true);
        emitCsdiYellowSide(false);
      }
    } else {
      const mainAsphalt = buildVariableRibbon(samples, (s) => -s.halfW, (s) => s.halfW, 0.004, asphaltMat);
      if (mainAsphalt) roadGroup.add(mainAsphalt);

      // Render Open Right-Turn Junction Asphalt Boxes & Stop/Give-Way Bars (simplified 2-lane practice)
      if (openRightJunctions.length > 0) {
        const openAsphaltQuads = [];
        const openWhiteQuads = [];
        const pushOrientedRect = (targetArr, ox, oz, tx, tz, startAlong, endAlong, leftOff, rightOff, y) => {
          const rx = -tz;
          const rz = tx;
          const bx = ox + tx * startAlong;
          const bz = oz + tz * startAlong;
          const fx = ox + tx * endAlong;
          const fz = oz + tz * endAlong;
          targetArr.push([
            { x: bx + rx * leftOff, y, z: bz + rz * leftOff },
            { x: bx + rx * rightOff, y, z: bz + rz * rightOff },
            { x: fx + rx * leftOff, y, z: fz + rz * leftOff },
            { x: fx + rx * rightOff, y, z: fz + rz * rightOff }
          ]);
        };
        openRightJunctions.forEach((rj) => {
          const { entry, exit, apexX, apexZ, hw, stubExt } = rj;
          const entryDistToApex = Math.hypot(entry.x - apexX, entry.z - apexZ);
          const exitDistToApex = Math.hypot(exit.x - apexX, exit.z - apexZ);
          // 1. Straight-ahead open road continuation through junction box (no curved outer-left kerb blocking pull-out!)
          pushOrientedRect(openAsphaltQuads, apexX, apexZ, entry.tx, entry.tz, -entryDistToApex - 1.0, stubExt, -hw, hw + 3.5, 0.0030);
          // 2. Left-cross open road continuation across junction box
          pushOrientedRect(openAsphaltQuads, apexX, apexZ, exit.tx, exit.tz, -stubExt, exitDistToApex + 1.0, -hw, hw + 3.5, 0.0032);
          // 3. Open outer-left corner quadrant around apex so the entire intersection is seamless asphalt
          pushOrientedRect(openAsphaltQuads, apexX, apexZ, entry.tx, entry.tz, -hw - 4.0, hw + 4.0, -hw - 4.0, hw + 3.5, 0.0028);
          // 4. Crisp HK White Stop / Give-Way bar across incoming 2 lanes right before entering the open junction (skip inside yellow box cutouts)
          if (!isInsideCutout(entry.x, entry.z, -1.0)) {
            pushOrientedRect(openWhiteQuads, entry.x, entry.z, entry.tx, entry.tz, -0.55, -0.10, -hw + 0.25, hw - 0.25, 0.018);
          }
          // 5. Subtle dashed white mouth-edge cues at the straight-ahead & left-cross open exits
          for (let d = -hw + 0.4; d < hw - 0.4; d += 1.8) {
            pushOrientedRect(openWhiteQuads, apexX, apexZ, entry.tx, entry.tz, stubExt - 0.35, stubExt - 0.05, d, Math.min(hw - 0.3, d + 0.9), 0.017);
            pushOrientedRect(openWhiteQuads, apexX, apexZ, exit.tx, exit.tz, -stubExt + 0.05, -stubExt + 0.35, d, Math.min(hw - 0.3, d + 0.9), 0.017);
          }
        });
        addMergedQuadsMesh(openAsphaltQuads, asphaltMat);
        addMergedQuadsMesh(openWhiteQuads, whiteMat);
      }

      // Split kerbstones around crossroads cutouts, open right-turn junctions & roundabout apron so NO sidewalk ever cuts across the roundabout!
      const rawLeftCurb = [];
      const rawRightCurbWide = [];
      const rawRightCurbMedian = [];
      const allRightCurb = [];
      for (let i = 0; i < nS; i++) {
        const s = samples[i];
        rawLeftCurb.push({ x: s.x - s.rx * s.halfW, z: s.z - s.rz * s.halfW, openRight: !!s.isOpenRightCorner });
        const rp = { x: s.x + s.rx * s.halfW, z: s.z + s.rz * s.halfW, narrow: !!s.narrowRightMedian, openRight: !!s.isOpenRightCorner };
        allRightCurb.push(rp);
      }
      const leftCurbChunks = splitOutsideCutouts(rawLeftCurb, 0, (p) => isInsideRoundabout(p.x, p.z, -0.75));
      leftCurbChunks.forEach((ch) => addCleanCurbAndSidewalk(ch, 1, curbH, 2.40));

      // Split right curb into wide sidewalk vs narrow central median chunks (strictly outside roundabout apron!)
      const rightCurbChunks = splitOutsideCutouts(allRightCurb, 0, (p) => isInsideRoundabout(p.x, p.z, 0.70));
      rightCurbChunks.forEach((ch) => {
        let cur = [ch[0]];
        let curNarrow = !!ch[0].narrow;
        for (let i = 1; i < ch.length; i++) {
          if (!!ch[i].narrow !== curNarrow) {
            cur.push(ch[i]);
            if (cur.length >= 2) {
              if (curNarrow) rawRightCurbMedian.push(cur);
              else rawRightCurbWide.push(cur);
            }
            cur = [ch[i]];
            curNarrow = !!ch[i].narrow;
          } else {
            cur.push(ch[i]);
          }
        }
        if (cur.length >= 2) {
          if (curNarrow) rawRightCurbMedian.push(cur);
          else rawRightCurbWide.push(cur);
        }
      });
      rawRightCurbWide.forEach((ch) => addCleanCurbAndSidewalk(ch, -1, curbH, 2.40));
      rawRightCurbMedian.forEach((ch) => addCleanCurbAndSidewalk(ch, -1, curbH, 0.38));

      primaryLeftCurb = leftCurbChunks[0] || [];
      primaryRightCurb = rightCurbChunks[0] || [];
      for (let i = 1; i < leftCurbChunks.length; i++) extraCurbs.push(leftCurbChunks[i]);
      for (let i = 1; i < rightCurbChunks.length; i++) extraCurbs.push(rightCurbChunks[i]);

      // 8. HK Multi-Lane Road Markings: Yellow Kerbside Lines (cleanly outside roundabout apron)
      sampleChunks = splitOutsideCutouts(samples, -0.5, (p) => isInsideRoundabout(p.x, p.z, 0.25));
      sampleChunks.forEach((ch) => {
        const yL = buildVariableRibbon(ch, (s) => -s.halfW + 0.14, (s) => -s.halfW + 0.24, 0.015, yellowMat);
        const yR = buildVariableRibbon(ch, (s) => s.halfW - 0.24, (s) => s.halfW - 0.14, 0.015, yellowMat);
        if (yL) roadGroup.add(yL);
        if (yR) roadGroup.add(yR);
      });
    }

    const whiteMarkingQuads = [];
    const examDoubleWhiteLines = [];
    const activeDWPolys = [null, null, null, null]; // Up to 4 interior dividers (supports up to 5 lanes)

    const pushSegQuad = (a, b, offA, offB, halfThick, y) => {
      const ax = a.x + a.rx * offA;
      const az = a.z + a.rz * offA;
      const bx = b.x + b.rx * offB;
      const bz = b.z + b.rz * offB;
      whiteMarkingQuads.push([
        { x: ax - a.rx * halfThick, y, z: az - a.rz * halfThick },
        { x: ax + a.rx * halfThick, y, z: az + a.rz * halfThick },
        { x: bx - b.rx * halfThick, y, z: bz - b.rz * halfThick },
        { x: bx + b.rx * halfThick, y, z: bz + b.rz * halfThick }
      ]);
    };

    const getLaneBounds = (s) => {
      const l = (s.laneLeft !== undefined) ? s.laneLeft : -s.halfW;
      const r = (s.laneRight !== undefined) ? s.laneRight : s.halfW;
      return { l, r, w: Math.max(2.8, r - l) };
    };

    const getYuenHongLaneSplit = (s) => {
      if (!useCsdi || !(s.nm || '').includes('源康街') || (s.fwdLanes || 0) !== 3 || (s.oppLanes || 0) !== 2) return null;
      const lb = getLaneBounds(s);
      // Real CSDI 18.2m span: 3 forward lanes (left, ~9.8m) + 1.40m refuge island strip (center at lat=-2.2) + 2 opposite lanes (right, ~6.8m)
      const islandW = Math.min(1.40, Math.max(0.60, lb.w - 15.6));
      const fwdSpan = Math.max(8.7, (lb.w - islandW) * (3 / 5));
      const oppSpan = Math.max(5.8, lb.w - islandW - fwdSpan);
      return {
        l: lb.l,
        r: lb.r,
        fwdW: fwdSpan / 3,
        oppW: oppSpan / 2,
        islandL: lb.l + fwdSpan,
        islandMid: lb.l + fwdSpan + islandW * 0.5,
        islandR: lb.l + fwdSpan + islandW
      };
    };

    const getDividerOffset = (s, k) => {
      if (s.isTaper || k >= s.nLanes) return null;
      const yhSplit = getYuenHongLaneSplit(s);
      if (yhSplit) {
        if (k === 1) return yhSplit.l + yhSplit.fwdW;
        if (k === 2) return yhSplit.l + yhSplit.fwdW * 2;
        if (k === 3) return yhSplit.islandMid;
        if (k === 4) return yhSplit.islandR + yhSplit.oppW;
        return null;
      }
      const lb = getLaneBounds(s);
      const avgW = lb.w / s.nLanes;
      // HK TPDM bus-lane priority: ensure nearside Lane 1 on 3/4/5-lane one-way roads stays comfortable (>= 3.30m) for 7m & 12m buses
      if (useCsdi && !(s.oppLanes > 0) && s.nLanes >= 3 && avgW < 3.30) {
        const lane1W = Math.min(3.35, Math.max(avgW, lb.w - (s.nLanes - 1) * 2.85));
        if (k === 1) return lb.l + lane1W;
        const remW = Math.max(2.6, (lb.w - lane1W) / (s.nLanes - 1));
        return lb.l + lane1W + (k - 1) * remW;
      }
      return lb.l + k * avgW;
    };

    const useTdFullMarkings = !isSimplified && useCsdi && typeof window !== 'undefined' && !!(window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.whiteLines && window.SHATIN_TD_MARKINGS.whiteLines.length > 0);
    if (!useTdFullMarkings) {
      for (let i = 0; i < nS - 1; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        const inRbMark = isInsideRoundabout(mx, mz, 0.35) || (a.nm || '').includes('迴旋處') || (b.nm || '').includes('迴旋處');
        const inCut = isInsideCutout(mx, mz, 0) || !!(a.inJunctionBox || b.inJunctionBox) || inRbMark;
        const yMark = 0.028;
        const isOpenRight = !!(a.isOpenRightCorner || b.isOpenRightCorner);
        const isDashOn = isOpenRight
          ? (Math.floor(a.dist / 2.2) % 2 === 0)
          : (Math.floor(a.dist / 4.8) % 2 === 0);
        const sameLaneLayout = (a.nLanes === b.nLanes) && ((a.oppLanes || 0) === (b.oppLanes || 0)) && !a.isTaper && !b.isTaper;
        const isYuenHongIslandSpan = useCsdi && (a.nm || '').includes('源康街') && (() => {
          const sPos = (mx - (-248.7)) * 0.6817 + (mz - (-32.5)) * (-0.7316);
          return (sPos >= 9.0 && sPos <= 29.5) || sPos >= 94.5;
        })();

        for (let k = 1; k <= 4; k++) {
          const offA = getDividerOffset(a, k);
          const offB = getDividerOffset(b, k);
          const valid = !inCut && sameLaneLayout && offA !== null && offB !== null;
          const isTwoWayCenter = (a.oppLanes || 0) > 0 && k === (a.fwdLanes || 1);
          const isCornerDouble = useCsdi
            ? (a.isCorner && !isOpenRight && a.nLanes <= 2)
            : (a.isCorner && !isOpenRight);

          if (valid && isTwoWayCenter && isYuenHongIslandSpan) {
            if (activeDWPolys[k - 1]) {
              if (activeDWPolys[k - 1].length >= 2) examDoubleWhiteLines.push(activeDWPolys[k - 1]);
              activeDWPolys[k - 1] = null;
            }
            continue;
          }

          if (valid && (isCornerDouble || isTwoWayCenter)) {
            pushSegQuad(a, b, offA - 0.11, offB - 0.11, 0.052, yMark);
            pushSegQuad(a, b, offA + 0.11, offB + 0.11, 0.052, yMark);
            if (!activeDWPolys[k - 1]) {
              activeDWPolys[k - 1] = [{ x: a.x + a.rx * offA, z: a.z + a.rz * offA }];
            }
            activeDWPolys[k - 1].push({ x: b.x + b.rx * offB, z: b.z + b.rz * offB });
          } else {
            if (activeDWPolys[k - 1]) {
              if (activeDWPolys[k - 1].length >= 2) examDoubleWhiteLines.push(activeDWPolys[k - 1]);
              activeDWPolys[k - 1] = null;
            }
            if (valid && isDashOn) {
              pushSegQuad(a, b, offA, offB, 0.070, yMark);
            }
          }
        }

        // Straight HK dashed white bus-bay / lay-by edge line separating Lane 1 from a recessed left bus stop bay
        if (
          useCsdi &&
          !inCut &&
          sameLaneLayout &&
          a.csdiHitL &&
          b.csdiHitL &&
          (a.laneLeft - a.csdiLeft) >= 1.35 &&
          (b.laneLeft - b.csdiLeft) >= 1.35 &&
          (Math.floor(a.dist / 2.4) % 2 === 0)
        ) {
          pushSegQuad(a, b, a.laneLeft, b.laneLeft, 0.068, yMark);
        }
      }
      for (let k = 0; k < 4; k++) {
        if (activeDWPolys[k] && activeDWPolys[k].length >= 2) examDoubleWhiteLines.push(activeDWPolys[k]);
      }
      addMergedQuadsMesh(whiteMarkingQuads, whiteMat);
    }

    // 9. Dual-Lane Corner Turn Arrows (2-Lane Practice Mode only; full exam routes use 100% official HKSAR TD dTAD arrows!)
    if (isSimplified) {
      let ai = 0;
      while (ai < nLoop) {
        if (!samples[ai].isCorner) { ai++; continue; }
        const startI = ai;
        while (ai < nLoop && samples[ai].isCorner) ai++;
        const endI = ai - 1;
        if (endI - startI < 3) continue;
        const entry = samples[startI];
        const exit = samples[endI];
        const cross = entry.tx * exit.tz - entry.tz * exit.tx;
        const turnKind = cross >= 0 ? 'R' : 'L';
        const targetDist = entry.dist - 20;
        let best = null;
        let bestDiff = Infinity;
        for (let k = Math.max(0, startI - 12); k < startI; k++) {
          const s = samples[k];
          if (s.isCorner || isInsideCutout(s.x, s.z, 3.0)) continue;
          const diff = Math.abs(s.dist - targetDist);
          if (diff < bestDiff) { bestDiff = diff; best = s; }
        }
        if (best && bestDiff < 12) {
          const laneCount = best.nLanes || 2;
          const lb = getLaneBounds(best);
          const effLaneW = lb.w / laneCount;
          for (let ln = 0; ln < laneCount; ln++) {
            const off = lb.l + (ln + 0.5) * effLaneW;
            const arrowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 3.9), getLaneArrowMaterial(turnKind));
            arrowMesh.rotation.x = -Math.PI / 2;
            arrowMesh.rotation.z = -(best.h + Math.PI / 2);
            arrowMesh.position.set(best.x + best.rx * off, 0.032, best.z + best.rz * off);
            roadGroup.add(arrowMesh);
          }
        }
      }
    } else if (!useTdFullMarkings) {
      const waySampleBuckets = {};
      for (let i = 0; i < nLoop; i++) {
        const s = samples[i];
        if (s.isTaper || s.isCorner || isInsideCutout(s.x, s.z, 3.0)) continue;
        if (!waySampleBuckets[s.wayIdx]) waySampleBuckets[s.wayIdx] = [];
        waySampleBuckets[s.wayIdx].push(s);
      }
      for (let wi = 0; wi < waySpans.length; wi++) {
        const sp = waySpans[wi];
        const bucket = waySampleBuckets[wi];
        if (!bucket || bucket.length < 2) continue;
        const parsedArrows = parseOsmTurnLanes(sp.tl);
        if (!parsedArrows && sp.ol === 0) continue;
        const spanLen = sp.endDist - sp.startDist;
        if (spanLen < 9) continue;
        const pickFracs = spanLen >= 52 ? [0.35, 0.78] : [0.58];
        pickFracs.forEach((f) => {
          const best = bucket[Math.min(bucket.length - 1, Math.floor(f * bucket.length))];
          if (!best) return;
          const laneCount = best.nLanes;
          const fwdCount = best.fwdLanes || laneCount;
          const yhSplit = getYuenHongLaneSplit(best);
          const lb = getLaneBounds(best);
          const effLaneW = lb.w / laneCount;
          for (let ln = 0; ln < laneCount; ln++) {
            const isOncoming = ln >= fwdCount;
            const off = yhSplit
              ? (isOncoming ? (yhSplit.islandR + (ln - fwdCount + 0.5) * yhSplit.oppW) : (yhSplit.l + (ln + 0.5) * yhSplit.fwdW))
              : (lb.l + (ln + 0.5) * effLaneW);
            const ax = best.x + best.rx * off;
            const az = best.z + best.rz * off;
            let kind = 'S';
            if (!isOncoming && parsedArrows && parsedArrows.length > 0) {
              kind = parsedArrows[Math.min(parsedArrows.length - 1, ln)] || 'S';
            }
            const arrowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 3.9), getLaneArrowMaterial(kind));
            arrowMesh.rotation.x = -Math.PI / 2;
            arrowMesh.rotation.z = -(best.h + Math.PI / 2) + (isOncoming ? Math.PI : 0);
            arrowMesh.position.set(ax, 0.032, az);
            roadGroup.add(arrowMesh);
          }
        });
      }
    }

    // 9b. Attach 100% Official HKSAR Transport Department dTAD Road Markings
    //     (Full-Route Lane Lines, Double-White Lines, Bus Bays, Single/Double Yellow Lines, Turn Arrows, Give-Way Triangles, SLOW/慢駛, Yellow Boxes & Crossings)
    if (!isSimplified && typeof window !== 'undefined' && window.ShatinTdMarkingsRenderer && window.SHATIN_TD_MARKINGS) {
      const kerbPolylines = [];
      if (primaryLeftCurb && primaryLeftCurb.length >= 2) kerbPolylines.push(primaryLeftCurb);
      if (primaryRightCurb && primaryRightCurb.length >= 2) kerbPolylines.push(primaryRightCurb);
      if (extraCurbs && extraCurbs.length) {
        for (let ci = 0; ci < extraCurbs.length; ci++) {
          if (extraCurbs[ci] && extraCurbs[ci].length >= 2) kerbPolylines.push(extraCurbs[ci]);
        }
      }
      window.ShatinTdMarkingsRenderer.attach(roadGroup, renderer, cfg, {
        distToThisRoute,
        samples,
        isInsideRoundabout,
        isInsideCutout,
        examDoubleWhiteLines,
        csdiYellowLinesOut,
        kerbPolylines
      });
    }

    // 10. Open Crossroads HK Yellow Box Junctions (黃格 — skip synthetic square where official TD polygon exists)
    const tdYboxes = (!isSimplified && typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS && window.SHATIN_TD_MARKINGS.yboxes) || [];
    const hasTdYboxNear = (px, pz, rad) => {
      for (let i = 0; i < tdYboxes.length; i++) {
        const ring = tdYboxes[i].p;
        if (!ring || !ring.length) continue;
        let cx = 0, cz = 0;
        for (let k = 0; k < ring.length; k++) { cx += ring[k][0]; cz += ring[k][1]; }
        cx /= ring.length; cz /= ring.length;
        if (Math.hypot(cx - px, cz - pz) <= rad) return true;
      }
      return false;
    };
    cutouts.forEach((jc) => {
      if (hasTdYboxNear(jc.x, jc.z, 34.0)) return;
      const boxHalf = Math.max(6.0, jc.half - 2.0);
      const boxFill = new THREE.Mesh(
        new THREE.PlaneGeometry(boxHalf * 2, boxHalf * 2),
        new THREE.MeshBasicMaterial({ color: 0xf0bc18, transparent: true, opacity: 0.14, depthWrite: false })
      );
      boxFill.rotation.x = -Math.PI / 2;
      boxFill.position.set(jc.x, 0.015, jc.z);
      roadGroup.add(boxFill);
      [-boxHalf + 0.14, boxHalf - 0.14].forEach((off) => {
        const hBar = new THREE.Mesh(new THREE.PlaneGeometry(boxHalf * 2, 0.20), yellowMat);
        hBar.rotation.x = -Math.PI / 2;
        hBar.position.set(jc.x, 0.017, jc.z + off);
        roadGroup.add(hBar);
        const vBar = new THREE.Mesh(new THREE.PlaneGeometry(0.20, boxHalf * 2), yellowMat);
        vBar.rotation.x = -Math.PI / 2;
        vBar.position.set(jc.x + off, 0.017, jc.z);
        roadGroup.add(vBar);
      });
      [-Math.PI / 4, Math.PI / 4].forEach((ang) => {
        const dBar = new THREE.Mesh(new THREE.PlaneGeometry(boxHalf * 2.75, 0.16), yellowMat);
        dBar.rotation.x = -Math.PI / 2;
        dBar.rotation.z = ang;
        dBar.position.set(jc.x, 0.017, jc.z);
        roadGroup.add(dBar);
      });
    });

    // 11. Exact Real-Scale 360° Sun Tin Wai Roundabout Apron & Clean Central Island (no blocking central signboard!)
    if (cfg.roundabout) {
      const rb = cfg.roundabout;
      const ringR = rb.ringR || 10.35;
      const rbLaneW = rb.laneW || 3.55;
      const outerR = ringR + rbLaneW;

      const rbGeo = new THREE.RingGeometry(rb.r - 0.1, outerR, 56);
      // Map RingGeometry UVs directly to world-space (x/7.5, z/7.5) so HK asphalt grain matches approach roads seamlessly
      const rbPosAttr = rbGeo.attributes.position;
      const rbUvAttr = rbGeo.attributes.uv;
      for (let vi = 0; vi < rbPosAttr.count; vi++) {
        const wx = rb.x + rbPosAttr.getX(vi);
        const wz = rb.z - rbPosAttr.getY(vi);
        rbUvAttr.setXY(vi, wx / 7.5, wz / 7.5);
      }
      rbUvAttr.needsUpdate = true;
      const rbApron = new THREE.Mesh(
        rbGeo,
        new THREE.MeshLambertMaterial({ map: hkAsphaltTex, color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      );
      rbApron.rotation.x = -Math.PI / 2;
      rbApron.position.set(rb.x, 0.005, rb.z);
      roadGroup.add(rbApron);

      const rbInnerYellow = new THREE.Mesh(new THREE.RingGeometry(rb.r + 0.14, rb.r + 0.25, 56), yellowMat);
      rbInnerYellow.rotation.x = -Math.PI / 2;
      rbInnerYellow.position.set(rb.x, 0.024, rb.z);
      roadGroup.add(rbInnerYellow);

      if (!rb.isSingleLaneRing) {
        const dashCount = 16;
        for (let d = 0; d < dashCount; d++) {
          const aStart = (d / dashCount) * Math.PI * 2;
          const dashArc = new THREE.Mesh(
            new THREE.RingGeometry(ringR - 0.075, ringR + 0.075, 5, 1, aStart, (Math.PI * 2) / (dashCount * 2)),
            whiteMat
          );
          dashArc.rotation.x = -Math.PI / 2;
          dashArc.position.set(rb.x, 0.025, rb.z);
          roadGroup.add(dashArc);
        }
      }

      const islandKerbs = [];
      const rSegs = 44;
      for (let i = 0; i <= rSegs; i++) {
        const ang = (i / rSegs) * Math.PI * 2;
        islandKerbs.push({ x: rb.x + Math.cos(ang) * rb.r, z: rb.z + Math.sin(ang) * rb.r });
      }
      extraCurbs.push(islandKerbs);
      const islandDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(rb.r - 0.25, rb.r, curbH + 0.1, 44),
        new THREE.MeshLambertMaterial({ color: 0x4d7c0f })
      );
      islandDisc.position.set(rb.x, (curbH + 0.1) / 2, rb.z);
      roadGroup.add(islandDisc);
      const islandRing = new THREE.Mesh(
        new THREE.RingGeometry(rb.r - 0.42, rb.r + 0.04, 44),
        new THREE.MeshLambertMaterial({ color: 0x94a3b8, side: THREE.DoubleSide })
      );
      islandRing.rotation.x = -Math.PI / 2;
      islandRing.position.set(rb.x, curbH + 0.11, rb.z);
      roadGroup.add(islandRing);

      // Low landscaped turf mound + 4 compact outward-facing HK clockwise roundabout signs (clear sightline across island!)
      const lowMound = new THREE.Mesh(
        new THREE.CylinderGeometry(rb.r * 0.28, rb.r * 0.42, 0.36, 24),
        new THREE.MeshLambertMaterial({ color: 0x3f6212 })
      );
      lowMound.position.set(rb.x, curbH + 0.28, rb.z);
      roadGroup.add(lowMound);

      const rbArrowMat = new THREE.MeshBasicMaterial({ map: createRoundaboutSignTexture(), transparent: true, side: THREE.DoubleSide });
      const signInsetR = Math.max(2.2, rb.r - 0.85);
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2 + Math.PI / 4;
        const sx = rb.x + Math.cos(ang) * signInsetR;
        const sz = rb.z + Math.sin(ang) * signInsetR;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.35, 8), poleMat);
        post.position.set(sx, curbH + 0.72, sz);
        roadGroup.add(post);
        const plate = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), rbArrowMat);
        plate.position.set(sx + Math.cos(ang) * 0.06, curbH + 1.35, sz + Math.sin(ang) * 0.06);
        plate.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang));
        roadGroup.add(plate);
      }
    }

    // 12. HKSM Start / Finish Line & Overhead Exam Gantry at Sample 0
    const s0 = samples[0];
    const lb0 = getLaneBounds(s0);
    const effW0 = lb0.w / (s0.nLanes || 2);
    const lane1Off0 = lb0.l + effW0 * 0.5;
    const startBar = new THREE.Mesh(new THREE.PlaneGeometry(0.65, Math.max(2.4, effW0 - 0.3)), whiteMat);
    startBar.rotation.x = -Math.PI / 2;
    startBar.rotation.z = -s0.h;
    startBar.position.set(s0.x + s0.rx * lane1Off0, 0.030, s0.z + s0.rz * lane1Off0);
    roadGroup.add(startBar);

    const startLbl = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 1.8),
      new THREE.MeshBasicMaterial({ map: createGroundLabelTexture('START / FINISH', '沙田駕院起終點', '#fde047'), transparent: true, depthWrite: false })
    );
    startLbl.rotation.x = -Math.PI / 2;
    startLbl.rotation.z = -(s0.h + Math.PI / 2);
    startLbl.position.set(s0.x + s0.tx * 5.2 + s0.rx * lane1Off0, 0.032, s0.z + s0.tz * 5.2 + s0.rz * lane1Off0);
    roadGroup.add(startLbl);

    const hksmBlueMat = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
    const gantryL = (s0.csdiLeft !== undefined ? Math.min(s0.csdiLeft, lb0.l) : -s0.halfW) - 1.8;
    const gantryR = (s0.csdiRight !== undefined ? Math.max(s0.csdiRight, lb0.r) : s0.halfW) + 1.8;
    const gantryMid = (gantryL + gantryR) * 0.5;
    const gantrySpan = gantryR - gantryL;
    [gantryL, gantryR].forEach((gOff) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 0.6), hksmBlueMat);
      col.position.set(s0.x + s0.rx * gOff, 3.1, s0.z + s0.rz * gOff);
      roadGroup.add(col);
    });
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, gantrySpan + 0.6), hksmBlueMat);
    gBeam.position.set(s0.x + s0.rx * gantryMid, 6.2, s0.z + s0.rz * gantryMid);
    gBeam.rotation.y = -s0.h;
    roadGroup.add(gBeam);
    const gSign = new THREE.Mesh(
      new THREE.PlaneGeometry(gantrySpan * 0.92, 1.15),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: `沙田安全駕駛中心 · ${cfg.badge} (${(totalLen / 1000).toFixed(1)} km · ${useCsdi ? 'CSDI 1:1000' : 'Real OSM'})`, font: 'bold 34px "Microsoft JhengHei", Arial, sans-serif', color: '#fde047' }
        ], { w: 1024, h: 96, bg: '#0f172a', border: '#38bdf8' }),
        side: THREE.DoubleSide
      })
    );
    gSign.position.set(s0.x + s0.rx * gantryMid + s0.tx * 0.38, 6.2, s0.z + s0.rz * gantryMid + s0.tz * 0.38);
    gSign.rotation.y = Math.atan2(-s0.tx, -s0.tz);
    roadGroup.add(gSign);

    // 13. Leg Blue Street Signs, Corner Chevrons & Live HK Traffic Lights (Real HK TPDM Vol. 4 Timing!)
    const hkPoleWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const hkPoleBlackMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const hkHeadBorderMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const trafficSignals = [];

    const createSignalController = (st, kind, ref, routeDist) => {
      const plan = getHkSignalTimingPlan(ref, kind, st.nm || '', routeDist, trafficSignals.length);
      const redMat = new THREE.MeshBasicMaterial({ color: 0x260606 });
      const ambMat = new THREE.MeshBasicMaterial({ color: 0x261202 });
      const grnMat = new THREE.MeshBasicMaterial({ color: 0x05220e });
      const ctrl = {
        ref: plan.ref,
        label: plan.label,
        kind: kind || 'S',
        cycleSec: plan.cycleSec,
        greenSec: plan.greenSec,
        amberSec: plan.amberSec,
        redAmberSec: plan.redAmberSec,
        offsetSec: plan.offsetSec,
        stopX: st.x,
        stopZ: st.z,
        tx: st.tx,
        tz: st.tz,
        rx: st.rx,
        rz: st.rz,
        redMat,
        ambMat,
        grnMat,
        redHalos: [],
        ambHalos: [],
        grnHalos: [],
        phase: 'RED',
        remSec: plan.cycleSec - plan.greenSec,
        wasAhead: false,
        violatedCooldown: 0
      };
      trafficSignals.push(ctrl);
      return ctrl;
    };

    const getAsphEdge = (s, isLeft) => {
      if (useCsdi && s.csdiLeft !== undefined) {
        return isLeft
          ? Math.min(s.csdiLeft, s.laneLeft !== undefined ? s.laneLeft : -s.halfW)
          : Math.max(s.csdiRight, s.laneRight !== undefined ? s.laneRight : s.halfW);
      }
      return isLeft ? -s.halfW : s.halfW;
    };

    // Shared authentic Hong Kong Traffic Light textures & geometries (Mellor / Siemens Helios HK style)
    const hkBackboardTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 512;
      const ctx = c.getContext('2d');
      // Crisp bright-white HK perimeter border around deep matte-black rounded backing board (黑底白幼邊背板)
      ctx.fillStyle = '#0a0e14';
      ctx.fillRect(0, 0, 256, 512);
      const bw = 18;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = bw;
      const r = 24;
      ctx.beginPath();
      ctx.moveTo(bw / 2 + r, bw / 2);
      ctx.lineTo(256 - bw / 2 - r, bw / 2);
      ctx.quadraticCurveTo(256 - bw / 2, bw / 2, 256 - bw / 2, bw / 2 + r);
      ctx.lineTo(256 - bw / 2, 512 - bw / 2 - r);
      ctx.quadraticCurveTo(256 - bw / 2, 512 - bw / 2, 256 - bw / 2 - r, 512 - bw / 2);
      ctx.lineTo(bw / 2 + r, 512 - bw / 2);
      ctx.quadraticCurveTo(bw / 2, 512 - bw / 2, bw / 2, 512 - bw / 2 - r);
      ctx.lineTo(bw / 2, bw / 2 + r);
      ctx.quadraticCurveTo(bw / 2, bw / 2, bw / 2 + r, bw / 2);
      ctx.closePath();
      ctx.stroke();
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    })();
    const hkBackboardFrontMat = new THREE.MeshBasicMaterial({ map: hkBackboardTex });
    const hkHeadHousingMat = new THREE.MeshLambertMaterial({ color: 0x11161f });
    const hkVisorMat = new THREE.MeshLambertMaterial({ color: 0x0b0f16, side: THREE.DoubleSide });
    const hkBasePlinthMat = new THREE.MeshLambertMaterial({ color: 0x263040 });
    const hkPushBoxMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    const hkIdPlateMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const createHkLedLensMat = (kind) => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 128, 128);

      if (kind === 'L' || kind === 'R') {
        // Authentic HK TPDM bright emerald-green arrow aspect on dark smoked lens
        ctx.fillStyle = '#04140b';
        ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#00ff7a';
        ctx.strokeStyle = '#00ff7a';
        ctx.shadowColor = '#22ff88';
        ctx.shadowBlur = 10;
        const sgn = kind === 'L' ? -1 : 1;
        ctx.lineWidth = 15;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(64 - sgn * 38, 64);
        ctx.lineTo(64 + sgn * 18, 64);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(64 + sgn * 44, 64);
        ctx.lineTo(64 + sgn * 8, 34);
        ctx.lineTo(64 + sgn * 16, 64);
        ctx.lineTo(64 + sgn * 8, 94);
        ctx.closePath();
        ctx.fill();
      } else {
        const palettes = {
          R_ON: ['#ffffff', '#ff6b6b', '#ff1a1a', '#b91c1c'],
          A_ON: ['#ffffff', '#ffe57a', '#ffb300', '#c26d00'],
          G_ON: ['#ffffff', '#86ffbe', '#00e676', '#047857']
        };
        const pal = palettes[kind] || palettes.G_ON;
        const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
        grad.addColorStop(0.0, pal[0]);
        grad.addColorStop(0.26, pal[1]);
        grad.addColorStop(0.72, pal[2]);
        grad.addColorStop(1.0, pal[3]);
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
        // Subtle LED optical matrix rings for real HK LED aspect texture
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.6;
        [20, 36, 50].forEach((rr) => {
          ctx.beginPath(); ctx.arc(64, 64, rr, 0, Math.PI * 2); ctx.stroke();
        });
      }
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    };

    const createHkBloomMat = (rgbaInner, rgbaMid) => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0.0, rgbaInner);
      g.addColorStop(0.38, rgbaMid);
      g.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
    };

    const hkLedRedMat = createHkLedLensMat('R_ON');
    const hkLedAmbMat = createHkLedLensMat('A_ON');
    const hkLedGrnMat = createHkLedLensMat('G_ON');
    const hkLedArrowLMat = createHkLedLensMat('L');
    const hkLedArrowRMat = createHkLedLensMat('R');
    const hkBloomRedMat = createHkBloomMat('rgba(255,60,60,0.68)', 'rgba(255,20,20,0.26)');
    const hkBloomAmbMat = createHkBloomMat('rgba(255,195,30,0.68)', 'rgba(255,165,0,0.26)');
    const hkBloomGrnMat = createHkBloomMat('rgba(40,255,130,0.65)', 'rgba(0,220,100,0.24)');

    // Shared geometries across all ~200 HK traffic lights for crisp 60fps performance
    const hkPlinthGeo = new THREE.CylinderGeometry(0.095, 0.118, 0.30, 10);
    const hkStripeGeo = new THREE.CylinderGeometry(0.068, 0.070, 0.30, 10);
    const hkPoleCapGeo = new THREE.CylinderGeometry(0.074, 0.074, 0.06, 10);
    const hkBackboardGeo = new THREE.BoxGeometry(0.68, 1.48, 0.045);
    const hkBackboardMats = [
      hkHeadHousingMat, hkHeadHousingMat, hkHeadHousingMat, hkHeadHousingMat,
      hkBackboardFrontMat, hkHeadHousingMat
    ];
    const hkHeadBoxGeo = new THREE.BoxGeometry(0.42, 1.24, 0.30);
    const hkBezelGeo = new THREE.RingGeometry(0.132, 0.150, 18);
    const hkLensGeo = new THREE.CircleGeometry(0.134, 18);
    const hkLitLensGeo = new THREE.CircleGeometry(0.138, 18);
    const hkBloomGeo = new THREE.PlaneGeometry(0.64, 0.64);
    // Authentic HK deep curved horseshoe sun hood (rotateX(-PI/2) maps cylinder +Z arc to +Y TOP, protruding +Z forward)
    const hkCurvedVisorGeo = new THREE.CylinderGeometry(0.152, 0.152, 0.25, 14, 1, true, -Math.PI * 0.56, Math.PI * 1.12);
    hkCurvedVisorGeo.rotateX(-Math.PI / 2);
    const hkPushBoxGeo = new THREE.BoxGeometry(0.14, 0.22, 0.11);
    const hkIdPlateGeo = new THREE.BoxGeometry(0.13, 0.16, 0.02);

    const addHkTrafficSignal = (px, pz, st, ctrl, role, aspect) => {
      // Authentic Hong Kong Traffic Light (Mellor / Siemens Helios HK style):
      // Flanged base plinth + 7 black/white striped pole bands + black backing board with crisp white border
      // + matte-black 3-aspect modular head + deep curved sun visors + flat LED lenses & soft optical bloom.
      // Far-side Secondary poles ('S', 後左/後右) stand +0.42m taller for clear sightlines over traffic!
      const liftY = (role === 'S') ? 0.42 : 0.0;
      const g = new THREE.Group();
      g.position.set(px, 0, pz);
      g.rotation.y = Math.atan2(-st.tx, -st.tz);

      // 1. Cast-iron flanged column base + iconic HK black-and-white striped lower shaft (0.30m..2.40m)
      const plinth = new THREE.Mesh(hkPlinthGeo, hkBasePlinthMat);
      plinth.position.y = 0.15;
      g.add(plinth);
      for (let b = 0; b < 7; b++) {
        const seg = new THREE.Mesh(hkStripeGeo, b % 2 === 0 ? hkPoleBlackMat : hkPoleWhiteMat);
        seg.position.y = 0.45 + b * 0.30;
        g.add(seg);
      }
      // Upper black tubular shaft rising cleanly to the top of the signal backing board
      const upperH = 2.02 + liftY;
      const upperPole = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, upperH, 10), hkPoleBlackMat);
      upperPole.position.y = 2.40 + upperH * 0.5;
      g.add(upperPole);
      const cap = new THREE.Mesh(hkPoleCapGeo, hkBasePlinthMat);
      cap.position.y = 2.40 + upperH + 0.02;
      g.add(cap);

      // Subtle HK yellow junction ref plate & (on primary near-side poles) yellow pedestrian push-button box
      const idPlate = new THREE.Mesh(hkIdPlateGeo, hkIdPlateMat);
      idPlate.position.set(0, 2.05, 0.075);
      g.add(idPlate);
      if (role !== 'S') {
        const pBox = new THREE.Mesh(hkPushBoxGeo, hkPushBoxMat);
        pBox.position.set(0, 1.15, 0.09);
        g.add(pBox);
      }

      // 2. Iconic HK Matte-Black Backing Board with Crisp White Perimeter Border (黑底白幼邊背板)
      const headCenterY = 3.68 + liftY;
      const backPlate = new THREE.Mesh(hkBackboardGeo, hkBackboardMats);
      backPlate.position.set(0, headCenterY, 0.04);
      g.add(backPlate);

      // 3. Matte-Black 3-Aspect Modular Signal Housing
      const tlBox = new THREE.Mesh(hkHeadBoxGeo, hkHeadHousingMat);
      tlBox.position.set(0, headCenterY, 0.21);
      g.add(tlBox);

      // 4. Three 300mm Recessed Flat LED Lenses (Red top, Amber middle, Green/Arrow bottom) + Deep Curved Visors
      [
        {
          y: headCenterY + 0.39,
          unlitMat: ctrl.redMat,
          litMat: hkLedRedMat,
          bloomMat: hkBloomRedMat,
          halos: ctrl.redHalos
        },
        {
          y: headCenterY,
          unlitMat: ctrl.ambMat,
          litMat: hkLedAmbMat,
          bloomMat: hkBloomAmbMat,
          halos: ctrl.ambHalos
        },
        {
          y: headCenterY - 0.39,
          unlitMat: ctrl.grnMat,
          litMat: aspect === 'L' ? hkLedArrowLMat : (aspect === 'R' ? hkLedArrowRMat : hkLedGrnMat),
          bloomMat: hkBloomGrnMat,
          halos: ctrl.grnHalos
        }
      ].forEach((lamp) => {
        // Matte black circular lens bezel + dark smoked-glass unlit lens
        const bezel = new THREE.Mesh(hkBezelGeo, hkVisorMat);
        bezel.position.set(0, lamp.y, 0.364);
        g.add(bezel);
        const unlit = new THREE.Mesh(hkLensGeo, lamp.unlitMat);
        unlit.position.set(0, lamp.y, 0.363);
        g.add(unlit);

        // High-visibility lit HK LED lens + soft additive optical bloom (toggled cleanly by updateTrafficSignals)
        const lit = new THREE.Mesh(hkLitLensGeo, lamp.litMat);
        lit.position.set(0, lamp.y, 0.367);
        lit.visible = false;
        g.add(lit);
        lamp.halos.push(lit);

        const bloom = new THREE.Mesh(hkBloomGeo, lamp.bloomMat);
        bloom.position.set(0, lamp.y, 0.395);
        bloom.visible = false;
        g.add(bloom);
        lamp.halos.push(bloom);

        // Deep curved HK horseshoe sun visor hood wrapping cleanly over the TOP & upper sides of the lens
        const visor = new THREE.Mesh(hkCurvedVisorGeo, hkVisorMat);
        visor.position.set(0, lamp.y, 0.485);
        g.add(visor);
      });

      roadGroup.add(g);
    };

    for (let l = 0; l < nL; l++) {
      const baseIdx = legSpawnSamples[l];
      const meta = legMeta[l];
      if (baseIdx === undefined || !meta) continue;

      // Pick the first clean non-junction sidewalk position near leg start so signs never stand on asphalt or in intersections
      let placedSign = false;
      for (let shift = 0; shift <= 10 && !placedSign; shift++) {
        const idx = (baseIdx + shift) % nLoop;
        const st = samples[idx];
        if (!st || st.inJunctionBox) continue;
        if (shift > 0 && (st.nm || '') !== (samples[baseIdx].nm || '')) break;
        const leftEdge = getAsphEdge(st, true);
        for (const extra of [1.55, 2.35]) {
          const sx = st.x + st.rx * (leftEdge - extra);
          const sz = st.z + st.rz * (leftEdge - extra);
          if (!isInsideCutout(sx, sz, 2.5) && !isTooCloseToAnyRoad(sx, sz, 1.05)) {
            const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.6, 8), poleMat);
            sp.position.set(sx, 1.8, sz);
            roadGroup.add(sp);
            const sBoard = new THREE.Mesh(
              new THREE.PlaneGeometry(3.6, 1.15),
              new THREE.MeshBasicMaterial({
                map: createCanvasSignTexture([
                  { text: meta.street, font: 'bold 26px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
                  { text: `${meta.laneBadge} · ${meta.speedLimit} km/h`, font: 'bold 22px Arial, sans-serif', color: '#fde047' }
                ], { w: 512, h: 152, bg: '#0369a1', border: '#f8fafc', borderW: 6 }),
                side: THREE.DoubleSide
              })
            );
            sBoard.position.set(sx, 3.35, sz);
            sBoard.rotation.y = Math.atan2(-st.tx, -st.tz);
            roadGroup.add(sBoard);
            placedSign = true;
            break;
          }
        }
      }
    }

    // Place corner chevrons strictly outside the real outer kerb (non-junction road curves only on CSDI routes)
    let ci = 0;
    while (ci < nLoop) {
      if (!samples[ci].isCorner) { ci++; continue; }
      const cRun = [];
      while (ci < nLoop && samples[ci].isCorner) { cRun.push(samples[ci]); ci++; }
      if (cRun.length < 4) continue;
      const entry = cRun[0];
      const exit = cRun[cRun.length - 1];
      const cross = entry.tx * exit.tz - entry.tz * exit.tx;
      const turnSign = cross >= 0 ? 1 : -1;
      const outerSide = -turnSign;
      if (!entry.isOpenRightCorner) {
        const chevMat = new THREE.MeshBasicMaterial({ map: createChevronTexture(turnSign), side: THREE.DoubleSide });
        [0.25, 0.55, 0.80].forEach((f) => {
          const cp = cRun[Math.floor(f * (cRun.length - 1))];
          if (useCsdi && cp.inJunctionBox) return;
          const edge = getAsphEdge(cp, outerSide < 0);
          const off = edge + outerSide * 1.35;
          const cx = cp.x + cp.rx * off;
          const cz = cp.z + cp.rz * off;
          if (isInsideCutout(cx, cz, 2.5) || isTooCloseToAnyRoad(cx, cz, 1.0)) return;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.45, 8), poleMat);
          post.position.set(cx, 0.725, cz);
          roadGroup.add(post);
          const brd = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.72), chevMat);
          brd.position.set(cx, 1.35, cz);
          brd.rotation.y = Math.atan2(-cp.tx, -cp.tz);
          roadGroup.add(brd);
        });
      }
      // Simplified non-CSDI routes keep live 4-corner HK traffic lights (前左/前右/後左/後右) strictly outside the kerb + aligned white stop line
      if (!useCsdi) {
        const tlx = entry.x - entry.rx * (entry.halfW + 1.9) - entry.tx * 2.8;
        const tlz = entry.z - entry.rz * (entry.halfW + 1.9) - entry.tz * 2.8;
        if (!isInsideCutout(tlx, tlz, 2.0) && !isTooCloseToAnyRoad(tlx, tlz, 0.95)) {
          const ctrl = createSignalController(entry, 'S', '', entry.dist || 0);
          ctrl.stopX = entry.x - entry.tx * 2.8;
          ctrl.stopZ = entry.z - entry.tz * 2.8;
          ctrl.stopDist = Math.max(0, (entry.dist || 0) - 2.8);
          addHkTrafficSignal(tlx, tlz, entry, ctrl, 'P', 'C');
          // Near-Right (前右) + Far-Left (後左) + Far-Right (後右) HK poles whenever strictly off-road
          const extraSlots = [
            [entry.x + entry.rx * (entry.halfW + 1.9) - entry.tx * 2.8, entry.z + entry.rz * (entry.halfW + 1.9) - entry.tz * 2.8, 'P'],
            [entry.x - entry.rx * (entry.halfW + 2.0) + entry.tx * 16.0, entry.z - entry.rz * (entry.halfW + 2.0) + entry.tz * 16.0, 'S'],
            [entry.x + entry.rx * (entry.halfW + 2.0) + entry.tx * 16.0, entry.z + entry.rz * (entry.halfW + 2.0) + entry.tz * 16.0, 'S']
          ];
          extraSlots.forEach(([ex, ez, erole]) => {
            if (!isInsideCutout(ex, ez, 2.0) && !isTooCloseToAnyRoad(ex, ez, 0.95)) {
              addHkTrafficSignal(ex, ez, entry, ctrl, erole, 'C');
            }
          });
          const lb = getLaneBounds(entry);
          const fwdW = (entry.fwdLanes || entry.nLanes) * (lb.w / entry.nLanes);
          const sL = lb.l + 0.16;
          const sR = lb.l + fwdW - 0.16;
          if (sR > sL + 1.0 && !entry.isOpenRightCorner) {
            const bx = ctrl.stopX - entry.tx * 0.24;
            const bz = ctrl.stopZ - entry.tz * 0.24;
            const fx = ctrl.stopX + entry.tx * 0.24;
            const fz = ctrl.stopZ + entry.tz * 0.24;
            addMergedQuadsMesh([[
              { x: bx + entry.rx * sL, y: 0.030, z: bz + entry.rz * sL },
              { x: bx + entry.rx * sR, y: 0.030, z: bz + entry.rz * sR },
              { x: fx + entry.rx * sL, y: 0.030, z: fz + entry.rz * sL },
              { x: fx + entry.rx * sR, y: 0.030, z: fz + entry.rz * sR }
            ]], whiteMat);
          }
        }
      }
    }

    // Helper: emit crisp HK standard 0.48m white stop bar across all forward lanes at a sample
    const signalStopBarQuads = [];
    const placedStopBarDists = [];
    const pushWhiteStopBar = (st, shiftAlong) => {
      if (!st) return null;
      const lb = getLaneBounds(st);
      const fwdW = (st.fwdLanes || st.nLanes) * (lb.w / st.nLanes);
      const sL = lb.l + 0.16;
      const sR = lb.l + fwdW - 0.16;
      if (sR <= sL + 1.0) return null;
      const sh = shiftAlong || 0;
      const cx = st.x + st.tx * sh;
      const cz = st.z + st.tz * sh;
      const bx = cx - st.tx * 0.24;
      const bz = cz - st.tz * 0.24;
      const fx = cx + st.tx * 0.24;
      const fz = cz + st.tz * 0.24;
      signalStopBarQuads.push([
        { x: bx + st.rx * sL, y: 0.030, z: bz + st.rz * sL },
        { x: bx + st.rx * sR, y: 0.030, z: bz + st.rz * sR },
        { x: fx + st.rx * sL, y: 0.030, z: fz + st.rz * sL },
        { x: fx + st.rx * sR, y: 0.030, z: fz + st.rz * sR }
      ]);
      placedStopBarDists.push((st.dist || 0) + sh);
      return { x: cx, z: cz, dist: (st.dist || 0) + sh };
    };

    // Accurate Real-World HK Traffic Light & White Stop-Line Positions:
    // Priority 1: Official HKSAR Transport Department dTAD (2nd Gen) surveyed poles (P01/S01/P04R/P07L/P08R) & RM1011/RM1009 stop lines (±5cm!)
    // Priority 2: Fallback to CSDI/OSM NT### approximate nodes if SHATIN_TD_SIGNALS is unavailable
    const tdRouteSignals = (useCsdi && typeof window !== 'undefined' && window.SHATIN_TD_SIGNALS && window.SHATIN_TD_SIGNALS.routes && window.SHATIN_TD_SIGNALS.routes[cfg.id]) || null;
    if (tdRouteSignals && tdRouteSignals.length > 0) {
      const pushSurveyedWhiteStrip = (x0, z0, x1, z1, widthM, y) => {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const l = Math.hypot(dx, dz);
        if (l < 0.35) return;
        const hw = (widthM || 0.46) * 0.5;
        const nx = (-dz / l) * hw;
        const nz = (dx / l) * hw;
        const yy = y || 0.030;
        signalStopBarQuads.push([
          { x: x0 - nx, y: yy, z: z0 - nz },
          { x: x0 + nx, y: yy, z: z0 + nz },
          { x: x1 - nx, y: yy, z: z1 - nz },
          { x: x1 + nx, y: yy, z: z1 + nz }
        ]);
      };

      for (let i = 0; i < tdRouteSignals.length; i++) {
        const tdSig = tdRouteSignals[i];
        // Find nearest route sample for street name & exact route arc-length distance
        let nearestS = samples[0];
        let bestD = Infinity;
        for (let k = 0; k < nLoop; k++) {
          const dd = Math.hypot(samples[k].x - tdSig.sx, samples[k].z - tdSig.sz);
          if (dd < bestD) { bestD = dd; nearestS = samples[k]; }
        }
        const sigSt = {
          x: tdSig.sx,
          z: tdSig.sz,
          tx: tdSig.tx,
          tz: tdSig.tz,
          rx: -tdSig.tz,
          rz: tdSig.tx,
          nm: (nearestS && nearestS.nm) || '',
          dist: (nearestS && nearestS.dist) || tdSig.d || 0
        };
        const ctrl = createSignalController(sigSt, tdSig.k || 'S', tdSig.ref || '', sigSt.dist);
        ctrl.stopX = tdSig.sx;
        ctrl.stopZ = tdSig.sz;
        ctrl.stopDist = sigSt.dist;

        // Place every 4-corner HK Primary ('P' 前左/前右) & Far-Side Secondary ('S' 後左/後右) traffic light pole
        const poles = tdSig.poles || [];
        for (let pi = 0; pi < poles.length; pi++) {
          const pl = poles[pi];
          let px = pl[0];
          let pz = pl[1];
          const sideSgn = pl[4] === 'L' ? -1 : (pl[4] === 'R' ? 1 : (((px - sigSt.x) * sigSt.rx + (pz - sigSt.z) * sigSt.rz) < 0 ? -1 : 1));
          // Safety guard against locally widened CSDI kerb refinements: nudge laterally off asphalt if needed
          if (isTooCloseToAnyRoad(px, pz, 0.38)) {
            for (const step of [0.45, 0.90, 1.35, 1.85]) {
              const nx = px + sigSt.rx * sideSgn * step;
              const nz = pz + sigSt.rz * sideSgn * step;
              if (!isTooCloseToAnyRoad(nx, nz, 0.38)) { px = nx; pz = nz; break; }
            }
          }
          addHkTrafficSignal(px, pz, sigSt, ctrl, pl[2] || 'P', pl[3] || 'C');
        }

        // Paint the exact surveyed HK 0.48m white stop bar synced 1:1 with red-light detection
        if (tdSig.bar && tdSig.bar.length === 4) {
          pushSurveyedWhiteStrip(tdSig.bar[0], tdSig.bar[1], tdSig.bar[2], tdSig.bar[3], 0.48, 0.030);
          placedStopBarDists.push(sigSt.dist);
        }
      }

      // Official surveyed Give-Way double broken white lines (RM1013 / RM1004 — 讓路雙虛線)
      const gwLines = (window.SHATIN_TD_SIGNALS && window.SHATIN_TD_SIGNALS.giveWayLines) || [];
      for (let gi = 0; gi < gwLines.length; gi++) {
        const g = gwLines[gi];
        const mx = (g[0] + g[2]) * 0.5;
        const mz = (g[1] + g[3]) * 0.5;
        if (distToThisRoute(mx, mz, 24) > 20) continue;
        // Avoid doubling manual give-way dashes at Yuen Shun Circuit -> Yuen Hong St mouth
        if (cfg.id === 'laiho' && Math.hypot(mx - (-238.8), mz - (-35.3)) < 10.0) continue;
        const dx = g[2] - g[0];
        const dz = g[3] - g[1];
        const span = Math.hypot(dx, dz);
        if (span < 2.0) continue;
        const ux = dx / span;
        const uz = dz / span;
        const nx = -uz;
        const nz = ux;
        // Authentic HK TPDM double broken white give-way line (two parallel 0.20m dashed bars, 0.42m center-to-center)
        const dashLen = 0.60;
        const gapLen = 0.40;
        const pitch = dashLen + gapLen;
        [-0.21, 0.21].forEach((rowOff) => {
          for (let s = 0; s < span - 0.15; s += pitch) {
            const s1 = Math.min(span, s + dashLen);
            pushSurveyedWhiteStrip(
              g[0] + ux * s + nx * rowOff, g[1] + uz * s + nz * rowOff,
              g[0] + ux * s1 + nx * rowOff, g[1] + uz * s1 + nz * rowOff,
              0.20, 0.030
            );
          }
        });
      }

      if (signalStopBarQuads.length > 0) {
        addMergedQuadsMesh(signalStopBarQuads, whiteMat);
      }

      // Official surveyed HK Keep-Left Illuminated Bollards (KLBOLL) strictly on traffic islands off asphalt
      const klBolls = (window.SHATIN_TD_SIGNALS && window.SHATIN_TD_SIGNALS.klBollards) || [];
      if (klBolls.length > 0) {
        const kbYellowMat = new THREE.MeshLambertMaterial({ color: 0xf0bc18 });
        const kbDarkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
        const kbBlueMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });
        for (let bi = 0; bi < klBolls.length; bi++) {
          const kb = klBolls[bi];
          if (distToThisRoute(kb[0], kb[1], 24) > 20) continue;
          if (isTooCloseToAnyRoad(kb[0], kb[1], 0.55)) continue;
          // Skip near hand-built Yuen Hong St island bollards to avoid duplicates
          if (Math.hypot(kb[0] - (-232), kb[1] - (-50)) < 45) continue;
          const bg = new THREE.Group();
          bg.position.set(kb[0], curbH, kb[1]);
          bg.rotation.y = (kb[2] || 0) * Math.PI / 180;
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.24), kbYellowMat);
          base.position.y = 0.31;
          bg.add(base);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 14), kbDarkMat);
          cap.rotation.x = Math.PI / 2;
          cap.position.y = 0.78;
          bg.add(cap);
          [-0.065, 0.065].forEach((zo) => {
            const disc = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), kbBlueMat);
            disc.position.set(0, 0.78, zo);
            if (zo < 0) disc.rotation.y = Math.PI;
            bg.add(disc);
          });
          roadGroup.add(bg);
        }
      }
    } else if (useCsdi && csdiData.signals && csdiData.signals.length > 0) {
      const matchedRaw = [];
      for (let si = 0; si < csdiData.signals.length; si++) {
        const sig = csdiData.signals[si];
        if (!sig || typeof sig.x !== 'number') continue;
        if (sig.d === 'backward') continue;
        // Match signal node strictly to the carriageway it actually belongs to (reject ghost hits from opposite carriageway or adjacent slip road!)
        const sigPasses = [];
        let bestIdx = -1;
        let bestD = Infinity;
        let inWindow = false;
        for (let i = 0; i < nLoop; i++) {
          const s = samples[i];
          const matchR = Math.min(4.6, Math.max(3.6, s.halfW * 0.85));
          const d = Math.hypot(sig.x - s.x, sig.z - s.z);
          if (d < matchR) {
            if (!inWindow) { inWindow = true; bestIdx = i; bestD = d; }
            else if (d < bestD) { bestIdx = i; bestD = d; }
          } else if (inWindow) {
            if (bestIdx >= 0) sigPasses.push({ idx: bestIdx, d: bestD, dist: samples[bestIdx].dist, kind: sig.k || 'S', ref: sig.r || '' });
            inWindow = false;
            bestIdx = -1;
            bestD = Infinity;
          }
        }
        if (inWindow && bestIdx >= 0) {
          sigPasses.push({ idx: bestIdx, d: bestD, dist: samples[bestIdx].dist, kind: sig.k || 'S', ref: sig.r || '' });
        }
        if (sigPasses.length === 1) {
          matchedRaw.push(sigPasses[0]);
        } else if (sigPasses.length > 1) {
          // If the same signal node matched both outbound & inbound passes, keep only the much closer pass (its true carriageway)
          sigPasses.sort((a, b) => a.d - b.d);
          matchedRaw.push(sigPasses[0]);
          for (let p = 1; p < sigPasses.length; p++) {
            if (sigPasses[p].d <= 2.4 && sigPasses[p].d <= sigPasses[0].d + 0.8) {
              matchedRaw.push(sigPasses[p]);
            }
          }
        }
      }
      // Prioritize junction signals ('S'); dedup within 36m (prefers closest match); keep standalone crossings ('C') >= 42m from any 'S'
      const primaryS = matchedRaw.filter((m) => m.kind === 'S').sort((a, b) => a.dist - b.dist);
      const dedupSignals = [];
      for (let i = 0; i < primaryS.length; i++) {
        const cur = primaryS[i];
        const prev = dedupSignals[dedupSignals.length - 1];
        if (!prev || cur.dist - prev.dist >= 36.0) {
          dedupSignals.push(cur);
        } else if (cur.d < prev.d - 0.8) {
          dedupSignals[dedupSignals.length - 1] = cur;
        }
      }
      const crossC = matchedRaw.filter((m) => m.kind === 'C').sort((a, b) => a.dist - b.dist);
      for (let i = 0; i < crossC.length; i++) {
        const c = crossC[i];
        if (dedupSignals.every((m) => Math.abs(m.dist - c.dist) >= 42.0)) {
          dedupSignals.push(c);
        }
      }
      dedupSignals.sort((a, b) => a.dist - b.dist);

      for (let i = 0; i < dedupSignals.length; i++) {
        let idx = dedupSignals[i].idx;
        const origNm = (samples[idx] && samples[idx].nm) || '';
        const isSlipSig = origNm.includes('支路');
        // Walk cleanly back out of crossroads intersection boxes to the stop-line sample —
        // but keep mid-slip-road signals (e.g. Garden Rivera NT050 -> Sha Kok Estate & City One NT154) right on the slip road!
        if (!isSlipSig) {
          let backSteps = 0;
          while (idx > 0 && samples[idx].inJunctionBox && backSteps < 15) {
            const prevNm = (samples[idx - 1] && samples[idx - 1].nm) || '';
            if (backSteps > 2 && prevNm !== origNm && !samples[idx - 1].inJunctionBox) break;
            idx--;
            backSteps++;
          }
          // Avoid placing signals on a short lane-taper transition sample if the previous sample is clean
          if (idx > 0 && samples[idx] && samples[idx].isTaper && !samples[idx - 1].inJunctionBox) {
            idx--;
          }
        }
        const st = samples[idx];
        if (!st || (st.nm || '').includes('迴旋處') || isInsideRoundabout(st.x, st.z, 3.0)) continue;

        let ctrl = null;
        const ensureCtrl = () => {
          if (!ctrl) ctrl = createSignalController(st, dedupSignals[i].kind, dedupSignals[i].ref, st.dist || dedupSignals[i].dist || 0);
          return ctrl;
        };

        // 1. Primary Left-Sidewalk Signal Pole (strictly off the carriageway & bus bay!)
        const leftEdge = getAsphEdge(st, true);
        for (const extra of [1.05, 1.55, 2.25]) {
          const lx = st.x + st.rx * (leftEdge - extra);
          const lz = st.z + st.rz * (leftEdge - extra);
          if (!isInsideCutout(lx, lz, 2.0) && !isTooCloseToAnyRoad(lx, lz, 0.70)) {
            addHkTrafficSignal(lx, lz, st, ensureCtrl());
            break;
          }
        }

        // 2. Secondary Right-Side Signal Pole (on real central median or Garden Rivera splitter island, never intruding into opposite carriageway!)
        if (cfg.id === 'laiho' && isSlipSig && dedupSignals[i].ref === 'NT050') {
          // Real Garden Rivera left-turn slip road turning onto Sha Tin Wai Rd (Sha Kok Estate): paired poles on splitter island K39 & Garden Rivera sidewalk
          addHkTrafficSignal(-1604.6, 252.6, st, ensureCtrl());
          addHkTrafficSignal(-1596.8, 254.0, st, ensureCtrl());
        } else if (st.oppMedL !== null && st.oppMedR !== null && (st.oppMedR - st.oppMedL) >= 0.65) {
          const medOff = (st.oppMedL + st.oppMedR) * 0.5;
          const rx = st.x + st.rx * medOff;
          const rz = st.z + st.rz * medOff;
          if (!isInsideCutout(rx, rz, 2.0) && !isTooCloseToAnyRoad(rx, rz, 0.10)) {
            addHkTrafficSignal(rx, rz, st, ensureCtrl());
          }
        } else if ((st.oppLanes || 0) === 0) {
          const rightEdge = getAsphEdge(st, false);
          for (const extra of [1.05, 1.65]) {
            if (st.hasRouteOppositePass && Number.isFinite(st.oppCenterDist) && (rightEdge + extra) >= st.oppCenterDist - 2.6) {
              continue;
            }
            const rx = st.x + st.rx * (rightEdge + extra);
            const rz = st.z + st.rz * (rightEdge + extra);
            if (!isInsideCutout(rx, rz, 2.0) && !isTooCloseToAnyRoad(rx, rz, 0.75)) {
              addHkTrafficSignal(rx, rz, st, ensureCtrl());
              break;
            }
          }
        }

        // 3. Paint crisp HK white stop bar across all forward lanes right at this traffic light & sync red-light stop line!
        if (ctrl) {
          const bar = pushWhiteStopBar(st, -0.85);
          if (bar) {
            ctrl.stopX = bar.x;
            ctrl.stopZ = bar.z;
            ctrl.stopDist = bar.dist;
          }
        }
      }

      // 4. Also paint white stop bars at unsignalized major intersection entries (only where no signal stop bar exists within 18m)
      for (let i = 0; i < nLoop; i++) {
        const a = samples[i];
        if (!a.junctionStopEntry || a.isTaper || (a.nm || '').includes('迴旋處') || isInsideRoundabout(a.x, a.z, 3.0)) continue;
        if (placedStopBarDists.some((d) => Math.abs(d - (a.dist || 0)) < 18.0)) continue;
        pushWhiteStopBar(a, 0);
      }

      if (signalStopBarQuads.length > 0) {
        addMergedQuadsMesh(signalStopBarQuads, whiteMat);
      }
    }

    // 14. Shing Mun River & Nullahs (Open3Dhk TERRAIN(TB) provides real aerial Shing Mun River when bundled)
    if (!useOpen3DhkWorld && useCsdi && csdiData.waters && csdiData.waters.length > 0) {
      const waterTris = [];
      for (let wi = 0; wi < csdiData.waters.length; wi++) {
        const ring = csdiData.waters[wi];
        const tris = triangulatePoly2D(ring);
        for (let t = 0; t < tris.length; t++) {
          waterTris.push(tris[t][0], -0.025, tris[t][1]);
        }
      }
      addMergedTrisMesh(waterTris, new THREE.MeshLambertMaterial({ color: 0x0284c7, side: THREE.DoubleSide }));
      if (cfg.riverPts && cfg.riverPts.length >= 2) {
        const midR = cfg.riverPts[Math.floor(cfg.riverPts.length / 2)];
        const rAng = Math.atan2(cfg.riverPts[cfg.riverPts.length - 1][1] - cfg.riverPts[0][1], cfg.riverPts[cfg.riverPts.length - 1][0] - cfg.riverPts[0][0]);
        const riverLabel = new THREE.Mesh(
          new THREE.PlaneGeometry(54, 13),
          new THREE.MeshBasicMaterial({ map: createGroundLabelTexture('城門河', 'SHING MUN RIVER', '#e0f2fe'), transparent: true, depthWrite: false })
        );
        riverLabel.rotation.x = -Math.PI / 2;
        riverLabel.rotation.z = -rAng;
        riverLabel.position.set(midR[0], 0.01, midR[1]);
        roadGroup.add(riverLabel);
      }
    } else if (!useOpen3DhkWorld && cfg.riverPts && cfg.riverPts.length >= 2) {
      const rHalf = (cfg.riverWidth || 92) / 2;
      const rMat = new THREE.MeshLambertMaterial({ color: 0x0284c7, side: THREE.DoubleSide });
      const rPts = cfg.riverPts;
      const rSamples = [];
      for (let i = 0; i < rPts.length; i++) {
        const prev = rPts[Math.max(0, i - 1)];
        const next = rPts[Math.min(rPts.length - 1, i + 1)];
        const dx = next[0] - prev[0];
        const dz = next[1] - prev[1];
        const l = Math.hypot(dx, dz) || 1;
        rSamples.push({ x: rPts[i][0], z: rPts[i][1], rx: -dz / l, rz: dx / l });
      }
      const riverMesh = buildVariableRibbon(rSamples, () => -rHalf, () => rHalf, -0.008, rMat);
      if (riverMesh) roadGroup.add(riverMesh);
      const midR = rSamples[Math.floor(rSamples.length / 2)];
      const rAng = Math.atan2(rPts[rPts.length - 1][1] - rPts[0][1], rPts[rPts.length - 1][0] - rPts[0][0]);
      const riverLabel = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 13),
        new THREE.MeshBasicMaterial({ map: createGroundLabelTexture('城門河', 'SHING MUN RIVER', '#e0f2fe'), transparent: true, depthWrite: false })
      );
      riverLabel.rotation.x = -Math.PI / 2;
      riverLabel.rotation.z = -rAng;
      riverLabel.position.set(midR.x, 0.01, midR.z);
      roadGroup.add(riverLabel);
    }

    // 15. Real-Scale Sha Tin 3D Scenery — Pure Open3Dhk 3D World (TERRAIN + INFRA + F2 L18/L17 Real Buildings)
    // calibrated directly to v2.2's exact roads/start points/lane widths (fallback to CSDI boxes only if unbundled)
    if (useOpen3DhkWorld) {
      if (groundMesh) groundMesh.visible = false;
      const deepFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(9000, 9000),
        new THREE.MeshBasicMaterial({ color: 0x3b4d3b })
      );
      deepFloor.rotation.x = -Math.PI / 2;
      deepFloor.position.set(-1200, -2.8, 250);
      roadGroup.add(deepFloor);

      window.Open3DhkV22Loader.attach(roadGroup, renderer, (statusTxt) => {
        if (examRouteTag && cfg && cfg.tag) {
          examRouteTag.textContent = cfg.tag + (statusTxt || '');
        }
      });

      // Keep crisp floating HK Landmark signs hovering above the real Open3Dhk estates/hospital/depot
      cfg.landmarks.forEach((lm) => {
        const signTex = createCanvasSignTexture([
          { text: lm.title, font: 'bold 36px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
          { text: lm.sub, font: 'bold 22px Arial, sans-serif', color: '#fde047' }
        ], { w: 768, h: 144, bg: '#0f172a', border: '#f8fafc', accentBar: '#f59e0b' });
        const signW = Math.min(34, Math.max(18, Math.max(lm.w, lm.d) * 0.65));
        const signY = Math.max(lm.h + 10, 44);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(signW, 4.4),
          new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
        );
        sign.position.set(lm.x, signY, lm.z);
        roadGroup.add(sign);
        const sign2 = sign.clone();
        sign2.rotation.y = Math.PI / 2;
        roadGroup.add(sign2);
      });
    } else if (useCsdi && csdiData.buildings && csdiData.buildings.length > 0) {
      const towerWallQuads = [];
      const towerRoofTris = [];
      const podiumWallQuads = [];
      const podiumRoofTris = [];

      for (let bi = 0; bi < csdiData.buildings.length; bi++) {
        const b = csdiData.buildings[bi];
        const ring = b.p;
        if (!ring || ring.length < 3) continue;
        let cx = 0, cz = 0;
        for (let k = 0; k < ring.length; k++) { cx += ring[k][0]; cz += ring[k][1]; }
        cx /= ring.length;
        cz /= ring.length;
        if (distToThisRoute(cx, cz, 118) > 115) continue;
        // Never allow any building footprint corner to intrude onto the carriageway
        let blocked = false;
        for (let k = 0; k < ring.length; k++) {
          if (isTooCloseToAnyRoad(ring[k][0], ring[k][1], 0.45)) { blocked = true; break; }
        }
        if (blocked) continue;

        const h = b.h || 16;
        const isTower = b.t === 'T';
        const wallTarget = isTower ? towerWallQuads : podiumWallQuads;
        const roofTarget = isTower ? towerRoofTris : podiumRoofTris;
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k];
          const nxt = ring[(k + 1) % ring.length];
          wallTarget.push([
            { x: a[0], y: 0, z: a[1] },
            { x: nxt[0], y: 0, z: nxt[1] },
            { x: a[0], y: h, z: a[1] },
            { x: nxt[0], y: h, z: nxt[1] }
          ]);
        }
        const rTris = triangulatePoly2D(ring);
        for (let t = 0; t < rTris.length; t++) {
          roofTarget.push(rTris[t][0], h, rTris[t][1]);
        }
      }

      addMergedQuadsMesh(towerWallQuads, new THREE.MeshLambertMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide }));
      addMergedTrisMesh(towerRoofTris, new THREE.MeshLambertMaterial({ color: 0x64748b, side: THREE.DoubleSide }));
      addMergedQuadsMesh(podiumWallQuads, new THREE.MeshLambertMaterial({ color: 0xcbd5e1, side: THREE.DoubleSide }));
      addMergedTrisMesh(podiumRoofTris, new THREE.MeshLambertMaterial({ color: 0x475569, side: THREE.DoubleSide }));

      // Keep crisp floating HK Landmark signs hovering above the real surveyed estates/hospital/depot
      cfg.landmarks.forEach((lm) => {
        const signTex = createCanvasSignTexture([
          { text: lm.title, font: 'bold 36px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
          { text: lm.sub, font: 'bold 22px Arial, sans-serif', color: '#fde047' }
        ], { w: 768, h: 144, bg: '#0f172a', border: '#f8fafc', accentBar: '#f59e0b' });
        const signW = Math.min(34, Math.max(18, Math.max(lm.w, lm.d) * 0.65));
        const signY = Math.max(lm.h + 6, 36);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(signW, 4.4),
          new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
        );
        sign.position.set(lm.x, signY, lm.z);
        roadGroup.add(sign);
        const sign2 = sign.clone();
        sign2.rotation.y = Math.PI / 2;
        roadGroup.add(sign2);
      });
    } else {
      cfg.landmarks.forEach((lm) => {
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(lm.w, lm.h, lm.d),
          new THREE.MeshLambertMaterial({ color: lm.color })
        );
        b.position.set(lm.x, lm.h / 2, lm.z);
        roadGroup.add(b);
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(lm.w + 0.4, Math.min(2.0, lm.h * 0.14), lm.d + 0.4),
          new THREE.MeshLambertMaterial({ color: lm.accent })
        );
        crown.position.set(lm.x, lm.h - 0.9, lm.z);
        roadGroup.add(crown);

        const signTex = createCanvasSignTexture([
          { text: lm.title, font: 'bold 36px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
          { text: lm.sub, font: 'bold 22px Arial, sans-serif', color: '#fde047' }
        ], { w: 768, h: 144, bg: '#0f172a', border: '#f8fafc', accentBar: '#f59e0b' });
        const signW = Math.min(34, Math.max(18, Math.max(lm.w, lm.d) * 0.65));
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(signW, 4.4),
          new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
        );
        sign.position.set(lm.x, lm.h + 2.8, lm.z);
        roadGroup.add(sign);
        const sign2 = sign.clone();
        sign2.rotation.y = Math.PI / 2;
        roadGroup.add(sign2);
      });
    }

    // 16. Roadside Streetlamps (CSDI 1:1000 surveyed LPO lamp posts on detail routes; strictly outside ALL roads & cutouts!)
    if (useCsdi && csdiData.lamps && csdiData.lamps.length > 0) {
      for (let li = 0; li < csdiData.lamps.length; li++) {
        const lx = csdiData.lamps[li][0];
        const lz = csdiData.lamps[li][1];
        if (distToThisRoute(lx, lz, 24) > 22) continue;
        if (isInsideCutout(lx, lz, 2.5) || isTooCloseToAnyRoad(lx, lz, 1.15)) continue;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 6.2, 6), poleMat);
        pole.position.set(lx, 3.1, lz);
        roadGroup.add(pole);
      }
    } else {
      for (let d = 24; d < totalLen - 18; d += 54) {
        let st = samples[0];
        for (let i = 0; i < nS - 1; i++) {
          if (samples[i].dist >= d) { st = samples[i]; break; }
        }
        const lx = st.x - st.rx * (st.halfW + 2.1);
        const lz = st.z - st.rz * (st.halfW + 2.1);
        if (isInsideCutout(lx, lz, 2.5) || isTooCloseToAnyRoad(lx, lz, 0.95)) continue;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 6.2, 6), poleMat);
        pole.position.set(lx, 3.1, lz);
        roadGroup.add(pole);
      }
    }

    // 17. Realistic HK Bus Exam Traffic AI (Courses 13 & 14; disabled in 2-Lane Turning Practice)
    //     Uses an Official HKSAR TD Divider-Snapped Lane Centerline Solver (SHATIN_TD_MARKINGS.whiteLines +
    //     central refuge islands/barriers) so AI vehicles stay centered inside the real painted lanes,
    //     pull cleanly into kerbside bus bays, queue at red lights, and navigate 新田圍迴旋處.
    if (!isSimplified) {
      const polyLength = (pts) => {
        let acc = 0;
        for (let i = 1; i < pts.length; i++) acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        return acc;
      };

      const tdMark = (typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS) ? window.SHATIN_TD_MARKINGS : null;

      // Build fast spatial grid of official HKSAR TD painted lane dividers + Chap Wai Kon St physical barrier
      const CELL = 24.0;
      const divGrid = new Map();
      const bayGrid = new Map();
      const addSegToGrid = (grid, ax, az, bx, bz, prio) => {
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.25) return;
        const seg = { ax, az, bx, bz, ux: dx / len, uz: dz / len, prio };
        const minCx = Math.floor(Math.min(ax, bx) / CELL);
        const maxCx = Math.floor(Math.max(ax, bx) / CELL);
        const minCz = Math.floor(Math.min(az, bz) / CELL);
        const maxCz = Math.floor(Math.max(az, bz) / CELL);
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cz = minCz; cz <= maxCz; cz++) {
            const key = `${cx},${cz}`;
            let bucket = grid.get(key);
            if (!bucket) { bucket = []; grid.set(key, bucket); }
            bucket.push(seg);
          }
        }
      };

      if (tdMark && tdMark.whiteLines && tdMark.whiteLines.length > 0) {
        const divStylePrio = { N: 1, N2: 1, W: 1, G2: 1, B: 1, S: 1, DW: 2 };
        for (let wi = 0; wi < tdMark.whiteLines.length; wi++) {
          const st = tdMark.whiteLines[wi][0];
          const pts = tdMark.whiteLines[wi][1];
          if (!pts || pts.length < 2) continue;
          if (st === 'BAY') {
            for (let k = 0; k < pts.length - 1; k++) {
              addSegToGrid(bayGrid, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 1);
            }
          } else if (divStylePrio[st]) {
            const prio = divStylePrio[st];
            for (let k = 0; k < pts.length - 1; k++) {
              addSegToGrid(divGrid, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], prio);
            }
          }
        }
      }

      // Include official Chap Wai Kon St (插桅杆街) central steel barrier as priority-3 separator
      const cwkBarrierPts = [
        [-565.53, -34.57], [-559.22, -41.05], [-513.61, -87.82],
        [-399.44, -204.14], [-366.48, -237.21], [-348.52, -255.27]
      ];
      for (let k = 0; k < cwkBarrierPts.length - 1; k++) {
        addSegToGrid(divGrid, cwkBarrierPts[k][0], cwkBarrierPts[k][1], cwkBarrierPts[k + 1][0], cwkBarrierPts[k + 1][1], 3);
      }

      const queryGridHits = (grid, s, minLat, maxLat) => {
        const cx0 = Math.floor(s.x / CELL);
        const cz0 = Math.floor(s.z / CELL);
        const raw = [];
        for (let dxC = -1; dxC <= 1; dxC++) {
          for (let dzC = -1; dzC <= 1; dzC++) {
            const bucket = grid.get(`${cx0 + dxC},${cz0 + dzC}`);
            if (!bucket) continue;
            for (let bi = 0; bi < bucket.length; bi++) {
              const seg = bucket[bi];
              const align = Math.abs(seg.ux * s.tx + seg.uz * s.tz);
              if (align < 0.78) continue;
              const aAl = (seg.ax - s.x) * s.tx + (seg.az - s.z) * s.tz;
              const bAl = (seg.bx - s.x) * s.tx + (seg.bz - s.z) * s.tz;
              let lat = null;
              if (aAl * bAl <= 0) {
                const denom = bAl - aAl;
                const t = Math.abs(denom) > 1e-4 ? (-aAl / denom) : 0.5;
                const aLt = (seg.ax - s.x) * s.rx + (seg.az - s.z) * s.rz;
                const bLt = (seg.bx - s.x) * s.rx + (seg.bz - s.z) * s.rz;
                lat = aLt + (bLt - aLt) * t;
              } else {
                const minAl = Math.min(Math.abs(aAl), Math.abs(bAl));
                if (minAl <= 3.6) {
                  const aLt = (seg.ax - s.x) * s.rx + (seg.az - s.z) * s.rz;
                  const bLt = (seg.bx - s.x) * s.rx + (seg.bz - s.z) * s.rz;
                  if (Math.abs(aLt - bLt) < 1.1) {
                    lat = (Math.abs(aAl) <= Math.abs(bAl)) ? aLt : bLt;
                  }
                }
              }
              if (lat !== null && lat >= minLat && lat <= maxLat) {
                raw.push({ lat, prio: seg.prio });
              }
            }
          }
        }
        if (raw.length <= 1) return raw;
        raw.sort((a, b) => a.lat - b.lat);
        const merged = [];
        for (let ri = 0; ri < raw.length; ri++) {
          const item = raw[ri];
          if (merged.length > 0 && item.lat - merged[merged.length - 1].lat < 1.25) {
            const prev = merged[merged.length - 1];
            if (item.prio > prev.prio) {
              prev.lat = item.lat;
              prev.prio = item.prio;
            } else if (item.prio === prev.prio) {
              prev.lat = 0.5 * (prev.lat + item.lat);
            }
          } else {
            merged.push({ lat: item.lat, prio: item.prio });
          }
        }
        return merged;
      };

      const partitionLanes = (leftEdge, rightEdge, divHits) => {
        if (rightEdge - leftEdge < 2.2) return [];
        const interior = [];
        for (let i = 0; i < divHits.length; i++) {
          const d = divHits[i].lat;
          if (d >= leftEdge + 2.05 && d <= rightEdge - 2.05) {
            if (interior.length === 0 || d - interior[interior.length - 1] >= 2.05) {
              interior.push(d);
            }
          }
        }
        const bounds = [leftEdge, ...interior, rightEdge];
        const centers = [];
        for (let k = 0; k < bounds.length - 1; k++) {
          const a = bounds[k];
          const b = bounds[k + 1];
          const w = b - a;
          if (w < 2.05) continue;
          if (w <= 5.55) {
            centers.push({ c: 0.5 * (a + b), l: a, r: b, w, hasDiv: interior.length > 0 });
          } else {
            // Subdivide wide unmarked span evenly into standard ~3.35m HK lanes
            const subN = Math.max(2, Math.round(w / 3.35));
            const subW = w / subN;
            for (let j = 0; j < subN; j++) {
              const sa = a + j * subW;
              centers.push({ c: sa + subW * 0.5, l: sa, r: sa + subW, w: subW, hasDiv: false });
            }
          }
        }
        return centers;
      };

      // Build spatial grid of official HKSAR TD directional turn arrows (S, L, R, SL, SR, LR, SLR)
      const arrowGrid = new Map();
      const validDirArrow = { S: 1, L: 1, R: 1, SL: 1, SR: 1, LR: 1, SLR: 1 };
      if (tdMark && tdMark.arrows && tdMark.arrows.length > 0) {
        for (let ai = 0; ai < tdMark.arrows.length; ai++) {
          const a = tdMark.arrows[ai];
          const kind = a[2];
          if (!validDirArrow[kind]) continue;
          const ax = a[0];
          const az = a[1];
          const rad = a[3] * (Math.PI / 180.0);
          const item = { x: ax, z: az, kind, adx: Math.cos(rad), adz: -Math.sin(rad) };
          const key = `${Math.floor(ax / CELL)},${Math.floor(az / CELL)}`;
          let bucket = arrowGrid.get(key);
          if (!bucket) { bucket = []; arrowGrid.set(key, bucket); }
          bucket.push(item);
        }
      }

      const queryLaneArrows = (s, laneObj, alongTol) => {
        if (!laneObj || arrowGrid.size === 0) return [];
        const cx0 = Math.floor(s.x / CELL);
        const cz0 = Math.floor(s.z / CELL);
        const hits = [];
        for (let dxC = -1; dxC <= 1; dxC++) {
          for (let dzC = -1; dzC <= 1; dzC++) {
            const bucket = arrowGrid.get(`${cx0 + dxC},${cz0 + dzC}`);
            if (!bucket) continue;
            for (let bi = 0; bi < bucket.length; bi++) {
              const a = bucket[bi];
              if (a.adx * s.tx + a.adz * s.tz < 0.72) continue;
              const dx = a.x - s.x;
              const dz = a.z - s.z;
              const al = dx * s.tx + dz * s.tz;
              if (Math.abs(al) > alongTol) continue;
              const lat = dx * s.rx + dz * s.rz;
              if (lat >= laneObj.l - 0.55 && lat <= laneObj.r + 0.55) {
                hits.push(a.kind);
              }
            }
          }
        }
        return hits;
      };

      // Solve exact TD-snapped lateral lane centers at every sample along the route
      const l1Off = new Float64Array(nS);
      const l1HasTd = new Uint8Array(nS);
      const l1FwdRight = new Float64Array(nS);
      const l2Off = new Array(nS).fill(null);
      const l3Off = new Array(nS).fill(null);
      const oppOff = new Array(nS).fill(null);
      const sampleDivLats = new Array(nS);
      const sampleFwdLanes = new Array(nS);

      for (let i = 0; i < nS; i++) {
        const s = samples[i];
        const lb = getLaneBounds(s);
        const effW = lb.w / (s.nLanes || 2);
        const yhSplit = getYuenHongLaneSplit(s);
        const isTwoWay = ((s.oppLanes || 0) >= 1) || ((s.nm || '').includes('牛皮沙街') && s.csdiRight > 12.0);
        const isRb = (s.nm || '').includes('迴旋處');
        const cL = (s.csdiLeft !== undefined) ? s.csdiLeft : lb.l;
        const cR = (s.csdiRight !== undefined) ? s.csdiRight : lb.r;

        const divHits = queryGridHits(divGrid, s, cL - 0.3, cR + 0.3);
        const bayHits = queryGridHits(bayGrid, s, cL + 1.5, cL + 4.4);
        sampleDivLats[i] = divHits;

        // If a kerbside bus-bay dashed line sits left of Lane 1, cruise outside the bay until pulling in
        let fwdLeft = cL;
        if (bayHits.length > 0) {
          const bayLat = bayHits[0].lat;
          const hasNextLaneDiv = divHits.some((h) => h.lat >= bayLat + 2.5 && h.lat <= bayLat + 4.8);
          if (hasNextLaneDiv) fwdLeft = bayLat;
        }

        let fwdRight = cR;
        let oppLeft = null;
        let oppRight = null;
        if (yhSplit) {
          fwdRight = yhSplit.islandL;
          oppLeft = yhSplit.islandR;
          oppRight = cR;
        } else if (isTwoWay) {
          const expSplit = ((s.oppLanes || 0) >= 1)
            ? (lb.l + (s.fwdLanes || 1) * effW)
            : ((s.laneRight !== undefined) ? s.laneRight : (cL + (cR - cL) * 0.5));
          const barrier = divHits.find((h) => h.prio === 3 && h.lat > fwdLeft + 2.4 && h.lat < cR - 2.4);
          if (barrier) {
            fwdRight = barrier.lat - 0.38;
            oppLeft = barrier.lat + 0.38;
            oppRight = cR;
          } else {
            let bestDw = null;
            let bestDwDiff = 4.6;
            for (let hi = 0; hi < divHits.length; hi++) {
              if (divHits[hi].prio !== 2) continue;
              const dLat = divHits[hi].lat;
              if (dLat <= fwdLeft + 2.3 || dLat >= cR - 2.3) continue;
              const diff = Math.abs(dLat - expSplit);
              if (diff < bestDwDiff) { bestDwDiff = diff; bestDw = dLat; }
            }
            if (bestDw !== null) {
              fwdRight = bestDw - 0.16;
              oppLeft = bestDw + 0.16;
              oppRight = cR;
            } else {
              fwdRight = Math.min(cR - 2.4, Math.max(fwdLeft + 2.4, expSplit));
              oppLeft = fwdRight;
              oppRight = cR;
            }
          }
        }
        l1FwdRight[i] = fwdRight;

        const fwdDivs = divHits.filter((h) => h.lat > fwdLeft + 1.8 && h.lat < fwdRight - 1.8);
        const fwdLanes = partitionLanes(fwdLeft, fwdRight, fwdDivs);
        sampleFwdLanes[i] = fwdLanes;

        // Fallback Lane 1 offset if TD geometry is missing
        const fallbackL1 = Math.max(cL + 1.38, Math.min(fwdRight - 1.25, lb.l + Math.min(effW * 0.5, 1.75)));
        if (fwdLanes.length >= 1) {
          l1Off[i] = Math.max(cL + 1.38, Math.min(fwdRight - 1.25, fwdLanes[0].c));
          l1HasTd[i] = (fwdDivs.length > 0 && !s.inJunctionBox && !s.isCorner) ? 1 : 0;
        } else {
          l1Off[i] = fallbackL1;
          l1HasTd[i] = 0;
        }

        const allowMultiLane = !s.inJunctionBox && !s.isCorner && !s.isTaper && !isRb;
        if (allowMultiLane && (s.fwdLanes || s.nLanes || 2) >= 2 && fwdLanes.length >= 2) {
          const c2 = fwdLanes[1].c;
          if (c2 >= cL + 3.6 && c2 <= fwdRight - 1.25) l2Off[i] = c2;
        }
        if (allowMultiLane && (s.fwdLanes || s.nLanes || 2) >= 3 && fwdLanes.length >= 3) {
          const c3 = fwdLanes[2].c;
          if (c3 >= cL + 6.4 && c3 <= fwdRight - 1.25) l3Off[i] = c3;
        }
        if (allowMultiLane && isTwoWay && oppLeft !== null && oppRight !== null && (oppRight - oppLeft) >= 2.5) {
          const oppDivs = divHits.filter((h) => h.lat > oppLeft + 1.8 && h.lat < oppRight - 1.8);
          const oppLanes = partitionLanes(oppLeft, oppRight, oppDivs);
          if (oppLanes.length >= 1) {
            // HK RHD oncoming nearside lane sits closest to our far-right kerb (oppRight)
            const cOpp = oppLanes[oppLanes.length - 1].c;
            if (cOpp >= oppLeft + 1.25 && cOpp <= cR - 1.35) oppOff[i] = cOpp;
          }
        }
      }

      // Enforce straight-only TD arrow compliance on Lane 2 & Lane 3 stretches:
      // never drive straight through a mandatory turn-only (L / R / LR) lane!
      const stripTurnOnlyFromStraight = (offArr, laneIdx) => {
        const block = new Uint8Array(nS);
        for (let i = 0; i < nS; i++) {
          if (offArr[i] === null) continue;
          const fls = sampleFwdLanes[i];
          if (!fls || fls.length <= laneIdx) continue;
          const arrs = queryLaneArrows(samples[i], fls[laneIdx], 10.0);
          if (arrs.length > 0 && !arrs.some((k) => k.includes('S'))) {
            for (let k = Math.max(0, i - 2); k <= Math.min(nS - 1, i + 2); k++) block[k] = 1;
          }
        }
        for (let i = 0; i < nS; i++) {
          if (block[i]) offArr[i] = null;
        }
      };
      stripTurnOnlyFromStraight(l2Off, 1);
      stripTurnOnlyFromStraight(l3Off, 2);

      // Smoothly interpolate Lane 1 across short junction/dash gaps, then apply gentle 2-pass filter + anti-straddle guard
      let lastTdIdx = -1;
      for (let i = 0; i < nS; i++) {
        if (l1HasTd[i]) {
          if (lastTdIdx >= 0 && i - lastTdIdx > 1 && i - lastTdIdx <= 18) {
            const a = l1Off[lastTdIdx];
            const b = l1Off[i];
            if (Math.abs(b - a) < 3.6) {
              for (let k = lastTdIdx + 1; k < i; k++) {
                const t = (k - lastTdIdx) / (i - lastTdIdx);
                const cL = (samples[k].csdiLeft !== undefined) ? samples[k].csdiLeft : -samples[k].halfW;
                l1Off[k] = Math.max(cL + 1.35, Math.min(l1FwdRight[k] - 1.20, a + (b - a) * t));
              }
            }
          }
          lastTdIdx = i;
        }
      }
      for (let pass = 0; pass < 2; pass++) {
        const tmp = Float64Array.from(l1Off);
        for (let i = 1; i < nS - 1; i++) {
          if (samples[i].nm !== samples[i - 1].nm || samples[i].nm !== samples[i + 1].nm) continue;
          const sm = 0.25 * tmp[i - 1] + 0.5 * tmp[i] + 0.25 * tmp[i + 1];
          const cL = (samples[i].csdiLeft !== undefined) ? samples[i].csdiLeft : -samples[i].halfW;
          l1Off[i] = Math.max(cL + 1.35, Math.min(l1FwdRight[i] - 1.20, sm));
        }
      }
      // Anti-straddle guard for Lane 1: never let smoothing push Lane 1 onto a real painted divider
      for (let i = 0; i < nS; i++) {
        if (samples[i].inJunctionBox || samples[i].isCorner) continue;
        const cL = (samples[i].csdiLeft !== undefined) ? samples[i].csdiLeft : -samples[i].halfW;
        const hits = sampleDivLats[i] || [];
        for (let hi = 0; hi < hits.length; hi++) {
          const dLat = hits[hi].lat;
          if (Math.abs(l1Off[i] - dLat) < 0.85) {
            if (dLat - 1.25 >= cL + 1.25) l1Off[i] = dLat - 1.25;
            else if (dLat + 1.25 <= l1FwdRight[i] - 1.20) l1Off[i] = dLat + 1.25;
          }
        }
      }

      // =========================================================================
      // TD-Arrow-Compliant Junction Turning & Lane-Selection Planner for Route Flow
      // Ensures AI vehicles move into the legally allowed turning lane BEFORE every
      // right turn (with blinking RIGHT indicator), turn cleanly on a smooth Bezier
      // arc, and bypass straight-through LEFT-ONLY (L) lanes legally via Lane 2!
      // =========================================================================
      const routeOff = Float64Array.from(l1Off);
      const routeInd = new Int8Array(nS);
      const routeInTurnZone = new Uint8Array(nS);
      const bezierOverrides = new Array(nS).fill(null);

      const getSafeLaneCenter = (idx, lnIdx) => {
        const s = samples[idx];
        const cL = (s.csdiLeft !== undefined) ? s.csdiLeft : -s.halfW;
        const fR = l1FwdRight[idx];
        const fls = sampleFwdLanes[idx];
        if (fls && fls.length > 0) {
          const chosen = fls[Math.max(0, Math.min(lnIdx, fls.length - 1))];
          return Math.max(cL + 1.38, Math.min(fR - 1.25, chosen.c));
        }
        return l1Off[idx];
      };

      const smoothstep = (u) => {
        const c = Math.max(0, Math.min(1, u));
        return c * c * (3 - 2 * c);
      };

      const leftTurnDists = [];
      const rightTurnJunctions = [];

      for (let jIdx = 2; jIdx < nS - 2; jIdx++) {
        if (samples[jIdx].nm === samples[jIdx - 1].nm) continue;
        const prevNm = samples[jIdx - 1].nm || '';
        const nextNm = samples[jIdx].nm || '';
        if (prevNm.includes('迴旋處') || nextNm.includes('迴旋處')) continue;

        const s0 = samples[Math.max(0, jIdx - 7)];
        const s1 = samples[Math.min(nS - 1, jIdx + 7)];
        const h0 = Math.atan2(s0.tz, s0.tx);
        const h1 = Math.atan2(s1.tz, s1.tx);
        let dh = h1 - h0;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        const dhDeg = dh * (180 / Math.PI);
        const dJ = samples[jIdx].dist;

        if (dhDeg < -22) {
          // Legal LEFT TURN from Lane 1 (L / SL) with blinking LEFT indicator
          leftTurnDists.push(dJ);
          for (let k = Math.max(0, jIdx - 16); k <= Math.min(nS - 1, jIdx + 5); k++) {
            const dk = samples[k].dist;
            if (dk >= dJ - 52 && dk <= dJ + 14) {
              routeInd[k] = -1;
            }
          }
        } else if (dhDeg > 22) {
          // RIGHT TURN: identify the legally allowed right-turn lane from official TD ground arrows!
          const laneRVotes = [0, 0, 0, 0, 0];
          let maxFl = 1;
          for (let k = Math.max(0, jIdx - 16); k <= jIdx - 2; k++) {
            const sk = samples[k];
            if (sk.inJunctionBox || sk.isCorner) continue;
            const fls = sampleFwdLanes[k] || [];
            if (fls.length > maxFl) maxFl = fls.length;
            for (let ln = 0; ln < fls.length && ln < laneRVotes.length; ln++) {
              const arrs = queryLaneArrows(sk, fls[ln], 8.0);
              if (arrs.some((a) => a.includes('R'))) laneRVotes[ln] += 1;
            }
          }
          // Pick leftmost legally allowed right-turn lane (HK bus/exam rule); NEVER turn right from L1 on multi-lane!
          let targetLn = -1;
          for (let ln = 0; ln < laneRVotes.length; ln++) {
            if (laneRVotes[ln] > 0) { targetLn = ln; break; }
          }
          if (targetLn < 0 && maxFl >= 2) {
            // Fallback when TD arrows aren't painted (e.g. Chap Wai Kon dual right turn -> L2; Tai Chung Kiu -> rightmost)
            targetLn = (prevNm.includes('插桅杆街') && maxFl >= 3) ? 1 : (maxFl - 1);
          }
          if (targetLn >= 1) {
            // Determine matching exit lane on the new road (L2 if multi-lane, else L1)
            let exitFl = 1;
            for (let k = jIdx + 3; k <= Math.min(nS - 1, jIdx + 10); k++) {
              const fls = sampleFwdLanes[k] || [];
              if (fls.length > exitFl) exitFl = fls.length;
            }
            const exitLn = (exitFl >= 2 && targetLn >= 1) ? 1 : 0;

            // Find clean pre-junction stop-line index (before junction mouth kerb/barrier flares) and post-junction exit index
            let jStart = Math.max(1, jIdx - 2);
            while (jStart > Math.max(2, jIdx - 11) && (
              samples[jStart].inJunctionBox ||
              samples[jStart].isCorner ||
              Math.abs((samples[jStart].csdiLeft || 0) - (samples[jStart - 1].csdiLeft || 0)) > 1.0 ||
              Math.abs(l1FwdRight[jStart] - l1FwdRight[jStart - 1]) > 1.6
            )) jStart--;
            let jEnd = Math.min(nS - 2, jIdx + 2);
            while (jEnd < Math.min(nS - 3, jIdx + 10) && (
              samples[jEnd].inJunctionBox ||
              samples[jEnd].isCorner ||
              Math.abs((samples[jEnd].csdiLeft || 0) - (samples[jEnd + 1].csdiLeft || 0)) > 1.2
            )) jEnd++;

            const dStart = samples[jStart].dist;
            const dEnd = samples[jEnd].dist;

            // 1. Pre-turn smooth lane change (dStart - 88m -> dStart - 38m) + hold in legal right-turn lane all the way past the 60m ground arrows to the stop line
            for (let k = Math.max(0, jStart - 38); k <= jStart; k++) {
              const dk = samples[k].dist;
              if (dk < dStart - 92) continue;
              const u = smoothstep((dk - (dStart - 88)) / 50.0);
              const targetC = getSafeLaneCenter(k, targetLn);
              routeOff[k] = routeOff[k] + (targetC - routeOff[k]) * u;
              routeInd[k] = 1;
              routeInTurnZone[k] = 1;
            }

            // 2. Post-turn matching exit lane + smooth return to Lane 1 (dEnd + 16m -> dEnd + 58m)
            for (let k = jEnd; k <= Math.min(nS - 1, jEnd + 24); k++) {
              const dk = samples[k].dist;
              if (dk > dEnd + 60) break;
              if (exitLn >= 1) {
                const u = smoothstep((dk - (dEnd + 16)) / 42.0);
                const exitC = getSafeLaneCenter(k, exitLn);
                routeOff[k] = exitC + (l1Off[k] - exitC) * u;
                if (dk >= dEnd + 14 && dk <= dEnd + 52) routeInd[k] = -1;
              }
              if (dk <= dEnd + 12) routeInd[k] = 1;
              routeInTurnZone[k] = 1;
            }

            for (let k = jStart; k <= jEnd; k++) {
              routeInd[k] = 1;
              routeInTurnZone[k] = 1;
            }

            rightTurnJunctions.push({ jStart, jEnd });
          } else {
            for (let k = Math.max(0, jIdx - 14); k <= Math.min(nS - 1, jIdx + 5); k++) {
              const dk = samples[k].dist;
              if (dk >= dJ - 48 && dk <= dJ + 14) routeInd[k] = 1;
            }
          }
        }
      }

      // Bypass straight-through LEFT-ONLY (L) lane traps on Lane 1 (e.g. Che Kung Miu -> Tai Chung Kiu, Siu Lek Yuen Rd)
      const l1Trap = new Uint8Array(nS);
      for (let i = 0; i < nS; i++) {
        if (routeInTurnZone[i] || samples[i].inJunctionBox || samples[i].isCorner) continue;
        const di = samples[i].dist;
        // If we are genuinely approaching a LEFT turn within 85m, L1's 'L' arrow IS legal!
        let nearLeftTurn = false;
        for (let li = 0; li < leftTurnDists.length; li++) {
          const dd = leftTurnDists[li] - di;
          if (dd >= -8 && dd <= 88) { nearLeftTurn = true; break; }
        }
        if (nearLeftTurn) continue;
        const fls = sampleFwdLanes[i] || [];
        if (fls.length < 2) continue;
        const arr1 = queryLaneArrows(samples[i], fls[0], 9.0);
        if (arr1.length > 0 && !arr1.some((a) => a.includes('S'))) {
          l1Trap[i] = 1;
        }
      }
      // Group contiguous L-only traps and smoothly bypass via Lane 2 (S)
      let tIdx = 0;
      while (tIdx < nS) {
        if (!l1Trap[tIdx]) { tIdx++; continue; }
        let tEnd = tIdx;
        while (tEnd + 1 < nS && (l1Trap[tEnd + 1] || (tEnd + 4 < nS && l1Trap[tEnd + 4]))) tEnd++;
        const dA = samples[tIdx].dist;
        const dB = samples[tEnd].dist;
        for (let k = Math.max(0, tIdx - 14); k <= Math.min(nS - 1, tEnd + 18); k++) {
          if (routeInTurnZone[k]) continue;
          const dk = samples[k].dist;
          let blend = 0;
          if (dk >= dA - 42 && dk < dA - 6) {
            blend = smoothstep((dk - (dA - 42)) / 36.0);
            if (routeInd[k] === 0) routeInd[k] = 1;
          } else if (dk >= dA - 6 && dk <= dB + 16) {
            blend = 1.0;
          } else if (dk > dB + 16 && dk <= dB + 52) {
            blend = 1.0 - smoothstep((dk - (dB + 16)) / 36.0);
            if (routeInd[k] === 0) routeInd[k] = -1;
          }
          if (blend > 0.01) {
            const c2 = getSafeLaneCenter(k, 1);
            routeOff[k] = routeOff[k] + (c2 - routeOff[k]) * blend;
            routeInTurnZone[k] = 1;
          }
        }
        tIdx = tEnd + 1;
      }

      // Compute smooth Quadratic Bezier junction arcs for every right turn (from legal R-lane stop line -> exit lane)
      for (let ri = 0; ri < rightTurnJunctions.length; ri++) {
        const { jStart, jEnd } = rightTurnJunctions[ri];
        if (jEnd - jStart < 2) continue;
        const sA = samples[jStart];
        const sB = samples[jEnd];
        const p0x = sA.x + sA.rx * routeOff[jStart];
        const p0z = sA.z + sA.rz * routeOff[jStart];
        const p2x = sB.x + sB.rx * routeOff[jEnd];
        const p2z = sB.z + sB.rz * routeOff[jEnd];
        // Ray intersection of approach tangent (sA.t) and exit reverse tangent (-sB.t)
        const cross = sA.tx * sB.tz - sA.tz * sB.tx;
        let p1x = 0.5 * (p0x + p2x);
        let p1z = 0.5 * (p0z + p2z);
        if (Math.abs(cross) > 0.25) {
          const tHit = ((p2x - p0x) * sB.tz - (p2z - p0z) * sB.tx) / cross;
          const chord = Math.hypot(p2x - p0x, p2z - p0z);
          if (tHit > 1.5 && tHit < chord * 1.15) {
            p1x = p0x + sA.tx * tHit;
            p1z = p0z + sA.tz * tHit;
          }
        }
        for (let k = jStart + 1; k < jEnd; k++) {
          const u = (k - jStart) / (jEnd - jStart);
          const om = 1 - u;
          bezierOverrides[k] = {
            x: om * om * p0x + 2 * om * u * p1x + u * u * p2x,
            z: om * om * p0z + 2 * om * u * p1z + u * u * p2z
          };
        }
      }

      // Build full closed-loop route path (with legal right-turn lane shifts, Bezier arcs & turn indicators)
      const lane1Pts = [];
      const lane1SampleD = new Float64Array(nS);
      let l1Acc = 0;
      for (let i = 0; i < nS; i++) {
        const s = samples[i];
        let px = bezierOverrides[i] ? bezierOverrides[i].x : (s.x + s.rx * routeOff[i]);
        let pz = bezierOverrides[i] ? bezierOverrides[i].z : (s.z + s.rz * routeOff[i]);
        if (i > 0 && !bezierOverrides[i]) {
          const prev = lane1Pts[i - 1];
          const fwdDot = (px - prev.x) * s.tx + (pz - prev.z) * s.tz;
          if (fwdDot < 0.15) {
            // Prevent inner-corner offset folding on tight turns
            px = 0.5 * (prev.x + s.x + s.rx * (routeOff[i] * 0.4));
            pz = 0.5 * (prev.z + s.z + s.rz * (routeOff[i] * 0.4));
          }
        }
        if (i > 0) {
          l1Acc += Math.hypot(px - lane1Pts[i - 1].x, pz - lane1Pts[i - 1].z);
        }
        lane1Pts.push({ x: px, z: pz, turnInd: routeInd[i] });
        lane1SampleD[i] = l1Acc;
      }
      const lane1TotalLen = l1Acc;

      // Helper to assemble clean, smoothed, non-folding stretches for Lane 2, Lane 3 & Oncoming
      const buildSnappedStretches = (offArr, reverseDir) => {
        const stretches = [];
        let runIdx = [];
        const flushRun = () => {
          // Trim 1 edge sample if a run starts/ends right at a junction box so cars never overhang intersections
          if (runIdx.length >= 8) {
            const firstI = runIdx[0];
            const lastI = runIdx[runIdx.length - 1];
            if (firstI > 0 && (samples[firstI - 1].inJunctionBox || samples[firstI - 1].isCorner)) runIdx.shift();
            if (lastI < nS - 1 && (samples[lastI + 1].inJunctionBox || samples[lastI + 1].isCorner)) runIdx.pop();
          }
          if (runIdx.length < 6) { runIdx = []; return; }
          const vals = runIdx.map((idx) => offArr[idx]);
          // Gentle 3-point smooth inside the stretch while maintaining >=0.85m clearance from painted dividers
          const sm = vals.slice();
          for (let k = 1; k < vals.length - 1; k++) {
            const cand = 0.25 * vals[k - 1] + 0.5 * vals[k] + 0.25 * vals[k + 1];
            const hits = sampleDivLats[runIdx[k]] || [];
            const tooClose = hits.some((h) => Math.abs(cand - h.lat) < 0.85);
            if (!tooClose) sm[k] = cand;
          }
          const pts = [];
          for (let k = 0; k < runIdx.length; k++) {
            const s = samples[runIdx[k]];
            const px = s.x + s.rx * sm[k];
            const pz = s.z + s.rz * sm[k];
            if (pts.length > 0) {
              const prev = pts[pts.length - 1];
              const stepDot = (px - prev.x) * s.tx + (pz - prev.z) * s.tz;
              if (stepDot < 0.20) continue; // Skip folded corner points
            }
            pts.push({ x: px, z: pz });
          }
          if (pts.length >= 6) stretches.push(reverseDir ? pts.reverse() : pts);
          runIdx = [];
        };

        for (let i = 0; i < nS; i++) {
          const val = offArr[i];
          if (val === null) { flushRun(); continue; }
          if (runIdx.length > 0) {
            const prevI = runIdx[runIdx.length - 1];
            const prevS = samples[prevI];
            const curS = samples[i];
            const hDot = prevS.tx * curS.tx + prevS.tz * curS.tz;
            const latJump = Math.abs(val - offArr[prevI]);
            const roadTurn = (curS.nm !== prevS.nm && hDot < 0.93);
            if (i - prevI > 2 || hDot < 0.88 || latJump > 1.65 || roadTurn) {
              flushRun();
            }
          }
          runIdx.push(i);
        }
        flushRun();
        return stretches;
      };

      // Extract real kerbside bus stops along Lane 1 from official HKSAR TD BAY / B markings
      const routeBusStops = [];
      if (tdMark && tdMark.whiteLines && tdMark.whiteLines.length > 0) {
        const bayLines = [];
        for (let wi = 0; wi < tdMark.whiteLines.length; wi++) {
          const st = tdMark.whiteLines[wi][0];
          if (st !== 'BAY' && st !== 'B') continue;
          const pts = tdMark.whiteLines[wi][1];
          if (!pts || pts.length < 2) continue;
          let blen = 0;
          for (let k = 1; k < pts.length; k++) blen += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
          if (blen < 14.0) continue;
          bayLines.push({ st, pts, len: blen });
        }
        const sigList = trafficSignals || [];
        let lastStopD = -999;
        for (let i = 10; i < nS - 10; i += 2) {
          const s = samples[i];
          if (s.inJunctionBox || s.isCorner || routeInTurnZone[i] || (s.nm || '').includes('迴旋處') || (s.nm || '').includes('支路')) continue;
          if ((s.fwdLanes || s.nLanes || 2) < 2) continue;
          const curD = lane1SampleD[i];
          if (curD - lastStopD < 135.0) continue;
          // Keep clear of traffic light stop lines so stopped buses never block intersections
          let nearSig = false;
          for (let si = 0; si < sigList.length; si++) {
            const sg = sigList[si];
            if (Math.hypot(sg.stopX - s.x, sg.stopZ - s.z) < 26.0) { nearSig = true; break; }
          }
          if (nearSig) continue;

          const lane1Off = l1Off[i];
          let matchedBay = false;
          for (let bi = 0; bi < bayLines.length; bi++) {
            const pts = bayLines[bi].pts;
            for (let k = 0; k < pts.length - 1; k++) {
              const mx = 0.5 * (pts[k][0] + pts[k + 1][0]);
              const mz = 0.5 * (pts[k][1] + pts[k + 1][1]);
              const dx = mx - s.x;
              const dz = mz - s.z;
              if (dx * dx + dz * dz > 196) continue;
              const along = dx * s.tx + dz * s.tz;
              if (Math.abs(along) > 10.0) continue;
              const lat = dx * s.rx + dz * s.rz;
              if (lat < s.csdiLeft - 1.5 || lat > lane1Off + 1.8) continue;
              const bdx = pts[k + 1][0] - pts[k][0];
              const bdz = pts[k + 1][1] - pts[k][1];
              const bl = Math.hypot(bdx, bdz) || 1;
              if (Math.abs((bdx / bl) * s.tx + (bdz / bl) * s.tz) > 0.78) {
                matchedBay = true;
                break;
              }
            }
            if (matchedBay) break;
          }
          if (!matchedBay) continue;

          // Compute safe kerbside pull-in offset relative to TD-snapped Lane 1 center (never clipping kerb!)
          const availLeft = Math.max(0, lane1Off - (s.csdiLeft + 1.38));
          const pullInLat = -Math.min(1.15, Math.max(0.28, availLeft));
          const stopPt = lane1Pts[i];
          routeBusStops.push({
            d: curD,
            x: stopPt.x,
            z: stopPt.z,
            pullInLat,
            nm: s.nm || ''
          });
          lastStopD = curD;

          // Place subtle 3D HK Bus Stop Pole (巴士站牌) on sidewalk beside the bus stop
          const poleOff = s.csdiLeft - 0.62;
          const bx = s.x + s.rx * poleOff;
          const bz = s.z + s.rz * poleOff;
          if (!isInsideCutout(bx, bz, 2.0)) {
            const bsGroup = new THREE.Group();
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.85, 8), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
            post.position.y = 1.425;
            bsGroup.add(post);
            const flag = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.56, 0.42), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
            flag.position.set(0, 2.68, 0);
            bsGroup.add(flag);
            const panel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
            panel.position.set(0, 2.70, 0);
            bsGroup.add(panel);
            bsGroup.position.set(bx, 0, bz);
            bsGroup.rotation.y = -Math.atan2(s.tz, s.tx);
            roadGroup.add(bsGroup);
          }
        }
      }

      const fwdL2Stretches = buildSnappedStretches(l2Off, false);
      const fwdL3Stretches = buildSnappedStretches(l3Off, false);
      const oppStretches = buildSnappedStretches(oppOff, true);

      // Clockwise ring path inside 新田圍迴旋處 (Sun Tin Wai Roundabout) for real HK Give-Way-to-Right practice
      let rbRingPts = null;
      if (cfg.roundabout) {
        const rb = cfg.roundabout;
        const rMid = (rb.ringR || 10.35) + 0.25;
        rbRingPts = [];
        const nSeg = 32;
        for (let k = 0; k <= nSeg; k++) {
          const ang = (k / nSeg) * Math.PI * 2; // Clockwise in XZ (+X east, +Z south)
          rbRingPts.push({ x: rb.x + Math.cos(ang) * rMid, z: rb.z + Math.sin(ang) * rMid });
        }
      }

      const lane1Mix = [
        { vType: 'bus', color: 0xd4a853 },     // KMB Champagne Gold Double-Deck
        { vType: 'taxi', color: 0xdc2626 },    // HK Urban Red Taxi
        { vType: 'minibus', color: 0x15803d }, // HK Green Minibus (專線小巴)
        { vType: 'van', color: 0xf1f5f9 },     // White HiAce Van
        { vType: 'bus', color: 0xc81e1e },     // KMB Red Double-Deck
        { vType: 'sedan', color: 0xe2e8f0 },
        { vType: 'minibus', color: 0x15803d },
        { vType: 'taxi', color: 0xdc2626 }
      ];
      const fastLaneMix = [
        { vType: 'taxi', color: 0xdc2626 },
        { vType: 'sedan', color: 0xe2e8f0 },
        { vType: 'sedan', color: 0x2563eb },
        { vType: 'van', color: 0xcbd5e1 },
        { vType: 'sedan', color: 0x475569 },
        { vType: 'minibus', color: 0x15803d }
      ];
      const rbMix = [
        { vType: 'taxi', color: 0xdc2626 },
        { vType: 'sedan', color: 0xe2e8f0 },
        { vType: 'minibus', color: 0x15803d },
        { vType: 'van', color: 0xf1f5f9 }
      ];

      const spawnExamTrafficForMode = (mode) => {
        clearTraffic();
        if (mode === 'off') return;
        const mult = (mode === 'light') ? 0.55 : (mode === 'heavy') ? 1.65 : 1.0;

        // 1. Lane 1 Full Loop (KMB Buses & Minibuses stopping at real bus stops + Taxis/Vans)
        if (lane1TotalLen >= 300) {
          const l1Base = Math.round(lane1TotalLen / 560);
          const l1Cnt = Math.max(3, Math.min(22, Math.round(l1Base * mult)));
          spawnPathTraffic(lane1Pts, l1Cnt, 36 / 3.6, {
            laneRole: 'lane1',
            closedLoop: true,
            vehicleMix: lane1Mix,
            busStops: routeBusStops,
            phaseOffset: 0.12
          });
        }

        // 2. Lane 2 Forward Traffic (smooth queuing & passing past bus stops)
        fwdL2Stretches.forEach((pts) => {
          const len = polyLength(pts);
          if (len >= 95) {
            const cnt = Math.max(1, Math.min(12, Math.round((len / 480) * mult)));
            spawnPathTraffic(pts, cnt, 40 / 3.6, {
              laneRole: 'lane2',
              vehicleMix: fastLaneMix,
              phaseOffset: 0.27
            });
          }
        });

        // 3. Lane 3 Forward Traffic (arterial fast lane)
        fwdL3Stretches.forEach((pts) => {
          const len = polyLength(pts);
          if (len >= 150) {
            const cnt = Math.max(1, Math.min(9, Math.round((len / 640) * mult)));
            spawnPathTraffic(pts, cnt, 46 / 3.6, {
              laneRole: 'lane3',
              vehicleMix: fastLaneMix,
              phaseOffset: 0.43
            });
          }
        });

        // 4. Oncoming Traffic on two-way roads (源順圍, 源康街, 插桅杆街, 牛皮沙街)
        oppStretches.forEach((pts) => {
          const len = polyLength(pts);
          if (len >= 55) {
            const cnt = Math.max(1, Math.min(7, Math.round((len / 130) * mult)));
            spawnPathTraffic(pts, cnt, 28 / 3.6, {
              laneRole: 'oncoming',
              vehicleMix: fastLaneMix,
              phaseOffset: 0.19
            });
          }
        });

        // 5. Clockwise Roundabout Traffic inside 新田圍迴旋處 (Give-Way-to-Right practice!)
        if (rbRingPts) {
          const rbCnt = (mode === 'light') ? 1 : (mode === 'heavy') ? 3 : 2;
          spawnPathTraffic(rbRingPts, rbCnt, 21 / 3.6, {
            laneRole: 'roundabout',
            closedLoop: true,
            vehicleMix: rbMix,
            phaseOffset: 0.35
          });
        }

        clearTrafficOverlapNearBus();
      };

      activeExamTrafficSpawner = spawnExamTrafficForMode;
      spawnExamTrafficForMode(getTrafficMode());
    }

    // Split yellow lines around open crossroads cutouts (or use CSDI 1:1000 surveyed kerb-aligned yellow lines)
    const examYellowLines = csdiYellowLinesOut ? csdiYellowLinesOut : [];
    if (!csdiYellowLinesOut) {
      sampleChunks.forEach((ch) => {
        examYellowLines.push(
          ch.map((s) => ({ x: s.x - s.rx * (s.halfW - 0.19), z: s.z - s.rz * (s.halfW - 0.19) })),
          ch.map((s) => ({ x: s.x + s.rx * (s.halfW - 0.19), z: s.z + s.rz * (s.halfW - 0.19) }))
        );
      });
    }

    return {
      sc,
      leftCurb: primaryLeftCurb,
      rightCurb: primaryRightCurb,
      extraCurbs,
      yellowLines: examYellowLines,
      doubleWhiteLines: examDoubleWhiteLines,
      trafficSignals,
      examRoute: {
        cfg,
        samples,
        totalLen,
        legMeta,
        legSpawnSamples,
        legTurnDists
      }
    };
  }

  function findHeadingAwareExamSample(er, c) {
    let bestIdx = 0;
    let bestScore = Infinity;
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);
    for (let i = 0; i < er.samples.length - 1; i++) {
      const s = er.samples[i];
      const dx = s.x - c.x;
      const dz = s.z - c.z;
      const d2 = dx * dx + dz * dz;
      const align = s.tx * fX + s.tz * fZ; // +1 same direction, -1 opposite
      const score = d2 + (1 - align) * 260;
      if (score < bestScore) { bestScore = score; bestIdx = i; }
    }
    return bestIdx;
  }

  function updateExamRouteHud() {
    if (!roadData || !roadData.examRoute) return;
    const er = roadData.examRoute;
    const c = getBusCenter();
    const bestIdx = findHeadingAwareExamSample(er, c);
    const st = er.samples[bestIdx];
    const legIdx = st.legIdx;
    const meta = er.legMeta[legIdx] || er.legMeta[0];
    const pct = Math.min(100, Math.round((st.dist / Math.max(1, er.totalLen)) * 100));
    const curFwd = st.fwdLanes || st.nLanes || 2;
    const curOpp = st.oppLanes || 0;
    const laneModeStr = er.cfg.simplifiedPractice
      ? '2L Practice'
      : (curOpp > 0 ? `${curFwd}+${curOpp} Two-Way` : `${curFwd}L One-Way`);
    const curLaneW = (st.laneW || 3.30).toFixed(2).replace(/0$/, '');
    const kmNow = (st.dist / 1000).toFixed(2);
    const kmTotal = (er.totalLen / 1000).toFixed(1);

    // Mark completed if driver crossed >= 88% of loop and returned within 20m of Start/Finish Gate
    if (pct >= 88) er.passedLateLeg = true;
    if (er.passedLateLeg && Math.hypot(c.x - er.samples[0].x, c.z - er.samples[0].z) < 20) {
      examRouteCompleted = true;
    }

    if (examRouteTag) examRouteTag.textContent = er.cfg.tag;
    if (examNavBanner) examNavBanner.classList.toggle('exam-complete', examRouteCompleted);

    if (examRouteCompleted) {
      if (examProgressText) examProgressText.textContent = `100% · ${kmTotal} km COMPLETE`;
      if (examNextTurn) examNextTurn.textContent = `✓ ${er.cfg.badge} 路試完成！ Returned to HKSM Sha Tin`;
      if (examRoadTip) {
        const yCnt = telemetry.yellowLineTouches || 0;
        const dwCnt = telemetry.doubleWhiteTouches || 0;
        const clean = !telemetry.curbHit && yCnt === 0 && dwCnt === 0;
        const res = clean
          ? 'Clean Pass! Zero curb/line faults'
          : (telemetry.curbHit ? 'Curb touched' : 'Line touched');
        examRoadTip.textContent = `${res} · Yellow:${yCnt} · DblWhite:${dwCnt} · L Min ${fmtMeters(telemetry.leftMin)}`;
      }
    } else {
      const turnDist = er.legTurnDists[legIdx];
      let remainM = Math.round(turnDist - st.dist);
      if (remainM < 0) remainM = Math.max(0, Math.round(er.totalLen - st.dist));
      if (examProgressText) {
        examProgressText.textContent = `Leg ${legIdx + 1}/${er.legMeta.length} · ${laneModeStr} (${curLaneW}m) · ${kmNow}/${kmTotal} km (${pct}%)`;
      }
      if (examNextTurn) {
        examNextTurn.textContent = remainM > 12
          ? `${meta.nextTurn} (${remainM}m)`
          : `${meta.nextTurn} — NOW!`;
      }
      if (examRoadTip) examRoadTip.textContent = `${meta.street} [${meta.laneBadge} · ${meta.speedLimit} km/h] · ${meta.tip}`;
    }

    if (compoundZoneLabel) compoundZoneLabel.textContent = `${meta.street} (${laneModeStr} · ${curLaneW}m)`;
  }

  function drawExamRouteMinimap() {
    if (!compoundMinimapCtx || !compoundMinimapCanvas || !roadData || !roadData.examRoute) return;
    const er = roadData.examRoute;
    const b = er.cfg.bounds;
    const ctx = compoundMinimapCtx;
    const w = compoundMinimapCanvas.width;
    const h = compoundMinimapCanvas.height;
    const pad = 10;
    const spanX = b.maxX - b.minX;
    const spanZ = b.maxZ - b.minZ;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) / 2;
    const offY = (h - spanZ * scale) / 2;
    const mapX = (wx) => offX + (wx - b.minX) * scale;
    const mapY = (wz) => offY + (wz - b.minZ) * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Shing Mun River (real diagonal SW–NE blue channel)
    if (er.cfg.riverPts && er.cfg.riverPts.length >= 2) {
      ctx.save();
      ctx.beginPath();
      er.cfg.riverPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(mapX(pt[0]), mapY(pt[1]));
        else ctx.lineTo(mapX(pt[0]), mapY(pt[1]));
      });
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.38)';
      ctx.lineWidth = Math.max(4, (er.cfg.riverWidth || 92) * scale);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    } else if (er.cfg.riverRect) {
      const rv = er.cfg.riverRect;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
      ctx.fillRect(mapX(rv.x - rv.w / 2), mapY(rv.z - rv.d / 2), rv.w * scale, rv.d * scale);
    }

    // Roundabout central island on minimap (新田圍迴旋處)
    if (er.cfg.roundabout) {
      const rb = er.cfg.roundabout;
      ctx.beginPath();
      ctx.arc(mapX(rb.x), mapY(rb.z), Math.max(3.5, rb.r * scale), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(77, 124, 15, 0.85)';
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Full route loop path
    ctx.beginPath();
    for (let i = 0; i < er.samples.length; i++) {
      const p = er.samples[i];
      if (i === 0) ctx.moveTo(mapX(p.x), mapY(p.z));
      else ctx.lineTo(mapX(p.x), mapY(p.z));
    }
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Highlight completed portion in emerald
    const c = getBusCenter();
    const bestIdx = findHeadingAwareExamSample(er, c);
    if (bestIdx > 1) {
      ctx.beginPath();
      for (let i = 0; i <= bestIdx; i++) {
        const p = er.samples[i];
        if (i === 0) ctx.moveTo(mapX(p.x), mapY(p.z));
        else ctx.lineTo(mapX(p.x), mapY(p.z));
      }
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3.0;
      ctx.stroke();
    }

    // Landmark pins & labels
    ctx.font = 'bold 7.5px "Microsoft JhengHei", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    er.cfg.landmarks.forEach((lm) => {
      if (!lm.mapLabel) return;
      const lx = mapX(lm.x);
      const ly = mapY(lm.z);
      ctx.fillStyle = lm.mapLabel === 'HKSM' ? '#facc15' : '#93c5fd';
      ctx.fillText(lm.mapLabel, lx, ly);
    });

    // Traffic dots (orange = HK Bus/Minibus, pulsing red-orange when stopping at bus stop; yellow = Taxi/Car/Van)
    if (isTrafficEnabled() && trafficCars.length > 0) {
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        const stoppingAtBay = tc.busStopState && tc.busStopState !== 'cruising';
        ctx.fillStyle = stoppingAtBay ? '#fb7185' : (tc.isBus ? '#f97316' : '#facc15');
        ctx.beginPath();
        ctx.arc(mapX(tc.x), mapY(tc.z), tc.isBus ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player Bus directional arrow
    const px = mapX(c.x);
    const py = mapY(c.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(busState.heading);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7.5, 0);
    ctx.lineTo(-5.0, -4.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5.0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function spawnAtExamCheckpoint(legIdx) {
    if (!roadData || !roadData.examRoute) return;
    const er = roadData.examRoute;
    const safeLeg = Math.max(0, Math.min(er.legMeta.length - 1, legIdx || 0));
    activeExamCheckpointIdx = safeLeg;
    examRouteCompleted = false;
    er.passedLateLeg = false;

    const sampleIdx = er.legSpawnSamples[safeLeg] || 0;
    const s = er.samples[sampleIdx];
    // Place vehicle dead-center in HK Lane 1 (leftmost slow/bus lane) aligned to CSDI 1:1000 surveyed kerbs!
    const lEdge = (s.laneLeft !== undefined) ? s.laneLeft : -s.halfW;
    const rEdge = (s.laneRight !== undefined) ? s.laneRight : s.halfW;
    const effLaneW = Math.max(2.8, rEdge - lEdge) / (s.nLanes || 2);
    const lane1Off = lEdge + effLaneW * 0.5;
    const cx = s.x + s.rx * lane1Off;
    const cz = s.z + s.rz * lane1Off;
    const h = s.h;

    busState.heading = h;
    busState.rx = cx - Math.cos(h) * BUS.zRearAxle;
    busState.rz = cz - Math.sin(h) * BUS.zRearAxle;
    busState.speed = 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear('D');

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('exam-checkpoint');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
    updateExamRouteHud();
    drawExamRouteMinimap();

    zoneSpawnBtns.forEach((btn) => {
      btn.classList.toggle('zone-active', parseInt(btn.dataset.leg, 10) === safeLeg);
    });
  }

  function populateQuickJumpPanel(sc) {
    if (!compoundZonesGrid || !compoundZonesTitle) return;
    if (sc && sc.isBusExamRoute) {
      const cfg = BUS_EXAM_ROUTES[sc.examRouteId] || BUS_EXAM_ROUTES.laiho;
      compoundZonesTitle.textContent = cfg.panelTitle;
      if (minimapTitleBadge) minimapTitleBadge.textContent = cfg.badge;
      compoundZonesGrid.innerHTML = cfg.quickJumps.map((qj, idx) => (
        `<button type="button" data-leg="${qj.legIdx}" class="zone-spawn-btn ${idx === 0 ? 'zone-active' : ''} bg-slate-900 hover:bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-100 text-left truncate">${qj.label}</button>`
      )).join('');
      zoneSpawnBtns = compoundZonesGrid.querySelectorAll('.zone-spawn-btn');
      zoneSpawnBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnAtExamCheckpoint(parseInt(btn.dataset.leg, 10) || 0);
        });
      });
    } else if (sc && sc.isHksmShatin) {
      compoundZonesTitle.textContent = 'HKSM Sha Tin Zones';
      if (minimapTitleBadge) minimapTitleBadge.textContent = 'HKSM 沙田';
      const items = [
        { id: 'gate', label: '1. Gate / Loop 出發' },
        { id: 'roundabout', label: '2. Roundabout 迴旋處' },
        { id: 'scurve', label: '3. North S-Curve 大S彎' },
        { id: 'parking', label: '4. S & L Parking 泊位' },
        { id: 'turn3pt', label: '5. 3-Point Turn 掉頭' },
        { id: 'busbay', label: '6. Bus Bay 巴士訓練區' }
      ];
      compoundZonesGrid.innerHTML = items.map((it) => (
        `<button type="button" data-zone="${it.id}" class="zone-spawn-btn ${it.id === activeShatinZone ? 'zone-active' : ''} bg-slate-900 hover:bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-100 text-left truncate">${it.label}</button>`
      )).join('');
      zoneSpawnBtns = compoundZonesGrid.querySelectorAll('.zone-spawn-btn');
      zoneSpawnBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnAtCompoundZone(btn.dataset.zone);
        });
      });
    } else if (sc && sc.isHillStart) {
      compoundZonesTitle.textContent = 'Hill Start Bays (1:10 斜坡)';
      const items = Object.values(HILL_ZONES);
      compoundZonesGrid.innerHTML = items.map((it) => (
        `<button type="button" data-hill-zone="${it.id}" class="zone-spawn-btn ${it.id === activeHillZone ? 'zone-active' : ''} bg-slate-900 hover:bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-100 text-left truncate">${it.label}</button>`
      )).join('');
      zoneSpawnBtns = compoundZonesGrid.querySelectorAll('.zone-spawn-btn');
      zoneSpawnBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnAtHillZone(btn.dataset.hillZone);
        });
      });
    } else if (sc && sc.isHksmLPark) {
      compoundZonesTitle.textContent = 'HKSM L-Parking Modes (L位泊車)';
      const items = Object.values(LPARK_ZONES);
      compoundZonesGrid.innerHTML = items.map((it) => (
        `<button type="button" data-lpark-zone="${it.id}" class="zone-spawn-btn ${it.id === activeLParkZone ? 'zone-active' : ''} bg-slate-900 hover:bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-100 text-left truncate">${it.label}</button>`
      )).join('');
      zoneSpawnBtns = compoundZonesGrid.querySelectorAll('.zone-spawn-btn');
      zoneSpawnBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnAtLParkZone(btn.dataset.lparkZone);
        });
      });
    } else if (sc && sc.isHksm3Pt) {
      compoundZonesTitle.textContent = 'HKSM 3-Point Road Width (窄路掉頭)';
      const items = Object.values(THREE_PT_ZONES);
      compoundZonesGrid.innerHTML = items.map((it) => (
        `<button type="button" data-threept-zone="${it.id}" class="zone-spawn-btn ${it.id === activeThreePtZone ? 'zone-active' : ''} bg-slate-900 hover:bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-100 text-left truncate">${it.label}</button>`
      )).join('');
      zoneSpawnBtns = compoundZonesGrid.querySelectorAll('.zone-spawn-btn');
      zoneSpawnBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnAtThreePtZone(btn.dataset.threeptZone);
        });
      });
    } else if (sc && sc.isHksmPartB) {
      compoundZonesTitle.textContent = 'HKSM Part B Combined Exam (乙部綜合試)';
      const items = Object.values(PARTB_ZONES);
      compoundZonesGrid.innerHTML = items.map((it) => (
        `<button type="button" data-partb-zone="${it.id}" class="zone-spawn-btn ${it.id === activePartBZone ? 'zone-active' : ''} bg-slate-900 hover:bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-100 text-left truncate">${it.label}</button>`
      )).join('');
      zoneSpawnBtns = compoundZonesGrid.querySelectorAll('.zone-spawn-btn');
      zoneSpawnBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnAtPartBZone(btn.dataset.partbZone);
        });
      });
    }
  }

  function getRoadElevationAndSlope(x, z) {
    if (roadData && typeof roadData.getElevationAndSlope === 'function') {
      return roadData.getElevationAndSlope(x, z);
    }
    return { y: 0, gradX: 0, gradZ: 0 };
  }

  function buildHillStartScenario(sc) {
    const grade = (sc && sc.hillGrade) || 0.10; // Authentic HK 1:10 (10% / 5.71 deg) exam hill
    const L1 = 8.0;
    const L2 = 8.0;
    const zEntryStart = 28.0;
    const zEntryEnd = 20.0;
    const zCrestStart = -28.0;
    const zCrestEnd = -36.0;
    const yEntryEnd = 0.5 * grade * L1; // 0.40m
    const yCrestStart = yEntryEnd + grade * (zEntryEnd - zCrestStart); // 5.20m
    const yTop = yCrestStart + 0.5 * grade * L2; // 5.60m

    const getElevationAndSlope = (_x, z) => {
      if (z >= zEntryStart) return { y: 0, gradX: 0, gradZ: 0 };
      if (z >= zEntryEnd) {
        const u = zEntryStart - z;
        return { y: 0.5 * grade * (u * u) / L1, gradX: 0, gradZ: -(grade * u / L1) };
      }
      if (z >= zCrestStart) {
        return { y: yEntryEnd + grade * (zEntryEnd - z), gradX: 0, gradZ: -grade };
      }
      if (z >= zCrestEnd) {
        const v = zCrestStart - z;
        return { y: yCrestStart + grade * (v - 0.5 * (v * v) / L2), gradX: 0, gradZ: -(grade * (1 - v / L2)) };
      }
      return { y: yTop, gradX: 0, gradZ: 0 };
    };

    const halfRoadW = LANE_W; // 3.3m per lane -> 6.6m 2-lane HK hill road
    const zStart = 46.0;
    const zEnd = -68.0;
    const step = 1.0;

    // Build continuous 3D sloped strip meshes cleanly (road asphalt, sidewalks, kerbs, embankment walls)
    const addSlopedStrip = (xL, xR, yOffL, yOffR, mat, doubleSide) => {
      const positions = [];
      const indices = [];
      let row = 0;
      for (let z = zStart; z >= zEnd - 0.01; z -= step) {
        const y = getElevationAndSlope(0, z).y;
        positions.push(xL, y + yOffL, z, xR, y + yOffR, z);
        if (row > 0) {
          const i0 = (row - 1) * 2;
          const i1 = i0 + 1;
          const i2 = row * 2;
          const i3 = i2 + 1;
          indices.push(i0, i1, i2, i1, i3, i2);
        }
        row++;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      if (doubleSide) mat.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(geo, mat);
      roadGroup.add(mesh);
    };

    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155, side: THREE.DoubleSide });
    const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8, side: THREE.DoubleSide });
    const curbWallMat = new THREE.MeshLambertMaterial({ color: 0x64748b, side: THREE.DoubleSide });
    const embkMat = new THREE.MeshLambertMaterial({ color: 0x475569, side: THREE.DoubleSide });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    const railMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });

    // Main sloped carriageway + raised left/right kerbs + sidewalks + retaining embankment walls
    addSlopedStrip(-halfRoadW, halfRoadW, 0.01, 0.01, asphaltMat, true);
    addSlopedStrip(-halfRoadW - 2.6, -halfRoadW, 0.24, 0.24, sidewalkMat, true);
    addSlopedStrip(halfRoadW, halfRoadW + 2.6, 0.24, 0.24, sidewalkMat, true);
    addSlopedStrip(-halfRoadW, -halfRoadW, 0.0, 0.24, curbWallMat, true);
    addSlopedStrip(halfRoadW, halfRoadW, 0.24, 0.0, curbWallMat, true);

    // Side retaining walls grounding the elevated 3D ramp down to y = 0 terrain
    const addSideWall = (xPos, flip) => {
      const pos = [];
      const idx = [];
      let r = 0;
      for (let z = zStart; z >= zEnd - 0.01; z -= 2.0) {
        const y = getElevationAndSlope(0, z).y + 0.24;
        pos.push(xPos, 0, z, xPos, y, z);
        if (r > 0) {
          const i0 = (r - 1) * 2;
          if (flip) idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
          else idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
        }
        r++;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      roadGroup.add(new THREE.Mesh(g, embkMat));
    };
    addSideWall(-halfRoadW - 2.6, false);
    addSideWall(halfRoadW + 2.6, true);

    // Continuous yellow kerbside lines (left & right) + dashed centerline
    addSlopedStrip(-halfRoadW + 0.14, -halfRoadW + 0.26, 0.028, 0.028, yellowMat, true);
    addSlopedStrip(halfRoadW - 0.26, halfRoadW - 0.14, 0.028, 0.028, yellowMat, true);

    const placeSlopedPatch = (x, z, w, len, mat, yOff) => {
      const e = getElevationAndSlope(x, z);
      const pitch = Math.atan(-e.gradZ);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat);
      m.rotation.order = 'YXZ';
      m.rotation.x = -Math.PI / 2 + pitch;
      m.position.set(x, e.y + (yOff || 0.03), z);
      roadGroup.add(m);
    };

    for (let z = zStart - 2; z > zEnd + 3; z -= 4.0) {
      placeSlopedPatch(0, z, 0.16, 1.8, whiteMat, 0.03);
    }

    // Two marked 1:10 Hill Stop Bays (Bay 1 at z = 8m, Bay 2 at z = -12m) + Summit Finish Zone (z = -46m)
    const bayMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.26, side: THREE.DoubleSide });
    const passMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.30, side: THREE.DoubleSide });
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });

    const stopBays = [
      { id: 'bay1', label: 'HILL STOP 1 · 斜路停車區 1', stopZ: 5.5, bayCenterZ: 9.5 },
      { id: 'bay2', label: 'HILL STOP 2 · 斜路停車區 2', stopZ: -14.5, bayCenterZ: -10.5 }
    ];

    stopBays.forEach((bay) => {
      // Amber stop bay patch + bold white stop bar + ground stencil
      placeSlopedPatch(-LANE_W / 2, bay.bayCenterZ, LANE_W - 0.35, 9.0, bayMat, 0.025);
      placeSlopedPatch(-LANE_W / 2, bay.stopZ, LANE_W - 0.20, 0.42, whiteMat, 0.035);
      const labelMat = new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture(bay.label, 'STOP · PULL (P) · BUILD GAS', '#fef08a'),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      placeSlopedPatch(-LANE_W / 2, bay.bayCenterZ, 2.7, 4.2, labelMat, 0.038);

      // Roadside stop-line marker pole + HK "1:10 10% 斜坡" sign
      const ey = getElevationAndSlope(0, bay.stopZ).y;
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.2, 8), poleMat);
      sp.position.set(-halfRoadW - 1.05, ey + 1.6, bay.stopZ);
      roadGroup.add(sp);
      const sBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.05),
        new THREE.MeshBasicMaterial({
          map: createCanvasSignTexture([
            { text: '斜路停車 · HILL STOP', font: 'bold 26px "Microsoft JhengHei", Arial, sans-serif', color: '#fef08a' },
            { text: '1:10 (10%) · PULL (P) 手掣', font: 'bold 21px Arial, sans-serif', color: '#ffffff' }
          ], { w: 480, h: 148, bg: '#991b1b', border: '#fef08a', borderW: 6 }),
          side: THREE.DoubleSide
        })
      );
      sBoard.position.set(-halfRoadW - 1.05, ey + 2.85, bay.stopZ);
      roadGroup.add(sBoard);

      // Visual orange rollback reference cones behind the bay (visible in L/R wing mirrors!)
      const coneZ = bay.bayCenterZ + 5.6;
      const cy = getElevationAndSlope(0, coneZ).y;
      [-halfRoadW - 0.55, -0.35].forEach((cx) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 10), coneMat);
        cone.position.set(cx, cy + 0.275, coneZ);
        roadGroup.add(cone);
      });
    });

    // Summit Finish Pad (flat hilltop z = -46m)
    placeSlopedPatch(-LANE_W / 2, -46.0, LANE_W - 0.3, 12.0, passMat, 0.025);
    const topSignY = getElevationAndSlope(0, -38.0).y;
    const topPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.4, 8), poleMat);
    topPole.position.set(-halfRoadW - 1.1, topSignY + 1.7, -38.0);
    roadGroup.add(topPole);
    const topBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 1.1),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '山頂平路 · SUMMIT FLAT', font: 'bold 26px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
          { text: '0% GRADE · HILL START COMPLETE', font: 'bold 19px Arial, sans-serif', color: '#86efac' }
        ], { w: 480, h: 148, bg: '#065f46', border: '#6ee7b7', borderW: 6 }),
        side: THREE.DoubleSide
      })
    );
    topBoard.position.set(-halfRoadW - 1.1, topSignY + 3.0, -38.0);
    roadGroup.add(topBoard);

    // Roadside guardrail posts & street lamps along both sides of the climb for crisp 3D depth cues
    for (let z = zStart - 2; z >= zEnd + 2; z -= 4.0) {
      const y = getElevationAndSlope(0, z).y + 0.24;
      [-halfRoadW - 2.35, halfRoadW + 2.35].forEach((gx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.95, 0.10), railMat);
        post.position.set(gx, y + 0.475, z);
        roadGroup.add(post);
      });
      if (Math.abs(z) % 16 === 0) {
        [-halfRoadW - 1.7, halfRoadW + 1.7].forEach((lx) => {
          const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 6), poleMat);
          lp.position.set(lx, y + 2.7, z);
          roadGroup.add(lp);
        });
      }
    }
    // Continuous sloped horizontal guardrail beam on both edges
    addSlopedStrip(-halfRoadW - 2.40, -halfRoadW - 2.28, 1.05, 1.05, railMat, true);
    addSlopedStrip(halfRoadW + 2.28, halfRoadW + 2.40, 1.05, 1.05, railMat, true);

    // Entry HK 1:10 Steep Hill Warning Sign at bottom of ramp (z = 26m)
    const entrySignY = getElevationAndSlope(0, 26.0).y;
    const ePole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.4, 8), poleMat);
    ePole.position.set(-halfRoadW - 1.15, entrySignY + 1.7, 26.0);
    roadGroup.add(ePole);
    const eBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.1),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '⚠ 前面斜路 1:10 (10%)', font: 'bold 26px "Microsoft JhengHei", Arial, sans-serif', color: '#fef08a' },
          { text: 'STEEP HILL UPWARDS · 10% GRADE', font: 'bold 19px Arial, sans-serif', color: '#ffffff' }
        ], { w: 480, h: 148, bg: '#b91c1c', border: '#fef08a', borderW: 6 }),
        side: THREE.DoubleSide
      })
    );
    eBoard.position.set(-halfRoadW - 1.15, entrySignY + 3.0, 26.0);
    roadGroup.add(eBoard);

    const leftCurb = [{ x: -halfRoadW, z: zStart }, { x: -halfRoadW, z: zEnd }];
    const rightCurb = [{ x: halfRoadW, z: zStart }, { x: halfRoadW, z: zEnd }];
    const yellowLines = [
      [{ x: -halfRoadW + 0.20, z: zStart }, { x: -halfRoadW + 0.20, z: zEnd }],
      [{ x: halfRoadW - 0.20, z: zStart }, { x: halfRoadW - 0.20, z: zEnd }]
    ];

    return {
      sc,
      leftCurb,
      rightCurb,
      yellowLines,
      doubleWhiteLines: [],
      isHillStart: true,
      stopBays,
      getElevationAndSlope
    };
  }

  function spawnAtHillZone(zoneId) {
    const zCfg = HILL_ZONES[zoneId] || HILL_ZONES.bottom;
    activeHillZone = zCfg.id;

    busState.heading = -Math.PI / 2; // Facing uphill (-Z)
    busState.rx = -LANE_W / 2;
    busState.rz = zCfg.z + BUS.zRearAxle;
    busState.speed = 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear('D');
    if (zCfg.handbrake) {
      setHandbrake(true, true);
    }

    hillState.phase = zCfg.handbrake ? 'ready' : 'approach';
    hillState.launchStartZ = zCfg.handbrake ? zCfg.z : null;
    hillState.maxRollbackM = 0;
    hillState.lastResultText = '';
    hillState.faultAlerted = false;

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('hill-spawn');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
    updateHillStartHud();

    zoneSpawnBtns.forEach((btn) => {
      btn.classList.toggle('zone-active', btn.dataset.hillZone === activeHillZone);
    });
  }

  function updateHillStartHud() {
    if (!roadData || !roadData.isHillStart) return;
    const c = getBusCenter();
    const elev = getRoadElevationAndSlope(c.x, c.z);
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);
    const slope = fX * elev.gradX + fZ * elev.gradZ;
    const gradePct = Math.round(Math.abs(slope) * 100);
    const onUphillSlope = slope >= 0.045;
    const absKmh = Math.abs(busState.speed * 3.6);

    if (onUphillSlope) {
      if (absKmh < 0.25 && busState.handbrakeOn) {
        hillState.phase = 'ready';
        hillState.launchStartZ = c.z;
        hillState.maxRollbackM = 0;
        hillState.faultAlerted = false;
      } else if (absKmh < 0.25 && !busState.handbrakeOn && hillState.phase !== 'launching') {
        hillState.phase = 'stopped';
        hillState.launchStartZ = c.z;
        hillState.maxRollbackM = 0;
        hillState.faultAlerted = false;
      } else if (hillState.phase === 'ready' && !busState.handbrakeOn) {
        hillState.phase = 'launching';
        hillState.launchStartZ = c.z;
        hillState.maxRollbackM = 0;
        hillState.faultAlerted = false;
      } else if (hillState.phase === 'stopped' && busState.speed < -0.05) {
        hillState.phase = 'launching';
      }

      if (hillState.phase === 'launching' && hillState.launchStartZ !== null) {
        // Uphill is -Z, so rolling backward increases c.z (> launchStartZ)
        const rolledBack = Math.max(0, c.z - hillState.launchStartZ);
        if (rolledBack > hillState.maxRollbackM) hillState.maxRollbackM = rolledBack;
        const climbed = hillState.launchStartZ - c.z;
        const rbCm = Math.round(hillState.maxRollbackM * 100);
        if (rbCm > 30 && !hillState.faultAlerted) {
          hillState.faultAlerted = true;
          playLineTouchBeep(true);
        }
        if (climbed >= 2.8) {
          if (rbCm <= 10) {
            hillState.cleanStarts += 1;
            hillState.phase = 'passed';
            hillState.lastResultText = `✓ CLEAN HILL START! (${rbCm}cm rollback)`;
            hillState.lastResultTone = 'emerald';
          } else if (rbCm <= 30) {
            hillState.phase = 'passed';
            hillState.lastResultText = `⚠ MINOR ROLLBACK (${rbCm}cm) — Build slightly more gas before releasing (P)`;
            hillState.lastResultTone = 'amber';
          } else {
            hillState.phase = 'fault';
            hillState.lastResultText = `✗ ROLLBACK FAULT (${rbCm}cm) — Pull (P) & build gas before releasing!`;
            hillState.lastResultTone = 'rose';
          }
        }
      }
    } else if (c.z < -36.0) {
      hillState.phase = 'passed';
    }

    if (examNavBanner) {
      examNavBanner.classList.remove('hidden');
      examNavBanner.classList.toggle('exam-complete', hillState.phase === 'passed' && c.z < -36.0);
    }
    if (examSignalRow) examSignalRow.classList.add('hidden');
    if (examRouteTag) {
      examRouteTag.textContent = `斜路停車及開車 · HILL START (${gradePct > 0 ? `1:10 · ${gradePct}%` : 'FLAT 0%'})`;
    }
    const rbNowCm = Math.round(hillState.maxRollbackM * 100);
    if (examProgressText) {
      examProgressText.textContent = `Pass: ${hillState.cleanStarts} · Rollback: ${rbNowCm}cm`;
    }
    if (examNextTurn && examRoadTip) {
      if (c.z < -36.0) {
        examNextTurn.textContent = `✓ SUMMIT REACHED! Clean Starts: ${hillState.cleanStarts}`;
        examRoadTip.textContent = 'Click Stop Bay 1 or Stop Bay 2 on the right to practice another 1:10 hill start.';
      } else if (hillState.phase === 'ready') {
        const biting = busState.effGas >= 0.25;
        examNextTurn.textContent = biting
          ? '⚡ BITING POINT READY — Release Handbrake (P) now!'
          : '🔒 Handbrake (P) ON — Build 28–45% Gas, then release (P)';
        examRoadTip.textContent = 'Hold steady gas (~30–40%) so the vehicle climbs immediately when you press [P] to release handbrake.';
      } else if (hillState.phase === 'stopped') {
        examNextTurn.textContent = '✋ Stopped on 1:10 Hill — Pull Handbrake (P) [Key P]';
        examRoadTip.textContent = 'Keep foot brake pressed until Handbrake (P) is engaged so you do not roll backward!';
      } else if (hillState.phase === 'launching') {
        examNextTurn.textContent = rbNowCm > 30
          ? `✗ ROLLING BACK (${rbNowCm}cm)! Apply Brake / (P) or more Gas!`
          : `▲ CLIMBING 1:10 SLOPE · Rollback: ${rbNowCm}cm`;
        examRoadTip.textContent = 'Keep steady gas until clear (+3m uphill) to pass the hill start check.';
      } else if (hillState.lastResultText) {
        examNextTurn.textContent = hillState.lastResultText;
        examRoadTip.textContent = 'Continue uphill to the next Hill Stop Bay or Summit flat area.';
      } else {
        const nextBay = roadData.stopBays.find((b) => c.z > b.stopZ + 1.0);
        const distBay = nextBay ? Math.max(0, Math.round(c.z - nextBay.bayCenterZ)) : 0;
        examNextTurn.textContent = nextBay
          ? `▲ Drive up 1:10 slope & stop at ${nextBay.id === 'bay1' ? 'Hill Stop Bay 1' : 'Hill Stop Bay 2'} (${distBay}m)`
          : '▲ Continue climbing to Summit Flat Plateau';
        examRoadTip.textContent = 'Stop smoothly in the amber bay, pull Handbrake (P), build gas, then release (P) with zero rollback.';
      }
    }
  }

  // =========================================================================
  // 7C. HKSM L-PARKING PRACTICE (香港駕駛學院 L位泊車) & 3-POINT TURN (窄路掉頭)
  // =========================================================================
  function getVehicleFourCorners() {
    return [
      localToWorld(-BUS.halfWidth, BUS.zFront),
      localToWorld(BUS.halfWidth, BUS.zFront),
      localToWorld(-BUS.halfWidth, BUS.zRear),
      localToWorld(BUS.halfWidth, BUS.zRear)
    ];
  }

  function getVehicleFourWheels() {
    const rearAxles = BUS.rearAxles || [BUS.zRearAxle];
    const pts = [
      localToWorld(-BUS.halfWidth, BUS.zFrontAxle),
      localToWorld(BUS.halfWidth, BUS.zFrontAxle)
    ];
    for (let i = 0; i < rearAxles.length; i++) {
      pts.push(localToWorld(-BUS.halfWidth, rearAxles[i]));
      pts.push(localToWorld(BUS.halfWidth, rearAxles[i]));
    }
    return pts;
  }

  // Live 3D perspective ray from the Right Wing Mirror (rUpper) through the Right Rear Mudguard (右泥檔)
  // onto the Left Kerbstone top plane during 3-Point Turn Move 2 ("右泥檔遮晒石壆就回軚，泥檔過石壆就停")
  function getRightMudguardKerbCue(kerbInnerX, kerbW = 0.28, kerbH = 0.21) {
    if (!busMudguardGeom || !BUS.mirrors || !BUS.mirrors.rUpper) {
      return { state: 'approaching', xTop: Infinity, xBot: Infinity };
    }
    // Only active when the bus tail is angled toward the left kerb (-X) during Move 2
    if (Math.cos(busState.heading) <= 0.15) {
      return { state: 'approaching', xTop: Infinity, xBot: Infinity };
    }
    const cam = BUS.mirrors.rUpper.pos;
    const { flapZ, flapBotY, flapTopY, mudX } = busMudguardGeom;
    const projWorldX = (mudY) => {
      const denom = mudY - cam[1];
      if (Math.abs(denom) < 1e-4) return Infinity;
      const t = (kerbH - cam[1]) / denom;
      const lx = cam[0] + t * (mudX - cam[0]);
      const lz = cam[2] + t * (flapZ - cam[2]);
      return localToWorld(lx, lz).x;
    };
    const xTop = projWorldX(flapTopY);
    const xBot = projWorldX(flapBotY);
    const kerbFarX = kerbInnerX - kerbW;
    if (xTop < xBot && xBot <= kerbFarX) {
      return { state: 'passed', xTop, xBot };
    }
    if (xTop < xBot && xTop <= kerbFarX) {
      return { state: 'cover', xTop, xBot };
    }
    return { state: 'approaching', xTop, xBot };
  }

  // Live 3D perspective ray from the Right Wing Mirror (rUpper) through the Right Rear Mudguard (右泥檔)
  // onto the L-Bay back yellow line (尾黃線, y=0.026) during L-Parking ("望右鏡：右泥檔掂尾黃線即停")
  function getRightMudguardBackLineCue(backYellowX, side) {
    if (!busMudguardGeom || !BUS.mirrors || !BUS.mirrors.rUpper) {
      return { state: 'approaching', topDepth: -Infinity, botDepth: -Infinity };
    }
    const targetHeading = side < 0 ? 0 : Math.PI;
    const hDiff = Math.abs(Math.atan2(Math.sin(busState.heading - targetHeading), Math.cos(busState.heading - targetHeading)));
    if (hDiff > 0.28) { // Only active once aligned within ~16 deg of bay axis
      return { state: 'approaching', topDepth: -Infinity, botDepth: -Infinity };
    }
    const cam = BUS.mirrors.rUpper.pos;
    const { flapZ, flapBotY, flapTopY, mudX } = busMudguardGeom;
    const projWorldX = (mudY) => {
      const denom = mudY - cam[1];
      if (Math.abs(denom) < 1e-4) return side * -999;
      const t = (0.026 - cam[1]) / denom;
      const lx = cam[0] + t * (mudX - cam[0]);
      const lz = cam[2] + t * (flapZ - cam[2]);
      return localToWorld(lx, lz).x;
    };
    const topDepth = side * projWorldX(flapTopY);
    const botDepth = side * projWorldX(flapBotY);
    const lineDepth = side * backYellowX;
    if (topDepth > botDepth && botDepth >= lineDepth - 0.06) {
      return { state: 'past', topDepth, botDepth };
    }
    if (topDepth > botDepth && topDepth >= lineDepth - 0.10) {
      return { state: 'touch', topDepth, botDepth };
    }
    return { state: 'approaching', topDepth, botDepth };
  }

  // Live 3D perspective ray from the Front Fisheye Mirror (魚眼鏡) through the front-left dashboard rectangular towel
  // Corner 1 (第一隻角) & Corner 2 (第二隻角) onto the Right Kerbstone top plane during 3-Point Turn Move 1
  function getFrontTowelKerbCue(kerbInnerX, kerbH = 0.21) {
    if (!busTowelGeom || !BUS.mirrors || !BUS.mirrors.frontFisheye) {
      return { state: 'approaching', x1: -Infinity, x2: -Infinity };
    }
    // Active once the bus nose is turning right toward the right kerb (+X) during Move 1
    if (Math.cos(busState.heading) <= 0.30) {
      return { state: 'approaching', x1: -Infinity, x2: -Infinity };
    }
    const cam = BUS.mirrors.frontFisheye.pos;
    const projWorldX = (pt) => {
      const denom = pt[1] - cam[1];
      if (Math.abs(denom) < 1e-4) return -Infinity;
      const t = (kerbH - cam[1]) / denom;
      const lx = cam[0] + t * (pt[0] - cam[0]);
      const lz = cam[2] + t * (pt[2] - cam[2]);
      return localToWorld(lx, lz).x;
    };
    const x1 = projWorldX(busTowelGeom.c1);
    const x2 = projWorldX(busTowelGeom.c2);
    if (x2 >= kerbInnerX) {
      return { state: 'corner2', x1, x2 };
    }
    if (x1 >= kerbInnerX) {
      return { state: 'corner1', x1, x2 };
    }
    return { state: 'approaching', x1, x2 };
  }

  function addHksmStripedPole(x, z, height) {
    const h = height || 1.45;
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.21, 0.08, 10),
      new THREE.MeshLambertMaterial({ color: 0x1e293b })
    );
    base.position.y = 0.04;
    g.add(base);

    const bands = 6;
    const bandH = (h - 0.08) / bands;
    const redMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    for (let i = 0; i < bands; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.048, bandH, 10),
        i % 2 === 0 ? redMat : whiteMat
      );
      seg.position.y = 0.08 + bandH * (i + 0.5);
      g.add(seg);
    }
    g.position.set(x, 0, z);
    roadGroup.add(g);
    return g;
  }

  // Authentic HKSM Sha Tin yellow-and-black alternating striped kerbstone (0.70m yellow / 0.70m black painted kerb blocks)
  let _ybKerbCanvas = null;
  function createYellowBlackKerbMat(lenMeters, blockMeters) {
    if (!_ybKerbCanvas) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d');
      // Left half: bright safety yellow block; Right half: matte charcoal-black block
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 128, 64);
      ctx.fillStyle = '#111827';
      ctx.fillRect(128, 0, 128, 64);
      // Subtle weathered concrete top/bottom shading & mortar joint lines
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, 56, 256, 8);
      ctx.fillRect(126, 0, 4, 64);
      ctx.fillRect(0, 0, 2, 64);
      ctx.fillRect(254, 0, 2, 64);
      _ybKerbCanvas = c;
    }
    const tex = new THREE.CanvasTexture(_ybKerbCanvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    const cycle = Math.max(0.5, (blockMeters || 0.70) * 2.0);
    tex.repeat.set(Math.max(1, lenMeters / cycle), 1);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return new THREE.MeshLambertMaterial({ map: tex });
  }

  function addHksmYellowBlackKerb(x1, z1, x2, z2, walkOutDirX, walkOutDirZ, walkDepth, curbH, apronMat) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.05) return;
    const h = curbH || 0.21;
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const kerbW = 0.28;
    const kerbMat = createYellowBlackKerbMat(len + 0.05, 0.70);
    const endCapMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    // BoxGeometry face order: +X, -X, +Y (top), -Y, +Z (front), -Z (back)
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(len + 0.05, h, kerbW),
      [endCapMat, endCapMat, kerbMat, endCapMat, kerbMat, kerbMat]
    );
    wall.position.set((x1 + x2) / 2, h / 2 + 0.004, (z1 + z2) / 2);
    wall.rotation.y = -ang;
    roadGroup.add(wall);

    if (walkDepth > 0) {
      const wd = walkDepth;
      const apronH = Math.max(0.08, h - 0.06); // Keep apron lower than kerb so yellow-black blocks pop cleanly in relief
      const walk = new THREE.Mesh(
        new THREE.BoxGeometry(len + 0.08, apronH, wd),
        apronMat || new THREE.MeshLambertMaterial({ color: 0x475569 })
      );
      walk.position.set((x1 + x2) / 2 + walkOutDirX * (wd / 2 + 0.14), apronH / 2, (z1 + z2) / 2 + walkOutDirZ * (wd / 2 + 0.14));
      walk.rotation.y = -ang;
      roadGroup.add(walk);
    }
  }

  function getLParkSpecs(vehId) {
    // Calibrated to real HKSM Sha Tin bay depth & right-mirror mudguard-to-back-yellow-line optics:
    // Stopping when the right mudguard touches the back yellow line in R Mirror (upper or lower) places all 4 corners cleanly inside the bay with zero kerb hits.
    const map = {
      car:  { bayW: 2.75, bayD: 5.70, backLineOff: 0.30, aisleW: 6.50, readyLat: 3.65, readyRz: -3.65, approachZ: 12.5, label: 'Class 1 · 4-Door Car' },
      van:  { bayW: 2.85, bayD: 6.10, backLineOff: 0.32, aisleW: 6.80, readyLat: 3.55, readyRz: -3.45, approachZ: 13.0, label: 'Class 2 · HiAce Van' },
      bus:  { bayW: 3.50, bayD: 9.35, backLineOff: 0.43, aisleW: 9.10, readyLat: 4.15, readyRz: -4.05, approachZ: 12.5, label: 'Class 4/9 · 7m Bus' },
      dd12: { bayW: 4.20, bayD: 14.65, backLineOff: 1.35, aisleW: 15.80, readyLat: 8.50, readyRz: -6.75, approachZ: 20.5, label: 'Class 17 · 12m Double-Deck' }
    };
    return map[vehId] || map.bus;
  }

  function applyHksmYardDrainageSlope(yardGrade = 0.030) {
    // Tilt a co-planar grass surround inside roadGroup so the downhill (+Z) half of the yard never sinks under flat world grass
    if (groundMesh) groundMesh.visible = false;
    const yardGrass = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000),
      new THREE.MeshLambertMaterial({ color: 0x3a6b48, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 })
    );
    yardGrass.rotation.x = -Math.PI / 2;
    yardGrass.position.set(0, -0.12, 0);
    roadGroup.add(yardGrass);
    roadGroup.rotation.x = Math.atan(yardGrade);
    return yardGrade;
  }

  function buildHksmLParkScenario(sc) {
    const zCfg = LPARK_ZONES[activeLParkZone] || LPARK_ZONES.left_approach;
    const side = zCfg.side; // -1 = Left L-Bay (x in [-bayD, 0]), +1 = Right L-Bay (x in [0, +bayD])
    const spec = getLParkSpecs(currentVehicleId);
    const bayW = spec.bayW;
    const bayD = spec.bayD;
    const aisleW = spec.aisleW;
    const halfBayW = bayW / 2;
    const aisleZMin = -28.0;
    const aisleZMax = 30.0;

    // Materials
    const compoundMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const curbWallA = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const curbWallB = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const bayTintMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.20 });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });

    // Wide HKSM compound surround pad
    const surround = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), compoundMat);
    surround.rotation.x = -Math.PI / 2;
    surround.position.set(0, -0.02, 0);
    roadGroup.add(surround);

    // Main access aisle asphalt: x between 0 and (-side * aisleW)
    const aisleCenterX = (-side * aisleW) / 2;
    const aisleLen = aisleZMax - aisleZMin;
    const aisleMesh = new THREE.Mesh(new THREE.PlaneGeometry(aisleW, aisleLen), asphaltMat);
    aisleMesh.rotation.x = -Math.PI / 2;
    aisleMesh.position.set(aisleCenterX, 0.0, (aisleZMin + aisleZMax) / 2);
    roadGroup.add(aisleMesh);

    // Perpendicular L-Bay asphalt: x between 0 and (side * bayD), z in [-halfBayW, +halfBayW]
    const bayCenterX = (side * bayD) / 2;
    const bayAsphalt = new THREE.Mesh(new THREE.PlaneGeometry(bayD + 0.4, bayW + 0.4), asphaltMat);
    bayAsphalt.rotation.x = -Math.PI / 2;
    bayAsphalt.position.set(bayCenterX, 0.002, 0);
    roadGroup.add(bayAsphalt);

    // Subtle green target parking zone inside bay
    const bayTint = new THREE.Mesh(new THREE.PlaneGeometry(bayD - 0.36, bayW - 0.36), bayTintMat);
    bayTint.rotation.x = -Math.PI / 2;
    bayTint.position.set(bayCenterX, 0.016, 0);
    roadGroup.add(bayTint);

    // Bay yellow boundary lines (left/right sides, back wall & dashed mouth line)
    const addFlatLine = (x1, z1, x2, z2, w, mat, y) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.02) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      m.position.set((x1 + x2) / 2, y || 0.026, (z1 + z2) / 2);
      roadGroup.add(m);
    };

    const bayBackX = side * bayD;
    const bayInnerBackX = side * (bayD - (spec.backLineOff || 0.43));
    const bayInnerN = -halfBayW + 0.14;
    const bayInnerS = halfBayW - 0.14;
    addFlatLine(0, bayInnerN, bayInnerBackX, bayInnerN, 0.14, yellowMat, 0.026);
    addFlatLine(0, bayInnerS, bayInnerBackX, bayInnerS, 0.14, yellowMat, 0.026);
    // Crisp 0.20m solid back yellow stop line (尾黃線) — unobstructed in R Mirror so mudguard touching this line marks exact stop position
    addFlatLine(bayInnerBackX, bayInnerN, bayInnerBackX, bayInnerS, 0.20, yellowMat, 0.027);
    // Dashed white bay mouth line across x = 0
    for (let z = -halfBayW + 0.35; z < halfBayW - 0.2; z += 0.7) {
      addFlatLine(0, z, 0, Math.min(halfBayW - 0.2, z + 0.38), 0.12, whiteMat, 0.025);
    }
    // Faint bay centerline guide
    addFlatLine(side * 0.4, 0, side * (bayD - (spec.backLineOff || 0.43) - 0.35), 0, 0.08, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 }), 0.024);

    // Bay ground stencil ("L1 · L位泊車")
    const bayLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(3.6, bayD - 1.2), Math.min(2.1, bayW - 0.5)),
      new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture(side < 0 ? 'L1 · 左邊 L位' : 'L2 · 右邊 L位', `${bayW.toFixed(2)}m × ${bayD.toFixed(1)}m`, '#fef08a'),
        transparent: true,
        depthWrite: false
      })
    );
    bayLabel.rotation.x = -Math.PI / 2;
    bayLabel.rotation.z = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    bayLabel.position.set(bayCenterX, 0.032, 0);
    roadGroup.add(bayLabel);

    // Aisle centerline dashes & approach direction arrows
    for (let z = aisleZMax - 2; z > aisleZMin + 2; z -= 3.6) {
      addFlatLine(aisleCenterX, z, aisleCenterX, z - 1.7, 0.14, new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 }), 0.022);
    }
    // Reference cue line on asphalt at the Ready-R stopping point (subtle amber tick)
    const refTickX1 = -side * 0.15;
    const refTickX2 = -side * (aisleW - 0.25);
    addFlatLine(refTickX1, spec.readyRz, refTickX2, spec.readyRz, 0.10, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.55 }), 0.023);

    // Authentic HKSM yellow-and-black striped kerbstones enclosing the aisle and L-bay
    const curbH = 0.21;
    const apronMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const addKerbSeg = (x1, z1, x2, z2, walkOutDirX, walkOutDirZ, walkDepth) => {
      addHksmYellowBlackKerb(x1, z1, x2, z2, walkOutDirX, walkOutDirZ, walkDepth, curbH, apronMat);
    };

    const oppX = -side * aisleW;
    // Opposite aisle kerb wall
    addKerbSeg(oppX, aisleZMin, oppX, aisleZMax, -side, 0, 2.6);
    // Yellow kerb line along opposite wall
    addFlatLine(oppX + side * 0.18, aisleZMin, oppX + side * 0.18, aisleZMax, 0.12, yellowMat, 0.025);

    // Bay-side aisle kerb south of mouth (z in [+halfBayW, aisleZMax]) and north of mouth (z in [aisleZMin, -halfBayW])
    addKerbSeg(0, halfBayW, 0, aisleZMax, side, 0, 2.6);
    addKerbSeg(0, aisleZMin, 0, -halfBayW, side, 0, 2.6);
    addFlatLine(-side * 0.18, halfBayW, -side * 0.18, aisleZMax, 0.12, yellowMat, 0.025);
    addFlatLine(-side * 0.18, aisleZMin, -side * 0.18, -halfBayW, 0.12, yellowMat, 0.025);

    // 3 concrete kerbs forming the L-Bay walls
    addKerbSeg(0, -halfBayW, bayBackX, -halfBayW, 0, -1, 2.2);
    addKerbSeg(0, halfBayW, bayBackX, halfBayW, 0, 1, 2.2);
    addKerbSeg(bayBackX, -halfBayW - 2.2, bayBackX, halfBayW + 2.2, side, 0, 2.4);

    // Tall Red/White Striped HKSM Corner Poles (clearly visible in mirrors & Driver View!)
    addHksmStripedPole(side * 0.16, -halfBayW - 0.16, 1.48);
    addHksmStripedPole(side * 0.16, halfBayW + 0.16, 1.48);
    addHksmStripedPole(bayBackX + side * 0.16, -halfBayW - 0.16, 1.48);
    addHksmStripedPole(bayBackX + side * 0.16, halfBayW + 0.16, 1.48);
    // Opposite wall alignment pole right opposite the Ready-R stopping line
    addHksmStripedPole(oppX - side * 0.25, spec.readyRz, 1.48);
    addHksmStripedPole(oppX - side * 0.25, 0, 1.48);

    // Orange flanking reference cones along bay sides
    for (let d = 1.6; d < bayD - 0.6; d += 2.2) {
      [-halfBayW - 0.24, halfBayW + 0.24].forEach((cz) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.50, 10), coneMat);
        cone.position.set(side * d, curbH + 0.25, cz);
        roadGroup.add(cone);
      });
    }

    // HKSM Sha Tin Signboard behind the L-bay & at aisle approach
    const addSign = (sx, sz, rotY, line1, line2, bg, border) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.2, 8), poleMat);
      p.position.set(sx, 1.6, sz);
      roadGroup.add(p);
      const b = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 1.15),
        new THREE.MeshBasicMaterial({
          map: createCanvasSignTexture([
            { text: line1, font: 'bold 25px "Microsoft JhengHei", Arial, sans-serif', color: '#fef08a' },
            { text: line2, font: 'bold 19px Arial, sans-serif', color: '#ffffff' }
          ], { w: 520, h: 150, bg: bg || '#1e3a8a', border: border || '#facc15', borderW: 6 }),
          side: THREE.DoubleSide
        })
      );
      b.position.set(sx, 2.95, sz);
      b.rotation.y = rotY;
      roadGroup.add(b);
    };
    addSign(bayBackX + side * 1.3, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2,
      '香港駕駛學院 · L位泊車訓練區',
      `HKSM L-PARKING (${bayW.toFixed(2)}m × ${bayD.toFixed(1)}m · ${spec.label})`,
      '#1e3a8a', '#facc15');
    addSign(side * 1.4, halfBayW + 4.8, 0,
      side < 0 ? '◀ 左邊 L位泊車 (L1)' : '右邊 L位泊車 (L2) ▶',
      'STOP PAST POLE · SELECT R · PULL (P) INSIDE BAY',
      '#0f172a', '#38bdf8');

    // Curbs & yellow lines for telemetry & 4-corner collision
    const oppCurb = [{ x: oppX, z: aisleZMax }, { x: oppX, z: aisleZMin }];
    const southAisleCurb = [{ x: 0, z: aisleZMax }, { x: 0, z: halfBayW }];
    const northAisleCurb = [{ x: 0, z: -halfBayW }, { x: 0, z: aisleZMin }];
    const bayNorthCurb = [{ x: 0, z: -halfBayW }, { x: bayBackX, z: -halfBayW }];
    const baySouthCurb = [{ x: 0, z: halfBayW }, { x: bayBackX, z: halfBayW }];
    const bayBackCurb = [{ x: bayBackX, z: -halfBayW }, { x: bayBackX, z: halfBayW }];

    const leftCurb = side < 0 ? southAisleCurb : oppCurb;
    const rightCurb = side < 0 ? oppCurb : southAisleCurb;
    const extraCurbs = [northAisleCurb, bayNorthCurb, baySouthCurb, bayBackCurb];
    const allLParkCurbs = [oppCurb, southAisleCurb, northAisleCurb, bayNorthCurb, baySouthCurb, bayBackCurb];

    const yellowLines = [
      [{ x: 0, z: bayInnerN }, { x: bayInnerBackX, z: bayInnerN }],
      [{ x: 0, z: bayInnerS }, { x: bayInnerBackX, z: bayInnerS }],
      [{ x: bayInnerBackX, z: bayInnerN }, { x: bayInnerBackX, z: bayInnerS }],
      [{ x: oppX + side * 0.18, z: aisleZMax }, { x: oppX + side * 0.18, z: aisleZMin }]
    ];

    const yardGrade = applyHksmYardDrainageSlope(0.030); // Authentic HKSM Sha Tin ~3.0% (1:33) forward uphill drainage slope

    return {
      sc,
      leftCurb,
      rightCurb,
      extraCurbs,
      yellowLines,
      doubleWhiteLines: [],
      isHksmLPark: true,
      yardGrade,
      getElevationAndSlope: (x, z) => ({ y: -yardGrade * z, gradX: 0, gradZ: -yardGrade }),
      lPark: {
        side,
        bayW,
        bayD,
        halfBayW,
        aisleW,
        backYellowX: bayInnerBackX,
        bayMinX: Math.min(0, bayBackX),
        bayMaxX: Math.max(0, bayBackX),
        bayMinZ: -halfBayW,
        bayMaxZ: halfBayW,
        spec,
        curbs: allLParkCurbs
      }
    };
  }

  function spawnAtLParkZone(zoneId) {
    const zCfg = LPARK_ZONES[zoneId] || LPARK_ZONES.left_approach;
    activeLParkZone = zCfg.id;

    // Rebuild if side changed or roadData isn't an L-Park course yet
    if (!roadData || !roadData.isHksmLPark || !roadData.lPark || roadData.lPark.side !== zCfg.side) {
      const sc = SCENARIOS[currentScenarioId];
      roadData = buildScenario(sc);
    }
    const cfg = roadData.lPark;
    const spec = cfg.spec;
    const side = cfg.side; // -1 = left bay (aisle on +X), +1 = right bay (aisle on -X)

    const startX = -side * Math.min(cfg.aisleW - BUS.halfWidth - 0.55, spec.readyLat);
    busState.heading = -Math.PI / 2; // Facing -Z along aisle
    busState.rx = startX;
    busState.rz = zCfg.readyRev ? spec.readyRz : (spec.approachZ + BUS.zRearAxle);
    busState.speed = 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear(zCfg.readyRev ? 'R' : 'D');
    setHandbrake(false, true);

    Object.assign(lParkState, {
      phase: zCfg.readyRev ? 'reversing' : 'approach',
      moves: 0,
      curDir: 0,
      lastCountedDir: 0,
      dirDistM: 0,
      startedReverse: !!zCfg.readyRev,
      hits: 0,
      onHit: false,
      allInBay: false,
      angleErrDeg: 90,
      leftGapCm: 999,
      rightGapCm: 999,
      rearGapCm: 999,
      minWallCm: 999,
      lastResultText: ''
    });

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('lpark-spawn');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
    updateLParkHud(0.016);

    zoneSpawnBtns.forEach((btn) => {
      btn.classList.toggle('zone-active', btn.dataset.lparkZone === activeLParkZone);
    });
  }

  function updateLParkHud(dt) {
    if (!roadData || !roadData.isHksmLPark || !roadData.lPark) return;
    const lp = roadData.lPark;
    const corners = getVehicleFourCorners();
    const absKmh = Math.abs(busState.speed * 3.6);

    // 4-corner distance to all L-park kerbs/walls
    let minWallM = Infinity;
    for (let i = 0; i < corners.length; i++) {
      for (let j = 0; j < lp.curbs.length; j++) {
        const d = distToPoly(corners[i], lp.curbs[j], 12);
        if (d < minWallM) minWallM = d;
      }
    }
    lParkState.minWallCm = Math.round(Math.max(0, minWallM) * 100);
    if (minWallM <= 0.04) {
      telemetry.curbHit = true;
      if (!lParkState.onHit) {
        lParkState.onHit = true;
        lParkState.hits += 1;
        playCurbThump();
        moza.pulseCurbHaptic();
        if (ffb) ffb.triggerCurbJolt(lp.side);
      }
    } else if (minWallM > 0.24) {
      lParkState.onHit = false;
    }

    // Track genuine forward/reverse moves once reversing has begun
    if (busState.speed < -0.08) lParkState.startedReverse = true;
    if (lParkState.startedReverse && Math.abs(busState.speed) > 0.08) {
      const dir = busState.speed > 0 ? 1 : -1;
      if (dir !== lParkState.curDir) {
        lParkState.curDir = dir;
        lParkState.dirDistM = 0;
      }
      lParkState.dirDistM += Math.abs(busState.speed) * dt;
      if (lParkState.dirDistM >= 0.40 && dir !== lParkState.lastCountedDir) {
        lParkState.lastCountedDir = dir;
        lParkState.moves += 1;
      }
    }

    // Check if all 4 vehicle corners sit strictly inside the L-Bay box
    const allInBay = corners.every((p) => (
      p.x >= lp.bayMinX + 0.02 && p.x <= lp.bayMaxX - 0.02 &&
      p.z >= lp.bayMinZ + 0.02 && p.z <= lp.bayMaxZ - 0.02
    ));
    lParkState.allInBay = allInBay;

    // Parked target heading: nose facing out into aisle (+X = 0 for Left Bay; -X = PI for Right Bay)
    const targetHeading = lp.side < 0 ? 0 : Math.PI;
    const hDiff = Math.atan2(Math.sin(busState.heading - targetHeading), Math.cos(busState.heading - targetHeading));
    lParkState.angleErrDeg = Math.abs(hDiff) * (180 / Math.PI);

    // Side & rear clearances inside the bay (for live mirror feedback)
    let minZ = Infinity, maxZ = -Infinity, backDist = Infinity;
    for (let i = 0; i < corners.length; i++) {
      if (corners[i].z < minZ) minZ = corners[i].z;
      if (corners[i].z > maxZ) maxZ = corners[i].z;
      const bd = lp.side < 0 ? (corners[i].x - lp.bayMinX) : (lp.bayMaxX - corners[i].x);
      if (bd < backDist) backDist = bd;
    }
    const northGapM = Math.max(0, minZ - lp.bayMinZ);
    const southGapM = Math.max(0, lp.bayMaxZ - maxZ);
    // Relative to driver facing out of the bay:
    lParkState.leftGapCm = Math.round((lp.side < 0 ? northGapM : southGapM) * 100);
    lParkState.rightGapCm = Math.round((lp.side < 0 ? southGapM : northGapM) * 100);
    lParkState.rearGapCm = Math.round(Math.max(0, backDist) * 100);

    // Phase & Pass evaluation
    if (lParkState.phase !== 'passed') {
      if (allInBay) {
        lParkState.phase = 'in_bay';
        if (absKmh < 0.18 && busState.handbrakeOn && lParkState.angleErrDeg <= 7.5) {
          lParkState.phase = 'passed';
          lParkState.passes += 1;
          const m = Math.max(1, lParkState.moves);
          if (lParkState.hits === 0 && m <= 1) {
            lParkState.lastResultText = `✓ PERFECT L-PARKING! (一手入位 · 0 hits · ${lParkState.angleErrDeg.toFixed(1)}°)`;
          } else if (lParkState.hits === 0 && m <= 3) {
            lParkState.lastResultText = `✓ L-PARKING PASSED! (${m} moves · 0 hits · ${lParkState.angleErrDeg.toFixed(1)}°)`;
          } else if (lParkState.hits > 0) {
            lParkState.lastResultText = `✗ PARKED WITH ${lParkState.hits} KERB/POLE HIT(S) — Try again cleanly!`;
          } else {
            lParkState.lastResultText = `⚠ PARKED IN ${m} MOVES — Aim for 1 smooth reverse move (一手入位)`;
          }
        }
      } else if (lParkState.startedReverse || controls.gear === 'R') {
        lParkState.phase = 'reversing';
      } else {
        lParkState.phase = 'approach';
      }
    }

    if (examNavBanner) {
      examNavBanner.classList.remove('hidden');
      examNavBanner.classList.toggle('exam-complete', lParkState.phase === 'passed' && lParkState.hits === 0);
    }
    if (examSignalRow) examSignalRow.classList.add('hidden');
    if (examRouteTag) {
      examRouteTag.textContent = `HKSM L位泊車 · L-PARKING (${lp.side < 0 ? 'LEFT BAY' : 'RIGHT BAY'} · +3% 排水微斜)`;
    }
    if (examProgressText) {
      examProgressText.textContent = `Pass: ${lParkState.passes} · Moves: ${lParkState.moves} · Hits: ${lParkState.hits}`;
    }
    if (examNextTurn && examRoadTip) {
      const sideLabel = lp.side < 0 ? 'LEFT' : 'RIGHT';
      if (lParkState.phase === 'passed') {
        examNextTurn.textContent = lParkState.lastResultText;
        examRoadTip.textContent = `Bay Gaps — L: ${lParkState.leftGapCm}cm · R: ${lParkState.rightGapCm}cm · Rear: ${lParkState.rearGapCm}cm. Click any mode on the right to practice again!`;
      } else if (lParkState.phase === 'in_bay') {
        const backCue = getRightMudguardBackLineCue(lp.backYellowX, lp.side);
        if (lParkState.angleErrDeg > 7.5) {
          examNextTurn.textContent = `↘ INSIDE BAY — Straighten wheels (Angle ${lParkState.angleErrDeg.toFixed(1)}° > 7.5°)`;
        } else if (backCue.state === 'touch' || backCue.state === 'past') {
          examNextTurn.textContent = `✓ 右鏡右泥檔掂尾黃線 (${lParkState.angleErrDeg.toFixed(1)}°) — 立即停車拉手掣 (P) [Key P]!`;
        } else {
          examNextTurn.textContent = `✓ ALL 4 CORNERS IN BAY (${lParkState.angleErrDeg.toFixed(1)}°) — Stop & Pull Handbrake (P) [Key P]!`;
        }
        examRoadTip.textContent = `望右鏡：螢光黃右泥檔掂到尾黃線即停拉手掣 (P) · L: ${lParkState.leftGapCm}cm · R: ${lParkState.rightGapCm}cm · Rear Kerb: ${lParkState.rearGapCm}cm.`;
      } else if (lParkState.phase === 'reversing') {
        examNextTurn.textContent = lParkState.hits > 0
          ? `✗ KERB/POLE HIT (${lParkState.hits})! Min wall: ${lParkState.minWallCm}cm — Adjust steering`
          : `↶ REVERSING INTO ${sideLabel} L-BAY · Min Wall: ${lParkState.minWallCm}cm · Angle: ${lParkState.angleErrDeg.toFixed(0)}°`;
        examRoadTip.textContent = `Watch both wing mirrors around corner poles; straighten inside the bay & stop as soon as R mudguard touches the back yellow line.`;
      } else {
        const distToStop = Math.round((busState.rz - lp.spec.readyRz) * 10) / 10;
        examNextTurn.textContent = distToStop > 0.6
          ? `▲ Drive forward ${distToStop.toFixed(1)}m past the ${sideLabel} L-Bay to the amber reference line`
          : `✋ At Reverse Cue! Stop, select R & steer FULL ${sideLabel} into the bay`;
        examRoadTip.textContent = `Keep steady lateral distance from the bay mouth, stop past the corner pole, shift to R and reverse in 1 smooth move.`;
      }
    }
  }

  function getThreePtSpecs(vehId, presetMode) {
    const table = {
      car:  { standard: 7.8,  tight: 7.3,  wide: 9.0,  startOff: 0.50, label: 'Class 1 · 4-Door Car' },
      van:  { standard: 8.0,  tight: 7.4,  wide: 9.2,  startOff: 0.55, label: 'Class 2 · HiAce Van' },
      bus:  { standard: 9.1,  tight: 8.8,  wide: 10.8, startOff: 0.55, label: 'Class 4/9 · 7m Bus' },
      dd12: { standard: 17.5, tight: 16.4, wide: 19.2, startOff: 1.35, label: 'Class 17 · 12m Double-Deck' }
    };
    const row = table[vehId] || table.bus;
    const width = row[presetMode] || row.standard;
    return { width, startOff: row.startOff, label: row.label };
  }

  function buildHksm3PtScenario(sc) {
    const zCfg = THREE_PT_ZONES[activeThreePtZone] || THREE_PT_ZONES.standard;
    const spec = getThreePtSpecs(currentVehicleId, zCfg.mode);
    const roadW = spec.width;
    const halfW = roadW / 2;
    const zMin = -22.0;
    const zMax = 24.0;
    const roadLen = zMax - zMin;
    const deadEndZ = -17.8;
    const exitGateZ = 14.5;

    const compoundMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const curbWallMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const zoneTintMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.14 });
    const exitTintMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.24 });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });

    // Compound surround
    const surround = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), compoundMat);
    surround.rotation.x = -Math.PI / 2;
    surround.position.set(0, -0.02, 0);
    roadGroup.add(surround);

    // Narrow road asphalt corridor
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(roadW, roadLen), asphaltMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0.0, (zMin + zMax) / 2);
    roadGroup.add(roadMesh);

    // Amber turning zone highlight (z in [-11.5, +10.5])
    const turnZone = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.5, 22.0), zoneTintMat);
    turnZone.rotation.x = -Math.PI / 2;
    turnZone.position.set(0, 0.015, -0.5);
    roadGroup.add(turnZone);

    // Ground stencil ("3-POINT TURN · 窄路掉頭")
    const zLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(5.2, roadW - 1.2), 3.2),
      new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture('窄路掉頭 · 3-POINT TURN', `ROAD WIDTH ${roadW.toFixed(1)}m · MAX 3 MOVES`, '#fef08a'),
        transparent: true,
        depthWrite: false
      })
    );
    zLabel.rotation.x = -Math.PI / 2;
    zLabel.position.set(0, 0.028, -1.5);
    roadGroup.add(zLabel);

    // Green Exit Finish Gate pad (z in [13.0, 20.0])
    const exitPad = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.4, 7.0), exitTintMat);
    exitPad.rotation.x = -Math.PI / 2;
    exitPad.position.set(0, 0.016, 16.5);
    roadGroup.add(exitPad);
    const exitBar = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.2, 0.40), whiteMat);
    exitBar.rotation.x = -Math.PI / 2;
    exitBar.position.set(0, 0.028, exitGateZ);
    roadGroup.add(exitBar);
    const exitLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(4.8, roadW - 1.2), 2.4),
      new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture('EXIT · 完成掉頭駛出', 'PASS GATE FACING +180°', '#86efac'),
        transparent: true,
        depthWrite: false
      })
    );
    exitLabel.rotation.x = -Math.PI / 2;
    exitLabel.rotation.z = Math.PI;
    exitLabel.position.set(0, 0.030, 17.5);
    roadGroup.add(exitLabel);

    // Authentic HKSM yellow-and-black striped kerbstones along BOTH left (-halfW) and right (+halfW) sides
    const curbH = 0.21;
    const apronMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    [-1, 1].forEach((sgn) => {
      const kx = sgn * halfW;
      addHksmYellowBlackKerb(kx + sgn * 0.14, zMin, kx + sgn * 0.14, zMax, sgn, 0, 2.8, curbH, apronMat);

      // Continuous yellow kerbside no-stopping line
      const yLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, roadLen - 1.0), yellowMat);
      yLine.rotation.x = -Math.PI / 2;
      yLine.position.set(kx - sgn * 0.18, 0.026, (zMin + zMax) / 2);
      roadGroup.add(yLine);

      // Setback Red/White HKSM Outer Boundary Poles (1.55m behind low yellow-black kerbstone so bus overhang sweeps cleanly over the kerb!)
      for (let z = -16.0; z <= 16.0; z += 4.0) {
        addHksmStripedPole(kx + sgn * 1.55, z, 1.42);
      }
    });

    // Red & White Dead-End Barrier across z = deadEndZ
    const barrierGroup = new THREE.Group();
    const plankRed = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const plankWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const segCount = Math.max(6, Math.round(roadW / 1.1));
    const segW = roadW / segCount;
    for (let i = 0; i < segCount; i++) {
      const bx = -halfW + segW * (i + 0.5);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.02, 0.28, 0.12), i % 2 === 0 ? plankRed : plankWhite);
      plank.position.set(bx, 0.85, deadEndZ);
      barrierGroup.add(plank);
    }
    [-halfW + 0.3, 0, halfW - 0.3].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.15, 8), poleMat);
      leg.position.set(px, 0.575, deadEndZ);
      barrierGroup.add(leg);
    });
    roadGroup.add(barrierGroup);

    // Dead-End HKSM Signboard
    const dePole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 3.4, 8), poleMat);
    dePole.position.set(0, 1.7, deadEndZ - 0.8);
    roadGroup.add(dePole);
    const deBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.25),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '香港駕駛學院 · 窄路掉頭 (3-POINT TURN)', font: 'bold 24px "Microsoft JhengHei", Arial, sans-serif', color: '#fef08a' },
          { text: `DEAD END · ROAD WIDTH ${roadW.toFixed(1)}m (${spec.label})`, font: 'bold 18px Arial, sans-serif', color: '#ffffff' }
        ], { w: 560, h: 155, bg: '#991b1b', border: '#fef08a', borderW: 6 }),
        side: THREE.DoubleSide
      })
    );
    deBoard.position.set(0, 3.05, deadEndZ - 0.8);
    roadGroup.add(deBoard);

    // Exit Finish Signboard on right side facing exiting driver
    const exPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.2, 8), poleMat);
    exPole.position.set(halfW + 1.1, 1.6, exitGateZ + 0.8);
    roadGroup.add(exPole);
    const exBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 1.05),
      new THREE.MeshBasicMaterial({
        map: createCanvasSignTexture([
          { text: '✓ 完成掉頭駛出 · EXIT', font: 'bold 25px "Microsoft JhengHei", Arial, sans-serif', color: '#ffffff' },
          { text: 'TURNAROUND COMPLETE GATE', font: 'bold 18px Arial, sans-serif', color: '#86efac' }
        ], { w: 460, h: 140, bg: '#065f46', border: '#6ee7b7', borderW: 6 }),
        side: THREE.DoubleSide
      })
    );
    exBoard.position.set(halfW + 1.1, 2.85, exitGateZ + 0.8);
    exBoard.rotation.y = Math.PI;
    roadGroup.add(exBoard);

    const leftCurb = [{ x: -halfW, z: zMax }, { x: -halfW, z: zMin }];
    const rightCurb = [{ x: halfW, z: zMax }, { x: halfW, z: zMin }];
    const deadEndCurb = [{ x: -halfW, z: deadEndZ }, { x: halfW, z: deadEndZ }];
    const yellowLines = [
      [{ x: -halfW + 0.18, z: zMax }, { x: -halfW + 0.18, z: zMin }],
      [{ x: halfW - 0.18, z: zMax }, { x: halfW - 0.18, z: zMin }]
    ];

    const yardGrade = applyHksmYardDrainageSlope(0.030); // Authentic HKSM Sha Tin ~3.0% (1:33) forward uphill drainage slope

    return {
      sc,
      leftCurb,
      rightCurb,
      extraCurbs: [deadEndCurb],
      yellowLines,
      doubleWhiteLines: [],
      isHksm3Pt: true,
      yardGrade,
      getElevationAndSlope: (x, z) => ({ y: -yardGrade * z, gradX: 0, gradZ: -yardGrade }),
      threePt: {
        preset: zCfg.mode,
        roadW,
        halfW,
        deadEndZ,
        exitGateZ,
        spec
      }
    };
  }

  function spawnAtThreePtZone(zoneId) {
    const zCfg = THREE_PT_ZONES[zoneId] || THREE_PT_ZONES.standard;
    activeThreePtZone = zCfg.id;

    // Rebuild if preset width changed or roadData isn't 3-Pt course yet
    if (!roadData || !roadData.isHksm3Pt || !roadData.threePt || roadData.threePt.preset !== zCfg.mode) {
      const sc = SCENARIOS[currentScenarioId];
      roadData = buildScenario(sc);
    }
    const tp = roadData.threePt;

    // Spawn on left side of narrow road facing -Z, with safe tail-swing clearance from left kerb
    busState.heading = -Math.PI / 2;
    busState.rx = -tp.halfW + BUS.halfWidth + tp.spec.startOff;
    busState.rz = 7.5 + BUS.zRearAxle;
    busState.speed = 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear('D');
    setHandbrake(false, true);

    Object.assign(threePtState, {
      phase: 'move1',
      moves: 0,
      curDir: 0,
      lastCountedDir: 0,
      dirDistM: 0,
      hits: 0,
      onHit: false,
      signaledRight: false,
      drySteerCount: 0,
      drySteerAccumDeg: 0,
      lastSteerDeg: 0,
      lastDryWarnMs: 0,
      turnedDeg: 0,
      leftClearCm: Math.round(tp.spec.startOff * 100),
      rightClearCm: Math.round((tp.roadW - BUS.width - tp.spec.startOff) * 100),
      lastResultText: ''
    });

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('threept-spawn');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
    updateThreePtHud(0.016);

    zoneSpawnBtns.forEach((btn) => {
      btn.classList.toggle('zone-active', btn.dataset.threeptZone === activeThreePtZone);
    });
  }

  function updateThreePtHud(dt) {
    if (!roadData || !roadData.isHksm3Pt || !roadData.threePt) return;
    const tp = roadData.threePt;
    const corners = getVehicleFourCorners();
    const wheels = getVehicleFourWheels();
    const c = getBusCenter();
    const absKmh = Math.abs(busState.speed * 3.6);

    // Authentic HKSM 3-Point Turn clearance:
    // - Low 21cm yellow-black kerbstones (-halfW, +halfW): checked against 4 TIRE footprints (bus bumper overhang naturally sweeps over the low kerb!)
    // - High Dead-End Barrier & 1.55m setback outer safety barriers: checked against 4 BUMPER corners
    let minLeftM = Infinity;
    let minRightM = Infinity;
    for (let i = 0; i < wheels.length; i++) {
      const p = wheels[i];
      const dl = p.x - (-tp.halfW);
      const dr = tp.halfW - p.x;
      if (dl < minLeftM) minLeftM = dl;
      if (dr < minRightM) minRightM = dr;
    }
    let minDeadEndM = Infinity;
    let minOuterBarrierM = Infinity;
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i];
      const dd = p.z - tp.deadEndZ;
      const dOuterL = p.x - (-tp.halfW - 1.55);
      const dOuterR = (tp.halfW + 1.55) - p.x;
      if (dd < minDeadEndM) minDeadEndM = dd;
      if (dOuterL < minOuterBarrierM) minOuterBarrierM = dOuterL;
      if (dOuterR < minOuterBarrierM) minOuterBarrierM = dOuterR;
    }
    threePtState.leftClearCm = Math.round(Math.max(0, minLeftM) * 100);
    threePtState.rightClearCm = Math.round(Math.max(0, minRightM) * 100);
    const minAnyM = Math.min(minLeftM, minRightM, minDeadEndM, minOuterBarrierM);

    if (minAnyM <= 0.03) {
      telemetry.curbHit = true;
      if (!threePtState.onHit) {
        threePtState.onHit = true;
        threePtState.hits += 1;
        playCurbThump();
        moza.pulseCurbHaptic();
        if (ffb) ffb.triggerCurbJolt(minLeftM <= 0.03 ? -1 : 1);
      }
    } else if (minAnyM > 0.24) {
      threePtState.onHit = false;
    }

    // Track Right Turn Signal usage during Move 1
    if (busState.signalMode === 'right') threePtState.signaledRight = true;

    // Detect Dry Steering (扭死軚) while stationary during an active maneuver
    const dSteer = Math.abs(busState.steerDeg - threePtState.lastSteerDeg);
    threePtState.lastSteerDeg = busState.steerDeg;
    if (absKmh < 0.08 && threePtState.moves >= 1 && threePtState.phase !== 'passed') {
      threePtState.drySteerAccumDeg += dSteer;
      const nowMs = performance.now();
      if (threePtState.drySteerAccumDeg > 16 && nowMs - threePtState.lastDryWarnMs > 2500) {
        threePtState.drySteerCount += 1;
        threePtState.drySteerAccumDeg = 0;
        threePtState.lastDryWarnMs = nowMs;
      }
    } else if (absKmh >= 0.25) {
      threePtState.drySteerAccumDeg = 0;
    }

    // Count genuine forward / reverse legs (moves > 0.40m)
    if (Math.abs(busState.speed) > 0.08) {
      const dir = busState.speed > 0 ? 1 : -1;
      if (dir !== threePtState.curDir) {
        threePtState.curDir = dir;
        threePtState.dirDistM = 0;
      }
      threePtState.dirDistM += Math.abs(busState.speed) * dt;
      if (threePtState.dirDistM >= 0.40 && dir !== threePtState.lastCountedDir) {
        threePtState.lastCountedDir = dir;
        threePtState.moves += 1;
      }
    }

    // Compute progress toward 180° turnaround (target exit heading = +PI/2, facing +Z)
    const exitDiff = Math.atan2(Math.sin(busState.heading - Math.PI / 2), Math.cos(busState.heading - Math.PI / 2));
    const exitErrDeg = Math.abs(exitDiff) * (180 / Math.PI);
    threePtState.turnedDeg = Math.max(0, Math.min(180, Math.round(180 - exitErrDeg)));

    // Phase & Pass evaluation
    if (threePtState.phase !== 'passed') {
      if (threePtState.turnedDeg >= 162 && c.z >= tp.exitGateZ - 1.5 && threePtState.moves >= 2) {
        threePtState.phase = 'passed';
        threePtState.passes += 1;
        const m = threePtState.moves;
        const dryNote = threePtState.drySteerCount > 0 ? ` · Dry Steer: ${threePtState.drySteerCount}` : '';
        if (threePtState.hits === 0 && m <= 3) {
          threePtState.lastResultText = `✓ CLEAN 3-POINT TURN PASS! (${m}/3 moves · 0 hits${dryNote})`;
        } else if (threePtState.hits === 0) {
          threePtState.lastResultText = `⚠ TURNED IN ${m} MOVES (Exam limit: 3 moves · 0 hits${dryNote})`;
        } else {
          threePtState.lastResultText = `✗ KERB HIT FAULT (${threePtState.hits} hits · ${m} moves${dryNote})`;
        }
      } else if (threePtState.moves <= 1 && threePtState.turnedDeg < 110) {
        threePtState.phase = 'move1';
      } else if (threePtState.moves === 2 || controls.gear === 'R') {
        threePtState.phase = 'move2';
      } else {
        threePtState.phase = 'move3';
      }
    }

    if (examNavBanner) {
      examNavBanner.classList.remove('hidden');
      examNavBanner.classList.toggle('exam-complete', threePtState.phase === 'passed' && threePtState.hits === 0 && threePtState.moves <= 3);
    }
    if (examSignalRow) examSignalRow.classList.add('hidden');
    if (examRouteTag) {
      examRouteTag.textContent = `HKSM 窄路掉頭 · 3-POINT TURN (${tp.roadW.toFixed(1)}m · +3% 排水微斜)`;
    }
    if (examProgressText) {
      examProgressText.textContent = `Move: ${threePtState.moves}/3 · Turn: ${threePtState.turnedDeg}° · Hits: ${threePtState.hits}`;
    }
    if (examNextTurn && examRoadTip) {
      if (threePtState.phase === 'passed') {
        examNextTurn.textContent = threePtState.lastResultText;
        examRoadTip.textContent = 'Click Standard / Tight Pro / Wide Warm-up on the right to start another 3-Point Turn run!';
      } else if (threePtState.phase === 'move1') {
        const sigHint = threePtState.signaledRight ? '' : '打右燈 (E) · ';
        const towelCue = getFrontTowelKerbCue(tp.halfW, 0.21);
        if (towelCue.state === 'corner2' || threePtState.rightClearCm <= 28) {
          examNextTurn.textContent = `✋ 第一手：毛巾第二角掂石壆 — 立即停車入 R 波！（前轆距石壆 ${threePtState.rightClearCm}cm）`;
        } else if (towelCue.state === 'corner1') {
          examNextTurn.textContent = `🔄 第一手：魚眼鏡毛巾第一角掂石壆 — 即刻邊慢行邊回左軚！（前轆 ${threePtState.rightClearCm}cm）`;
        } else {
          examNextTurn.textContent = `↱ 第一手：${sigHint}扭盡右軚，望魚眼鏡車內毛巾（前轆距石壆 ${threePtState.rightClearCm}cm）`;
        }
        examRoadTip.textContent = `望魚眼鏡 (F)：車頭偏左長方毛巾「第一隻角」掂右石壆就邊行邊回左軚，「第二隻角」掂石壆即停（扭死軚: ${threePtState.drySteerCount}）。`;
      } else if (threePtState.phase === 'move2') {
        const mudCue = getRightMudguardKerbCue(-tp.halfW, 0.28, 0.21);
        if (mudCue.state === 'passed' || threePtState.leftClearCm <= 32) {
          examNextTurn.textContent = `✋ 第二手：右泥檔已過石壆 — 立即停車轉 D 波！（尾轆距石壆 ${threePtState.leftClearCm}cm）`;
        } else if (mudCue.state === 'cover') {
          examNextTurn.textContent = `🔄 第二手：右泥檔遮晒石壆 — 即刻邊慢退邊回右軚！（尾轆 ${threePtState.leftClearCm}cm）`;
        } else {
          examNextTurn.textContent = `↶ 第二手退後：扭盡左軚望右鏡右泥檔（尾轆距石壆 ${threePtState.leftClearCm}cm · ${threePtState.turnedDeg}°）`;
        }
        examRoadTip.textContent = `望右鏡 (R MIRROR)：右黃邊泥檔遮晒黃黑石壆就開始回右軚，泥檔過石壆即停（車尾會自然伸出低石壆上空，尾轆唔撞壆就安全）。`;
      } else {
        examNextTurn.textContent = threePtState.turnedDeg >= 162
          ? `✓ FACING EXIT (${threePtState.turnedDeg}°) — Drive forward through the green Exit Gate!`
          : `↱ MOVE 3/3: Select D & steer RIGHT to finish turnaround (${threePtState.turnedDeg}° → 180°)`;
        examRoadTip.textContent = `L Kerb: ${threePtState.leftClearCm}cm · R Kerb: ${threePtState.rightClearCm}cm · Moves used: ${threePtState.moves}/3.`;
      }
    }
  }

  function buildHksmPartBScenario(sc) {
    const zCfg = PARTB_ZONES[activePartBZone] || PARTB_ZONES.left_standard;
    const side = zCfg.side; // -1 = Authentic Sha Tin top-down entry (Left L-Bay row, continuous right kerb), +1 = Right L-Bay mirror
    const lSpec = getLParkSpecs(currentVehicleId);
    const tpSpec = getThreePtSpecs(currentVehicleId, zCfg.mode);

    const bayW = lSpec.bayW;
    const bayD = lSpec.bayD;
    const halfBayW = bayW / 2;
    // Satellite-measured HKSM Sha Tin real-scale corridor width (9.1m for 7m Bus, 8.8m Tight Pro)
    const roadW = tpSpec.width;
    const aisleW = roadW;

    // Authentic HKSM Sha Tin full front-straight corridor (scaled up automatically for 12m Double-Decker):
    // - Entry at aisleZMax (+11.5m), red-white dead-end bar pushed far forward to tpDeadEndZ (-23.5m) -> ~22m full front straight ahead of the L-Bay!
    // - Target L-Bay sits at z in [-halfBayW, +halfBayW] with neighboring bays extending down the front straight
    // - 3-Point Turn uses almost the entire front straight of the 9.1m road right outside the L-Bay
    const isDD12 = currentVehicleId === 'dd12';
    const aisleZMax = isDD12 ? Math.max(24.0, lSpec.approachZ + 7.5) : 11.5;
    const tpDeadEndZ = isDD12 ? -(halfBayW + 34.0) : -23.5;
    const tpZMin = tpDeadEndZ - 3.6;
    const tpTurnCenterZ = isDD12 ? -(halfBayW + 16.0) : -11.5;
    const tpExitGateZ = isDD12 ? (halfBayW + 14.0) : 7.8;
    const corridorLenM = Math.round(aisleZMax - tpDeadEndZ);
    const spawnApproachZ = Math.min(lSpec.approachZ, aisleZMax - BUS.length * 0.56);
    const stage2SpawnZ = Math.max(tpDeadEndZ + BUS.length * 2.1, -(halfBayW + 2.5));

    const tpLeftX = side < 0 ? 0 : -roadW;
    const tpRightX = side < 0 ? roadW : 0;
    const tpCenterX = (tpLeftX + tpRightX) / 2;
    const bayCenterX = (side * bayD) / 2;
    const bayBackX = side * bayD;
    const oppX = -side * roadW;

    const compoundMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155, side: THREE.DoubleSide });
    const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const curbWallMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const bayTintMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.20 });
    const zoneTintMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.14 });
    const exitTintMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.24 });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });

    const addFlatLine = (x1, z1, x2, z2, w, mat, y) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.02) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      m.position.set((x1 + x2) / 2, y || 0.026, (z1 + z2) / 2);
      roadGroup.add(m);
    };

    const curbH = 0.21;
    const apronMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const addKerbSeg = (x1, z1, x2, z2, walkOutDirX, walkOutDirZ, walkDepth) => {
      addHksmYellowBlackKerb(x1, z1, x2, z2, walkOutDirX, walkOutDirZ, walkDepth, curbH, apronMat);
    };

    const addSign = (sx, sz, rotY, line1, line2, bg, border) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.3, 8), poleMat);
      p.position.set(sx, 1.65, sz);
      roadGroup.add(p);
      const b = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 1.2),
        new THREE.MeshBasicMaterial({
          map: createCanvasSignTexture([
            { text: line1, font: 'bold 24px "Microsoft JhengHei", Arial, sans-serif', color: '#fef08a' },
            { text: line2, font: 'bold 18px Arial, sans-serif', color: '#ffffff' }
          ], { w: 560, h: 155, bg: bg || '#1e3a8a', border: border || '#facc15', borderW: 6 }),
          side: THREE.DoubleSide
        })
      );
      b.position.set(sx, 3.0, sz);
      b.rotation.y = rotY;
      roadGroup.add(b);
    };

    // Static parked white HKSM training van/bus in neighboring bays (matches satellite photo-1.jpg)
    const addParkedYardVehicle = (vx, vz, facingX) => {
      const g = new THREE.Group();
      const bodyW = 2.05, bodyL = 5.4, bodyH = 2.25;
      const whiteBody = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const darkGlass = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const orangeBand = new THREE.MeshLambertMaterial({ color: 0xf97316 });
      const tireMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const lower = new THREE.Mesh(new THREE.BoxGeometry(bodyL, 1.05, bodyW), whiteBody);
      lower.position.y = 0.85;
      g.add(lower);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(bodyL - 0.15, 0.92, bodyW - 0.06), whiteBody);
      upper.position.y = 1.82;
      g.add(upper);
      const win = new THREE.Mesh(new THREE.BoxGeometry(bodyL - 0.55, 0.62, bodyW + 0.02), darkGlass);
      win.position.y = 1.78;
      g.add(win);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(bodyL + 0.02, 0.16, bodyW + 0.02), orangeBand);
      stripe.position.y = 1.18;
      g.add(stripe);
      [[-1.65, -bodyW * 0.48], [-1.65, bodyW * 0.48], [1.65, -bodyW * 0.48], [1.65, bodyW * 0.48]].forEach(([wx, wz]) => {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), tireMat);
        t.rotation.x = Math.PI / 2;
        t.position.set(wx, 0.36, wz);
        g.add(t);
      });
      g.position.set(vx, 0, vz);
      g.rotation.y = facingX < 0 ? Math.PI : 0;
      roadGroup.add(g);
    };

    // Compact HKSM Part B compound surround pad
    const surround = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), compoundMat);
    surround.rotation.x = -Math.PI / 2;
    surround.position.set(tpCenterX, -0.025, (aisleZMax + tpZMin) / 2);
    roadGroup.add(surround);

    // 1. Single Straight Unified Sha Tin Part B Road Asphalt (exact 9.1m x 25.0m for 7m Bus)
    const fullLen = aisleZMax - tpZMin;
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(roadW, fullLen), asphaltMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(tpCenterX, 0.0, (tpZMin + aisleZMax) / 2);
    roadGroup.add(roadMesh);

    // 2. Perpendicular L-Bay Asphalt & Markings (directly off the side of this same road at z = 0)
    const bayAsphalt = new THREE.Mesh(new THREE.PlaneGeometry(bayD + 0.4, bayW + 0.4), asphaltMat);
    bayAsphalt.rotation.x = -Math.PI / 2;
    bayAsphalt.position.set(bayCenterX, 0.002, 0);
    roadGroup.add(bayAsphalt);

    // Neighboring Sha Tin Left-Side Parking Bay Row along the full front straight ahead of the L-Bay (matching satellite photo-1.jpg)
    const neighborBlockZMin = tpDeadEndZ + 1.2;
    const neighborBlockZMax = aisleZMax - 0.4;
    const neighborApron = new THREE.Mesh(
      new THREE.PlaneGeometry(bayD, neighborBlockZMax - neighborBlockZMin),
      new THREE.MeshLambertMaterial({ color: 0x3b4758 })
    );
    neighborApron.rotation.x = -Math.PI / 2;
    neighborApron.position.set(bayCenterX, 0.001, (neighborBlockZMin + neighborBlockZMax) / 2);
    roadGroup.add(neighborApron);

    // Paint empty neighbor bay dividers near entry (+Z side)
    for (let bi = 0; bi < 3; bi++) {
      const bzEnd = halfBayW + 0.35 + bayW * (bi + 1);
      if (bzEnd <= aisleZMax - 0.2) {
        addFlatLine(side * 0.45, bzEnd, side * (bayD - 0.15), bzEnd, 0.10, whiteMat, 0.022);
      }
    }
    // Paint neighbor bay dividers along the full front straight (-Z side) & place 2 white parked training vehicles setback >2.3m behind kerb
    for (let bi = 0; bi < 6; bi++) {
      const bzCenter = -(halfBayW + 0.35 + bayW * (bi + 0.5));
      const bzEnd = -(halfBayW + 0.35 + bayW * (bi + 1));
      if (bzEnd >= tpDeadEndZ + 1.0) {
        addFlatLine(side * 0.45, bzEnd, side * (bayD - 0.15), bzEnd, 0.10, whiteMat, 0.022);
        if ((bi === 1 || bi === 3) && !isDD12) {
          addParkedYardVehicle(side * (bayD * 0.65), bzCenter, -side);
        }
      }
    }
    // Back boundary kerb of the full parking bay row
    addFlatLine(bayBackX, neighborBlockZMin, bayBackX, neighborBlockZMax, 0.14, whiteMat, 0.022);

    const bayTint = new THREE.Mesh(new THREE.PlaneGeometry(bayD - 0.36, bayW - 0.36), bayTintMat);
    bayTint.rotation.x = -Math.PI / 2;
    bayTint.position.set(bayCenterX, 0.016, 0);
    roadGroup.add(bayTint);

    const bayInnerBackX = side * (bayD - (lSpec.backLineOff || 0.43));
    const bayInnerN = -halfBayW + 0.14;
    const bayInnerS = halfBayW - 0.14;
    addFlatLine(0, bayInnerN, bayInnerBackX, bayInnerN, 0.14, yellowMat, 0.026);
    addFlatLine(0, bayInnerS, bayInnerBackX, bayInnerS, 0.14, yellowMat, 0.026);
    // Crisp 0.20m solid back yellow stop line (尾黃線) — unobstructed in R Mirror so mudguard touching this line marks exact stop position
    addFlatLine(bayInnerBackX, bayInnerN, bayInnerBackX, bayInnerS, 0.20, yellowMat, 0.027);
    for (let z = -halfBayW + 0.35; z < halfBayW - 0.2; z += 0.7) {
      addFlatLine(0, z, 0, Math.min(halfBayW - 0.2, z + 0.38), 0.12, whiteMat, 0.025);
    }
    addFlatLine(side * 0.4, 0, side * (bayD - (lSpec.backLineOff || 0.43) - 0.35), 0, 0.08, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 }), 0.024);

    const bayLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(3.6, bayD - 1.2), Math.min(2.1, bayW - 0.5)),
      new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture('STAGE 1 · L位泊車', `${bayW.toFixed(2)}m × ${bayD.toFixed(1)}m`, '#fef08a'),
        transparent: true,
        depthWrite: false
      })
    );
    bayLabel.rotation.x = -Math.PI / 2;
    bayLabel.rotation.z = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    bayLabel.position.set(bayCenterX, 0.032, 0);
    roadGroup.add(bayLabel);

    // Subtle amber Ready-R reference cue line across the approach road
    addFlatLine(-side * 0.15, lSpec.readyRz, -side * (roadW - 0.25), lSpec.readyRz, 0.10, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.50 }), 0.023);

    // 3. Stage 2 Amber 3-Point Turn Zone RIGHT OUTSIDE the L-Bay (same 9.1m × 25m road!)
    const turnZoneZMax = halfBayW + 1.5;
    const turnZoneZMin = tpDeadEndZ + 1.2;
    const turnZoneLen = Math.max(11.0, turnZoneZMax - turnZoneZMin);
    const turnZone = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.5, turnZoneLen), zoneTintMat);
    turnZone.rotation.x = -Math.PI / 2;
    turnZone.position.set(tpCenterX, 0.015, (turnZoneZMin + turnZoneZMax) / 2);
    roadGroup.add(turnZone);

    const zLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(5.2, roadW - 1.2), 2.8),
      new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture('STAGE 2 · 沙田實場掉頭', `3-POINT TURN (${roadW.toFixed(1)}m × ${corridorLenM}m)`, '#fef08a'),
        transparent: true,
        depthWrite: false
      })
    );
    zLabel.rotation.x = -Math.PI / 2;
    zLabel.position.set(tpCenterX, 0.028, tpTurnCenterZ);
    roadGroup.add(zLabel);

    // Glowing Green Exit-Bay Arrow (revealed when Stage 1 passes, showing immediate exit onto the same road!)
    const transitArrowsGroup = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 });
    const axExit = tpLeftX + Math.min(roadW * 0.35, BUS.halfWidth + 1.2);
    [ -halfBayW - 2.0, -halfBayW - 5.2 ].forEach((az) => {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.8), arrowMat);
      shaft.rotation.x = -Math.PI / 2;
      shaft.position.set(axExit, 0.032, az);
      transitArrowsGroup.add(shaft);
      const hL = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.85), arrowMat);
      hL.rotation.x = -Math.PI / 2;
      hL.rotation.z = -0.62;
      hL.position.set(axExit - 0.24, 0.032, az - 0.95);
      transitArrowsGroup.add(hL);
      const hR = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.85), arrowMat);
      hR.rotation.x = -Math.PI / 2;
      hR.rotation.z = 0.62;
      hR.position.set(axExit + 0.24, 0.032, az - 0.95);
      transitArrowsGroup.add(hR);
    });
    transitArrowsGroup.visible = false;
    roadGroup.add(transitArrowsGroup);

    // 4. Green Finish Gate Pad right at the South exit of the 25m corridor (z = tpExitGateZ)
    const exitPad = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.4, 3.6), exitTintMat);
    exitPad.rotation.x = -Math.PI / 2;
    exitPad.position.set(tpCenterX, 0.016, tpExitGateZ + 1.2);
    roadGroup.add(exitPad);
    const exitBar = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.2, 0.38), whiteMat);
    exitBar.rotation.x = -Math.PI / 2;
    exitBar.position.set(tpCenterX, 0.028, tpExitGateZ);
    roadGroup.add(exitBar);
    const exitLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(4.8, roadW - 1.2), 2.1),
      new THREE.MeshBasicMaterial({
        map: createGroundLabelTexture('PART B FINISH · 乙部完成線', 'EXIT FACING SOUTH AFTER 3-PT TURN', '#86efac'),
        transparent: true,
        depthWrite: false
      })
    );
    exitLabel.rotation.x = -Math.PI / 2;
    exitLabel.rotation.z = Math.PI;
    exitLabel.position.set(tpCenterX, 0.030, tpExitGateZ + 1.6);
    roadGroup.add(exitLabel);

    // 5. Continuous HKSM Yellow-and-Black Striped Kerbstones along BOTH sides of the 9.1m × 25m corridor
    addKerbSeg(0, halfBayW, 0, aisleZMax, side, 0, 0.45);
    addKerbSeg(0, tpZMin, 0, -halfBayW, side, 0, 0.45);
    addFlatLine(-side * 0.18, halfBayW, -side * 0.18, aisleZMax, 0.12, yellowMat, 0.025);
    addFlatLine(-side * 0.18, tpZMin + 0.5, -side * 0.18, -halfBayW, 0.12, yellowMat, 0.025);

    // 3 L-Bay yellow-black kerbstone edges
    addKerbSeg(0, -halfBayW, bayBackX, -halfBayW, 0, -1, 0.45);
    addKerbSeg(0, halfBayW, bayBackX, halfBayW, 0, 1, 0.45);
    addKerbSeg(bayBackX, -halfBayW - 0.4, bayBackX, halfBayW + 0.4, side, 0, 1.4);

    // Continuous opposite straight yellow-black kerbstone (the left kerb in real Sha Tin photo-1.jpg!)
    addKerbSeg(oppX, tpZMin, oppX, aisleZMax, -side, 0, 2.2);
    addFlatLine(oppX + side * 0.18, tpZMin + 0.5, oppX + side * 0.18, aisleZMax, 0.12, yellowMat, 0.025);

    // Iconic HKSM Sha Tin Overhead Diagonal Concrete Flyover Bridge (y = 6.2m, piers well outside compound — zero road obstruction!)
    const flyoverGroup = new THREE.Group();
    const concreteDeckMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const concreteRailMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const pierMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const deckLen = 46;
    const deckW = 7.4;
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(deckLen, 0.95, deckW), concreteDeckMat);
    deckMesh.position.y = 6.2;
    flyoverGroup.add(deckMesh);
    [-deckW / 2 + 0.22, deckW / 2 - 0.22].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(deckLen, 0.85, 0.35), concreteRailMat);
      rail.position.set(0, 7.05, rz);
      flyoverGroup.add(rail);
    });
    // Support piers far outside the yard (at +/-15m along diagonal span)
    [-16, 16].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 2.6), pierMat);
      pier.position.set(px, 3.1, 0);
      flyoverGroup.add(pier);
    });
    flyoverGroup.position.set(tpRightX - 1.5, 0, aisleZMax - 2.5);
    flyoverGroup.rotation.y = 0.78; // ~45° diagonal overpass across entry-right corner matching top-down entry in satellite photo-1.jpg
    roadGroup.add(flyoverGroup);

    // Red/White Striped Corner Poles (L-Bay mouth/back) & Setback 3-Point Turn Outer Marker Poles (1.55m behind low kerb for authentic bus overhang sweep)
    addHksmStripedPole(side * 0.16, -halfBayW - 0.16, 1.48);
    addHksmStripedPole(side * 0.16, halfBayW + 0.16, 1.48);
    addHksmStripedPole(bayBackX + side * 0.16, -halfBayW - 0.16, 1.48);
    addHksmStripedPole(bayBackX + side * 0.16, halfBayW + 0.16, 1.48);
    addHksmStripedPole(oppX - side * 1.55, lSpec.readyRz, 1.48);
    addHksmStripedPole(oppX - side * 1.55, 0, 1.48);

    for (let d = 1.6; d < bayD - 0.6; d += 2.2) {
      [-halfBayW - 0.24, halfBayW + 0.24].forEach((cz) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.50, 10), coneMat);
        cone.position.set(side * d, curbH + 0.25, cz);
        roadGroup.add(cone);
      });
    }

    for (let pz = -halfBayW - 3.0; pz >= tpDeadEndZ + 1.5; pz -= 4.0) {
      addHksmStripedPole(tpLeftX - 1.55, pz, 1.42);
      addHksmStripedPole(tpRightX + 1.55, pz, 1.42);
    }

    // Red & White Dead-End Barrier at the North end of the 25m corridor (z = tpDeadEndZ)
    const plankRed = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const plankWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const segCount = Math.max(6, Math.round(roadW / 1.1));
    const segW = roadW / segCount;
    for (let i = 0; i < segCount; i++) {
      const bx = tpLeftX + segW * (i + 0.5);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.02, 0.28, 0.12), i % 2 === 0 ? plankRed : plankWhite);
      plank.position.set(bx, 0.85, tpDeadEndZ);
      roadGroup.add(plank);
    }
    [tpLeftX + 0.3, tpCenterX, tpRightX - 0.3].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.15, 8), poleMat);
      leg.position.set(px, 0.575, tpDeadEndZ);
      roadGroup.add(leg);
    });

    // HKSM Stage 1, Stage 2 & Finish Signboards
    addSign(bayBackX + side * 1.4, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2,
      '乙部第一關 · L位泊車 (STAGE 1)',
      `L-PARKING (${bayW.toFixed(2)}m × ${bayD.toFixed(1)}m · PULL (P) THEN 3-PT TURN OUTSIDE)`,
      '#1e3a8a', '#facc15');
    addSign(tpCenterX, tpDeadEndZ - 0.8, 0,
      '乙部第二關 · 沙田實場掉頭 (STAGE 2)',
      `SHA TIN REAL SCALE ${roadW.toFixed(1)}m × ${corridorLenM}m · MAX 3 MOVES`,
      '#991b1b', '#fef08a');
    addSign(tpRightX + 1.2, tpExitGateZ + 0.8, Math.PI,
      '✓ 乙部綜合試終點 · FINISH',
      'PART B EXAM COMPLETE GATE',
      '#065f46', '#6ee7b7');

    // Curbs & yellow lines for telemetry, Front Fisheye Mirror & tire/overhang collision
    const oppFullCurb = [{ x: oppX, z: aisleZMax }, { x: oppX, z: tpZMin }];
    const southBayWall = [{ x: 0, z: aisleZMax }, { x: 0, z: halfBayW }];
    const northStraightWall = [{ x: 0, z: -halfBayW }, { x: 0, z: tpZMin }];
    const bayNorthCurb = [{ x: 0, z: -halfBayW }, { x: bayBackX, z: -halfBayW }];
    const baySouthCurb = [{ x: 0, z: halfBayW }, { x: bayBackX, z: halfBayW }];
    const bayBackCurb = [{ x: bayBackX, z: -halfBayW }, { x: bayBackX, z: halfBayW }];
    const deadEndCurb = [{ x: tpLeftX, z: tpDeadEndZ }, { x: tpRightX, z: tpDeadEndZ }];

    const leftCurb = side < 0 ? northStraightWall : oppFullCurb;
    const rightCurb = side < 0 ? oppFullCurb : northStraightWall;
    const extraCurbs = [southBayWall, bayNorthCurb, baySouthCurb, bayBackCurb, deadEndCurb];
    const allPartBCurbs = [oppFullCurb, southBayWall, northStraightWall, bayNorthCurb, baySouthCurb, bayBackCurb, deadEndCurb];
    const solidPartBCurbs = [bayNorthCurb, baySouthCurb, bayBackCurb, deadEndCurb];
    const lowPartBKerbs = [oppFullCurb, southBayWall, northStraightWall];

    const yellowLines = [
      [{ x: 0, z: bayInnerN }, { x: bayInnerBackX, z: bayInnerN }],
      [{ x: 0, z: bayInnerS }, { x: bayInnerBackX, z: bayInnerS }],
      [{ x: bayInnerBackX, z: bayInnerN }, { x: bayInnerBackX, z: bayInnerS }],
      [{ x: -side * 0.18, z: tpZMin + 0.5 }, { x: -side * 0.18, z: -halfBayW }],
      [{ x: -side * 0.18, z: halfBayW }, { x: -side * 0.18, z: aisleZMax }],
      [{ x: oppX + side * 0.18, z: tpZMin + 0.5 }, { x: oppX + side * 0.18, z: aisleZMax }]
    ];

    const yardGrade = applyHksmYardDrainageSlope(0.030); // Authentic HKSM Sha Tin ~3.0% (1:33) forward uphill drainage slope

    return {
      sc,
      leftCurb,
      rightCurb,
      extraCurbs,
      yellowLines,
      doubleWhiteLines: [],
      isHksmPartB: true,
      yardGrade,
      getElevationAndSlope: (x, z) => ({ y: -yardGrade * z, gradX: 0, gradZ: -yardGrade }),
      partB: {
        side,
        preset: zCfg.mode,
        bayW,
        bayD,
        halfBayW,
        aisleW,
        roadW,
        corridorLenM,
        spawnApproachZ,
        stage2SpawnZ,
        backYellowX: bayInnerBackX,
        bayMinX: Math.min(0, bayBackX),
        bayMaxX: Math.max(0, bayBackX),
        bayMinZ: -halfBayW,
        bayMaxZ: halfBayW,
        tpExitGateZ,
        tpTurnCenterZ,
        tpDeadEndZ,
        tpLeftX,
        tpRightX,
        tpCenterX,
        lSpec,
        tpSpec,
        transitArrowsGroup,
        curbs: allPartBCurbs,
        solidCurbs: solidPartBCurbs,
        lowKerbs: lowPartBKerbs
      }
    };
  }

  function spawnAtPartBZone(zoneId) {
    const zCfg = PARTB_ZONES[zoneId] || PARTB_ZONES.left_standard;
    activePartBZone = zCfg.id;

    if (!roadData || !roadData.isHksmPartB || !roadData.partB || roadData.partB.side !== zCfg.side || roadData.partB.preset !== zCfg.mode) {
      const sc = SCENARIOS[currentScenarioId];
      roadData = buildScenario(sc);
    }
    const pb = roadData.partB;

    if (zCfg.jumpStage2) {
      // Spawn right outside the L-Bay on the same 9.1m road facing North (-Z) to practice immediate 3-Point Turn
      busState.heading = -Math.PI / 2;
      busState.rx = pb.tpLeftX + BUS.halfWidth + pb.tpSpec.startOff;
      busState.rz = pb.stage2SpawnZ + BUS.zRearAxle;
    } else {
      // Spawn inside the South entrance of the 25m Sha Tin yard facing North (-Z)
      const startX = -pb.side * Math.min(pb.roadW - BUS.halfWidth - 0.55, pb.lSpec.readyLat);
      busState.heading = -Math.PI / 2;
      busState.rx = startX;
      busState.rz = pb.spawnApproachZ + BUS.zRearAxle;
    }

    busState.speed = 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear('D');
    setHandbrake(false, true);

    if (pb.transitArrowsGroup) pb.transitArrowsGroup.visible = false;

    Object.assign(partBState, {
      phase: zCfg.jumpStage2 ? 's2_move1' : 's1_approach',
      s1Moves: 0,
      s1Hits: 0,
      s1AngleDeg: 0,
      s1Done: !!zCfg.jumpStage2,
      s1StartedRev: false,
      s2Moves: 0,
      s2Hits: 0,
      s2SignaledRight: false,
      s2DrySteer: 0,
      drySteerAccumDeg: 0,
      lastSteerDeg: 0,
      lastDryWarnMs: 0,
      curDir: 0,
      lastCountedDir: 0,
      dirDistM: 0,
      onHit: false,
      totalHits: 0,
      allInBay: false,
      angleErrDeg: 90,
      leftGapCm: 999,
      rightGapCm: 999,
      rearGapCm: 999,
      minWallCm: 999,
      tpLeftClearCm: Math.round(pb.tpSpec.startOff * 100),
      tpRightClearCm: Math.round((pb.roadW - BUS.width - pb.tpSpec.startOff) * 100),
      turnedDeg: 0,
      lastResultText: ''
    });

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('partb-spawn');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
    updatePartBHud(0.016);

    zoneSpawnBtns.forEach((btn) => {
      btn.classList.toggle('zone-active', btn.dataset.partbZone === activePartBZone);
    });
  }

  function updatePartBHud(dt) {
    if (!roadData || !roadData.isHksmPartB || !roadData.partB) return;
    const pb = roadData.partB;
    const corners = getVehicleFourCorners();
    const wheels = getVehicleFourWheels();
    const c = getBusCenter();
    const absKmh = Math.abs(busState.speed * 3.6);

    // Separate solid L-Bay walls/dead-end/setback barriers (4-corner bumper check) from low 21cm yellow-black kerbstones (4-tire check)
    // so the bus bumper overhang can authentically sweep over low kerbstones during Move 2 ("右泥檔過石壆即停") while tires never mount the kerb!
    let minWallM = Infinity;
    const solidCurbs = pb.solidCurbs || pb.curbs;
    for (let i = 0; i < corners.length; i++) {
      for (let j = 0; j < solidCurbs.length; j++) {
        const d = distToPoly(corners[i], solidCurbs[j], 16);
        if (d < minWallM) minWallM = d;
      }
      // Setback outer safety barrier (1.55m behind the low yellow-black kerbs), excluding the open L-Bay mouth
      if (partBState.s1Done && partBState.phase !== 's2_transit') {
        const outsideBayMouth = corners[i].z < pb.bayMinZ || corners[i].z > pb.bayMaxZ;
        if (pb.side > 0 || outsideBayMouth) {
          const dOuterL = corners[i].x - (pb.tpLeftX - 1.55);
          if (dOuterL < minWallM) minWallM = dOuterL;
        }
        if (pb.side < 0 || outsideBayMouth) {
          const dOuterR = (pb.tpRightX + 1.55) - corners[i].x;
          if (dOuterR < minWallM) minWallM = dOuterR;
        }
      }
    }
    const lowKerbs = pb.lowKerbs || [];
    for (let i = 0; i < wheels.length; i++) {
      for (let j = 0; j < lowKerbs.length; j++) {
        const d = distToPoly(wheels[i], lowKerbs[j], 16);
        if (d < minWallM) minWallM = d;
      }
    }
    partBState.minWallCm = Math.round(Math.max(0, minWallM) * 100);
    if (minWallM <= 0.035) {
      telemetry.curbHit = true;
      if (!partBState.onHit) {
        partBState.onHit = true;
        partBState.totalHits += 1;
        if (!partBState.s1Done) partBState.s1Hits += 1;
        else partBState.s2Hits += 1;
        playCurbThump();
        moza.pulseCurbHaptic();
        if (ffb) ffb.triggerCurbJolt(pb.side);
      }
    } else if (minWallM > 0.24) {
      partBState.onHit = false;
    }

    // Track 3-Point Turn TIRE-to-kerb lateral clearances & turnaround heading
    let minTpLeftM = Infinity;
    let minTpRightM = Infinity;
    for (let i = 0; i < wheels.length; i++) {
      const p = wheels[i];
      const dl = p.x - pb.tpLeftX;
      const dr = pb.tpRightX - p.x;
      if (dl < minTpLeftM) minTpLeftM = dl;
      if (dr < minTpRightM) minTpRightM = dr;
    }
    partBState.tpLeftClearCm = Math.round(Math.max(0, minTpLeftM) * 100);
    partBState.tpRightClearCm = Math.round(Math.max(0, minTpRightM) * 100);
    const exitDiff = Math.atan2(Math.sin(busState.heading - Math.PI / 2), Math.cos(busState.heading - Math.PI / 2));
    partBState.turnedDeg = Math.max(0, Math.min(180, Math.round(180 - Math.abs(exitDiff) * (180 / Math.PI))));

    // ===== STAGE 1: L-PARKING =====
    if (!partBState.s1Done) {
      if (busState.speed < -0.08) partBState.s1StartedRev = true;
      if (partBState.s1StartedRev && Math.abs(busState.speed) > 0.08) {
        const dir = busState.speed > 0 ? 1 : -1;
        if (dir !== partBState.curDir) {
          partBState.curDir = dir;
          partBState.dirDistM = 0;
        }
        partBState.dirDistM += Math.abs(busState.speed) * dt;
        if (partBState.dirDistM >= 0.40 && dir !== partBState.lastCountedDir) {
          partBState.lastCountedDir = dir;
          partBState.s1Moves += 1;
        }
      }

      const allInBay = corners.every((p) => (
        p.x >= pb.bayMinX + 0.02 && p.x <= pb.bayMaxX - 0.02 &&
        p.z >= pb.bayMinZ + 0.02 && p.z <= pb.bayMaxZ - 0.02
      ));
      partBState.allInBay = allInBay;

      const targetHeading = pb.side < 0 ? 0 : Math.PI;
      const hDiff = Math.atan2(Math.sin(busState.heading - targetHeading), Math.cos(busState.heading - targetHeading));
      partBState.angleErrDeg = Math.abs(hDiff) * (180 / Math.PI);

      let minZ = Infinity, maxZ = -Infinity, backDist = Infinity;
      for (let i = 0; i < corners.length; i++) {
        if (corners[i].z < minZ) minZ = corners[i].z;
        if (corners[i].z > maxZ) maxZ = corners[i].z;
        const bd = pb.side < 0 ? (corners[i].x - pb.bayMinX) : (pb.bayMaxX - corners[i].x);
        if (bd < backDist) backDist = bd;
      }
      const northGapM = Math.max(0, minZ - pb.bayMinZ);
      const southGapM = Math.max(0, pb.bayMaxZ - maxZ);
      partBState.leftGapCm = Math.round((pb.side < 0 ? northGapM : southGapM) * 100);
      partBState.rightGapCm = Math.round((pb.side < 0 ? southGapM : northGapM) * 100);
      partBState.rearGapCm = Math.round(Math.max(0, backDist) * 100);

      if (allInBay) {
        partBState.phase = 's1_in_bay';
        if (absKmh < 0.18 && busState.handbrakeOn && partBState.angleErrDeg <= 7.5) {
          partBState.s1Done = true;
          partBState.s1AngleDeg = partBState.angleErrDeg;
          partBState.phase = 's2_transit';
          partBState.curDir = 0;
          partBState.lastCountedDir = 0;
          partBState.dirDistM = 0;
          if (pb.transitArrowsGroup) pb.transitArrowsGroup.visible = true;
        }
      } else if (partBState.s1StartedRev || controls.gear === 'R') {
        partBState.phase = 's1_reversing';
      } else {
        partBState.phase = 's1_approach';
      }
    } else if (partBState.phase === 's2_transit') {
      // Activate Stage 2 (3-Point Turn) IMMEDIATELY once all 4 corners have exited the L-Bay onto the same road!
      const allOutOfBay = corners.every((p) => (pb.side < 0 ? p.x >= 0.10 : p.x <= -0.10));
      const northDiff = Math.atan2(Math.sin(busState.heading - (-Math.PI / 2)), Math.cos(busState.heading - (-Math.PI / 2)));
      const northErrDeg = Math.abs(northDiff) * (180 / Math.PI);
      if (allOutOfBay && (controls.gear === 'R' || busState.speed < -0.08)) {
        // Candidate exited straight across to the opposite kerb and shifted to R -> start directly on Move 2/3!
        partBState.phase = 's2_move2';
        partBState.s2Moves = 1;
        partBState.curDir = 1;
        partBState.lastCountedDir = 1;
        partBState.dirDistM = 0;
        partBState.lastSteerDeg = busState.steerDeg;
        partBState.drySteerAccumDeg = 0;
        if (pb.transitArrowsGroup) pb.transitArrowsGroup.visible = false;
      } else if (allOutOfBay && northErrDeg <= 38) {
        // Candidate exited bay & straightened along the road right outside the bay -> start Move 1/3 immediately!
        partBState.phase = 's2_move1';
        partBState.s2Moves = 0;
        partBState.curDir = 0;
        partBState.lastCountedDir = 0;
        partBState.dirDistM = 0;
        partBState.lastSteerDeg = busState.steerDeg;
        partBState.drySteerAccumDeg = 0;
        if (pb.transitArrowsGroup) pb.transitArrowsGroup.visible = false;
      }
    } else if (partBState.phase !== 'passed') {
      // ===== STAGE 2: 3-POINT TURN =====
      if (busState.signalMode === 'right') partBState.s2SignaledRight = true;

      const dSteer = Math.abs(busState.steerDeg - partBState.lastSteerDeg);
      partBState.lastSteerDeg = busState.steerDeg;
      if (absKmh < 0.08 && partBState.s2Moves >= 1) {
        partBState.drySteerAccumDeg += dSteer;
        const nowMs = performance.now();
        if (partBState.drySteerAccumDeg > 16 && nowMs - partBState.lastDryWarnMs > 2500) {
          partBState.s2DrySteer += 1;
          partBState.drySteerAccumDeg = 0;
          partBState.lastDryWarnMs = nowMs;
        }
      } else if (absKmh >= 0.25) {
        partBState.drySteerAccumDeg = 0;
      }

      if (Math.abs(busState.speed) > 0.08) {
        const dir = busState.speed > 0 ? 1 : -1;
        if (dir !== partBState.curDir) {
          partBState.curDir = dir;
          partBState.dirDistM = 0;
        }
        partBState.dirDistM += Math.abs(busState.speed) * dt;
        if (partBState.dirDistM >= 0.40 && dir !== partBState.lastCountedDir) {
          partBState.lastCountedDir = dir;
          partBState.s2Moves += 1;
        }
      }

      if (partBState.turnedDeg >= 162 && c.z >= pb.tpExitGateZ - 1.5 && partBState.s2Moves >= 2) {
        partBState.phase = 'passed';
        partBState.passes += 1;
        const m1 = Math.max(1, partBState.s1Moves);
        const m2 = partBState.s2Moves;
        const dryNote = partBState.s2DrySteer > 0 ? ` · Dry Steer: ${partBState.s2DrySteer}` : '';
        if (partBState.totalHits === 0 && m2 <= 3) {
          partBState.lastResultText = `✓ PART B EXAM PASS (乙部合格)! L-Park: ${m1}m · 3-Pt: ${m2}/3 · 0 hits${dryNote}`;
        } else if (partBState.totalHits === 0) {
          partBState.lastResultText = `⚠ FINISHED (${m2} 3-Pt moves > 3 limit) · L-Park: ${m1}m · 0 hits${dryNote}`;
        } else {
          partBState.lastResultText = `✗ PART B KERB FAULT (${partBState.totalHits} hits · L:${partBState.s1Hits} / 3Pt:${partBState.s2Hits} · ${m2} moves${dryNote})`;
        }
      } else if (partBState.s2Moves <= 1 && partBState.turnedDeg < 110) {
        partBState.phase = 's2_move1';
      } else if (partBState.s2Moves === 2 || controls.gear === 'R') {
        partBState.phase = 's2_move2';
      } else {
        partBState.phase = 's2_move3';
      }
    }

    // ===== HUD RENDER =====
    const isCleanPass = partBState.phase === 'passed' && partBState.totalHits === 0 && partBState.s2Moves <= 3;
    if (examNavBanner) {
      examNavBanner.classList.remove('hidden');
      examNavBanner.classList.toggle('exam-complete', isCleanPass || partBState.phase === 's2_transit');
    }
    if (examSignalRow) examSignalRow.classList.add('hidden');
    if (examRouteTag) {
      const stageTag = !partBState.s1Done
        ? 'STAGE 1/2 · L位泊車'
        : (partBState.phase === 's2_transit'
          ? 'STAGE 1 ✓ → DRIVE TO STAGE 2'
          : (partBState.phase === 'passed' ? 'PART B COMPLETE' : 'STAGE 2/2 · 窄路掉頭'));
      examRouteTag.textContent = `HKSM 沙田實場乙部 · ${stageTag} (${pb.roadW.toFixed(1)}m×${pb.corridorLenM}m · +3% 排水微斜)`;
    }
    if (examProgressText) {
      if (!partBState.s1Done) {
        examProgressText.textContent = `S1 Moves: ${partBState.s1Moves} · Hits: ${partBState.totalHits} · Passes: ${partBState.passes}`;
      } else {
        examProgressText.textContent = `S1 ✓ · 3-Pt Move: ${partBState.s2Moves}/3 · Turn: ${partBState.turnedDeg}° · Hits: ${partBState.totalHits}`;
      }
    }
    if (examNextTurn && examRoadTip) {
      const sideLabel = pb.side < 0 ? 'LEFT' : 'RIGHT';
      if (partBState.phase === 'passed') {
        examNextTurn.textContent = partBState.lastResultText;
        examRoadTip.textContent = 'Click any Part B Exam preset on the right (or press R) to start a fresh L-Parking → 3-Point Turn exam!';
      } else if (partBState.phase === 's1_approach') {
        const distToStop = Math.round((busState.rz - pb.lSpec.readyRz) * 10) / 10;
        examNextTurn.textContent = distToStop > 0.6
          ? `STAGE 1 (L-Park): Drive forward ${distToStop.toFixed(1)}m past ${sideLabel} L-Bay to amber line`
          : `STAGE 1 (L-Park): ✋ Stop, select R & steer FULL ${sideLabel} into the bay`;
        examRoadTip.textContent = `Reverse cleanly into the ${sideLabel} L-Bay & pull Handbrake (P) — then exit & do the 3-Point Turn right here on the same road.`;
      } else if (partBState.phase === 's1_reversing') {
        examNextTurn.textContent = partBState.s1Hits > 0
          ? `STAGE 1: ✗ KERB/POLE HIT (${partBState.s1Hits})! Min wall: ${partBState.minWallCm}cm`
          : `STAGE 1: ↶ Reversing into ${sideLabel} L-Bay · Min Wall: ${partBState.minWallCm}cm · Angle: ${partBState.angleErrDeg.toFixed(0)}°`;
        examRoadTip.textContent = `望左右鏡入位拉直，望右鏡見螢光黃右泥檔掂到尾黃線即停拉手掣 (P)。`;
      } else if (partBState.phase === 's1_in_bay') {
        const backCue = getRightMudguardBackLineCue(pb.backYellowX, pb.side);
        if (partBState.angleErrDeg > 7.5) {
          examNextTurn.textContent = `STAGE 1: ↘ INSIDE BAY — Straighten wheels (Angle ${partBState.angleErrDeg.toFixed(1)}° > 7.5°)`;
        } else if (backCue.state === 'touch' || backCue.state === 'past') {
          examNextTurn.textContent = `STAGE 1: ✓ 右鏡右泥檔掂尾黃線 (${partBState.angleErrDeg.toFixed(1)}°) — 立即停車拉手掣 (P) 解鎖掉頭!`;
        } else {
          examNextTurn.textContent = `STAGE 1: ✓ IN BAY (${partBState.angleErrDeg.toFixed(1)}°) — Stop & Pull Handbrake (P) [Key P] to unlock Stage 2!`;
        }
        examRoadTip.textContent = `望右鏡：螢光黃右泥檔掂尾黃線即停 (P) · L: ${partBState.leftGapCm}cm · R: ${partBState.rightGapCm}cm · Rear Kerb: ${partBState.rearGapCm}cm.`;
      } else if (partBState.phase === 's2_transit') {
        const exitDir = pb.side < 0 ? 'LEFT' : 'RIGHT';
        examNextTurn.textContent = busState.handbrakeOn
          ? `✓ STAGE 1 L-PARK DONE! Release (P), select D & exit ${exitDir} for immediate 3-Point Turn`
          : `▲ STAGE 1 ✓ — Clear the bay mouth & straighten on this road to begin 3-Point Turn right here!`;
        examRoadTip.textContent = `Clear the bay corner pole cleanly, then start your 3-Point Turn immediately on the same road (or pull straight across & shift to R).`;
      } else if (partBState.phase === 's2_move1') {
        const sigHint = partBState.s2SignaledRight ? '' : '打右燈 (E) · ';
        const towelCue = getFrontTowelKerbCue(pb.tpRightX, 0.21);
        if (towelCue.state === 'corner2' || partBState.tpRightClearCm <= 28) {
          examNextTurn.textContent = `STAGE 2 · ✋ 毛巾第二角掂石壆 — 立即停車入 R 波！（前轆距石壆 ${partBState.tpRightClearCm}cm）`;
        } else if (towelCue.state === 'corner1') {
          examNextTurn.textContent = `STAGE 2 · 🔄 魚眼鏡毛巾第一角掂石壆 — 即刻邊慢行邊回左軚！（前轆 ${partBState.tpRightClearCm}cm）`;
        } else {
          examNextTurn.textContent = `STAGE 2 · ↱ 第一手：${sigHint}扭盡右軚，望魚眼鏡車內毛巾（前轆距石壆 ${partBState.tpRightClearCm}cm）`;
        }
        examRoadTip.textContent = `望魚眼鏡 (F)：車頭偏左長方毛巾「第一隻角」掂右石壆就邊行邊回左軚，「第二隻角」掂石壆即停（扭死軚: ${partBState.s2DrySteer}）。`;
      } else if (partBState.phase === 's2_move2') {
        const mudCue = getRightMudguardKerbCue(pb.tpLeftX, 0.28, 0.21);
        if (mudCue.state === 'passed' || partBState.tpLeftClearCm <= 32) {
          examNextTurn.textContent = `STAGE 2 · ✋ 右泥檔已過石壆 — 立即停車轉 D 波！（尾轆距石壆 ${partBState.tpLeftClearCm}cm）`;
        } else if (mudCue.state === 'cover') {
          examNextTurn.textContent = `STAGE 2 · 🔄 右泥檔遮晒石壆 — 即刻邊慢退邊回右軚！（尾轆 ${partBState.tpLeftClearCm}cm）`;
        } else {
          examNextTurn.textContent = `STAGE 2 · ↶ 第二手退後：扭盡左軚望右鏡右泥檔（尾轆距石壆 ${partBState.tpLeftClearCm}cm · ${partBState.turnedDeg}°）`;
        }
        examRoadTip.textContent = `望右鏡 (R MIRROR)：右黃邊泥檔遮晒黃黑石壆就開始回右軚，泥檔過石壆即停（車尾會自然伸出低石壆上空，尾轆唔撞壆就安全）。`;
      } else {
        examNextTurn.textContent = partBState.turnedDeg >= 162
          ? `STAGE 2 · ✓ FACING EXIT (${partBState.turnedDeg}°) — Drive South through green Finish Gate!`
          : `STAGE 2 · ↱ MOVE 3/3: Select D & steer RIGHT to finish turnaround (${partBState.turnedDeg}° → 180°)`;
        examRoadTip.textContent = `L Kerb: ${partBState.tpLeftClearCm}cm · R Kerb: ${partBState.tpRightClearCm}cm · 3-Pt Moves: ${partBState.s2Moves}/3.`;
      }
    }
  }

  function buildScenario(sc) {
    try {
      while (roadGroup.children.length > 0) roadGroup.remove(roadGroup.children[0]);
      roadGroup.rotation.set(0, 0, 0);
      if (groundMesh) groundMesh.visible = true;
      clearTraffic();
      activeExamTrafficSpawner = null;

      if (sc && sc.isGiveWay) {
        return buildGiveWayScenario(sc);
      }
      if (sc && sc.isLargeSCurve) {
        return buildLargeSCurveScenario(sc);
      }
      if (sc && sc.isHksmShatin) {
        return buildHksmShatinScenario(sc);
      }
      if (sc && sc.isBusExamRoute) {
        return buildBusExamRouteScenario(sc);
      }
      if (sc && sc.isHillStart) {
        return buildHillStartScenario(sc);
      }
      if (sc && sc.isHksmLPark) {
        return buildHksmLParkScenario(sc);
      }
      if (sc && sc.isHksm3Pt) {
        return buildHksm3PtScenario(sc);
      }
      if (sc && sc.isHksmPartB) {
        return buildHksmPartBScenario(sc);
      }

      const apprLeftX = -LANE_W;
      const apprRightX = LANE_W;
      const stopZ = 2.0;
      const apprStartZ = 48.0;
      const exitHeading = -Math.PI / 2 + (sc.turnDeg * Math.PI) / 180;
      const dir = { x: Math.cos(exitHeading), z: Math.sin(exitHeading) };
      const nrm = { x: -dir.z, z: dir.x };
      const exitWidth = sc.exitLanes * LANE_W;
      const origin = { x: 0, z: -1.5 };
      const sLeftCurb = -exitWidth;
      const sRightCurb = LANE_W;
      const exitLen = 30;

      const exitPt = (d, s) => ({
        x: origin.x + dir.x * d + nrm.x * s,
        z: origin.z + dir.z * d + nrm.z * s
      });

      const intersectV = (vx, p, v) => {
        if (Math.abs(v.x) < 1e-5) return { x: vx, z: p.z };
        const t = (vx - p.x) / v.x;
        return { x: vx, z: p.z + v.z * t };
      };

      const leftCorner = intersectV(apprLeftX, exitPt(0, sLeftCurb), dir);
      const rightCorner = intersectV(apprRightX, exitPt(0, sRightCurb), dir);

      const buildCurbArc = (pStart, corner, pEnd, radius) => {
        const v1 = { x: pStart.x - corner.x, z: pStart.z - corner.z };
        const v2 = { x: pEnd.x - corner.x, z: pEnd.z - corner.z };
        const l1 = Math.hypot(v1.x, v1.z) || 1;
        const l2 = Math.hypot(v2.x, v2.z) || 1;
        const u1 = { x: v1.x / l1, z: v1.z / l1 };
        const u2 = { x: v2.x / l2, z: v2.z / l2 };
        const dot = Math.max(-0.99, Math.min(0.99, u1.x * u2.x + u1.z * u2.z));
        const tanLen = Math.min(radius / Math.max(Math.tan(Math.acos(dot) / 2), 0.25), l1 * 0.45, l2 * 0.45);
        const t1 = { x: corner.x + u1.x * tanLen, z: corner.z + u1.z * tanLen };
        const t2 = { x: corner.x + u2.x * tanLen, z: corner.z + u2.z * tanLen };
        const pts = [pStart];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          const mt = 1 - t;
          pts.push({
            x: mt * mt * t1.x + 2 * mt * t * corner.x + t * t * t2.x,
            z: mt * mt * t1.z + 2 * mt * t * corner.z + t * t * t2.z
          });
        }
        pts.push(pEnd);
        return pts;
      };

      const leftCurb = buildCurbArc({ x: apprLeftX, z: apprStartZ }, leftCorner, exitPt(exitLen, sLeftCurb), sc.curbRadius);
      const rightCurb = buildCurbArc({ x: apprRightX, z: apprStartZ }, rightCorner, exitPt(exitLen, sRightCurb), sc.curbRadius);

      const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      const markerMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.65 });
      const curbTopMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
      const curbWallA = new THREE.MeshLambertMaterial({ color: 0x64748b });
      const curbWallB = new THREE.MeshLambertMaterial({ color: 0x475569 });

      const topZ = Math.min(leftCorner.z, rightCorner.z) - 10;
      const apprLen = apprStartZ - topZ + 12;
      const apprRoad = new THREE.Mesh(new THREE.PlaneGeometry(apprRightX - apprLeftX, apprLen), asphaltMat);
      apprRoad.rotation.x = -Math.PI / 2;
      apprRoad.position.set(0, 0.0, topZ + apprLen / 2 - 4);
      roadGroup.add(apprRoad);

      const exitRoad = new THREE.Mesh(new THREE.PlaneGeometry(exitLen + 18, sRightCurb - sLeftCurb), asphaltMat);
      exitRoad.rotation.x = -Math.PI / 2;
      exitRoad.rotation.z = -exitHeading;
      const exitMid = exitPt((exitLen - 8) / 2, (sLeftCurb + sRightCurb) / 2);
      exitRoad.position.set(exitMid.x, 0.005, exitMid.z);
      roadGroup.add(exitRoad);

      if (sc.isSCurve) {
        const sAnchor = exitPt(14, 0);
        const sExt = new THREE.Mesh(new THREE.PlaneGeometry(24, LANE_W * 2), asphaltMat);
        sExt.rotation.x = -Math.PI / 2;
        sExt.rotation.z = -(exitHeading + 0.65);
        sExt.position.set(sAnchor.x + 8, 0.006, sAnchor.z - 8);
        roadGroup.add(sExt);
      }

      const laneSMin = sLeftCurb + sc.targetLaneIdx * LANE_W;
      const laneMid = exitPt(15, laneSMin + LANE_W / 2);
      const targetPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(14, LANE_W - 0.15),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.28 })
      );
      targetPatch.rotation.x = -Math.PI / 2;
      targetPatch.rotation.z = -exitHeading;
      targetPatch.position.set(laneMid.x, 0.015, laneMid.z);
      roadGroup.add(targetPatch);

      for (let z = apprStartZ - 1; z > stopZ + 6.5; z -= 3.2) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.5), whiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(0, 0.025, z);
        roadGroup.add(dash);
      }
      [-0.14, 0.14].forEach((ox) => {
        const dbl = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 6.5), whiteMat);
        dbl.rotation.x = -Math.PI / 2;
        dbl.position.set(ox, 0.025, stopZ + 3.25);
        roadGroup.add(dbl);
      });
      const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(LANE_W, 0.35), whiteMat);
      stopLine.rotation.x = -Math.PI / 2;
      stopLine.position.set(-LANE_W / 2, 0.025, stopZ);
      roadGroup.add(stopLine);

      [12, 17, 22].forEach((mz) => {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), markerMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(apprLeftX + 0.4, 0.026, mz);
        roadGroup.add(bar);
      });

      [10, 20, 30].forEach((az) => {
        const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.9), markerMat);
        shaft.rotation.x = -Math.PI / 2;
        shaft.position.set(-LANE_W / 2, 0.026, az);
        roadGroup.add(shaft);
        const hL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), markerMat);
        hL.rotation.x = -Math.PI / 2;
        hL.rotation.z = -0.58;
        hL.position.set(-LANE_W / 2 - 0.18, 0.026, az - 0.88);
        roadGroup.add(hL);
        const hR = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), markerMat);
        hR.rotation.x = -Math.PI / 2;
        hR.rotation.z = 0.58;
        hR.position.set(-LANE_W / 2 + 0.18, 0.026, az - 0.88);
        roadGroup.add(hR);
      });

      for (let d = 3; d < exitLen; d += 3.2) {
        for (let i = 1; i < sc.exitLanes; i++) {
          const p = exitPt(d, sLeftCurb + i * LANE_W);
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.14), whiteMat);
          dash.rotation.x = -Math.PI / 2;
          dash.rotation.z = -exitHeading;
          dash.position.set(p.x, 0.025, p.z);
          roadGroup.add(dash);
        }
      }

      const curbH = 0.24;
      addCleanCurbAndSidewalk(leftCurb, 1, curbH);
      addCleanCurbAndSidewalk(rightCurb, -1, curbH);

      // Anchor corner bollard & lamp strictly behind the ACTUAL rounded kerb arc apex
      // (using the sharp corner intersection put the yellow bollard inside wide-radius left turns!)
      const targetCurb = sc.turnDir === -1 ? leftCurb : rightCurb;
      const arcMid = targetCurb[Math.floor(targetCurb.length / 2)];
      const outApprX = sc.turnDir === -1 ? -1 : 1;
      const outExitX = sc.turnDir === -1 ? -nrm.x : nrm.x;
      const outExitZ = sc.turnDir === -1 ? -nrm.z : nrm.z;
      const bLen = Math.hypot(outApprX + outExitX, outExitZ) || 1;
      const bisX = (outApprX + outExitX) / bLen;
      const bisZ = outExitZ / bLen;

      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.18, 0.9, 10),
        new THREE.MeshLambertMaterial({ color: 0xfbbf24 })
      );
      bollard.position.set(arcMid.x + bisX * 1.15, 0.45, arcMid.z + bisZ * 1.15);
      roadGroup.add(bollard);

      const lampMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
      [
        { x: apprLeftX - 1.2, z: 14 }, { x: apprRightX + 1.2, z: 14 },
        { x: apprLeftX - 1.2, z: 28 }, { x: apprRightX + 1.2, z: 28 },
        { x: apprLeftX - 1.2, z: 42 }, { x: apprRightX + 1.2, z: 42 },
        { x: arcMid.x + bisX * 2.1, z: arcMid.z + bisZ * 2.1 }
      ].forEach((lp) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), lampMat);
        pole.position.set(lp.x, 2.6, lp.z);
        roadGroup.add(pole);
      });

      const stdDoubleWhite = [[{ x: 0, z: stopZ }, { x: 0, z: stopZ + 6.5 }]];
      return { sc, leftCurb, rightCurb, yellowLines: [], doubleWhiteLines: stdDoubleWhite };
    } catch (err) {
      showError('buildScenario', err);
      return null;
    }
  }

  // =========================================================================
  // 8. CAMERA MODES, SYNC & RESET
  // =========================================================================
  function updateCamera() {
    if (!mainCam) return;
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);

    if (cameraMode === 'driver') {
      const eyeCfg = BUS.driverEye || { x: 0.58, y: 1.88, z: -1.95 };
      const eye = localToWorld(eyeCfg.x, eyeCfg.z);
      const eyeElev = getRoadElevationAndSlope(eye.x, eye.z);
      const lookHeading = busState.heading + headYawRad;
      const lx = eye.x + Math.cos(lookHeading) * 16.0;
      const lz = eye.z + Math.sin(lookHeading) * 16.0;
      const lookSlope = Math.cos(lookHeading) * eyeElev.gradX + Math.sin(lookHeading) * eyeElev.gradZ;
      const lookRoadPitch = Math.atan(lookSlope);
      const pitchLookOffset = Math.sin(lookRoadPitch + (busState.pitchRad || 0) * 0.45) * 16.0;
      mainCam.position.set(eye.x, eyeElev.y + eyeCfg.y, eye.z);
      mainCam.up.set(0, 1, 0);
      mainCam.lookAt(lx, Math.max(eyeElev.y + 0.75, eyeElev.y + eyeCfg.y - 0.28 + pitchLookOffset), lz);
    } else if (cameraMode === 'top') {
      const c = getBusCenter();
      const cElev = getRoadElevationAndSlope(c.x, c.z);
      const topH = BUS.topHeight || 30;
      mainCam.position.set(c.x + fX * 4, cElev.y + topH, c.z + fZ * 4);
      mainCam.up.set(0, 0, -1);
      mainCam.lookAt(c.x + fX * 4, cElev.y, c.z + fZ * 4);
    } else {
      const c = getBusCenter();
      const chase = BUS.chase || { dist: 11.5, height: 6.2, lookAhead: 5.0 };
      const panHeading = busState.heading + headYawRad * 0.52;
      const camX = c.x - fX * chase.dist;
      const camZ = c.z - fZ * chase.dist;
      const lookX = c.x + Math.cos(panHeading) * chase.lookAhead;
      const lookZ = c.z + Math.sin(panHeading) * chase.lookAhead;
      const camRoadY = getRoadElevationAndSlope(camX, camZ).y;
      const lookRoadY = getRoadElevationAndSlope(lookX, lookZ).y;
      mainCam.position.set(camX, camRoadY + chase.height, camZ);
      mainCam.up.set(0, 1, 0);
      mainCam.lookAt(lookX, lookRoadY + Math.min(2.0, BUS.height * 0.45), lookZ);
    }
  }

  function setCameraMode(mode) {
    if (!['chase', 'driver', 'top'].includes(mode)) return;
    cameraMode = mode;
    if (cabShellGroup) cabShellGroup.visible = (cameraMode !== 'driver');
    if (driverDashGroup) driverDashGroup.visible = (cameraMode === 'driver');
    if (mainCam) {
      mainCam.near = cameraMode === 'driver' ? 0.25 : 0.4;
      mainCam.far = 980;
      mainCam.updateProjectionMatrix();
    }
    camModeBtns.forEach((btn) => {
      btn.classList.toggle('cam-btn-active', btn.dataset.cam === cameraMode);
    });
    updateCamera();
  }

  function syncBusVisuals() {
    if (!busGroup) return;
    const c = getBusCenter();
    const elev = getRoadElevationAndSlope(c.x, c.z);
    const fX = Math.cos(busState.heading);
    const fZ = Math.sin(busState.heading);
    const rX = -fZ;
    const rZ = fX;
    const slopeAlong = fX * elev.gradX + fZ * elev.gradZ;
    const slopeLat = rX * elev.gradX + rZ * elev.gradZ;

    busGroup.rotation.order = 'YXZ';
    busGroup.position.set(c.x, elev.y, c.z);
    busGroup.rotation.y = -(busState.heading + Math.PI / 2);
    busGroup.rotation.x = Math.atan(slopeAlong);
    busGroup.rotation.z = Math.atan(slopeLat);

    // Subtle realistic suspension pitch (nose dive on brake / squat on launch) on body shell only — keeps mirrors rock-solid
    const pitch = busState.pitchRad || 0;
    if (cabShellGroup) cabShellGroup.rotation.x = pitch;
    if (driverDashGroup) driverDashGroup.rotation.x = pitch * 0.55;

    const wa = (busState.steerDeg * Math.PI) / 180;
    frontWheelPivots.forEach((p) => { p.rotation.y = -wa; });
    wheelMeshes.forEach((w) => { w.rotation.x = -busState.wheelSpin; });
    if (refsGroup) refsGroup.visible = !!(toggleRefs && toggleRefs.checked);
  }

  function resetScenario() {
    const sc = SCENARIOS[currentScenarioId];
    roadData = buildScenario(sc);
    if (tipText) tipText.textContent = sc.tip;

    const isShatin = !!(sc && sc.isHksmShatin);
    const isExam = !!(sc && sc.isBusExamRoute);
    const isHillStart = !!(sc && sc.isHillStart);
    const isLPark = !!(sc && sc.isHksmLPark);
    const is3Pt = !!(sc && sc.isHksm3Pt);
    const isPartB = !!(sc && sc.isHksmPartB);
    const showMapPanel = isShatin || isExam;
    const showZonesPanel = isShatin || isExam || isHillStart || isLPark || is3Pt || isPartB;
    if (compoundMinimapWrap) compoundMinimapWrap.classList.toggle('hidden', !showMapPanel);
    if (compoundZonesPanel) compoundZonesPanel.classList.toggle('hidden', !showZonesPanel);
    if (examNavBanner) examNavBanner.classList.toggle('hidden', !(isExam || isHillStart || isLPark || is3Pt || isPartB));
    if (showZonesPanel) populateQuickJumpPanel(sc);
    if (scene && scene.fog) {
      scene.fog.near = isExam ? 260 : (isPartB ? 140 : (isShatin ? 125 : ((isHillStart || isLPark || is3Pt) ? 110 : 75)));
      scene.fog.far = isExam ? 780 : (isPartB ? 320 : (isShatin ? 340 : ((isHillStart || isLPark || is3Pt) ? 260 : 190)));
    }

    if (isShatin) {
      spawnAtCompoundZone(activeShatinZone || 'gate');
      return;
    }
    if (isExam) {
      spawnAtExamCheckpoint(activeExamCheckpointIdx || 0);
      return;
    }
    if (isHillStart) {
      spawnAtHillZone(activeHillZone || 'bottom');
      return;
    }
    if (isLPark) {
      setFisheyeEnabled(true);
      spawnAtLParkZone(activeLParkZone || 'left_approach');
      return;
    }
    if (is3Pt) {
      setFisheyeEnabled(true);
      spawnAtThreePtZone(activeThreePtZone || 'standard');
      return;
    }
    if (isPartB) {
      setFisheyeEnabled(true);
      spawnAtPartBZone(activePartBZone || 'left_standard');
      return;
    }

    busState.rx = -LANE_W / 2;
    busState.rz = 31.0 + BUS.zRearAxle;
    busState.heading = -Math.PI / 2;
    busState.speed = controls.cruiseOn ? BUS.cruiseSpeed : 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
    resetPowertrainState();
    setGear('D');

    trails.front = [];
    trails.rear = [];
    if (leftTrailLine) leftTrailLine.geometry.setFromPoints([]);
    if (rightTrailLine) rightTrailLine.geometry.setFromPoints([]);
    lastTrailPos = { x: busState.rx, z: busState.rz };

    resetTelemetry();
    if (ffb && !ffb.testing) ffb.setZero('reset');
    syncBusVisuals();
    updateCamera();
    updateSteerBtns();
  }

  // =========================================================================
  // 9. PHYSICS UPDATE (PER-VEHICLE REALISTIC GAS, BRAKE & MOZA PEDALS)
  // =========================================================================
  function updateHardwareStatusUI(hw) {
    const ffbActive = !!(ffb && ffb.ready && moza.profile.ffb && moza.profile.ffb.enabled);
    if (wheelStatusDot && wheelStatusLabel) {
      if (!moza.profile.enabled) {
        wheelStatusDot.className = 'w-2 h-2 rounded-full bg-slate-500';
        wheelStatusLabel.textContent = 'Wheel Off';
      } else if (hw.connectedCount > 0) {
        wheelStatusDot.className = hw.mozaDetected
          ? 'w-2 h-2 rounded-full bg-emerald-400'
          : 'w-2 h-2 rounded-full bg-sky-400';
        wheelStatusLabel.textContent = hw.mozaDetected
          ? (ffbActive ? 'MOZA + FFB' : 'MOZA Ready')
          : (ffbActive ? 'Wheel + FFB' : 'Wheel Ready');
      } else if (ffbActive) {
        wheelStatusDot.className = 'w-2 h-2 rounded-full bg-sky-400';
        wheelStatusLabel.textContent = 'FFB Active';
      } else {
        wheelStatusDot.className = 'w-2 h-2 rounded-full bg-slate-500';
        wheelStatusLabel.textContent = 'Wheel Setup';
      }
    }

    if (wheelWrap) {
      wheelWrap.classList.toggle('hw-active', hw.hardwareSteeringActive && hw.connectedCount > 0);
    }

    if (inputSourceBadge) {
      if (hw.hardwareSteeringActive && hw.connectedCount > 0) {
        inputSourceBadge.textContent = hw.mozaDetected ? 'MOZA Wheel' : 'USB Wheel';
        inputSourceBadge.className = 'text-[10px] font-bold text-emerald-300';
      } else {
        inputSourceBadge.textContent = 'KB / Mouse';
        inputSourceBadge.className = 'text-[10px] font-semibold text-slate-300';
      }
    }
  }

  function stepVehicleLongitudinal(dt, rawGasPedal, rawBrakePedal, quickRev, activeMaxSpeed, creepEnabled, slopeAlongHeading) {
    const dyn = BUS.dynamics || VEHICLES.bus.dynamics;
    const prevSpeed = busState.speed;
    const absSpeed = Math.abs(busState.speed);
    const speedKmh = absSpeed * 3.6;

    // Arm runStarted on first pedal/movement input so gentle ~3% drainage slopes stay cleanly parked at spawn,
    // then apply full real drainage gravity throughout the run (steep 1:10 hills always apply gravity immediately).
    if (rawGasPedal > 0.03 || rawBrakePedal > 0.03 || quickRev || absSpeed > 0.05) {
      busState.runStarted = true;
    }

    // Road gradient physics: positive slope = uphill (gravity pulls backward); negative = downhill
    const slope = Number.isFinite(slopeAlongHeading) ? slopeAlongHeading : 0;
    const sinSlope = slope / Math.hypot(1, slope);
    const gradeAccel = -9.81 * sinSlope;
    const onSlope = Math.abs(gradeAccel) > 0.04 && (Math.abs(gradeAccel) >= 0.45 || busState.runStarted);

    // Brake-override: pressing brake cuts throttle demand just like modern drive-by-wire cars & buses
    const brakeActiveInput = rawBrakePedal > 0.02;
    const gasTarget = (brakeActiveInput || controls.gear === 'N') ? 0 : (quickRev ? 0 : rawGasPedal);
    const brakeTarget = rawBrakePedal;

    // Arm idle creep only after the driver touches gas or brake (so scenario reset stays parked at 0 km/h)
    if (controls.gear === 'N') {
      busState.creepArmed = false;
    } else if (rawGasPedal > 0.03 || rawBrakePedal > 0.03) {
      busState.creepArmed = true;
    }

    // 1st-order actuation lag (petrol instant vs diesel turbo spool; hydraulic instant vs pneumatic air-brake valve)
    const gasTau = gasTarget > busState.effGas ? dyn.gasLagIn : (brakeActiveInput ? dyn.gasLagOut * 0.45 : dyn.gasLagOut);
    const brakeTau = brakeTarget > busState.effBrake ? dyn.brakeLagIn : dyn.brakeLagOut;
    busState.effGas += (gasTarget - busState.effGas) * (1 - Math.exp(-dt / Math.max(0.015, gasTau)));
    busState.effBrake += (brakeTarget - busState.effBrake) * (1 - Math.exp(-dt / Math.max(0.015, brakeTau)));
    if (busState.effGas < 0.002 && gasTarget === 0) busState.effGas = 0;
    if (busState.effBrake < 0.002 && brakeTarget === 0) busState.effBrake = 0;

    // Air-brake pneumatic release puff on heavy buses (7m Coaster / 12m Double-Deck)
    if (dyn.airHiss) {
      if (busState.effBrake > 0.35) {
        busState.peakBrakeForHiss = Math.max(busState.peakBrakeForHiss, busState.effBrake);
      } else if (rawBrakePedal < 0.05 && busState.peakBrakeForHiss > 0.38) {
        playAirBrakeHiss(busState.peakBrakeForHiss);
        busState.peakBrakeForHiss = 0;
      }
    } else {
      busState.peakBrakeForHiss = 0;
    }

    // Automatic transmission shifting (D1..D4) with hysteresis and brief shift torque dip
    if (busState.shiftTimer > 0) {
      busState.shiftTimer = Math.max(0, busState.shiftTimer - dt);
    }
    if (controls.gear === 'D' && dyn.gearsKmh && dyn.gearsKmh.length >= 4) {
      const fwdKmh = Math.max(0, busState.speed * 3.6);
      const maxG = dyn.gearsKmh.length;
      if (busState.autoGear < maxG && busState.shiftTimer <= 0 && fwdKmh >= dyn.gearsKmh[busState.autoGear]) {
        busState.autoGear += 1;
        busState.shiftTimer = dyn.shiftDur;
      } else if (busState.autoGear > 1 && fwdKmh < Math.max(0, dyn.gearsKmh[busState.autoGear - 1] - 4.5)) {
        busState.autoGear -= 1;
      }
    } else {
      busState.autoGear = 1;
    }

    // Compute braking deceleration (valve free-play + curved retarder stage + progressive hydraulic/pneumatic service brake)
    let brakeDecel = 0;
    let inRetarderBand = false;
    let inAirServiceBand = false;
    const brakeDz = dyn.brakeDeadzone || 0;
    const effBrakeNet = busState.effBrake > brakeDz
      ? (busState.effBrake - brakeDz) / Math.max(0.05, 1 - brakeDz)
      : 0;
    if (effBrakeNet > 0.004) {
      if (dyn.retarderEnd > 0) {
        const retFrac = Math.min(1, effBrakeNet / dyn.retarderEnd);
        const retExp = dyn.retarderExp || 1.0;
        const retSpeedBlend = Math.min(1, Math.max(0.40, speedKmh / 7.0));
        const retDecel = dyn.retarderMax * Math.pow(retFrac, retExp) * retSpeedBlend;
        let airDecel = 0;
        if (effBrakeNet > dyn.retarderEnd) {
          const airFrac = (effBrakeNet - dyn.retarderEnd) / Math.max(0.05, 1 - dyn.retarderEnd);
          airDecel = Math.max(0, dyn.maxBrake - dyn.retarderMax) * Math.pow(airFrac, dyn.brakeExp);
          inAirServiceBand = true;
        } else {
          inRetarderBand = true;
        }
        brakeDecel = retDecel + airDecel;
      } else {
        brakeDecel = dyn.maxBrake * Math.pow(effBrakeNet, dyn.brakeExp) + 0.28 * effBrakeNet;
      }
      // Smooth anti-jerk stop modulation below 3.0 km/h under light-to-medium braking
      if (absSpeed < 0.83 && effBrakeNet < 0.55) {
        brakeDecel *= 0.68 + 0.32 * (absSpeed / 0.83);
      }
    }

    // Separate constant tire rolling resistance from lift-off engine braking (zero engine brake while pressing gas!)
    const rollingDrag = dyn.rollingDrag !== undefined ? dyn.rollingDrag : 0.12;
    const liftOffFrac = (controls.gear === 'N') ? 0 : Math.pow(Math.max(0, 1 - busState.effGas), 2);
    let engineDrag = dyn.coastDrag * liftOffFrac;
    if (dyn.isAmt && Array.isArray(dyn.amtGearEngineDrag) && controls.gear !== 'N') {
      // Authentic AMT (Automated Manual Transmission) coasting decay:
      // 1) Gear-dependent diesel compression braking (lighter in cruising D3/D4, firmer in D1/D2)
      // 2) Automated dry clutch opens below ~6.5 km/h (and during gear shifts) so bus glides freely on rolling resistance without stalling
      const gearIdx = Math.min(dyn.amtGearEngineDrag.length - 1, Math.max(0, (busState.autoGear || 1) - 1));
      const openKmh = dyn.amtClutchOpenKmh !== undefined ? dyn.amtClutchOpenKmh : 6.5;
      const lockKmh = dyn.amtClutchLockKmh !== undefined ? dyn.amtClutchLockKmh : 10.0;
      const clutchEngage = (busState.shiftTimer > 0)
        ? 0
        : Math.max(0, Math.min(1, (speedKmh - openKmh) / Math.max(0.5, lockKmh - openKmh)));
      engineDrag = dyn.amtGearEngineDrag[gearIdx] * clutchEngage * liftOffFrac;
    }
    const steerScrub = (Math.abs(busState.steerDeg) / 45) * 0.12 * Math.min(1, absSpeed / 2.0);
    const passiveDrag = rollingDrag + engineDrag + dyn.aeroDrag * absSpeed * absSpeed + steerScrub;

    // Step pneumatic spring-brake parking brake actuator (chamber fill delay + progressive shoe retraction)
    const prevHbReleasing = !busState.handbrakeOn && busState.handbrakeEff > 0.05;
    if (busState.handbrakeOn) {
      const applyDur = Math.max(0.05, dyn.hbApplyDur !== undefined ? dyn.hbApplyDur : 0.12);
      busState.hbReleaseTimer = 0;
      busState.handbrakeEff = Math.min(1, busState.handbrakeEff + dt / applyDur);
    } else if (busState.hbReleaseTimer > 0) {
      busState.hbReleaseTimer = Math.max(0, busState.hbReleaseTimer - dt);
    } else if (busState.handbrakeEff > 0) {
      const relRamp = Math.max(0.05, dyn.hbReleaseRamp !== undefined ? dyn.hbReleaseRamp : 0.12);
      busState.handbrakeEff = Math.max(0, busState.handbrakeEff - dt / relRamp);
    }
    const nowHbReleasing = !busState.handbrakeOn && busState.handbrakeEff > 0.05;
    if (nowHbReleasing !== prevHbReleasing && typeof syncHandbrakeUI === 'function') {
      syncHandbrakeUI();
    }
    const hbMaxDecel = Math.max(4.6, dyn.maxBrake * 0.82);
    const hbActiveDecel = busState.handbrakeEff > 0.004 ? hbMaxDecel * Math.pow(busState.handbrakeEff, 1.15) : 0;
    // During the final pneumatic release tail (0 < handbrakeEff <= 0.35), smoothly drag against throttle without abrupt jump
    if (!busState.handbrakeOn && busState.handbrakeEff > 0.004 && busState.handbrakeEff <= 0.35) {
      brakeDecel = Math.max(brakeDecel, hbActiveDecel);
    }

    let stateTag = 'IDLE';
    let stateTone = 'slate';

    // Apply forces cleanly: handbrake (including pneumatic release hold phase) & service braking hold firmly on 1:10 hills
    if (busState.handbrakeOn || busState.handbrakeEff > 0.35) {
      if (busState.handbrakeOn && controls.cruiseOn) setCruise(false);
      const holdCap = Math.max(hbActiveDecel, brakeDecel) + passiveDrag;
      if (absSpeed <= 0.02) {
        busState.speed = 0;
      } else {
        const nextSpeed = busState.speed + (gradeAccel - Math.sign(busState.speed) * holdCap) * dt;
        if (Math.sign(nextSpeed) !== Math.sign(busState.speed) || Math.abs(nextSpeed) <= 0.02) {
          busState.speed = 0;
        } else {
          busState.speed = nextSpeed;
        }
      }
      if (!busState.handbrakeOn) {
        stateTag = 'RELEASING (P)';
        stateTone = 'amber';
      } else if (onSlope && gradeAccel < -0.25 && controls.gear === 'D' && busState.effGas >= 0.25) {
        stateTag = 'BITING · REL (P)';
        stateTone = 'amber';
      } else if (onSlope && gradeAccel < -0.25 && controls.gear === 'D' && busState.effGas > 0.04) {
        stateTag = 'BUILD GAS (P)';
        stateTone = 'amber';
      } else {
        stateTag = (rawGasPedal > 0.06 || quickRev) ? '(P) RELEASE!' : 'HANDBRAKE';
        stateTone = 'rose';
      }
    } else if (brakeActiveInput || (brakeDecel > 0.08 && busState.effGas < 0.05)) {
      if (controls.cruiseOn && brakeActiveInput) setCruise(false);
      // Static service-brake clamping holds firmly on 1:10 slopes when stopped even though retarder fades at 0 km/h
      const staticClamp = effBrakeNet > 0 ? dyn.maxBrake * Math.pow(effBrakeNet, 1.35) : 0;
      const holdForce = Math.max(brakeDecel, staticClamp) + rollingDrag;
      if (absSpeed <= 0.02) {
        if (!onSlope || holdForce >= Math.abs(gradeAccel)) {
          busState.speed = 0;
        } else {
          busState.speed += (gradeAccel - Math.sign(gradeAccel) * holdForce) * dt;
        }
      } else {
        const netStop = gradeAccel - Math.sign(busState.speed) * (brakeDecel + passiveDrag);
        const nextSpeed = busState.speed + netStop * dt;
        if (Math.sign(nextSpeed) !== Math.sign(busState.speed)) {
          busState.speed = (!onSlope || holdForce >= Math.abs(gradeAccel)) ? 0 : nextSpeed;
        } else {
          busState.speed = nextSpeed;
        }
      }
      if (inRetarderBand) {
        stateTag = 'RETARDER';
        stateTone = 'amber';
      } else if (inAirServiceBand || (dyn.airHiss && effBrakeNet > 0.04)) {
        stateTag = 'AIR BRAKE';
        stateTone = 'rose';
      } else if (effBrakeNet > 0.004) {
        stateTag = 'BRAKE';
        stateTone = 'rose';
      } else {
        stateTag = absSpeed > 0.08 ? 'COAST' : 'IDLE';
        stateTone = 'slate';
      }
    } else if (quickRev) {
      if (controls.cruiseOn) setCruise(false);
      if (busState.speed > 0.08) {
        const stopStep = (dyn.maxBrake * 0.55 + passiveDrag - gradeAccel) * dt;
        busState.speed = Math.max(0, busState.speed - Math.max(0.1, stopStep));
      } else {
        busState.speed = Math.max(BUS.maxRev, busState.speed + (-dyn.revMaxAccel + gradeAccel) * dt);
      }
      stateTag = 'REVERSE';
      stateTone = 'amber';
    } else if (controls.cruiseOn && controls.gear === 'D' && rawGasPedal < 0.04) {
      const err = BUS.cruiseSpeed - busState.speed;
      const maxCruiseAcc = Math.min(2.1, dyn.maxAccel * 1.15);
      const maxCruiseDec = Math.min(2.2, dyn.maxBrake * 0.45);
      const cmd = Math.max(-maxCruiseDec, Math.min(maxCruiseAcc, err * 2.4 - gradeAccel));
      busState.speed += (cmd + gradeAccel) * dt;
      stateTag = 'CRUISE';
      stateTone = 'amber';
    } else if (busState.effGas > 0.008 && controls.gear === 'D') {
      if (controls.cruiseOn && rawGasPedal > 0.06) setCruise(false);
      // Torque-converter progressive tip-in: smooth low-end pull even at 15-25% pedal
      const gasCurve = 0.24 * busState.effGas + 0.76 * Math.pow(busState.effGas, dyn.gasExp);
      const speedRatio = speedKmh / Math.max(12, dyn.powerTaperKmh);
      const powerFactor = 1 / (1 + 0.34 * Math.pow(speedRatio, 1.55));
      const gearMults = [1.08, 0.98, 0.88, 0.78];
      const gearFactor = gearMults[Math.min(gearMults.length - 1, Math.max(0, busState.autoGear - 1))];
      const shiftFactor = busState.shiftTimer > 0 ? 0.35 : 1.0;

      // Partial-throttle ECU speed governor so holding 20-35% MOZA gas holds steady urban speed cleanly
      const govTarget = activeMaxSpeed * (0.16 + 0.84 * Math.pow(busState.effGas, 0.72));
      let driveAccel = dyn.maxAccel * gasCurve * powerFactor * gearFactor * shiftFactor;

      // Real D1 / torque-converter stall gradeability reserve when climbing hills (zero effect on flat ground)
      if (gradeAccel < -0.10 && speedKmh < 24) {
        const lowSpeedFrac = Math.max(0, 1 - speedKmh / 24);
        const stallGain = currentVehicleId === 'dd12' ? 1.35 : (currentVehicleId === 'bus' ? 1.15 : 0.85);
        const throttleRamp = Math.min(1, Math.pow(busState.effGas / 0.38, 1.35));
        driveAccel += Math.abs(gradeAccel) * stallGain * throttleRamp * lowSpeedFrac;
      }

      if (dyn.creepKmh > 0.05 && dyn.creepAccel > 0.01 && busState.speed < dyn.creepKmh / 3.6) {
        driveAccel = Math.max(driveAccel, dyn.creepAccel * 0.9);
      }
      if (busState.speed >= govTarget) {
        driveAccel = 0;
      } else if (govTarget - busState.speed < 1.4) {
        driveAccel *= Math.max(0, (govTarget - busState.speed) / 1.4);
      }

      // Include gravity grade acceleration & residual air-brake release drag
      const motionDrag = absSpeed > 0.02 ? Math.sign(busState.speed) * (rollingDrag + dyn.aeroDrag * absSpeed * absSpeed + steerScrub) : 0;
      const brakeSign = absSpeed > 0.02 ? Math.sign(busState.speed) : (gradeAccel < 0 ? -1 : 1);
      const net = driveAccel + gradeAccel - brakeSign * brakeDecel - motionDrag;
      if (!onSlope) {
        if (busState.speed <= 0 && net <= 0) {
          busState.speed = 0;
        } else {
          busState.speed += net * dt;
          if (busState.speed < 0 && prevSpeed >= 0) busState.speed = 0;
        }
      } else {
        if (absSpeed <= 0.02 && Math.abs(driveAccel + gradeAccel) <= rollingDrag + brakeDecel) {
          busState.speed = 0;
        } else {
          busState.speed += net * dt;
        }
      }

      if (onSlope && busState.speed < -0.12) {
        stateTag = 'ROLLBACK!';
        stateTone = 'rose';
      } else if (busState.shiftTimer > 0) {
        stateTag = `SHIFT D${busState.autoGear}`;
        stateTone = 'sky';
      } else if (rawGasPedal > busState.effGas + 0.14) {
        stateTag = 'SPOOL';
        stateTone = 'emerald';
      } else {
        stateTag = `DRIVE D${busState.autoGear}`;
        stateTone = 'emerald';
      }
    } else if (busState.effGas > 0.008 && controls.gear === 'R') {
      const gasCurve = 0.25 * busState.effGas + 0.75 * Math.pow(busState.effGas, dyn.gasExp);
      const govRev = BUS.maxRev * (0.20 + 0.80 * Math.pow(busState.effGas, 0.75));
      let revAccel = dyn.revMaxAccel * gasCurve;
      if (dyn.creepKmh > 0.05 && dyn.creepAccel > 0.01 && busState.speed > -(dyn.creepKmh * 0.75 / 3.6)) {
        revAccel = Math.max(revAccel, dyn.creepAccel * 0.75);
      }
      if (busState.speed <= govRev) {
        revAccel = 0;
      } else if (busState.speed - govRev < 1.0) {
        revAccel *= Math.max(0, (busState.speed - govRev) / 1.0);
      }
      if (busState.speed > 0.05) {
        const stopStep = (dyn.maxBrake * 0.45 + passiveDrag - gradeAccel) * dt;
        busState.speed = Math.max(0, busState.speed - Math.max(0.1, stopStep));
      } else {
        const netRev = -revAccel + gradeAccel + (busState.speed < -0.02 ? (rollingDrag + steerScrub + brakeDecel) : 0);
        busState.speed = Math.min(0, busState.speed + netRev * dt);
      }
      stateTag = 'REVERSE';
      stateTone = 'amber';
    } else if (creepEnabled && busState.creepArmed && dyn.creepKmh > 0.05 && dyn.creepAccel > 0.01 && (controls.gear === 'D' || controls.gear === 'R')) {
      const creepTarget = controls.gear === 'D'
        ? (dyn.creepKmh / 3.6)
        : -(dyn.creepKmh * 0.75 / 3.6);
      if (!onSlope) {
        if (controls.gear === 'D') {
          if (busState.speed < creepTarget) {
            const blend = Math.min(1, (creepTarget - busState.speed) / 0.8);
            const creepNet = Math.max(0, dyn.creepAccel * blend - brakeDecel);
            busState.speed = Math.min(creepTarget, busState.speed + creepNet * dt);
          } else {
            const dragStep = (passiveDrag + brakeDecel) * dt;
            busState.speed = Math.max(creepTarget, busState.speed - dragStep);
          }
        } else {
          if (busState.speed > creepTarget) {
            const blend = Math.min(1, (busState.speed - creepTarget) / 0.8);
            const creepNet = Math.max(0, dyn.creepAccel * 0.8 * blend - brakeDecel);
            busState.speed = Math.max(creepTarget, busState.speed - creepNet * dt);
          } else {
            const dragStep = (passiveDrag + brakeDecel) * dt;
            busState.speed = Math.min(creepTarget, busState.speed + dragStep);
          }
        }
      } else {
        // On a steep slope, idle creep competes realistically with gravity (heavy 12m bus / car still roll back on 1:10 without gas!)
        const creepDrive = controls.gear === 'D'
          ? (busState.speed < creepTarget ? dyn.creepAccel * Math.min(1, Math.max(0.25, (creepTarget - busState.speed) / 0.8)) : 0)
          : (busState.speed > creepTarget ? -dyn.creepAccel * 0.8 * Math.min(1, Math.max(0.25, (busState.speed - creepTarget) / 0.8)) : 0);
        const resistive = rollingDrag + brakeDecel + (absSpeed > 0.02 ? (dyn.aeroDrag * absSpeed * absSpeed + steerScrub) : 0);
        if (absSpeed <= 0.02 && Math.abs(creepDrive + gradeAccel) <= resistive) {
          busState.speed = 0;
        } else {
          const dragDir = absSpeed > 0.02 ? Math.sign(busState.speed) : Math.sign(creepDrive + gradeAccel);
          busState.speed += (creepDrive + gradeAccel - dragDir * resistive) * dt;
        }
      }
      if (onSlope && controls.gear === 'D' && busState.speed < -0.12) {
        stateTag = 'ROLLBACK!';
        stateTone = 'rose';
      } else {
        stateTag = busState.speed > creepTarget + 0.35 ? 'COAST' : 'CREEP';
        stateTone = stateTag === 'CREEP' ? 'sky' : 'slate';
      }
    } else {
      if (!onSlope) {
        const dragStep = (passiveDrag + brakeDecel) * dt;
        if (absSpeed <= dragStep) busState.speed = 0;
        else busState.speed -= Math.sign(busState.speed) * dragStep;
        stateTag = absSpeed > 0.08 ? 'COAST' : 'IDLE';
        stateTone = 'slate';
      } else {
        // Unbraked on a 1:10 hill (e.g. 7m Bus with no idle creep, or Neutral): gravity rolls the vehicle back!
        const holdStatic = rollingDrag + brakeDecel;
        if (absSpeed <= 0.02) {
          if (Math.abs(gradeAccel) <= holdStatic) {
            busState.speed = 0;
          } else {
            busState.speed += (gradeAccel - Math.sign(gradeAccel) * holdStatic) * dt;
          }
        } else {
          const net = gradeAccel - Math.sign(busState.speed) * (passiveDrag + brakeDecel);
          const nextSpeed = busState.speed + net * dt;
          if (Math.sign(nextSpeed) !== Math.sign(busState.speed) && Math.abs(gradeAccel) <= holdStatic) {
            busState.speed = 0;
          } else {
            busState.speed = nextSpeed;
          }
        }
        if (busState.speed < -0.12 && controls.gear !== 'R') {
          stateTag = 'ROLLBACK!';
          stateTone = 'rose';
        } else {
          stateTag = absSpeed > 0.08 ? 'COAST' : 'IDLE';
          stateTone = 'slate';
        }
      }
    }

    busState.speed = Math.max(BUS.maxRev, Math.min(activeMaxSpeed, busState.speed));

    // Smooth acceleration estimate & body suspension pitch (brake dive / throttle squat)
    const instAccel = (busState.speed - prevSpeed) / Math.max(0.004, dt);
    busState.accelMps2 += (instAccel - busState.accelMps2) * Math.min(1, dt * 10);
    let targetPitch = 0;
    if (Math.abs(busState.speed) > 0.03 || Math.abs(busState.accelMps2) > 0.25) {
      if (busState.speed >= -0.05) {
        targetPitch = busState.accelMps2 >= 0
          ? busState.accelMps2 * dyn.squatGain
          : busState.accelMps2 * dyn.diveGain;
      } else {
        targetPitch = busState.accelMps2 <= 0
          ? busState.accelMps2 * dyn.squatGain * 0.6
          : busState.accelMps2 * dyn.diveGain * 0.6;
      }
    }
    targetPitch = Math.max(-dyn.maxPitchRad, Math.min(dyn.maxPitchRad, targetPitch));
    const pitchTau = dyn.airHiss ? 0.20 : 0.14;
    busState.pitchRad += (targetPitch - busState.pitchRad) * (1 - Math.exp(-dt / pitchTau));

    // Applied force normalized 0..1 for HUD dual-bar visualization
    const brakeEffNorm = Math.min(1, brakeDecel / Math.max(0.5, dyn.maxBrake));
    return { stateTag, stateTone, inRetarderBand, brakeEffNorm };
  }

  function updatePhysics(dt, now) {
    try {
      const hw = moza.poll();
      updateHardwareStatusUI(hw);
      updateModalLiveReadout(hw, now);

      if (!roadData || wheelModalOpen) {
        updateEngineSound(dt, null, 0, 0);
        return;
      }

      // 1. Steering: Direct 1:1 MOZA Wheel OR Keyboard / On-screen controls
      let steerIn = 0;
      if (keys.ArrowLeft || keys.KeyA) steerIn -= 1;
      if (keys.ArrowRight || keys.KeyD) steerIn += 1;

      if (steerIn !== 0) {
        moza.setKeyboardOverride();
        busState.targetSteerDeg = null;
        busState.steerDeg += steerIn * BUS.steerRateDegPerSec * dt;
      } else if (controls.draggingWheel) {
        moza.setKeyboardOverride();
      } else if (hw.hardwareSteeringActive && hw.connectedCount > 0 && moza.profile.enabled) {
        busState.targetSteerDeg = null;
        const targetDeg = hw.steerNorm * BUS.maxWheelAngleDeg;
        // Very light micro-jitter smoothing while preserving immediate 1:1 feel
        busState.steerDeg += (targetDeg - busState.steerDeg) * Math.min(1, dt * 45);
      } else if (busState.targetSteerDeg !== null) {
        const diff = busState.targetSteerDeg - busState.steerDeg;
        const step = BUS.centerRateDegPerSec * dt;
        if (Math.abs(diff) <= step) {
          busState.steerDeg = busState.targetSteerDeg;
          busState.targetSteerDeg = null;
        } else {
          busState.steerDeg += Math.sign(diff) * step;
        }
      }
      busState.steerDeg = Math.max(-BUS.maxWheelAngleDeg, Math.min(BUS.maxWheelAngleDeg, busState.steerDeg));
      updateTurnSignals(dt);

      // 2. Realistic Per-Vehicle Analog + Digital Throttle, Brake & Reverse (with 3D Road Slope Gravity)
      const digitalGasHeld = !!(keys.ArrowUp || keys.KeyW || controls.holdGas);
      const digitalBrakeHeld = !!(keys.ArrowDown || keys.KeyS || keys.Space || controls.holdBrake);
      const quickRev = controls.holdRev;

      // Progressive keyboard/button pedal travel so digital users can also modulate gently
      busState.digGasPedal = digitalGasHeld
        ? Math.min(1, busState.digGasPedal + dt / 0.34)
        : Math.max(0, busState.digGasPedal - dt / 0.14);
      busState.digBrakePedal = digitalBrakeHeld
        ? Math.min(1, busState.digBrakePedal + dt / 0.38)
        : Math.max(0, busState.digBrakePedal - dt / 0.14);

      const gasAmount = Math.max(busState.digGasPedal, hw.throttle);
      const brakeAmount = Math.max(busState.digBrakePedal, hw.brake);

      const isExamRoad = !!(roadData && roadData.examRoute);
      const activeMaxSpeed = isExamRoad
        ? Math.max(BUS.maxSpeed, (currentVehicleId === 'bus' || currentVehicleId === 'dd12') ? (50 / 3.6) : (55 / 3.6))
        : BUS.maxSpeed;
      const creepEnabled = toggleCreep ? !!toggleCreep.checked : true;

      const cNow = getBusCenter();
      const elevNow = getRoadElevationAndSlope(cNow.x, cNow.z);
      const slopeAlongHeading = Math.cos(busState.heading) * elevNow.gradX + Math.sin(busState.heading) * elevNow.gradZ;

      const pt = stepVehicleLongitudinal(dt, gasAmount, brakeAmount, quickRev, activeMaxSpeed, creepEnabled, slopeAlongHeading);
      updateEngineSound(dt, pt, gasAmount, brakeAmount);

      if (btnGas) btnGas.classList.toggle('pressed', gasAmount > 0.05);
      if (btnBrake) btnBrake.classList.toggle('pressed', brakeAmount > 0.05);
      if (btnRev) btnRev.classList.toggle('pressed', quickRev);
      if (brakeLightMat) brakeLightMat.color.setHex((brakeAmount > 0.04 || busState.effBrake > 0.06) ? 0xff2222 : 0x991b1b);

      if (gasBarFill) gasBarFill.style.width = `${Math.round(gasAmount * 100)}%`;
      if (gasEffBarFill) gasEffBarFill.style.width = `${Math.round(busState.effGas * 100)}%`;
      if (brakeBarFill) brakeBarFill.style.width = `${Math.round(brakeAmount * 100)}%`;
      if (brakeEffBarFill) {
        brakeEffBarFill.style.width = `${Math.round(Math.max(pt.brakeEffNorm, busState.effBrake * 0.35) * 100)}%`;
        brakeEffBarFill.className = pt.inRetarderBand
          ? 'absolute inset-y-0 left-0 bg-amber-400'
          : 'absolute inset-y-0 left-0 bg-rose-500';
      }
      if (gasPct) gasPct.textContent = `${Math.round(gasAmount * 100)}%`;
      if (brakePct) brakePct.textContent = `${Math.round(brakeAmount * 100)}%`;

      updateHudGearBadge();
      if (powertrainStateBadge) {
        powertrainStateBadge.textContent = pt.stateTag;
        const toneClasses = {
          emerald: 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300',
          amber: 'bg-amber-950/90 border-amber-500/60 text-amber-300',
          rose: 'bg-rose-950/90 border-rose-500/60 text-rose-300',
          sky: 'bg-sky-950/90 border-sky-500/60 text-sky-300',
          slate: 'bg-slate-900 border-slate-600 text-slate-300'
        };
        powertrainStateBadge.className = `text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border truncate ${toneClasses[pt.stateTone] || toneClasses.slate}`;
      }

      // 3. Bicycle Kinematics
      const wa = (busState.steerDeg * Math.PI) / 180;
      busState.rx += Math.cos(busState.heading) * busState.speed * dt;
      busState.rz += Math.sin(busState.heading) * busState.speed * dt;
      busState.heading += (busState.speed / BUS.wheelbase) * Math.tan(wa) * dt;
      busState.wheelSpin += (busState.speed * dt) / BUS.wheelRadius;

      // 3.5 Head-Turn Quick Peek (Look Left Z / Look Right X / MOZA Wheel Buttons)
      const wantLeft = !!(keys.KeyZ || controls.holdLookLeft || hw.lookLeftHeld);
      const wantRight = !!(keys.KeyX || controls.holdLookRight || hw.lookRightHeld);
      const targetYaw = wantLeft && !wantRight ? -1.18 : (wantRight && !wantLeft ? 1.18 : 0);
      headYawRad += (targetYaw - headYawRad) * Math.min(1, dt * 11);
      if (btnLookLeft) btnLookLeft.classList.toggle('bg-sky-700', wantLeft);
      if (btnLookRight) btnLookRight.classList.toggle('bg-sky-700', wantRight);

      syncBusVisuals();
      updateCamera();
      updateTrafficSignals(dt);
      updateTraffic(dt);
      if (roadData && roadData.sc && roadData.sc.isHksmShatin) {
        drawCompoundMinimap();
      } else if (roadData && roadData.examRoute) {
        updateExamRouteHud();
        drawExamRouteMinimap();
      } else if (roadData && roadData.isHillStart) {
        updateHillStartHud();
      } else if (roadData && roadData.isHksmLPark) {
        updateLParkHud(dt);
      } else if (roadData && roadData.isHksm3Pt) {
        updateThreePtHud(dt);
      } else if (roadData && roadData.isHksmPartB) {
        updatePartBHud(dt);
      }

      // 4. Wheel Trails (elevated along 3D sloped asphalt on Hill Start practice)
      if (Math.hypot(busState.rx - lastTrailPos.x, busState.rz - lastTrailPos.z) > 0.4) {
        lastTrailPos = { x: busState.rx, z: busState.rz };
        const isLeft = roadData.sc.turnDir === -1;
        const fo = localToWorld(isLeft ? BUS.halfWidth : -BUS.halfWidth, BUS.zFront);
        const ir = localToWorld(isLeft ? -BUS.halfWidth + 0.14 : BUS.halfWidth - 0.14, BUS.zRearAxle);
        const foY = getRoadElevationAndSlope(fo.x, fo.z).y + 0.04;
        const irY = getRoadElevationAndSlope(ir.x, ir.z).y + 0.04;
        trails.front.push(new THREE.Vector3(fo.x, foY, fo.z));
        trails.rear.push(new THREE.Vector3(ir.x, irY, ir.z));
        if (trails.front.length > 420) { trails.front.shift(); trails.rear.shift(); }
        if (leftTrailLine) leftTrailLine.geometry.setFromPoints(trails.front);
        if (rightTrailLine) rightTrailLine.geometry.setFromPoints(trails.rear);
      }
      const showTrails = !!(toggleTrails && toggleTrails.checked);
      if (leftTrailLine) leftTrailLine.visible = showTrails;
      if (rightTrailLine) rightTrailLine.visible = showTrails;

      // 5. Curb Clearance Telemetry (including T-junction far kerb, slip-road splitter island & CSDI 1:1000 surveyed kerbs)
      const lr = localToWorld(-BUS.halfWidth + 0.14, BUS.zRearAxle);
      const rr = localToWorld(BUS.halfWidth - 0.14, BUS.zRearAxle);
      let dL = Math.min(distToPoly(lr, roadData.leftCurb, 12), distToPoly(lr, roadData.rightCurb, 12));
      let dR = Math.min(distToPoly(rr, roadData.rightCurb, 12), distToPoly(rr, roadData.leftCurb, 12));
      if (roadData.extraCurbs && roadData.extraCurbs.length) {
        for (let i = 0; i < roadData.extraCurbs.length; i++) {
          const cPoly = roadData.extraCurbs[i];
          const dl2 = distToPoly(lr, cPoly, Math.min(dL, 12));
          if (dl2 < dL) dL = dl2;
          const dr2 = distToPoly(rr, cPoly, Math.min(dR, 12));
          if (dr2 < dR) dR = dr2;
        }
      }
      telemetry.clearLeft = Math.max(0, dL - 0.14);
      telemetry.clearRight = Math.max(0, dR - 0.14);
      if (telemetry.clearLeft <= 0.03 || telemetry.clearRight <= 0.03) {
        telemetry.curbHit = true;
        if (!telemetry.curbHitAlerted) {
          telemetry.curbHitAlerted = true;
          playCurbThump();
          moza.pulseCurbHaptic();
          if (ffb) ffb.triggerCurbJolt(telemetry.clearLeft <= 0.03 ? -1 : 1);
        }
      }

      // 5.2 Rear-Wheel Yellow Line & Double White Line Touch Detection (Edge-Triggered with Hysteresis)
      // Tire half-width = 0.14m; Yellow line half-width ~ 0.06m (touch <= 0.20m, clear > 0.34m)
      // Double white span = +/-0.17m (touch <= 0.31m, clear > 0.45m)
      let minYellowDist = Infinity;
      if (roadData.yellowLines && roadData.yellowLines.length) {
        for (let i = 0; i < roadData.yellowLines.length; i++) {
          const poly = roadData.yellowLines[i];
          if (!poly || poly.length < 2) continue;
          const cap = Math.min(minYellowDist, 2.5);
          minYellowDist = Math.min(minYellowDist, distToPoly(lr, poly, cap), distToPoly(rr, poly, cap));
        }
      }
      let minDoubleWhiteDist = Infinity;
      if (roadData.doubleWhiteLines && roadData.doubleWhiteLines.length) {
        for (let i = 0; i < roadData.doubleWhiteLines.length; i++) {
          const poly = roadData.doubleWhiteLines[i];
          if (!poly || poly.length < 2) continue;
          const cap = Math.min(minDoubleWhiteDist, 2.5);
          minDoubleWhiteDist = Math.min(minDoubleWhiteDist, distToPoly(lr, poly, cap), distToPoly(rr, poly, cap));
        }
      }

      if (telemetry.seeded && Math.abs(busState.speed) > 0.02) {
        if (!telemetry.onYellowLine && minYellowDist <= 0.20) {
          telemetry.onYellowLine = true;
          telemetry.yellowLineTouches += 1;
          playLineTouchBeep(false);
        } else if (telemetry.onYellowLine && minYellowDist > 0.34) {
          telemetry.onYellowLine = false;
        }

        if (!telemetry.onDoubleWhiteLine && minDoubleWhiteDist <= 0.31) {
          telemetry.onDoubleWhiteLine = true;
          telemetry.doubleWhiteTouches += 1;
          playLineTouchBeep(true);
        } else if (telemetry.onDoubleWhiteLine && minDoubleWhiteDist > 0.45) {
          telemetry.onDoubleWhiteLine = false;
        }
      } else {
        if (minYellowDist > 0.34) telemetry.onYellowLine = false;
        if (minDoubleWhiteDist > 0.45) telemetry.onDoubleWhiteLine = false;
      }

      // 5.5 Stream Dynamic Return Force (WebHID FFB) to MOZA Wheelbase
      if (ffb && ffb.ready) {
        if (typeof document !== 'undefined' && typeof document.hasFocus === 'function' && !document.hasFocus()) {
          ffb.setZero();
        } else {
          const steerForFfb = (hw.hardwareSteeringActive && hw.connectedCount > 0 && moza.profile.enabled)
            ? hw.steerNorm
            : (busState.steerDeg / BUS.maxWheelAngleDeg);
          ffb.update(dt, {
            steerNorm: steerForFfb,
            speedMps: busState.speed,
            vehicleId: currentVehicleId
          });
        }
      }

      if (!telemetry.seeded) {
        telemetry.leftMin = telemetry.clearLeft;
        telemetry.leftMax = telemetry.clearLeft;
        telemetry.rightMin = telemetry.clearRight;
        telemetry.rightMax = telemetry.clearRight;
        telemetry.seeded = true;
      } else if (Math.abs(busState.speed) > 0.01 || telemetry.clearLeft <= 0.03 || telemetry.clearRight <= 0.03) {
        if (telemetry.clearLeft < telemetry.leftMin) telemetry.leftMin = telemetry.clearLeft;
        if (telemetry.clearLeft > telemetry.leftMax) telemetry.leftMax = telemetry.clearLeft;
        if (telemetry.clearRight < telemetry.rightMin) telemetry.rightMin = telemetry.clearRight;
        if (telemetry.clearRight > telemetry.rightMax) telemetry.rightMax = telemetry.clearRight;
      }
      updateTelemetryUI();

      if (leftMirrorFrame) leftMirrorFrame.classList.toggle('danger', telemetry.clearLeft < 0.2);
      if (rightMirrorFrame) rightMirrorFrame.classList.toggle('danger', telemetry.clearRight < 0.2);
      setBadge(leftBadge, telemetry.clearLeft);
      setBadge(rightBadge, telemetry.clearRight);

      // Front Bumper 3-point clearance (FL, Front-Center, FR) for Front Fisheye Mirror (車頭魚眼鏡)
      let dFront = 9.99;
      if (roadData) {
        const fPts = [
          localToWorld(-BUS.halfWidth, BUS.zFront),
          localToWorld(0, BUS.zFront),
          localToWorld(BUS.halfWidth, BUS.zFront)
        ];
        for (let fi = 0; fi < fPts.length; fi++) {
          const fp = fPts[fi];
          dFront = Math.min(dFront, distToPoly(fp, roadData.leftCurb, 8), distToPoly(fp, roadData.rightCurb, 8));
          if (roadData.extraCurbs && roadData.extraCurbs.length) {
            for (let ci = 0; ci < roadData.extraCurbs.length; ci++) {
              const df2 = distToPoly(fp, roadData.extraCurbs[ci], Math.min(dFront, 8));
              if (df2 < dFront) dFront = df2;
            }
          }
        }
      }
      telemetry.clearFront = Math.max(0, dFront);
      if (frontFisheyeFrame) frontFisheyeFrame.classList.toggle('danger', telemetry.clearFront < 0.25);
      if (frontBadge) {
        frontBadge.textContent = telemetry.clearFront < 5 ? `F ${Math.round(telemetry.clearFront * 100)}cm` : 'F >5m';
        frontBadge.className = telemetry.clearFront < 0.25
          ? 'text-rose-400 font-extrabold tabular-nums'
          : telemetry.clearFront < 0.55
            ? 'text-amber-300 font-extrabold tabular-nums'
            : 'text-emerald-300 font-bold tabular-nums';
      }

      const minRear = Math.min(telemetry.clearLeft, telemetry.clearRight);
      if (clearText) {
        clearText.textContent = minRear < 5 ? `Min: ${Math.round(minRear * 100)}cm` : 'Min: >5m';
        clearText.className = minRear < 0.2
          ? 'font-bold text-rose-400 tabular-nums'
          : minRear < 0.45
            ? 'font-bold text-amber-300 tabular-nums'
            : 'font-bold text-emerald-300 tabular-nums';
      }
      if (statusDot && statusText) {
        const hasHardHit = telemetry.trafficHit || telemetry.curbHit;
        const onLineNow = telemetry.onDoubleWhiteLine || telemetry.onYellowLine;
        const hasLineFault = (telemetry.yellowLineTouches > 0) || (telemetry.doubleWhiteTouches > 0) || (telemetry.redLightViolations > 0);
        if (hasHardHit) {
          statusDot.className = 'w-2 h-2 rounded-full bg-rose-500';
          statusText.className = 'font-bold text-rose-300 uppercase';
          statusText.textContent = telemetry.trafficHit ? 'Traffic Hit' : 'Curb Hit';
        } else if (telemetry.redLightAlertTimer > 0) {
          statusDot.className = 'w-2 h-2 rounded-full bg-rose-500 animate-pulse';
          statusText.className = 'font-bold text-rose-300 uppercase';
          statusText.textContent = 'Red Light!';
        } else if (telemetry.onDoubleWhiteLine) {
          statusDot.className = 'w-2 h-2 rounded-full bg-rose-500 animate-pulse';
          statusText.className = 'font-bold text-rose-300 uppercase';
          statusText.textContent = 'DW Line!';
        } else if (telemetry.onYellowLine) {
          statusDot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
          statusText.className = 'font-bold text-amber-300 uppercase';
          statusText.textContent = 'Yellow Line!';
        } else if (hasLineFault) {
          statusDot.className = 'w-2 h-2 rounded-full bg-amber-400';
          statusText.className = 'font-bold text-amber-300 uppercase';
          statusText.textContent = telemetry.redLightViolations > 0 ? 'Signal Fault' : 'Line Touch';
        } else {
          statusDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
          statusText.className = 'font-bold text-emerald-300 uppercase';
          statusText.textContent = 'Clean';
        }
      }
      if (speedText) speedText.textContent = `${(busState.speed * 3.6).toFixed(1)} km/h`;
      if (wheelCenterBadge) wheelCenterBadge.textContent = `${busState.steerDeg > 0.4 ? '+' : ''}${Math.round(busState.steerDeg)}°`;
      if (wheelSvg) {
        const halfLock = (moza.profile.simLockDeg || 1440) / 2;
        wheelSvg.style.transform = `rotate(${(busState.steerDeg / BUS.maxWheelAngleDeg) * halfLock}deg)`;
      }
      if (steerSlider) steerSlider.value = String(busState.steerDeg);
      updateSteerBtns();
    } catch (err) {
      showError('updatePhysics', err);
    }
  }

  // =========================================================================
  // 10. RENDER PASSES
  // =========================================================================
  function renderMirrors() {
    const showSides = mirrorSizeMode !== 'Off';
    const showFisheye = !!(fisheyeEnabled && mirrorCams.frontFisheye && frontFisheyeCanvas && frontFisheyeCtx);
    if ((!showSides && !showFisheye) || !renderer || !scene) return;
    const prevCab = cabShellGroup ? cabShellGroup.visible : true;
    const prevDash = driverDashGroup ? driverDashGroup.visible : false;
    const prevRefs = refsGroup ? refsGroup.visible : false;
    const prevStalks = mirrorStalkGroup ? mirrorStalkGroup.visible : true;

    try {
      if (cabShellGroup) cabShellGroup.visible = true;
      if (driverDashGroup) driverDashGroup.visible = false;
      if (refsGroup) refsGroup.visible = false;
      if (mirrorStalkGroup) mirrorStalkGroup.visible = false;

      const dpr = renderer.getPixelRatio();
      const glW = renderer.domElement.width;
      const glH = renderer.domElement.height;

      const blitPane = (dstCtx, cam, destY, destW, destH, mirrorFlipX) => {
        if (!cam || !dstCtx) return;
        const vpCssW = Math.min(cssW, Math.max(16, Math.round(destW / dpr)));
        const vpCssH = Math.min(cssH, Math.max(10, Math.round(destH / dpr)));
        const vpX = 0;
        const vpY = 0;

        renderer.setScissorTest(true);
        renderer.setScissor(vpX, vpY, vpCssW, vpCssH);
        renderer.setViewport(vpX, vpY, vpCssW, vpCssH);
        renderer.setClearColor(0x87b8e0, 1);
        renderer.clear();
        cam.aspect = vpCssW / vpCssH;
        cam.updateProjectionMatrix();
        renderer.render(scene, cam);

        const srcW = Math.min(glW, Math.round(vpCssW * dpr));
        const srcH = Math.min(glH, Math.round(vpCssH * dpr));
        const srcX = Math.round(vpX * dpr);
        const srcY = Math.max(0, glH - Math.round((vpY + vpCssH) * dpr));

        dstCtx.save();
        dstCtx.setTransform(1, 0, 0, 1, 0, 0);
        if (mirrorFlipX !== false) {
          dstCtx.translate(destW, 0);
          dstCtx.scale(-1, 1);
        }
        dstCtx.drawImage(renderer.domElement, srcX, srcY, srcW, srcH, 0, destY, destW, destH);
        dstCtx.restore();
      };

      const drawDual = (dstCanvas, dstCtx, camUpper, camLower) => {
        if (!dstCanvas || !dstCtx) return;
        const w = dstCanvas.width;
        const h = dstCanvas.height;
        if (w < 8 || h < 8) return;
        if (BUS.mirrorLayout === 'single' || !camLower) {
          blitPane(dstCtx, camUpper, 0, w, h, true);
          return;
        }
        const split = BUS.mirrorSplit || 0.64;
        const upperH = Math.floor(h * split);
        const lowerH = h - upperH;
        blitPane(dstCtx, camUpper, 0, w, upperH, true);
        blitPane(dstCtx, camLower, upperH, w, lowerH, true);
        dstCtx.save();
        dstCtx.setTransform(1, 0, 0, 1, 0, 0);
        dstCtx.fillStyle = 'rgba(15, 23, 42, 0.96)';
        dstCtx.fillRect(0, upperH - 1, w, Math.max(2, Math.round(2 * dpr)));
        dstCtx.restore();
      };

      if (showSides) {
        drawDual(leftMirrorCanvas, leftMirrorCtx, mirrorCams.lUpper, mirrorCams.lLower);
        drawDual(rightMirrorCanvas, rightMirrorCtx, mirrorCams.rUpper, mirrorCams.rLower);
      }
      if (showFisheye) {
        const fw = frontFisheyeCanvas.width;
        const fh = frontFisheyeCanvas.height;
        if (fw >= 8 && fh >= 8) {
          // Render unflipped: TOP = ahead kerb/poles, BOTTOM = front bumper, LEFT = left corner, RIGHT = right corner
          blitPane(frontFisheyeCtx, mirrorCams.frontFisheye, 0, fw, fh, false);
          // Subtle convex curb-distance guide arc & center tick
          frontFisheyeCtx.save();
          frontFisheyeCtx.setTransform(1, 0, 0, 1, 0, 0);
          frontFisheyeCtx.strokeStyle = telemetry.clearFront < 0.25 ? 'rgba(244, 63, 94, 0.85)' : 'rgba(250, 204, 21, 0.60)';
          frontFisheyeCtx.lineWidth = Math.max(1.5, 1.5 * dpr);
          frontFisheyeCtx.setLineDash([Math.round(5 * dpr), Math.round(4 * dpr)]);
          frontFisheyeCtx.beginPath();
          frontFisheyeCtx.arc(fw / 2, fh * 0.72, fw * 0.36, Math.PI * 1.15, Math.PI * 1.85);
          frontFisheyeCtx.stroke();
          frontFisheyeCtx.restore();
        }
      }
    } catch (err) {
      showError('renderMirrors', err);
    } finally {
      renderer.setRenderTarget(null);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, cssW, cssH);
      if (cabShellGroup) cabShellGroup.visible = prevCab;
      if (driverDashGroup) driverDashGroup.visible = prevDash;
      if (refsGroup) refsGroup.visible = prevRefs;
      if (mirrorStalkGroup) mirrorStalkGroup.visible = prevStalks;
    }
  }

  function renderMain() {
    try {
      if (!renderer || !scene || !mainCam || contextLost) return;
      renderMirrors();

      renderer.setRenderTarget(null);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, cssW, cssH);
      renderer.setClearColor(0x87b8e0, 1);
      renderer.clear();

      if (cabShellGroup) cabShellGroup.visible = (cameraMode !== 'driver');
      if (driverDashGroup) driverDashGroup.visible = (cameraMode === 'driver');
      renderer.render(scene, mainCam);
    } catch (err) {
      showError('renderMain', err);
    }
  }

  function loop(now) {
    if (!isInitialized) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    updatePhysics(dt, now);
    renderMain();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // 11. EVENT BINDINGS
  // =========================================================================
  function bindEvents() {
    if (vehicleSelect) {
      vehicleSelect.addEventListener('change', (e) => {
        setVehicleType(e.target.value, false);
      });
    }
    if (toggleCreep) {
      toggleCreep.addEventListener('change', () => {
        if (!toggleCreep.disabled) userCreepPref = !!toggleCreep.checked;
      });
    }
    if (scenarioSelect) {
      scenarioSelect.addEventListener('change', (e) => {
        currentScenarioId = parseInt(e.target.value, 10) || 0;
        activeExamCheckpointIdx = 0;
        activeHillZone = 'bottom';
        hillState.cleanStarts = 0;
        resetScenario();
      });
    }
    camModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => setCameraMode(btn.dataset.cam));
    });
    if (mirrorSizeBtn) {
      mirrorSizeBtn.addEventListener('click', () => {
        const idx = (MIRROR_SIZES.indexOf(mirrorSizeMode) + 1) % MIRROR_SIZES.length;
        applyMirrorSize(MIRROR_SIZES[idx]);
      });
    }
    if (toggleControlsBtn && controlsEl) {
      toggleControlsBtn.addEventListener('click', () => {
        const hidden = controlsEl.classList.toggle('controls-hidden');
        toggleControlsBtn.textContent = hidden ? 'Show Controls' : 'Hide Controls';
        resizeViewport();
      });
    }
    if (resetBtn) resetBtn.addEventListener('click', resetScenario);
    zoneSpawnBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (roadData && roadData.sc && roadData.sc.isHksmShatin) {
          spawnAtCompoundZone(btn.dataset.zone);
        }
      });
    });
    if (toggleMinimapBtn && compoundMinimapWrap) {
      toggleMinimapBtn.addEventListener('click', () => {
        const collapsed = compoundMinimapWrap.classList.toggle('minimap-collapsed');
        toggleMinimapBtn.textContent = collapsed ? '▸' : '▾';
      });
    }
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', () => {
        if (window.busSimDesktop && window.busSimDesktop.toggleFullscreen) {
          window.busSimDesktop.toggleFullscreen();
        } else if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
        } else {
          document.exitFullscreen && document.exitFullscreen();
        }
      });
    }

    if (logRunBtn) logRunBtn.addEventListener('click', logCurrentRun);
    if (clearStatsBtn) clearStatsBtn.addEventListener('click', resetTelemetry);
    if (btnCruise) btnCruise.addEventListener('click', () => setCruise(!controls.cruiseOn));

    if (mirrorOutInSlider) {
      mirrorOutInSlider.addEventListener('input', () => {
        if (!moza.profile.mirrorAim) moza.profile.mirrorAim = { outIn: 0, upDown: 0 };
        moza.profile.mirrorAim.outIn = parseFloat(mirrorOutInSlider.value) || 0;
        applyMirrorAim();
        moza.saveProfile();
      });
    }
    if (mirrorUpDownSlider) {
      mirrorUpDownSlider.addEventListener('input', () => {
        if (!moza.profile.mirrorAim) moza.profile.mirrorAim = { outIn: 0, upDown: 0 };
        moza.profile.mirrorAim.upDown = parseFloat(mirrorUpDownSlider.value) || 0;
        applyMirrorAim();
        moza.saveProfile();
      });
    }
    if (resetMirrorAimBtn) {
      resetMirrorAimBtn.addEventListener('click', () => {
        moza.profile.mirrorAim = { outIn: 0, upDown: 0 };
        applyMirrorAim();
        moza.saveProfile();
      });
    }

    gearBtns.forEach((b) => {
      b.addEventListener('click', () => setGear(b.dataset.gear));
    });
    if (btnSignalLeft) btnSignalLeft.addEventListener('click', () => toggleTurnSignal('left'));
    if (btnSignalHazard) btnSignalHazard.addEventListener('click', () => toggleTurnSignal('hazard'));
    if (btnSignalRight) btnSignalRight.addEventListener('click', () => toggleTurnSignal('right'));
    if (btnHandbrake) btnHandbrake.addEventListener('click', () => toggleHandbrake());

    steerBtns.forEach((b) => {
      b.addEventListener('click', () => {
        moza.setKeyboardOverride();
        busState.targetSteerDeg = parseFloat(b.dataset.deg);
        updateSteerBtns();
      });
    });
    if (steerSlider) {
      steerSlider.addEventListener('input', (e) => {
        moza.setKeyboardOverride();
        busState.targetSteerDeg = null;
        busState.steerDeg = parseFloat(e.target.value);
        updateSteerBtns();
      });
    }

    // On-screen steering wheel drag
    const angleFromPt = (x, y) => {
      const r = wheelWrap.getBoundingClientRect();
      return Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2));
    };
    const startDrag = (x, y) => {
      controls.draggingWheel = true;
      controls.lastWheelAngle = angleFromPt(x, y);
      busState.targetSteerDeg = null;
      moza.setKeyboardOverride();
    };
    const moveDrag = (x, y) => {
      if (!controls.draggingWheel) return;
      const a = angleFromPt(x, y);
      let d = a - controls.lastWheelAngle;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      controls.lastWheelAngle = a;
      const halfLockRad = (((moza.profile.simLockDeg || 1440) / 2) * Math.PI) / 180;
      busState.steerDeg = Math.max(-BUS.maxWheelAngleDeg, Math.min(BUS.maxWheelAngleDeg, busState.steerDeg + (d / halfLockRad) * BUS.maxWheelAngleDeg));
      updateSteerBtns();
    };
    if (wheelWrap) {
      wheelWrap.addEventListener('mousedown', (e) => startDrag(e.clientX, e.clientY));
      wheelWrap.addEventListener('touchstart', (e) => { startDrag(e.touches[0].clientX, e.touches[0].clientY); e.preventDefault(); }, { passive: false });
    }
    window.addEventListener('mousemove', (e) => moveDrag(e.clientX, e.clientY));
    window.addEventListener('mouseup', () => { controls.draggingWheel = false; });
    window.addEventListener('touchmove', (e) => { if (controls.draggingWheel) moveDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    window.addEventListener('touchend', () => { controls.draggingWheel = false; });

    const bindHold = (el, prop) => {
      if (!el) return;
      el.addEventListener('mousedown', () => { controls[prop] = true; });
      el.addEventListener('mouseup', () => { controls[prop] = false; });
      el.addEventListener('mouseleave', () => { controls[prop] = false; });
      el.addEventListener('touchstart', (e) => { controls[prop] = true; e.preventDefault(); }, { passive: false });
      el.addEventListener('touchend', () => { controls[prop] = false; });
    };
    bindHold(btnGas, 'holdGas');
    bindHold(btnBrake, 'holdBrake');
    bindHold(btnRev, 'holdRev');
    bindHold(btnLookLeft, 'holdLookLeft');
    bindHold(btnLookRight, 'holdLookRight');

    // MOZA Modal Events
    if (wheelSetupBtn) wheelSetupBtn.addEventListener('click', openWheelModal);
    if (closeWheelModalBtn) closeWheelModalBtn.addEventListener('click', closeWheelModal);
    if (wheelModal) {
      wheelModal.addEventListener('click', (e) => {
        if (e.target === wheelModal) closeWheelModal();
      });
    }

    if (hwEnabledCheck) {
      hwEnabledCheck.addEventListener('change', () => {
        moza.profile.enabled = hwEnabledCheck.checked;
        moza.saveProfile();
      });
    }
    if (autoDetectMozaBtn) {
      autoDetectMozaBtn.addEventListener('click', () => {
        const res = moza.autoDetectMoza();
        if (modalStatusMsg) modalStatusMsg.textContent = res.message;
        syncModalFromProfile();
      });
    }
    if (swapPedalsBtn) {
      swapPedalsBtn.addEventListener('click', () => {
        moza.swapPedals();
        if (modalStatusMsg) modalStatusMsg.textContent = 'Swapped Gas and Brake pedal bindings.';
        syncModalFromProfile();
      });
    }
    if (resetWheelProfileBtn) {
      resetWheelProfileBtn.addEventListener('click', () => {
        moza.resetProfile();
        if (modalStatusMsg) modalStatusMsg.textContent = 'Reset to default MOZA profile.';
        syncModalFromProfile();
      });
    }

    const bindAxisButton = (btnEl, axisKey) => {
      if (!btnEl) return;
      btnEl.addEventListener('click', () => {
        clearListeningButtons();
        const started = moza.startCapture(
          'axis',
          axisKey,
          (msg) => { if (modalStatusMsg) modalStatusMsg.textContent = msg; },
          () => {
            clearListeningButtons();
            syncModalFromProfile();
          }
        );
        if (started) btnEl.classList.add('bind-listening');
      });
    };
    bindAxisButton(bindSteerBtn, 'steer');
    bindAxisButton(bindThrottleBtn, 'throttle');
    bindAxisButton(bindBrakeBtn, 'brake');

    btnBindActions.forEach((btnEl) => {
      btnEl.addEventListener('click', () => {
        const actionKey = btnEl.dataset.btnAction;
        clearListeningButtons();
        const started = moza.startCapture(
          'button',
          actionKey,
          (msg) => { if (modalStatusMsg) modalStatusMsg.textContent = msg; },
          () => {
            clearListeningButtons();
            syncModalFromProfile();
          }
        );
        if (started) btnEl.classList.add('bind-listening');
      });
    });

    if (steerInvertCheck) {
      steerInvertCheck.addEventListener('change', () => {
        moza.profile.axes.steer.invert = steerInvertCheck.checked;
        moza.saveProfile();
      });
    }
    if (throttleInvertCheck) {
      throttleInvertCheck.addEventListener('change', () => {
        moza.profile.axes.throttle.invert = throttleInvertCheck.checked;
        moza.saveProfile();
      });
    }
    if (brakeInvertCheck) {
      brakeInvertCheck.addEventListener('change', () => {
        moza.profile.axes.brake.invert = brakeInvertCheck.checked;
        moza.saveProfile();
      });
    }

    if (pitHouseLockSelect) {
      pitHouseLockSelect.addEventListener('change', () => {
        moza.profile.pitHouseLockDeg = parseInt(pitHouseLockSelect.value, 10) || 1440;
        if (pitHouseLockVal) pitHouseLockVal.textContent = `${moza.profile.pitHouseLockDeg}°`;
        moza.saveProfile();
      });
    }
    if (simLockSelect) {
      simLockSelect.addEventListener('change', () => {
        moza.profile.simLockDeg = parseInt(simLockSelect.value, 10) || 1440;
        if (simLockVal) simLockVal.textContent = `${moza.profile.simLockDeg}°`;
        moza.saveProfile();
      });
    }
    if (steerDzSlider) {
      steerDzSlider.addEventListener('input', () => {
        moza.profile.steerDeadzone = parseFloat(steerDzSlider.value) / 100;
        if (steerDzVal) steerDzVal.textContent = `${parseFloat(steerDzSlider.value).toFixed(1)}%`;
        moza.saveProfile();
      });
    }
    if (pedalDzSlider) {
      pedalDzSlider.addEventListener('input', () => {
        moza.profile.pedalDeadzone = parseFloat(pedalDzSlider.value) / 100;
        if (pedalDzVal) pedalDzVal.textContent = `${parseFloat(pedalDzSlider.value).toFixed(1)}%`;
        moza.saveProfile();
      });
    }
    if (steerGammaSlider) {
      steerGammaSlider.addEventListener('input', () => {
        moza.profile.steerGamma = parseFloat(steerGammaSlider.value);
        if (steerGammaVal) steerGammaVal.textContent = moza.profile.steerGamma.toFixed(2);
        moza.saveProfile();
      });
    }
    if (throttleGammaSlider) {
      throttleGammaSlider.addEventListener('input', () => {
        moza.profile.throttleGamma = parseFloat(throttleGammaSlider.value);
        if (throttleGammaVal) throttleGammaVal.textContent = moza.profile.throttleGamma.toFixed(2);
        moza.saveProfile();
      });
    }

    // MOZA WebHID Force Feedback Events
    if (ffbConnectBtn && ffb) {
      ffbConnectBtn.addEventListener('click', async () => {
        ffbConnectBtn.disabled = true;
        try {
          const res = await ffb.connect();
          if (res && res.ok) {
            if (!moza.profile.ffb) moza.profile.ffb = {};
            moza.profile.ffb.enabled = true;
            syncFfbFromProfile();
            moza.saveProfile();
          } else {
            updateFfbStatusUI();
          }
        } finally {
          ffbConnectBtn.disabled = false;
        }
      });
    }
    if (ffbTestBtn && ffb) {
      ffbTestBtn.addEventListener('click', async () => {
        await ffb.testPulse();
        updateFfbStatusUI();
      });
    }
    if (ffbStopBtn && ffb) {
      ffbStopBtn.addEventListener('click', async () => {
        if (moza.profile.ffb) moza.profile.ffb.enabled = false;
        ffb.emergencyStop();
        await ffb.disconnect();
        syncFfbFromProfile();
        moza.saveProfile();
      });
    }
    if (ffbEnabledCheck) {
      ffbEnabledCheck.addEventListener('change', () => {
        if (!moza.profile.ffb) moza.profile.ffb = {};
        moza.profile.ffb.enabled = ffbEnabledCheck.checked;
        if (ffb) ffb.setConfig(moza.profile.ffb);
        updateFfbStatusUI();
        moza.saveProfile();
      });
    }
    if (ffbInvertCheck) {
      ffbInvertCheck.addEventListener('change', () => {
        if (!moza.profile.ffb) moza.profile.ffb = {};
        moza.profile.ffb.invert = ffbInvertCheck.checked;
        if (ffb) ffb.setConfig(moza.profile.ffb);
        moza.saveProfile();
      });
    }
    const bindFfbSlider = (sliderEl, valEl, key) => {
      if (!sliderEl) return;
      sliderEl.addEventListener('input', () => {
        const pct = parseInt(sliderEl.value, 10) || 0;
        if (!moza.profile.ffb) moza.profile.ffb = {};
        moza.profile.ffb[key] = pct / 100;
        if (valEl) valEl.textContent = `${pct}%`;
        if (ffb) ffb.setConfig(moza.profile.ffb);
        moza.saveProfile();
      });
    };
    bindFfbSlider(ffbStrengthSlider, ffbStrengthVal, 'strength');
    bindFfbSlider(ffbStaticSlider, ffbStaticVal, 'staticReturn');
    bindFfbSlider(ffbDampingSlider, ffbDampingVal, 'damping');
    bindFfbSlider(ffbCurbJoltSlider, ffbCurbJoltVal, 'curbJolt');

    if (ffbCopyDiagBtn && ffb) {
      ffbCopyDiagBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const text = ffb.getDiagnostics();
        if (ffbDiagOutput) ffbDiagOutput.value = text;
        let copied = false;
        try {
          if (window.busSimDesktop && typeof window.busSimDesktop.copyText === 'function') {
            const res = await window.busSimDesktop.copyText(text);
            copied = !!(res && res.ok);
          }
        } catch (_err) {
          // Fall through to web clipboard
        }
        if (!copied) {
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(text);
              copied = true;
            }
          } catch (_err) {
            // Fall through to textarea select
          }
        }
        if (!copied && ffbDiagOutput) {
          try {
            ffbDiagOutput.focus();
            ffbDiagOutput.select();
            ffbDiagOutput.setSelectionRange(0, text.length);
            copied = document.execCommand('copy');
          } catch (_err) {
            // Ignore
          }
        }
        const prev = 'Copy All Diagnostics';
        ffbCopyDiagBtn.textContent = copied ? `Copied (${text.length} chars)!` : 'Press Ctrl+A then Ctrl+C';
        setTimeout(() => { ffbCopyDiagBtn.textContent = prev; }, 2000);
      });
    }

    // FFB Safety Hooks: zero torque on focus loss, emergency stop on exit/reload
    window.addEventListener('blur', () => {
      if (ffb && !ffb.testing) ffb.setZero('window-blur');
    });
    window.addEventListener('beforeunload', () => {
      if (ffb) ffb.emergencyStop();
    });
    window.addEventListener('pagehide', () => {
      if (ffb) ffb.emergencyStop();
    });

    // Gamepad hot-plug notifications
    window.addEventListener('gamepadconnected', (e) => {
      if (modalStatusMsg && e.gamepad) {
        modalStatusMsg.textContent = `Connected: ${e.gamepad.id}`;
      }
      // If steering wasn't bound yet and a MOZA wheel was plugged in, auto-detect gently
      if (!moza.profile.axes.steer.deviceId && e.gamepad) {
        moza.autoDetectMoza();
        syncModalFromProfile();
      }
    });

    // Sound toggle & auto-unlock Web Audio on first gesture (works immediately in Electron too)
    if (toggleSound) {
      toggleSound.checked = soundEnabled;
      toggleSound.addEventListener('change', () => {
        setSoundEnabled(!!toggleSound.checked, true);
        if (soundEnabled) ensureEngineAudio();
      });
    }
    if (toggleFisheye) {
      toggleFisheye.checked = fisheyeEnabled;
      toggleFisheye.addEventListener('change', () => {
        setFisheyeEnabled(!!toggleFisheye.checked);
      });
    }
    if (trafficSelect) {
      trafficSelect.addEventListener('change', () => {
        const m = getTrafficMode();
        if (activeExamTrafficSpawner) {
          activeExamTrafficSpawner(m);
        }
        if (trafficGroup) trafficGroup.visible = (m !== 'off');
      });
    }
    const unlockAudio = () => {
      if (soundEnabled) {
        ensureAudioContext();
        ensureEngineAudio();
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!audioCtx || !masterGain) return;
      if (document.hidden) {
        masterGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.04);
      } else if (soundEnabled) {
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        masterGain.gain.setTargetAtTime(0.72, audioCtx.currentTime, 0.05);
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && wheelModalOpen) {
        closeWheelModal();
        return;
      }
      if (wheelModalOpen) return;

      keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'KeyR' && !e.repeat) resetScenario();
      if (e.code === 'KeyM' && !e.repeat) {
        setSoundEnabled(!soundEnabled, true);
        if (soundEnabled) ensureEngineAudio();
      }
      if (e.code === 'KeyF' && !e.repeat) {
        setFisheyeEnabled(!fisheyeEnabled);
      }
      if (e.code === 'KeyE' && !e.repeat) shiftGear(1);
      if (e.code === 'KeyQ' && !e.repeat) shiftGear(-1);
      if ((e.code === 'Comma' || e.code === 'BracketLeft') && !e.repeat) toggleTurnSignal('left');
      if ((e.code === 'Period' || e.code === 'BracketRight') && !e.repeat) toggleTurnSignal('right');
      if (e.code === 'KeyH' && !e.repeat) toggleTurnSignal('hazard');
      if (e.code === 'KeyP' && !e.repeat) toggleHandbrake();
      if (e.code === 'KeyC' && !e.repeat) {
        const order = ['chase', 'driver', 'top'];
        setCameraMode(order[(order.indexOf(cameraMode) + 1) % order.length]);
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('resize', resizeViewport);
  }

  // =========================================================================
  // 12. INITIALIZATION
  // =========================================================================
  async function init() {
    try {
      if (typeof THREE === 'undefined') {
        showError('Vendor', 'Local Three.js r128 failed to load.');
        return;
      }
      if (!glCanvas) {
        showError('DOM', 'WebGL canvas element not found.');
        return;
      }

      await moza.loadProfile();

      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.autoClear = false;
      renderer.setClearColor(0x87b8e0, 1);

      glCanvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        contextLost = true;
        showError('WebGL', 'WebGL context lost.');
      }, false);
      glCanvas.addEventListener('webglcontextrestored', () => {
        contextLost = false;
        if (errorBanner) errorBanner.classList.add('hidden');
        resizeViewport();
      }, false);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x87b8e0);
      scene.fog = new THREE.Fog(0x87b8e0, 75, 190);

      mainCam = new THREE.PerspectiveCamera(56, 16 / 9, 0.4, 980);

      scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.95));
      const sun = new THREE.DirectionalLight(0xfff8e7, 0.85);
      sun.position.set(22, 46, 26);
      scene.add(sun);

      const grass = new THREE.Mesh(
        new THREE.PlaneGeometry(8000, 8000),
        new THREE.MeshLambertMaterial({ color: 0x3a6b48, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 })
      );
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(-1200, -0.12, 300);
      groundMesh = grass;
      scene.add(grass);

      roadGroup = new THREE.Group();
      scene.add(roadGroup);

      trafficGroup = new THREE.Group();
      scene.add(trafficGroup);

      leftTrailLine = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: 0x22d3ee })
      );
      rightTrailLine = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: 0xfb7185 })
      );
      scene.add(leftTrailLine);
      scene.add(rightTrailLine);

      if (telemetryDetails && window.innerWidth < 768) {
        telemetryDetails.removeAttribute('open');
      }

      bindEvents();
      setSoundEnabled(soundEnabled, false);
      syncModalFromProfile();
      setVehicleType((moza.profile && moza.profile.vehicleType) || 'bus', true);
      setCameraMode('chase');
      applyMirrorSize('L');
      setFisheyeEnabled(true);
      resizeViewport();
      if (soundEnabled) ensureEngineAudio();

      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(resizeViewport).observe(viewportEl);
        const mirrorRO = new ResizeObserver(resizeMirrors);
        if (leftMirrorFrame) mirrorRO.observe(leftMirrorFrame);
        if (rightMirrorFrame) mirrorRO.observe(rightMirrorFrame);
        if (frontFisheyeFrame) mirrorRO.observe(frontFisheyeFrame);
      }

      isInitialized = true;
      lastTime = performance.now();
      requestAnimationFrame(loop);
    } catch (err) {
      showError('init', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
