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
  const LANE_W = 3.5;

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
        rLower: { fov: 56, pos: [1.545, 1.38, -3.80], target: [2.925, -0.35, 0.6] }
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
        rLower: { fov: 62, pos: [1.755, 1.68, -6.25], target: [3.425, -0.45, 0.2] }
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
        rLower: { fov: 56, pos: [1.14, 1.18, -1.78], target: [2.14, -0.25, 0.7] }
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
        rLower: null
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
    { name: 'Large S-Curve (Right → Left)', turnDir: 1, turnDeg: 105, curbRadius: 11.0, exitLanes: 2, targetLaneIdx: 0, isLargeSCurve: true, curveRadius: 14.5, curveSweepDeg: 105, transitionLen: 10.0, tip: 'Large S-Curve (Right → Left 大S彎): enter the sweeping right bend watching R MIRROR and oncoming lane clearance, unwind smoothly across the 10m straight, then commit into the sweeping left bend watching L MIRROR.' }
  ];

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
  const toggleTraffic = document.getElementById('toggleTraffic');
  const toggleTrails = document.getElementById('toggleTrails');
  const toggleRefs = document.getElementById('toggleRefs');
  const mirrorSizeBtn = document.getElementById('mirrorSizeBtn');
  const toggleControlsBtn = document.getElementById('toggleControlsBtn');
  const resetBtn = document.getElementById('resetBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const btnLookLeft = document.getElementById('btnLookLeft');
  const btnLookRight = document.getElementById('btnLookRight');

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

  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const speedText = document.getElementById('speedText');
  const clearText = document.getElementById('clearText');
  const tipText = document.getElementById('tipText');

  const wheelWrap = document.getElementById('wheelWrap');
  const wheelSvg = document.getElementById('wheelSvg');
  const wheelCenterBadge = document.getElementById('wheelCenterBadge');
  const steerSlider = document.getElementById('steerSlider');
  const steerBtns = document.querySelectorAll('.steer-btn');
  const gearBtns = document.querySelectorAll('.gear-btn');
  const gasBarFill = document.getElementById('gasBarFill');
  const brakeBarFill = document.getElementById('brakeBarFill');
  const gasPct = document.getElementById('gasPct');
  const brakePct = document.getElementById('brakePct');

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
  const runHistoryList = document.getElementById('runHistoryList');
  const mirrorOutInSlider = document.getElementById('mirrorOutInSlider');
  const mirrorOutInVal = document.getElementById('mirrorOutInVal');
  const mirrorUpDownSlider = document.getElementById('mirrorUpDownSlider');
  const mirrorUpDownVal = document.getElementById('mirrorUpDownVal');
  const resetMirrorAimBtn = document.getElementById('resetMirrorAimBtn');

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
  let trafficGroup = null;
  let trafficCars = [];
  let refsGroup = null;
  let mirrorStalkGroup = null;
  let brakeLightMat = null;
  let frontWheelPivots = [];
  let wheelMeshes = [];
  let mirrorCams = { lUpper: null, lLower: null, rUpper: null, rLower: null };
  let leftTrailLine = null;
  let rightTrailLine = null;

  let cssW = 800;
  let cssH = 500;
  let lastTime = 0;
  let roadData = null;
  let currentScenarioId = 0;
  let cameraMode = 'chase';
  let mirrorSizeMode = 'L';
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
    targetSteerDeg: null
  };

  const trails = { front: [], rear: [] };
  let lastTrailPos = { x: 0, z: 0 };

  const telemetry = {
    clearLeft: 9.99,
    clearRight: 9.99,
    curbHit: false,
    curbHitAlerted: false,
    trafficHit: false,
    trafficHitAlerted: false,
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
  // 3. SUBTLE AUDIO CUE FOR CURB HIT
  // =========================================================================
  function playCurbThump() {
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(42, audioCtx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.17);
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

  function distToPoly(p, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSeg(p, pts[i], pts[i + 1]);
      if (d < best) best = d;
    }
    return best;
  }

  // =========================================================================
  // 5. UI HELPERS (Gear, Cruise, Mirror Size, Telemetry, MOZA Modal)
  // =========================================================================
  function setGear(g) {
    if (!GEARS.includes(g)) return;
    controls.gear = g;
    if (g !== 'D' && controls.cruiseOn) setCruise(false);

    gearBtns.forEach((btn) => {
      btn.classList.remove('gear-active-d', 'gear-active-n', 'gear-active-r');
      if (btn.dataset.gear === g) {
        btn.classList.add(`gear-active-${g.toLowerCase()}`);
      }
    });

    if (hudGear) {
      hudGear.textContent = g;
      hudGear.className =
        g === 'D'
          ? 'font-extrabold px-1.5 py-0.2 rounded bg-emerald-700/90 text-white text-[10px]'
          : g === 'R'
            ? 'font-extrabold px-1.5 py-0.2 rounded bg-amber-600/90 text-white text-[10px]'
            : 'font-extrabold px-1.5 py-0.2 rounded bg-slate-600 text-white text-[10px]';
    }
  }

  function shiftGear(delta) {
    const idx = GEARS.indexOf(controls.gear);
    const next = Math.max(0, Math.min(GEARS.length - 1, idx + delta));
    setGear(GEARS[next]);
  }

  function handleHardwareAction(action) {
    if (wheelModalOpen) return;
    if (action === 'shiftUp') shiftGear(1);
    else if (action === 'shiftDown') shiftGear(-1);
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
  }

  function renderRunLogs() {
    if (!runHistoryList) return;
    if (runLogs.length === 0) {
      runHistoryList.innerHTML = '<div class="text-slate-500 italic">No runs logged yet.</div>';
      return;
    }
    runHistoryList.innerHTML = runLogs.map((r, idx) => {
      const tag = r.curbHit
        ? '<span class="text-rose-400 font-bold">HIT</span>'
        : '<span class="text-emerald-300 font-bold">OK</span>';
      return `<div class="flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-slate-900/75">
        <span class="truncate max-w-[96px] text-slate-200">${runLogs.length - idx}. ${r.scenario}</span>
        <span class="text-amber-300">L:${r.leftMin.toFixed(2)}-${r.leftMax.toFixed(2)}</span>
        <span class="text-cyan-300">R:${r.rightMin.toFixed(2)}-${r.rightMax.toFixed(2)}</span>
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
      curbHit: telemetry.curbHit
    });
    if (runLogs.length > 10) runLogs.pop();
    renderRunLogs();
  }

  function resizeMirrors() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [leftMirrorCanvas, rightMirrorCanvas].forEach((mc) => {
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
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

    driverDashGroup = new THREE.Group();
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
      // 7m BUS — HK Light Bus / Coaster (Class 4/9 — Preserved Original Design)
      // -----------------------------------------------------------------------
      const bodyMat = new THREE.MeshLambertMaterial({ color: 0xfef9c3 });
      const roofMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });

      const lower = new THREE.Mesh(new THREE.BoxGeometry(BUS.width, 1.04, BUS.length), bodyMat);
      lower.position.set(0, 0.86, 0);
      cabShellGroup.add(lower);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.04, 1.46, BUS.length - 0.08), roofMat);
      upper.position.set(0, 2.11, 0);
      cabShellGroup.add(upper);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.025, 0.22, BUS.length - 0.04), stripeMat);
      stripe.position.set(0, 1.24, 0);
      cabShellGroup.add(stripe);

      for (let z = 2.65; z >= -2.35; z -= 1.24) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(BUS.width + 0.03, 0.82, 1.02), glassMat);
        win.position.set(0, 2.02, z);
        cabShellGroup.add(win);
      }

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.22, 1.04, 0.06), windMat);
      windshield.position.set(0, 2.0, BUS.zFront - 0.02);
      cabShellGroup.add(windshield);

      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 2.0), roofMat);
      ac.position.set(0, BUS.height + 0.12, -0.2);
      cabShellGroup.add(ac);

      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.92), darkMat);
      doorFrame.position.set(-BUS.halfWidth - 0.015, 1.4, BUS.doorZ);
      cabShellGroup.add(doorFrame);
      const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.06, 0.05), stripeMat);
      doorSeam.position.set(-BUS.halfWidth - 0.02, 1.4, BUS.doorZ);
      cabShellGroup.add(doorSeam);

      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), new THREE.MeshLambertMaterial({ color: 0x10b981 }));
      seat.position.set(0.58, 1.38, -2.0);
      cabShellGroup.add(seat);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 8), darkMat);
      col.rotation.x = 0.45;
      col.position.set(0.58, 1.55, -2.55);
      cabShellGroup.add(col);

      [-0.78, 0.78].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
        hl.position.set(lx, 0.72, BUS.zFront - 0.02);
        busGroup.add(hl);
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.08), brakeLightMat);
        bl.position.set(lx, 0.85, BUS.zRear + 0.02);
        busGroup.add(bl);
      });

      const dashLip = new THREE.Mesh(new THREE.BoxGeometry(BUS.width - 0.1, 0.1, 0.42), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      dashLip.position.set(0, 1.05, BUS.zFront + 0.22);
      driverDashGroup.add(dashLip);
      const leftCornerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 10), stripeMat);
      leftCornerPin.position.set(-BUS.halfWidth + 0.12, 1.16, BUS.zFront + 0.08);
      driverDashGroup.add(leftCornerPin);

      addMirrorStalk(-1, -3.95, 1.72, -3.45, 0.44, 0.54, 0.14);
      addMirrorStalk(1, -3.80, 1.72, -3.45, 0.42, 0.54, 0.14);
    }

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
    const ms = BUS.mirrors;
    mirrorCams.lUpper = new THREE.PerspectiveCamera(ms.lUpper.fov, 1.0, 0.1, 200);
    mirrorCams.lUpper.position.set(...ms.lUpper.pos);
    mirrorCams.lUpper.up.set(0, 1, 0);
    busGroup.add(mirrorCams.lUpper);

    mirrorCams.rUpper = new THREE.PerspectiveCamera(ms.rUpper.fov, 1.0, 0.1, 200);
    mirrorCams.rUpper.position.set(...ms.rUpper.pos);
    mirrorCams.rUpper.up.set(0, 1, 0);
    busGroup.add(mirrorCams.rUpper);

    if (ms.lLower && ms.rLower) {
      mirrorCams.lLower = new THREE.PerspectiveCamera(ms.lLower.fov, 1.5, 0.1, 150);
      mirrorCams.lLower.position.set(...ms.lLower.pos);
      mirrorCams.lLower.up.set(0, 1, 0);
      busGroup.add(mirrorCams.lLower);

      mirrorCams.rLower = new THREE.PerspectiveCamera(ms.rLower.fov, 1.5, 0.1, 150);
      mirrorCams.rLower.position.set(...ms.rLower.pos);
      mirrorCams.rLower.up.set(0, 1, 0);
      busGroup.add(mirrorCams.rLower);
    } else {
      mirrorCams.lLower = null;
      mirrorCams.rLower = null;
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
    if (steerSlider) {
      steerSlider.min = String(-BUS.maxWheelAngleDeg);
      steerSlider.max = String(BUS.maxWheelAngleDeg);
    }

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

  function createTrafficCarMesh(colorHex, isHkTaxi) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });
    const cabinMat = new THREE.MeshLambertMaterial({ color: isHkTaxi ? 0xe2e8f0 : colorHex });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    // Local car frame: +X forward, -X rear (aligned with travel heading directly via rotation.y = -heading)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.72, 1.78), bodyMat);
    lower.position.set(0, 0.62, 0);
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.56, 1.56), cabinMat);
    upper.position.set(-0.2, 1.24, 0);
    g.add(upper);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.44, 1.59), glassMat);
    glass.position.set(-0.2, 1.23, 0);
    g.add(glass);

    if (isHkTaxi) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.56), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
      sign.position.set(-0.15, 1.60, 0);
      g.add(sign);
    }

    [-0.58, 0.58].forEach((zOff) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.30), headMat);
      hl.position.set(2.16, 0.66, zOff);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.30), tailMat);
      tl.position.set(-2.16, 0.68, zOff);
      g.add(tl);
    });

    [[-1.35, -0.88], [-1.35, 0.88], [1.35, -0.88], [1.35, 0.88]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      g.add(w);
    });

    return g;
  }

  function spawnTrafficLane(originPt, dirVec, laneOffsetS, startD, endD, count, speedMps) {
    if (!trafficGroup) return;
    const nrmVec = { x: -dirVec.z, z: dirVec.x };
    const heading = Math.atan2(dirVec.z, dirVec.x);
    const totalLen = endD - startD;
    const spacing = totalLen / count;
    const palette = [
      { color: 0xdc2626, taxi: true },   // Classic HK Urban Red Taxi
      { color: 0xe2e8f0, taxi: false },  // Silver/White sedan
      { color: 0x2563eb, taxi: false },  // Blue sedan
      { color: 0x475569, taxi: false }   // Grey sedan
    ];

    for (let i = 0; i < count; i++) {
      const style = palette[(trafficCars.length + i) % palette.length];
      const mesh = createTrafficCarMesh(style.color, style.taxi);
      trafficGroup.add(mesh);
      const d0 = startD + i * spacing + 4;
      const car = {
        mesh,
        originPt,
        dirVec,
        nrmVec,
        laneOffsetS,
        startD,
        endD,
        d: d0,
        speed: speedMps,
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
    if (!path || path.length < 2) return { x: 0, z: 0, heading: 0 };
    const total = path[path.length - 1].cumLen || 1;
    let d = dist % total;
    if (d < 0) d += total;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      if (d <= b.cumLen || i === path.length - 2) {
        const seg = Math.max(1e-5, b.cumLen - a.cumLen);
        const t = Math.max(0, Math.min(1, (d - a.cumLen) / seg));
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        const heading = Math.atan2(b.z - a.z, b.x - a.x);
        return { x, z, heading };
      }
    }
    return { x: path[0].x, z: path[0].z, heading: 0 };
  }

  function spawnPathTraffic(rawPts, count, speedMps) {
    if (!trafficGroup || !rawPts || rawPts.length < 2) return;
    const path = [];
    let acc = 0;
    for (let i = 0; i < rawPts.length; i++) {
      if (i > 0) acc += Math.hypot(rawPts[i].x - rawPts[i - 1].x, rawPts[i].z - rawPts[i - 1].z);
      path.push({ x: rawPts[i].x, z: rawPts[i].z, cumLen: acc });
    }
    const totalLen = acc;
    if (totalLen < 5) return;

    const palette = [
      { color: 0xdc2626, taxi: true },   // Classic HK Urban Red Taxi
      { color: 0xe2e8f0, taxi: false },  // Silver sedan
      { color: 0x2563eb, taxi: false }   // Blue sedan
    ];

    for (let i = 0; i < count; i++) {
      const style = palette[(trafficCars.length + i) % palette.length];
      const mesh = createTrafficCarMesh(style.color, style.taxi);
      trafficGroup.add(mesh);
      const d0 = (i / count) * totalLen;
      const pose = samplePathAtDist(path, d0);
      mesh.position.set(pose.x, 0, pose.z);
      mesh.rotation.y = -pose.heading;
      trafficCars.push({
        mesh,
        path,
        totalLen,
        d: d0,
        speed: speedMps,
        heading: pose.heading,
        x: pose.x,
        z: pose.z
      });
    }
  }

  function updateTraffic(dt) {
    const showTraffic = !!(toggleTraffic && toggleTraffic.checked);
    if (trafficGroup) trafficGroup.visible = showTraffic;
    if (!showTraffic || trafficCars.length === 0) return;

    const spanCheckPts = [
      localToWorld(0, BUS.zFront + 0.4),
      localToWorld(0, BUS.zFront * 0.5),
      localToWorld(0, 0),
      localToWorld(0, BUS.zRear * 0.5),
      localToWorld(0, BUS.zRear - 0.4)
    ];

    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      if (car.path) {
        car.d = (car.d + car.speed * dt) % car.totalLen;
        const pose = samplePathAtDist(car.path, car.d);
        car.x = pose.x;
        car.z = pose.z;
        car.heading = pose.heading;
        car.mesh.position.set(car.x, 0, car.z);
        car.mesh.rotation.y = -car.heading;
      } else {
        car.d += car.speed * dt;
        if (car.d > car.endD) car.d = car.startD + (car.d - car.endD);
        car.x = car.originPt.x + car.dirVec.x * car.d + car.nrmVec.x * car.laneOffsetS;
        car.z = car.originPt.z + car.dirVec.z * car.d + car.nrmVec.z * car.laneOffsetS;
        car.mesh.position.set(car.x, 0, car.z);
      }

      for (let j = 0; j < spanCheckPts.length; j++) {
        const bp = spanCheckPts[j];
        if (Math.hypot(bp.x - car.x, bp.z - car.z) < 2.25) {
          telemetry.trafficHit = true;
          if (!telemetry.trafficHitAlerted) {
            telemetry.trafficHitAlerted = true;
            playCurbThump();
            moza.pulseCurbHaptic();
          }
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

  let cachedKerbStoneMat = null;
  function getKerbStoneMaterial() {
    if (cachedKerbStoneMat) return cachedKerbStoneMat;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 64, 64, 64);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 62, 64, 3);
    ctx.fillRect(0, 125, 64, 3);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    cachedKerbStoneMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    return cachedKerbStoneMat;
  }

  // Zero-z-fighting continuous ribbon builder for kerbs + sidewalks along any polyline
  function addCleanCurbAndSidewalk(rawPts, sideSign, curbH) {
    if (!rawPts || rawPts.length < 2) return;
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

    // Non-overlapping kerbstone cap [0..0.30m] + sidewalk top [0.30..2.40m] + vertical faces
    roadGroup.add(buildHorizontalStrip(0.0, 0.30, kerbLipY, kerbMat, true));
    roadGroup.add(buildHorizontalStrip(0.30, 2.40, curbH, walkMat, false));
    roadGroup.add(buildVerticalStrip(0.0, 0.0, kerbLipY, faceMat));
    roadGroup.add(buildVerticalStrip(0.30, curbH, kerbLipY, faceMat));
    roadGroup.add(buildVerticalStrip(2.40, 0.0, curbH, faceMat));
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

      return { sc, leftCurb, rightCurb, extraCurbs: [farCurb] };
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

    return { sc, leftCurb, rightCurb, extraCurbs: [farSlipCurb] };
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

    return { sc, leftCurb, rightCurb, extraCurbs: [] };
  }

  function buildScenario(sc) {
    try {
      while (roadGroup.children.length > 0) roadGroup.remove(roadGroup.children[0]);
      clearTraffic();

      if (sc && sc.isGiveWay) {
        return buildGiveWayScenario(sc);
      }
      if (sc && sc.isLargeSCurve) {
        return buildLargeSCurveScenario(sc);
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

      return { sc, leftCurb, rightCurb };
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
      const lookHeading = busState.heading + headYawRad;
      const lx = eye.x + Math.cos(lookHeading) * 16.0;
      const lz = eye.z + Math.sin(lookHeading) * 16.0;
      mainCam.position.set(eye.x, eyeCfg.y, eye.z);
      mainCam.up.set(0, 1, 0);
      mainCam.lookAt(lx, Math.max(0.85, eyeCfg.y - 0.28), lz);
    } else if (cameraMode === 'top') {
      const c = getBusCenter();
      const topH = BUS.topHeight || 30;
      mainCam.position.set(c.x + fX * 4, topH, c.z + fZ * 4);
      mainCam.up.set(0, 0, -1);
      mainCam.lookAt(c.x + fX * 4, 0, c.z + fZ * 4);
    } else {
      const c = getBusCenter();
      const chase = BUS.chase || { dist: 11.5, height: 6.2, lookAhead: 5.0 };
      const panHeading = busState.heading + headYawRad * 0.52;
      mainCam.position.set(c.x - fX * chase.dist, chase.height, c.z - fZ * chase.dist);
      mainCam.up.set(0, 1, 0);
      mainCam.lookAt(c.x + Math.cos(panHeading) * chase.lookAhead, Math.min(2.0, BUS.height * 0.45), c.z + Math.sin(panHeading) * chase.lookAhead);
    }
  }

  function setCameraMode(mode) {
    if (!['chase', 'driver', 'top'].includes(mode)) return;
    cameraMode = mode;
    if (cabShellGroup) cabShellGroup.visible = (cameraMode !== 'driver');
    if (driverDashGroup) driverDashGroup.visible = (cameraMode === 'driver');
    if (mainCam) {
      mainCam.near = cameraMode === 'driver' ? 0.25 : 0.4;
      mainCam.far = 400;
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
    busGroup.position.set(c.x, 0, c.z);
    busGroup.rotation.y = -(busState.heading + Math.PI / 2);

    const wa = (busState.steerDeg * Math.PI) / 180;
    frontWheelPivots.forEach((p) => { p.rotation.y = -wa; });
    wheelMeshes.forEach((w) => { w.rotation.x = -busState.wheelSpin; });
    if (refsGroup) refsGroup.visible = !!(toggleRefs && toggleRefs.checked);
  }

  function resetScenario() {
    const sc = SCENARIOS[currentScenarioId];
    roadData = buildScenario(sc);
    if (tipText) tipText.textContent = sc.tip;

    busState.rx = -LANE_W / 2;
    busState.rz = 31.0 + BUS.zRearAxle;
    busState.heading = -Math.PI / 2;
    busState.speed = controls.cruiseOn ? BUS.cruiseSpeed : 0;
    busState.steerDeg = 0;
    busState.targetSteerDeg = null;
    busState.wheelSpin = 0;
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
  // 9. PHYSICS UPDATE (UPGRADED WITH ANALOG MOZA WHEEL & PEDALS)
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

  function updatePhysics(dt, now) {
    try {
      const hw = moza.poll();
      updateHardwareStatusUI(hw);
      updateModalLiveReadout(hw, now);

      if (!roadData || wheelModalOpen) return;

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

      // 2. Analog + Digital Throttle, Brake & Reverse
      const digitalGas = (keys.ArrowUp || keys.KeyW || controls.holdGas) ? 1 : 0;
      const digitalBrake = (keys.ArrowDown || keys.KeyS || keys.Space || controls.holdBrake) ? 1 : 0;
      const quickRev = controls.holdRev;

      const gasAmount = Math.max(digitalGas, hw.throttle);
      const brakeAmount = Math.max(digitalBrake, hw.brake);

      if (btnGas) btnGas.classList.toggle('pressed', gasAmount > 0.05);
      if (btnBrake) btnBrake.classList.toggle('pressed', brakeAmount > 0.05);
      if (btnRev) btnRev.classList.toggle('pressed', quickRev);
      if (brakeLightMat) brakeLightMat.color.setHex(brakeAmount > 0.05 ? 0xff2222 : 0x991b1b);

      if (gasBarFill) gasBarFill.style.width = `${Math.round(gasAmount * 100)}%`;
      if (brakeBarFill) brakeBarFill.style.width = `${Math.round(brakeAmount * 100)}%`;
      if (gasPct) gasPct.textContent = `${Math.round(gasAmount * 100)}%`;
      if (brakePct) brakePct.textContent = `${Math.round(brakeAmount * 100)}%`;

      // Braking always takes priority and smoothly halts without auto-reversing
      if (brakeAmount > 0.02) {
        if (controls.cruiseOn) setCruise(false);
        const decel = (1.2 + brakeAmount * 5.8) * dt;
        if (Math.abs(busState.speed) <= decel) busState.speed = 0;
        else busState.speed -= Math.sign(busState.speed) * decel;
      } else if (quickRev) {
        if (controls.cruiseOn) setCruise(false);
        busState.speed -= 2.4 * dt;
      } else if (gasAmount > 0.015) {
        if (controls.cruiseOn && hw.throttle > 0.05) setCruise(false);
        if (controls.gear === 'D') {
          // Analog throttle controls both acceleration and comfortable steady cruise speed
          const targetMax = BUS.maxSpeed * (0.28 + 0.72 * gasAmount);
          if (busState.speed < targetMax) {
            busState.speed = Math.min(targetMax, busState.speed + (0.45 + 2.55 * gasAmount) * dt);
          } else {
            // Gentle engine braking when lifting partially
            busState.speed = Math.max(targetMax, busState.speed - 0.85 * dt);
          }
        } else if (controls.gear === 'R') {
          const targetRev = BUS.maxRev * (0.25 + 0.75 * gasAmount);
          if (busState.speed > targetRev) {
            busState.speed = Math.max(targetRev, busState.speed - (0.45 + 2.1 * gasAmount) * dt);
          } else {
            busState.speed = Math.min(targetRev, busState.speed + 0.85 * dt);
          }
        } else {
          // Neutral: coast with rolling drag
          const drag = 0.65;
          if (Math.abs(busState.speed) <= drag * dt) busState.speed = 0;
          else busState.speed -= Math.sign(busState.speed) * drag * dt;
        }
      } else if (controls.cruiseOn && controls.gear === 'D') {
        busState.speed += Math.max(-2.5, Math.min(2.2, (BUS.cruiseSpeed - busState.speed) * 3)) * dt;
      } else {
        const drag = 0.7 + (Math.abs(busState.steerDeg) / 45) * 0.25;
        if (Math.abs(busState.speed) <= drag * dt) busState.speed = 0;
        else busState.speed -= Math.sign(busState.speed) * drag * dt;
      }

      busState.speed = Math.max(BUS.maxRev, Math.min(BUS.maxSpeed, busState.speed));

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
      updateTraffic(dt);

      // 4. Wheel Trails
      if (Math.hypot(busState.rx - lastTrailPos.x, busState.rz - lastTrailPos.z) > 0.4) {
        lastTrailPos = { x: busState.rx, z: busState.rz };
        const isLeft = roadData.sc.turnDir === -1;
        const fo = localToWorld(isLeft ? BUS.halfWidth : -BUS.halfWidth, BUS.zFront);
        const ir = localToWorld(isLeft ? -BUS.halfWidth + 0.14 : BUS.halfWidth - 0.14, BUS.zRearAxle);
        trails.front.push(new THREE.Vector3(fo.x, 0.04, fo.z));
        trails.rear.push(new THREE.Vector3(ir.x, 0.04, ir.z));
        if (trails.front.length > 420) { trails.front.shift(); trails.rear.shift(); }
        if (leftTrailLine) leftTrailLine.geometry.setFromPoints(trails.front);
        if (rightTrailLine) rightTrailLine.geometry.setFromPoints(trails.rear);
      }
      const showTrails = !!(toggleTrails && toggleTrails.checked);
      if (leftTrailLine) leftTrailLine.visible = showTrails;
      if (rightTrailLine) rightTrailLine.visible = showTrails;

      // 5. Curb Clearance Telemetry (including T-junction far kerb & slip-road splitter island)
      const lr = localToWorld(-BUS.halfWidth + 0.14, BUS.zRearAxle);
      const rr = localToWorld(BUS.halfWidth - 0.14, BUS.zRearAxle);
      let dL = Math.min(distToPoly(lr, roadData.leftCurb), distToPoly(lr, roadData.rightCurb));
      let dR = Math.min(distToPoly(rr, roadData.rightCurb), distToPoly(rr, roadData.leftCurb));
      if (roadData.extraCurbs && roadData.extraCurbs.length) {
        for (let i = 0; i < roadData.extraCurbs.length; i++) {
          dL = Math.min(dL, distToPoly(lr, roadData.extraCurbs[i]));
          dR = Math.min(dR, distToPoly(rr, roadData.extraCurbs[i]));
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
        const hasHit = telemetry.trafficHit || telemetry.curbHit;
        statusDot.className = hasHit ? 'w-2 h-2 rounded-full bg-rose-500' : 'w-2 h-2 rounded-full bg-emerald-400';
        statusText.className = hasHit ? 'font-bold text-rose-300 uppercase' : 'font-bold text-emerald-300 uppercase';
        statusText.textContent = telemetry.trafficHit ? 'Traffic Hit' : (telemetry.curbHit ? 'Curb Hit' : 'Clean');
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
    if (mirrorSizeMode === 'Off' || !renderer || !scene) return;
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

      const blitPane = (dstCtx, cam, destY, destW, destH) => {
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
        dstCtx.translate(destW, 0);
        dstCtx.scale(-1, 1);
        dstCtx.drawImage(renderer.domElement, srcX, srcY, srcW, srcH, 0, destY, destW, destH);
        dstCtx.restore();
      };

      const drawDual = (dstCanvas, dstCtx, camUpper, camLower) => {
        if (!dstCanvas || !dstCtx) return;
        const w = dstCanvas.width;
        const h = dstCanvas.height;
        if (w < 8 || h < 8) return;
        if (BUS.mirrorLayout === 'single' || !camLower) {
          blitPane(dstCtx, camUpper, 0, w, h);
          return;
        }
        const split = BUS.mirrorSplit || 0.64;
        const upperH = Math.floor(h * split);
        const lowerH = h - upperH;
        blitPane(dstCtx, camUpper, 0, w, upperH);
        blitPane(dstCtx, camLower, upperH, w, lowerH);
        dstCtx.save();
        dstCtx.setTransform(1, 0, 0, 1, 0, 0);
        dstCtx.fillStyle = 'rgba(15, 23, 42, 0.96)';
        dstCtx.fillRect(0, upperH - 1, w, Math.max(2, Math.round(2 * dpr)));
        dstCtx.restore();
      };

      drawDual(leftMirrorCanvas, leftMirrorCtx, mirrorCams.lUpper, mirrorCams.lLower);
      drawDual(rightMirrorCanvas, rightMirrorCtx, mirrorCams.rUpper, mirrorCams.rLower);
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
    if (scenarioSelect) {
      scenarioSelect.addEventListener('change', (e) => {
        currentScenarioId = parseInt(e.target.value, 10) || 0;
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
      if (e.code === 'KeyE' && !e.repeat) shiftGear(1);
      if (e.code === 'KeyQ' && !e.repeat) shiftGear(-1);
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

      mainCam = new THREE.PerspectiveCamera(56, 16 / 9, 0.4, 400);

      scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.95));
      const sun = new THREE.DirectionalLight(0xfff8e7, 0.85);
      sun.position.set(22, 46, 26);
      scene.add(sun);

      const grass = new THREE.Mesh(
        new THREE.PlaneGeometry(260, 260),
        new THREE.MeshLambertMaterial({ color: 0x3a6b48 })
      );
      grass.rotation.x = -Math.PI / 2;
      grass.position.y = -0.02;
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
      syncModalFromProfile();
      setVehicleType((moza.profile && moza.profile.vehicleType) || 'bus', true);
      setCameraMode('chase');
      applyMirrorSize('L');
      resizeViewport();

      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(resizeViewport).observe(viewportEl);
        const mirrorRO = new ResizeObserver(resizeMirrors);
        if (leftMirrorFrame) mirrorRO.observe(leftMirrorFrame);
        if (rightMirrorFrame) mirrorRO.observe(rightMirrorFrame);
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
