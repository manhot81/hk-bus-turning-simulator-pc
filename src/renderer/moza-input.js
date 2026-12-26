(function (global) {
  'use strict';

  const STORAGE_KEY = 'hk_bus_sim_moza_profile_v2';
  const PROFILE_VERSION = 2;

  // Chromium on Windows maps HID axes via (usage - 0x30):
  //   X=0, Y=1, Z=2, Rx=3, Ry=4, Rz=5, Slider=6
  // MOZA Wheelbase (R3/R5/R9/R12/R16/R21) with pedals plugged into base (e.g. SR-P Lite):
  //   Steering = Axis 0 (X), Throttle/Gas = Axis 2 (Z), Brake = Axis 5 (Rz), Clutch = Axis 6 (Slider)
  //   Left Shift Paddle = Button 12, Right Shift Paddle = Button 13
  // Standalone USB MOZA Pedals (SR-P / CRP / CRP2):
  //   Throttle/Gas = Axis 3 (Rx), Brake = Axis 4 (Ry), Clutch = Axis 5 (Rz)
  const DEFAULT_PROFILE = {
    version: PROFILE_VERSION,
    enabled: true,
    vehicleType: 'bus',
    pitHouseLockDeg: 1440,
    simLockDeg: 1440,
    steerDeadzone: 0.015,
    steerGamma: 1.0,
    pedalDeadzone: 0.03,
    throttleGamma: 1.25,
    brakeGamma: 1.15,
    axes: {
      steer: {
        deviceId: null,
        axis: 0,
        invert: false,
        centerVal: 0
      },
      throttle: {
        deviceId: null,
        axis: 2,
        invert: false,
        restVal: -1.0,
        fullVal: 1.0
      },
      brake: {
        deviceId: null,
        axis: 5,
        invert: false,
        restVal: -1.0,
        fullVal: 1.0
      }
    },
    buttons: {
      shiftUp: null,      // { deviceId, button }
      shiftDown: null,
      signalLeft: null,
      signalRight: null,
      signalHazard: null,
      toggleHandbrake: null,
      lookLeft: null,
      lookRight: null,
      cycleCam: null,
      reset: null,
      logRun: null,
      toggleCruise: null
    },
    mirrorAim: {
      outIn: 0,
      upDown: 0
    },
    ffb: {
      enabled: false,
      strength: 0.35,
      staticReturn: 0.08,
      damping: 0.15,
      curbJolt: 0.35,
      invert: false
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeProfile(loaded) {
    const base = deepClone(DEFAULT_PROFILE);
    if (!loaded || typeof loaded !== 'object') return base;

    // Migrate old v1 profiles (which had incorrect axis 1/2 defaults for MOZA)
    const loadedVer = loaded.version || 1;
    if (loadedVer < PROFILE_VERSION) {
      if (loaded.steerDeadzone !== undefined) base.steerDeadzone = loaded.steerDeadzone;
      if (loaded.pedalDeadzone !== undefined) base.pedalDeadzone = loaded.pedalDeadzone;
      if (loaded.steerGamma !== undefined) base.steerGamma = loaded.steerGamma;
      if (loaded.throttleGamma !== undefined) base.throttleGamma = loaded.throttleGamma;
      if (loaded.brakeGamma !== undefined) base.brakeGamma = loaded.brakeGamma;
      base.version = PROFILE_VERSION;
      return base;
    }

    Object.keys(base).forEach((k) => {
      if (k === 'axes' || k === 'buttons' || k === 'mirrorAim' || k === 'ffb') return;
      if (loaded[k] !== undefined) base[k] = loaded[k];
    });
    if (loaded.mirrorAim && typeof loaded.mirrorAim === 'object') {
      base.mirrorAim = Object.assign({}, base.mirrorAim, loaded.mirrorAim);
    }
    if (loaded.ffb && typeof loaded.ffb === 'object') {
      base.ffb = Object.assign({}, base.ffb, loaded.ffb);
    }
    if (loaded.axes && typeof loaded.axes === 'object') {
      ['steer', 'throttle', 'brake'].forEach((a) => {
        if (loaded.axes[a] && typeof loaded.axes[a] === 'object') {
          base.axes[a] = Object.assign({}, base.axes[a], loaded.axes[a]);
        }
      });
    }
    if (loaded.buttons && typeof loaded.buttons === 'object') {
      Object.keys(base.buttons).forEach((b) => {
        if (loaded.buttons[b] && typeof loaded.buttons[b] === 'object') {
          base.buttons[b] = Object.assign({}, loaded.buttons[b]);
        }
      });
    }
    base.version = PROFILE_VERSION;
    return base;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function snapEndpoint(v) {
    if (Math.abs(v - 1.0) < 0.08) return 1.0;
    if (Math.abs(v + 1.0) < 0.08) return -1.0;
    if (Math.abs(v) < 0.06) return 0.0;
    return Number(v.toFixed(3));
  }

  function inferPedalEndpoints(rawRest) {
    if (rawRest === undefined || rawRest === null || Number.isNaN(rawRest)) {
      return { restVal: -1.0, fullVal: 1.0 };
    }
    const snapped = snapEndpoint(rawRest);
    if (snapped <= -0.5) return { restVal: snapped, fullVal: 1.0 };
    if (snapped >= 0.5) return { restVal: snapped, fullVal: -1.0 };
    // Axis resting near 0 (e.g. half-range 0..1 or uninitialized): keep 0 as rest so it doesn't stick at 50%
    return { restVal: snapped, fullVal: 1.0 };
  }

  function isMozaDeviceId(id) {
    if (!id) return false;
    const s = String(id).toLowerCase();
    return (
      s.includes('moza') ||
      s.includes('gudsen') ||
      s.includes('346e') || // Gudsen / MOZA USB VID 0x346E
      s.includes('sr-p') ||
      s.includes('srp') ||
      s.includes('crp')
    );
  }

  function isPedalOnlyDevice(id) {
    if (!id) return false;
    const s = String(id).toLowerCase();
    return s.includes('pedal') || s.includes('sr-p') || s.includes('srp') || s.includes('crp');
  }

  function isWheelbaseDevice(id) {
    if (!id) return false;
    const s = String(id).toLowerCase();
    if (isPedalOnlyDevice(s)) return false;
    return (
      s.includes('moza') ||
      s.includes('gudsen') ||
      s.includes('346e') ||
      s.includes('wheel') ||
      s.includes('base') ||
      s.includes('r3') ||
      s.includes('r5') ||
      s.includes('r9') ||
      s.includes('r12') ||
      s.includes('r16') ||
      s.includes('r21')
    );
  }

  function shortDeviceName(id) {
    if (!id) return 'Not bound';
    return String(id)
      .replace(/\s*\(STANDARD GAMEPAD.*?\)/i, '')
      .replace(/\s*\(Vendor:\s*[0-9a-f]+\s+Product:\s*[0-9a-f]+\)/i, '')
      .trim()
      .slice(0, 34);
  }

  class MozaInputManager {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.profile = deepClone(DEFAULT_PROFILE);
      this.gamepads = [];
      this.prevButtons = new Map();

      // Live normalized state
      this.state = {
        connectedCount: 0,
        mozaDetected: false,
        primaryName: '',
        steerNorm: 0,         // -1..+1 after deadzone, lock scale, gamma
        steerRaw: 0,
        throttle: 0,          // 0..1
        brake: 0,             // 0..1
        wheelMovedThisFrame: false,
        pedalsActiveThisFrame: false,
        hardwareSteeringActive: false
      };

      this._lastSteerRaw = null;
      this._capture = null;
      this._autoDetectedOnce = false;
    }

    async loadProfile() {
      let loaded = null;
      try {
        if (global.busSimDesktop && typeof global.busSimDesktop.loadProfile === 'function') {
          loaded = await global.busSimDesktop.loadProfile();
        }
      } catch (_e) {
        // Fallback to localStorage
      }
      if (!loaded) {
        try {
          const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
          if (raw) loaded = JSON.parse(raw);
        } catch (_e) {
          // Ignore malformed storage
        }
      }
      const hadOldVersion = loaded && (loaded.version || 1) < PROFILE_VERSION;
      this.profile = mergeProfile(loaded);
      if (hadOldVersion) {
        this.saveProfile();
      }
      return this.profile;
    }

    async saveProfile() {
      try {
        if (global.localStorage) {
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
        }
      } catch (_e) {
        // Ignore storage quota errors
      }
      try {
        if (global.busSimDesktop && typeof global.busSimDesktop.saveProfile === 'function') {
          return await global.busSimDesktop.saveProfile(this.profile);
        }
      } catch (err) {
        return { ok: false, error: err && err.message ? err.message : String(err) };
      }
      return { ok: true };
    }

    resetProfile() {
      this.profile = deepClone(DEFAULT_PROFILE);
      this._autoDetectedOnce = false;
      this.saveProfile();
      return this.profile;
    }

    swapPedals() {
      const prevThrottle = deepClone(this.profile.axes.throttle);
      this.profile.axes.throttle = deepClone(this.profile.axes.brake);
      this.profile.axes.brake = prevThrottle;
      this.saveProfile();
    }

    getConnectedGamepads() {
      if (!global.navigator || typeof global.navigator.getGamepads !== 'function') return [];
      const raw = global.navigator.getGamepads();
      const list = [];
      for (let i = 0; i < raw.length; i++) {
        const gp = raw[i];
        if (gp && gp.connected) list.push(gp);
      }
      return list;
    }

    findGamepadById(deviceId, fallbackList) {
      const list = fallbackList || this.gamepads;
      if (!list || list.length === 0) return null;
      if (deviceId) {
        const exact = list.find((g) => g.id === deviceId);
        if (exact) return exact;
      }
      const moza = list.find((g) => isWheelbaseDevice(g.id)) || list.find((g) => isMozaDeviceId(g.id));
      return moza || list[0];
    }

    autoDetectMoza() {
      const gps = this.getConnectedGamepads();
      if (gps.length === 0) {
        return {
          ok: false,
          message: 'No USB wheel or controller detected. Plug in your MOZA rig and turn the wheel slightly.'
        };
      }

      const wheelGp =
        gps.find((g) => isWheelbaseDevice(g.id)) ||
        gps.find((g) => isMozaDeviceId(g.id) && !isPedalOnlyDevice(g.id)) ||
        gps[0];

      const pedalGp =
        gps.find((g) => isPedalOnlyDevice(g.id)) ||
        gps.find((g) => g.id !== wheelGp.id && isMozaDeviceId(g.id)) ||
        wheelGp;

      const isSeparatePedals = pedalGp.id !== wheelGp.id;
      const isMoza = isMozaDeviceId(wheelGp.id) || isMozaDeviceId(pedalGp.id);

      // Steering on Axis 0 (X) of wheelbase
      this.profile.axes.steer = {
        deviceId: wheelGp.id,
        axis: 0,
        invert: false,
        centerVal: 0
      };

      // Accurate Windows Chromium HID axis layout for MOZA hardware:
      // - Base-connected pedals (R3/R5/R9/R12 + SR-P Lite): Gas = Axis 2 (Z), Brake = Axis 5 (Rz)
      // - Standalone USB SR-P / CRP pedals: Gas = Axis 3 (Rx), Brake = Axis 4 (Ry) (if >= 5 axes), else 0 / 1
      let throttleAxis;
      let brakeAxis;
      if (isSeparatePedals) {
        if (isMoza && pedalGp.axes.length >= 5) {
          throttleAxis = 3; // Rx
          brakeAxis = 4;    // Ry
        } else {
          throttleAxis = 0;
          brakeAxis = pedalGp.axes.length > 1 ? 1 : 0;
        }
      } else {
        if (pedalGp.axes.length >= 6) {
          throttleAxis = 2; // Z  (MOZA base throttle)
          brakeAxis = 5;    // Rz (MOZA base brake)
        } else if (pedalGp.axes.length >= 3) {
          throttleAxis = 2;
          brakeAxis = 1;
        } else {
          throttleAxis = 1;
          brakeAxis = 2;
        }
      }

      const tEp = inferPedalEndpoints(pedalGp.axes[throttleAxis]);
      const bEp = inferPedalEndpoints(pedalGp.axes[brakeAxis]);

      this.profile.axes.throttle = {
        deviceId: pedalGp.id,
        axis: throttleAxis,
        invert: false,
        restVal: tEp.restVal,
        fullVal: tEp.fullVal
      };

      this.profile.axes.brake = {
        deviceId: pedalGp.id,
        axis: brakeAxis,
        invert: false,
        restVal: bEp.restVal,
        fullVal: bEp.fullVal
      };

      // MOZA ES / CS / RS / KS / GS rim paddles are Gamepad API buttons 12 (Left) & 13 (Right)
      if (!this.profile.buttons.shiftDown) {
        const leftPaddle = isMoza && wheelGp.buttons.length > 13 ? 12 : (wheelGp.buttons.length > 0 ? 0 : null);
        if (leftPaddle !== null) this.profile.buttons.shiftDown = { deviceId: wheelGp.id, button: leftPaddle };
      }
      if (!this.profile.buttons.shiftUp) {
        const rightPaddle = isMoza && wheelGp.buttons.length > 13 ? 13 : (wheelGp.buttons.length > 1 ? 1 : null);
        if (rightPaddle !== null) this.profile.buttons.shiftUp = { deviceId: wheelGp.id, button: rightPaddle };
      }

      this._autoDetectedOnce = true;
      this.saveProfile();
      return {
        ok: true,
        message: isSeparatePedals
          ? `MOZA Wheel (${shortDeviceName(wheelGp.id)}) + Pedals (${shortDeviceName(pedalGp.id)}): Gas=Axis ${throttleAxis}, Brake=Axis ${brakeAxis}. Test pedals or click Bind Gas/Brake.`
          : `Detected ${shortDeviceName(wheelGp.id)}: Steer=Axis 0, Gas=Axis ${throttleAxis}, Brake=Axis ${brakeAxis}. Test pedals below or click Bind Gas/Brake to fine-tune.`
      };
    }

    // Start interactive binding capture for an axis ('steer'|'throttle'|'brake') or button action
    startCapture(kind, targetKey, onStatus, onComplete) {
      const gps = this.getConnectedGamepads();
      if (gps.length === 0) {
        if (onStatus) onStatus('No controller detected! Move the wheel or press a button first so Windows wakes the USB device.');
        return false;
      }

      const baselines = {};
      const btnBaselines = {};
      gps.forEach((gp) => {
        baselines[gp.index] = Array.from(gp.axes);
        btnBaselines[gp.index] = gp.buttons.map((b) => !!b.pressed);
      });

      this._capture = {
        kind,
        targetKey,
        baselines,
        btnBaselines,
        startedAt: performance.now(),
        lockedAxis: null,
        onStatus,
        onComplete
      };

      if (onStatus) {
        if (kind === 'axis' && targetKey === 'steer') {
          onStatus('Turn your steering wheel left or right...');
        } else if (kind === 'axis') {
          onStatus(`Keep foot OFF pedal, then press ${targetKey.toUpperCase()} firmly down...`);
        } else {
          onStatus(`Press any wheel button or paddle for "${targetKey}"...`);
        }
      }
      return true;
    }

    cancelCapture() {
      this._capture = null;
    }

    _processCapture(gps) {
      const cap = this._capture;
      if (!cap) return;

      const now = performance.now();
      if (now - cap.startedAt > 12000) {
        this._capture = null;
        if (cap.onStatus) cap.onStatus('Binding timed out. Try again.');
        if (cap.onComplete) cap.onComplete(false);
        return;
      }

      if (cap.kind === 'button') {
        for (const gp of gps) {
          const prev = cap.btnBaselines[gp.index] || [];
          for (let bi = 0; bi < gp.buttons.length; bi++) {
            const pressed = !!(gp.buttons[bi] && gp.buttons[bi].pressed);
            if (pressed && !prev[bi]) {
              this.profile.buttons[cap.targetKey] = {
                deviceId: gp.id,
                button: bi
              };
              this.saveProfile();
              this._capture = null;
              if (cap.onStatus) cap.onStatus(`Bound "${cap.targetKey}" to Button ${bi} on ${shortDeviceName(gp.id)}.`);
              if (cap.onComplete) cap.onComplete(true);
              return;
            }
          }
        }
        return;
      }

      // Steering axis capture
      if (cap.targetKey === 'steer') {
        for (const gp of gps) {
          const base = cap.baselines[gp.index] || [];
          for (let ai = 0; ai < gp.axes.length; ai++) {
            const rest = base[ai] !== undefined ? base[ai] : 0;
            const cur = gp.axes[ai];
            if (Math.abs(cur - rest) > 0.2) {
              this.profile.axes.steer = {
                deviceId: gp.id,
                axis: ai,
                invert: false,
                centerVal: Math.abs(rest) < 0.15 ? 0 : snapEndpoint(rest)
              };
              this.saveProfile();
              this._capture = null;
              if (cap.onStatus) cap.onStatus(`Steering bound to Axis ${ai} on ${shortDeviceName(gp.id)}.`);
              if (cap.onComplete) cap.onComplete(true);
              return;
            }
          }
        }
        return;
      }

      // Two-point pedal capture (throttle / brake)
      // Ignore the bound steering axis on the wheelbase so slight wheel bumps don't hijack pedal capture
      const steerCfg = this.profile.axes.steer;

      if (!cap.lockedAxis) {
        let best = null;
        for (const gp of gps) {
          const base = cap.baselines[gp.index] || [];
          for (let ai = 0; ai < gp.axes.length; ai++) {
            if (steerCfg && steerCfg.deviceId === gp.id && steerCfg.axis === ai) continue;
            const rest = base[ai] !== undefined ? base[ai] : 0;
            const cur = gp.axes[ai];
            const delta = Math.abs(cur - rest);
            if (delta > 0.18 && (!best || delta > best.delta)) {
              best = { gpIndex: gp.index, deviceId: gp.id, axis: ai, restVal: rest, peakVal: cur, delta };
            }
          }
        }
        if (best) {
          cap.lockedAxis = {
            gpIndex: best.gpIndex,
            deviceId: best.deviceId,
            axis: best.axis,
            restVal: snapEndpoint(best.restVal),
            peakVal: best.peakVal,
            lockedAt: now
          };
          if (cap.onStatus) cap.onStatus(`Pedal detected on Axis ${best.axis} — press fully down & hold briefly...`);
        }
      } else {
        const gp = gps.find((g) => g.index === cap.lockedAxis.gpIndex);
        if (gp && gp.axes[cap.lockedAxis.axis] !== undefined) {
          const cur = gp.axes[cap.lockedAxis.axis];
          if (Math.abs(cur - cap.lockedAxis.restVal) > Math.abs(cap.lockedAxis.peakVal - cap.lockedAxis.restVal)) {
            cap.lockedAxis.peakVal = cur;
          }
        }
        // Finish after 800ms peak capture window
        if (now - cap.lockedAxis.lockedAt >= 800) {
          const locked = cap.lockedAxis;
          const snappedFull = snapEndpoint(locked.peakVal);
          this.profile.axes[cap.targetKey] = {
            deviceId: locked.deviceId,
            axis: locked.axis,
            invert: false,
            restVal: locked.restVal,
            fullVal: snappedFull
          };
          this.saveProfile();
          this._capture = null;
          if (cap.onStatus) {
            cap.onStatus(
              `Bound ${cap.targetKey.toUpperCase()} to Axis ${locked.axis} (${locked.restVal} → ${snappedFull}) on ${shortDeviceName(locked.deviceId)}.`
            );
          }
          if (cap.onComplete) cap.onComplete(true);
        }
      }
    }

    _readPedalAxis(cfg) {
      if (!cfg) return 0;
      const gp = this.findGamepadById(cfg.deviceId);
      if (!gp || gp.axes[cfg.axis] === undefined) return 0;
      const raw = gp.axes[cfg.axis];
      const rest = cfg.restVal !== undefined ? cfg.restVal : -1.0;
      const full = cfg.fullVal !== undefined ? cfg.fullVal : 1.0;
      const span = full - rest;
      if (Math.abs(span) < 0.05) return 0;

      let norm = (raw - rest) / span;
      if (cfg.invert) norm = 1.0 - norm;
      norm = clamp(norm, 0, 1);

      const dz = clamp(this.profile.pedalDeadzone || 0, 0, 0.25);
      if (norm <= dz) return 0;
      norm = (norm - dz) / (1 - dz);
      return clamp(norm, 0, 1);
    }

    _readSteerAxis(cfg) {
      if (!cfg) return { raw: 0, norm: 0, connected: false };
      const gp = this.findGamepadById(cfg.deviceId);
      if (!gp || gp.axes[cfg.axis] === undefined) return { raw: 0, norm: 0, connected: false };

      const center = cfg.centerVal || 0;
      let raw = gp.axes[cfg.axis] - center;
      if (cfg.invert) raw = -raw;
      raw = clamp(raw, -1, 1);

      const dz = clamp(this.profile.steerDeadzone || 0, 0, 0.15);
      let norm = 0;
      if (Math.abs(raw) > dz) {
        norm = Math.sign(raw) * ((Math.abs(raw) - dz) / (1 - dz));
      }

      // Scale by Pit House Lock / Sim Lock ratio
      const pitLock = Math.max(180, this.profile.pitHouseLockDeg || 1440);
      const simLock = Math.max(180, this.profile.simLockDeg || 1440);
      norm = clamp(norm * (pitLock / simLock), -1, 1);

      // Apply linearity gamma
      const gamma = Math.max(0.5, Math.min(2.5, this.profile.steerGamma || 1.0));
      if (gamma !== 1.0) {
        norm = Math.sign(norm) * Math.pow(Math.abs(norm), gamma);
      }

      return { raw, norm, connected: true };
    }

    setKeyboardOverride() {
      this.state.hardwareSteeringActive = false;
    }

    poll() {
      const gps = this.getConnectedGamepads();
      this.gamepads = gps;
      this.state.connectedCount = gps.length;
      this.state.mozaDetected = gps.some((g) => isMozaDeviceId(g.id));
      const primary = this.findGamepadById(this.profile.axes.steer.deviceId, gps);
      this.state.primaryName = primary ? shortDeviceName(primary.id) : '';
      this.state.wheelMovedThisFrame = false;
      this.state.pedalsActiveThisFrame = false;

      // Auto-detect once automatically if device was already connected at launch with an unbound profile
      if (!this._capture && gps.length > 0 && !this.profile.axes.steer.deviceId && !this._autoDetectedOnce) {
        this.autoDetectMoza();
        if (this.callbacks && typeof this.callbacks.onProfileChanged === 'function') {
          this.callbacks.onProfileChanged();
        }
      }

      // Handle interactive capture mode first
      if (this._capture) {
        this._processCapture(gps);
        return this.state;
      }

      if (!this.profile.enabled || gps.length === 0) {
        this.state.steerNorm = 0;
        this.state.throttle = 0;
        this.state.brake = 0;
        this.state.hardwareSteeringActive = false;
        this._lastSteerRaw = null;
        return this.state;
      }

      // 1. Read Steering
      const steerRes = this._readSteerAxis(this.profile.axes.steer);
      this.state.steerRaw = steerRes.raw;
      this.state.steerNorm = steerRes.norm;

      if (steerRes.connected) {
        if (this._lastSteerRaw === null) {
          this._lastSteerRaw = steerRes.raw;
          if (this.state.mozaDetected) this.state.hardwareSteeringActive = true;
        } else if (Math.abs(steerRes.raw - this._lastSteerRaw) > 0.004) {
          this.state.wheelMovedThisFrame = true;
          this.state.hardwareSteeringActive = true;
          this._lastSteerRaw = steerRes.raw;
        }
      }

      // 2. Read Analog Pedals
      const tLinear = this._readPedalAxis(this.profile.axes.throttle);
      const bLinear = this._readPedalAxis(this.profile.axes.brake);
      const tGamma = Math.max(0.5, Math.min(2.5, this.profile.throttleGamma || 1.0));
      const bGamma = Math.max(0.5, Math.min(2.5, this.profile.brakeGamma || 1.0));

      this.state.throttle = tLinear > 0 ? Math.pow(tLinear, tGamma) : 0;
      this.state.brake = bLinear > 0 ? Math.pow(bLinear, bGamma) : 0;
      this.state.pedalsActiveThisFrame = this.state.throttle > 0.015 || this.state.brake > 0.015;
      this.state.lookLeftHeld = false;
      this.state.lookRightHeld = false;

      // 3. Button Bindings (hold-type for lookLeft/lookRight, edge-triggered for discrete actions)
      Object.keys(this.profile.buttons).forEach((action) => {
        const binding = this.profile.buttons[action];
        if (!binding || binding.button === null || binding.button === undefined) return;
        const gp = this.findGamepadById(binding.deviceId, gps);
        if (!gp || !gp.buttons[binding.button]) return;

        const key = `${gp.index}:${binding.button}`;
        const pressed = !!gp.buttons[binding.button].pressed;
        if (action === 'lookLeft') {
          if (pressed) this.state.lookLeftHeld = true;
          return;
        }
        if (action === 'lookRight') {
          if (pressed) this.state.lookRightHeld = true;
          return;
        }
        const wasPressed = !!this.prevButtons.get(key);
        if (pressed && !wasPressed) {
          if (this.callbacks && typeof this.callbacks.onAction === 'function') {
            this.callbacks.onAction(action);
          }
        }
      });

      // Store button states for next frame
      const nextPrev = new Map();
      gps.forEach((gp) => {
        gp.buttons.forEach((b, bi) => {
          if (b && b.pressed) nextPrev.set(`${gp.index}:${bi}`, true);
        });
      });
      this.prevButtons = nextPrev;

      return this.state;
    }

    pulseCurbHaptic() {
      for (const gp of this.gamepads) {
        try {
          if (gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
            gp.vibrationActuator.playEffect('dual-rumble', {
              duration: 140,
              strongMagnitude: 0.45,
              weakMagnitude: 0.65
            }).catch(() => {});
          }
        } catch (_e) {
          // Ignore unsupported haptic devices
        }
      }
    }
  }

  global.MozaInputManager = MozaInputManager;
  global.MOZA_SHORT_NAME = shortDeviceName;
  global.MOZA_DEFAULT_PROFILE = DEFAULT_PROFILE;
})(window);
