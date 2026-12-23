(function (global) {
  'use strict';

  // USB Vendor ID for Gudsen / MOZA Racing
  const MOZA_VID = 0x346e;
  const PID_PAGE = 0x000f;
  const GD_PAGE = 0x0001;
  const ORD_PAGE = 0x000a;

  // Full 32-bit WebHID usage helper: (usagePage << 16) | usageId
  const u = (page, id) => (((page & 0xffff) << 16) | (id & 0xffff)) >>> 0;

  const USAGE = {
    // Generic Desktop & Ordinals
    GD_X: u(GD_PAGE, 0x0030),
    GD_Y: u(GD_PAGE, 0x0031),
    ORDINAL_1: u(ORD_PAGE, 0x0001),
    ORDINAL_2: u(ORD_PAGE, 0x0002),

    // PID Report / Collection Usages
    SET_EFFECT_REPORT: u(PID_PAGE, 0x0021),
    EFFECT_BLOCK_INDEX: u(PID_PAGE, 0x0022),
    EFFECT_TYPE: u(PID_PAGE, 0x0025),
    ET_CONSTANT_FORCE: u(PID_PAGE, 0x0026),
    ET_RAMP: u(PID_PAGE, 0x0027),
    ET_CUSTOM: u(PID_PAGE, 0x0028),
    ET_SQUARE: u(PID_PAGE, 0x0030),
    ET_SINE: u(PID_PAGE, 0x0031),
    ET_TRIANGLE: u(PID_PAGE, 0x0032),
    ET_SAWTOOTH_UP: u(PID_PAGE, 0x0033),
    ET_SAWTOOTH_DOWN: u(PID_PAGE, 0x0034),
    ET_SPRING: u(PID_PAGE, 0x0040),
    ET_DAMPER: u(PID_PAGE, 0x0041),
    ET_INERTIA: u(PID_PAGE, 0x0042),
    ET_FRICTION: u(PID_PAGE, 0x0043),

    DURATION: u(PID_PAGE, 0x0050),
    TRIGGER_REPEAT_INTERVAL: u(PID_PAGE, 0x0051),
    GAIN: u(PID_PAGE, 0x0052),
    TRIGGER_BUTTON: u(PID_PAGE, 0x0053),
    SAMPLE_PERIOD: u(PID_PAGE, 0x0054),
    AXES_ENABLE: u(PID_PAGE, 0x0055),
    DIRECTION_ENABLE: u(PID_PAGE, 0x0056),
    DIRECTION: u(PID_PAGE, 0x0057),

    OFFSET: u(PID_PAGE, 0x006f),
    MAGNITUDE: u(PID_PAGE, 0x0070),
    PHASE: u(PID_PAGE, 0x0071),
    PERIOD: u(PID_PAGE, 0x0072),
    SET_CONSTANT_FORCE_REPORT: u(PID_PAGE, 0x0073),

    EFFECT_OPERATION_REPORT: u(PID_PAGE, 0x0077),
    EFFECT_OPERATION: u(PID_PAGE, 0x0078),
    OP_EFFECT_START: u(PID_PAGE, 0x0079),
    OP_EFFECT_START_SOLO: u(PID_PAGE, 0x007a),
    OP_EFFECT_STOP: u(PID_PAGE, 0x007b),
    LOOP_COUNT: u(PID_PAGE, 0x007c),

    DEVICE_GAIN_VALUE: u(PID_PAGE, 0x007e),
    PID_POOL_REPORT: u(PID_PAGE, 0x007f),
    RAM_POOL_SIZE: u(PID_PAGE, 0x0080),
    SIMULTANEOUS_EFFECTS_MAX: u(PID_PAGE, 0x0083),

    BLOCK_LOAD_REPORT: u(PID_PAGE, 0x0089),
    BLOCK_LOAD_STATUS: u(PID_PAGE, 0x008b),
    BLOCK_LOAD_SUCCESS: u(PID_PAGE, 0x008c),
    BLOCK_LOAD_FULL: u(PID_PAGE, 0x008d),
    BLOCK_LOAD_ERROR: u(PID_PAGE, 0x008e),
    BLOCK_FREE_REPORT: u(PID_PAGE, 0x0090),

    DEVICE_CONTROL_REPORT: u(PID_PAGE, 0x0095),
    DEVICE_CONTROL: u(PID_PAGE, 0x0096),
    DC_ENABLE_ACTUATORS: u(PID_PAGE, 0x0097),
    DC_DISABLE_ACTUATORS: u(PID_PAGE, 0x0098),
    DC_STOP_ALL: u(PID_PAGE, 0x0099),
    DC_RESET: u(PID_PAGE, 0x009a),
    DC_PAUSE: u(PID_PAGE, 0x009b),
    DC_CONTINUE: u(PID_PAGE, 0x009c),

    DEVICE_GAIN_REPORT: u(PID_PAGE, 0x009d),
    CREATE_NEW_EFFECT_REPORT: u(PID_PAGE, 0x00ab),
    RAM_POOL_AVAILABLE: u(PID_PAGE, 0x00ac)
  };

  // Canonical USB HID PID 1.01 selector ordering.
  // Windows Chromium reconstructs HID descriptors via an unstable bit-offset sort
  // (services/device/hid/hid_service_win.cc), which scrambles array usage order on MOZA wheelbases.
  // Re-sorting present selector usages by this canonical order restores exact firmware ordinals.
  const SPEC_SELECTOR_ORDER = {
    effectType: [
      USAGE.ET_CONSTANT_FORCE,
      USAGE.ET_RAMP,
      USAGE.ET_SQUARE,
      USAGE.ET_SINE,
      USAGE.ET_TRIANGLE,
      USAGE.ET_SAWTOOTH_UP,
      USAGE.ET_SAWTOOTH_DOWN,
      USAGE.ET_SPRING,
      USAGE.ET_DAMPER,
      USAGE.ET_INERTIA,
      USAGE.ET_FRICTION,
      USAGE.ET_CUSTOM
    ],
    effectOperation: [
      USAGE.OP_EFFECT_START,
      USAGE.OP_EFFECT_START_SOLO,
      USAGE.OP_EFFECT_STOP
    ],
    deviceControl: [
      USAGE.DC_ENABLE_ACTUATORS,
      USAGE.DC_DISABLE_ACTUATORS,
      USAGE.DC_STOP_ALL,
      USAGE.DC_RESET,
      USAGE.DC_PAUSE,
      USAGE.DC_CONTINUE
    ],
    blockLoadStatus: [
      USAGE.BLOCK_LOAD_SUCCESS,
      USAGE.BLOCK_LOAD_FULL,
      USAGE.BLOCK_LOAD_ERROR
    ]
  };

  const DEFAULT_FFB_CONFIG = {
    enabled: false,
    strength: 0.35,      // 0..1 (conservative 35% default for Direct Drive safety)
    staticReturn: 0.08,  // 0..0.40 (gentle low-speed / stationary centering)
    damping: 0.15,       // 0..0.50 (smooth anti-oscillation damping)
    curbJolt: 0.35,      // 0..1.0 (kerb touch jolt strength)
    invert: false        // Flip motor force direction if needed
  };

  const MAX_SAFE_FORCE = 0.85;
  const STREAM_INTERVAL_MS = 16; // ~60 Hz constant force updates
  const IDLE_ZERO_MS = 450;      // Safety watchdog: zero motor if physics stalls
  const MAX_CONSECUTIVE_ERRORS = 3;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function hexBytes(buf) {
    const arr = buf instanceof DataView
      ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
      : new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength || buf.length);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join(' ');
  }

  function hexUsage(u32) {
    return '0x' + (u32 >>> 0).toString(16).padStart(8, '0');
  }

  function isWindowsPlatform() {
    try {
      if (global.navigator && /win/i.test(global.navigator.platform || global.navigator.userAgent || '')) {
        return true;
      }
      if (typeof process !== 'undefined' && process.platform === 'win32') return true;
    } catch (_e) {
      // Ignore
    }
    return false;
  }

  // Expand a WebHID HIDReportItem's usage list
  function getItemUsages(item) {
    if (!item) return [];
    if (item.isRange && typeof item.usageMinimum === 'number' && typeof item.usageMaximum === 'number') {
      const out = [];
      const maxSpan = Math.min(item.usageMaximum, item.usageMinimum + 64);
      for (let x = item.usageMinimum; x <= maxSpan; x++) out.push(x >>> 0);
      return out;
    }
    if (Array.isArray(item.usages) && item.usages.length > 0) {
      return item.usages.map((x) => x >>> 0);
    }
    return [];
  }

  // Fix MOZA 1-bit (0..0) and Windows Chromium inverted array ranges (e.g. 11..0, 3..0)
  function resolveLogicalRange(item) {
    const size = Math.max(1, item.reportSize || 1);
    const fullUnsignedMax = size >= 31 ? 0x7fffffff : ((1 << size) - 1);
    let min = typeof item.logicalMinimum === 'number' ? item.logicalMinimum : 0;
    let max = typeof item.logicalMaximum === 'number' ? item.logicalMaximum : 0;
    let fixedZeroRange = false;

    if (item.isArray && max < min) {
      // Windows Chromium reports PID selector arrays with inverted logicalMinimum=N, logicalMaximum=0
      fixedZeroRange = true;
      min = 1;
      max = fullUnsignedMax;
    } else if (min === 0 && max === 0) {
      fixedZeroRange = true;
      max = fullUnsignedMax;
    } else if (max < min) {
      // Handle malformed unsigned max reported as negative
      max = fullUnsignedMax;
    }
    return { min, max, isSigned: min < 0, fixedZeroRange };
  }

  // Detect which canonical selector family an array item belongs to
  function detectSelectorFamily(usages) {
    const set = new Set(usages);
    for (const [family, canonical] of Object.entries(SPEC_SELECTOR_ORDER)) {
      let hits = 0;
      for (const cu of canonical) {
        if (set.has(cu)) hits++;
      }
      if (hits >= 1) return family;
    }
    return null;
  }

  // Map a selector usage to its integer ordinal value for an Array item
  function resolveSelectorValue(field, targetUsage, useCanonicalOrder) {
    const usages = field.usages || [];
    const family = field.selectorFamily;
    // Standard USB HID PID 1.01 selector arrays are 1-based (1 = first usage, 0 = none)
    const baseMin = (family && SPEC_SELECTOR_ORDER[family])
      ? (field.logicalMin === 0 ? 0 : 1)
      : (field.logicalMin >= 0 ? field.logicalMin : 1);

    if (useCanonicalOrder && family && SPEC_SELECTOR_ORDER[family]) {
      const canonical = SPEC_SELECTOR_ORDER[family];
      const present = new Set(usages);
      // Keep only usages advertised by this device, in canonical USB PID 1.01 spec order
      const ordered = canonical.filter((cu) => present.has(cu));
      const idx = ordered.indexOf(targetUsage);
      if (idx >= 0) return baseMin + idx;
      // Fallback to raw canonical position if descriptor omitted explicit list
      const rawIdx = canonical.indexOf(targetUsage);
      if (rawIdx >= 0) return baseMin + rawIdx;
    }

    // Verbatim order (e.g. non-Windows or non-PID array)
    const idx = usages.indexOf(targetUsage);
    if (idx >= 0) return baseMin + idx;
    return null;
  }

  // Parse one HIDReportInfo into bit-addressed fields
  function parseReportInfo(report, kind, collectionUsage) {
    const fields = [];
    const allUsages = new Set();
    let bitOffset = 0;

    const items = Array.isArray(report.items) ? report.items : [];
    for (const item of items) {
      const size = Math.max(0, item.reportSize || 0);
      const count = Math.max(0, item.reportCount || 0);
      const totalBits = size * count;
      if (totalBits === 0) continue;

      if (item.isConstant) {
        bitOffset += totalBits;
        continue;
      }

      const usages = getItemUsages(item);
      usages.forEach((x) => allUsages.add(x));
      const range = resolveLogicalRange(item);

      if (item.isArray) {
        const family = detectSelectorFamily(usages);
        for (let i = 0; i < count; i++) {
          fields.push({
            bitOffset: bitOffset + i * size,
            bitSize: size,
            isArray: true,
            usage: usages.length === 1 ? usages[0] : null,
            usages,
            selectorFamily: family,
            logicalMin: range.min,
            logicalMax: range.max,
            isSigned: range.isSigned,
            fixedZeroRange: range.fixedZeroRange,
            indexInItem: i
          });
        }
      } else {
        for (let i = 0; i < count; i++) {
          let fieldUsage = null;
          if (item.isRange && typeof item.usageMinimum === 'number') {
            fieldUsage = Math.min(item.usageMaximum, item.usageMinimum + i) >>> 0;
          } else if (usages.length > 0) {
            fieldUsage = usages[Math.min(i, usages.length - 1)];
          }
          fields.push({
            bitOffset: bitOffset + i * size,
            bitSize: size,
            isArray: false,
            usage: fieldUsage,
            usages: fieldUsage !== null ? [fieldUsage] : [],
            selectorFamily: null,
            logicalMin: range.min,
            logicalMax: range.max,
            isSigned: range.isSigned,
            fixedZeroRange: range.fixedZeroRange,
            indexInItem: i
          });
        }
      }

      bitOffset += totalBits;
    }

    return {
      kind,
      reportId: report.reportId || 0,
      collectionUsage: collectionUsage || null,
      byteLength: Math.ceil(bitOffset / 8),
      totalBits: bitOffset,
      fields,
      allUsages
    };
  }

  // Collect all output and feature reports across top-level and nested collections
  function collectReports(collections) {
    const outMap = new Map();
    const featMap = new Map();

    const register = (map, report, kind, colUsage) => {
      if (!report || typeof report.reportId !== 'number') return;
      const parsed = parseReportInfo(report, kind, colUsage);
      const prev = map.get(parsed.reportId);
      if (!prev || parsed.fields.length > prev.fields.length) {
        map.set(parsed.reportId, parsed);
      } else if (!prev.collectionUsage && colUsage) {
        prev.collectionUsage = colUsage;
      }
    };

    const walk = (cols) => {
      if (!Array.isArray(cols)) return;
      for (const col of cols) {
        const colUsage = (typeof col.usagePage === 'number' && typeof col.usage === 'number')
          ? u(col.usagePage, col.usage)
          : null;
        if (Array.isArray(col.outputReports)) {
          col.outputReports.forEach((r) => register(outMap, r, 'output', colUsage));
        }
        if (Array.isArray(col.featureReports)) {
          col.featureReports.forEach((r) => register(featMap, r, 'feature', colUsage));
        }
        if (Array.isArray(col.children)) walk(col.children);
      }
    };

    walk(collections);
    return {
      outputReports: Array.from(outMap.values()),
      featureReports: Array.from(featMap.values())
    };
  }

  // Identify standard USB HID-PID reports from a WebHID device's collections
  function parsePidLayout(device, options) {
    const opts = options || {};
    const useCanonicalOrder = opts.forceCanonicalOrder !== undefined
      ? !!opts.forceCanonicalOrder
      : isWindowsPlatform();

    const { outputReports, featureReports } = collectReports(device && device.collections);
    const hasAny = (rep, list) => list.some((x) => rep.allUsages.has(x));

    const etUsages = SPEC_SELECTOR_ORDER.effectType;
    const opUsages = SPEC_SELECTOR_ORDER.effectOperation;
    const dcUsages = SPEC_SELECTOR_ORDER.deviceControl;
    const blUsages = SPEC_SELECTOR_ORDER.blockLoadStatus;

    const layout = {
      useCanonicalOrder,
      setEffect: outputReports.find((r) =>
        r.collectionUsage === USAGE.SET_EFFECT_REPORT ||
        ((r.allUsages.has(USAGE.EFFECT_TYPE) || hasAny(r, etUsages)) &&
          (r.allUsages.has(USAGE.DURATION) || r.allUsages.has(USAGE.GAIN) || r.allUsages.has(USAGE.EFFECT_BLOCK_INDEX)))
      ) || null,

      setConstantForce: outputReports.find((r) =>
        r.collectionUsage === USAGE.SET_CONSTANT_FORCE_REPORT ||
        (r.allUsages.has(USAGE.MAGNITUDE) &&
          !r.allUsages.has(USAGE.OFFSET) &&
          !r.allUsages.has(USAGE.PHASE) &&
          !r.allUsages.has(USAGE.PERIOD))
      ) || null,

      effectOperation: outputReports.find((r) =>
        r.collectionUsage === USAGE.EFFECT_OPERATION_REPORT ||
        r.allUsages.has(USAGE.EFFECT_OPERATION) ||
        hasAny(r, opUsages)
      ) || null,

      deviceControl: outputReports.find((r) =>
        r.collectionUsage === USAGE.DEVICE_CONTROL_REPORT ||
        r.collectionUsage === USAGE.DEVICE_CONTROL ||
        r.allUsages.has(USAGE.DEVICE_CONTROL) ||
        hasAny(r, dcUsages)
      ) || null,

      deviceGain: outputReports.find((r) =>
        r.collectionUsage === USAGE.DEVICE_GAIN_REPORT ||
        (r.allUsages.has(USAGE.DEVICE_GAIN_VALUE) && !r.allUsages.has(USAGE.EFFECT_BLOCK_INDEX))
      ) || null,

      blockFree: outputReports.find((r) =>
        r.collectionUsage === USAGE.BLOCK_FREE_REPORT ||
        (r.allUsages.has(USAGE.EFFECT_BLOCK_INDEX) && r.allUsages.size === 1)
      ) || null,

      createNewEffect: featureReports.find((r) =>
        r.collectionUsage === USAGE.CREATE_NEW_EFFECT_REPORT ||
        r.allUsages.has(USAGE.EFFECT_TYPE) ||
        hasAny(r, etUsages)
      ) || null,

      blockLoad: featureReports.find((r) =>
        r.collectionUsage === USAGE.BLOCK_LOAD_REPORT ||
        r.allUsages.has(USAGE.BLOCK_LOAD_STATUS) ||
        hasAny(r, blUsages) ||
        r.allUsages.has(USAGE.RAM_POOL_AVAILABLE)
      ) || null,

      pidPool: featureReports.find((r) =>
        r.collectionUsage === USAGE.PID_POOL_REPORT ||
        r.allUsages.has(USAGE.RAM_POOL_SIZE) ||
        r.allUsages.has(USAGE.SIMULTANEOUS_EFFECTS_MAX)
      ) || null,

      outputReports,
      featureReports
    };

    layout.supported = !!(layout.setConstantForce && layout.effectOperation);
    return layout;
  }

  // Bit-level little-endian raw writer (no logicalMin/Max clamping — used for Trigger Button = 0)
  function writeFieldBitsRaw(buf, field, value) {
    if (!field || field.bitSize <= 0) return;
    const rounded = Math.round(value);
    let raw;
    if (rounded < 0) {
      if (field.bitSize >= 32) {
        raw = rounded >>> 0;
      } else {
        raw = (rounded + (1 << field.bitSize)) >>> 0;
      }
    } else {
      raw = rounded >>> 0;
    }

    for (let b = 0; b < field.bitSize; b++) {
      const pos = field.bitOffset + b;
      const byteIdx = pos >> 3;
      if (byteIdx >= buf.length) break;
      const mask = 1 << (pos & 7);
      if ((raw >>> b) & 1) buf[byteIdx] |= mask;
      else buf[byteIdx] &= ~mask;
    }
  }

  // Bit-level little-endian field writer (clamped to field logical range)
  function writeFieldBits(buf, field, value) {
    if (!field || field.bitSize <= 0) return;
    const clamped = Math.round(clamp(value, field.logicalMin, field.logicalMax));
    writeFieldBitsRaw(buf, field, clamped);
  }

  // Bit-level little-endian field reader
  function readFieldBits(dataView, field) {
    if (!field || field.bitSize <= 0) return 0;
    let raw = 0;
    for (let b = 0; b < field.bitSize; b++) {
      const pos = field.bitOffset + b;
      const byteIdx = pos >> 3;
      if (byteIdx >= dataView.byteLength) break;
      const bit = (dataView.getUint8(byteIdx) >> (pos & 7)) & 1;
      if (bit) raw |= (1 << b);
    }
    raw = raw >>> 0;
    if (field.isSigned && field.bitSize < 32 && (raw & (1 << (field.bitSize - 1)))) {
      return raw - (1 << field.bitSize);
    }
    return raw;
  }

  function findField(report, usageId) {
    if (!report) return null;
    return report.fields.find((f) => f.usage === usageId) || null;
  }

  function findFields(report, usageId) {
    if (!report) return [];
    return report.fields.filter((f) => f.usage === usageId);
  }

  function findSelectorField(report, family, fallbackUsage) {
    if (!report) return null;
    return (
      report.fields.find((f) => f.isArray && f.selectorFamily === family) ||
      report.fields.find((f) => f.usage === fallbackUsage) ||
      report.fields.find((f) => f.isArray) ||
      null
    );
  }

  // Report payload builders
  function buildDeviceControlPayload(report, commandUsage, useCanonicalOrder) {
    if (!report) return null;
    const buf = new Uint8Array(Math.max(1, report.byteLength));

    // Case A: Device Control exposed as individual 1-bit flags (common on MOZA R9/R5)
    const bitFlag = findField(report, commandUsage);
    if (bitFlag && !bitFlag.isArray) {
      writeFieldBits(buf, bitFlag, 1);
      return buf;
    }

    // Case B: Device Control exposed as a selector array
    const sel = findSelectorField(report, 'deviceControl', USAGE.DEVICE_CONTROL);
    if (sel) {
      const val = resolveSelectorValue(sel, commandUsage, useCanonicalOrder);
      if (val !== null) {
        writeFieldBits(buf, sel, val);
        return buf;
      }
    }
    return null;
  }

  function buildDeviceGainPayload(report, gainFraction) {
    if (!report) return null;
    const buf = new Uint8Array(Math.max(1, report.byteLength));
    const f = findField(report, USAGE.DEVICE_GAIN_VALUE) || report.fields[0];
    if (!f) return null;
    const val = Math.round(f.logicalMin + (f.logicalMax - f.logicalMin) * clamp(gainFraction, 0, 1));
    writeFieldBits(buf, f, val);
    return buf;
  }

  function buildCreateNewEffectPayload(report, effectTypeUsage, useCanonicalOrder) {
    if (!report) return null;
    const buf = new Uint8Array(Math.max(1, report.byteLength));
    const sel = findSelectorField(report, 'effectType', USAGE.EFFECT_TYPE);
    if (sel) {
      const val = resolveSelectorValue(sel, effectTypeUsage, useCanonicalOrder);
      writeFieldBits(buf, sel, val !== null ? val : 1);
    } else if (report.fields[0]) {
      writeFieldBits(buf, report.fields[0], 1);
    }
    return buf;
  }

  function buildSetEffectPayload(report, effectBlockIndex, effectTypeUsage, useCanonicalOrder) {
    if (!report) return null;
    const buf = new Uint8Array(Math.max(1, report.byteLength));

    const fIdx = findField(report, USAGE.EFFECT_BLOCK_INDEX);
    if (fIdx) writeFieldBits(buf, fIdx, effectBlockIndex);

    const fType = findSelectorField(report, 'effectType', USAGE.EFFECT_TYPE);
    if (fType) {
      const typeVal = resolveSelectorValue(fType, effectTypeUsage, useCanonicalOrder);
      writeFieldBits(buf, fType, typeVal !== null ? typeVal : 1);
    }

    // USB HID PID 1.01 & Linux hid-pidff: 0xFFFF (NULL) = infinite duration
    // (MOZA declares logicalMax=32767 which is only 32.7s if clamped!)
    const fDur = findField(report, USAGE.DURATION);
    if (fDur) {
      const infDur = fDur.bitSize >= 16 ? 0xffff : ((1 << fDur.bitSize) - 1);
      writeFieldBitsRaw(buf, fDur, infDur);
    }

    const fTrigRep = findField(report, USAGE.TRIGGER_REPEAT_INTERVAL);
    if (fTrigRep) writeFieldBits(buf, fTrigRep, 0);

    const fSample = findField(report, USAGE.SAMPLE_PERIOD);
    if (fSample) writeFieldBits(buf, fSample, 0);

    const fGain = findField(report, USAGE.GAIN);
    if (fGain) writeFieldBits(buf, fGain, fGain.logicalMax);

    // USB HID PID 1.01: Trigger Button 0 means "no trigger button" (do NOT clamp up to logicalMin=1!)
    const fTrigBtn = findField(report, USAGE.TRIGGER_BUTTON);
    if (fTrigBtn) writeFieldBitsRaw(buf, fTrigBtn, 0);

    // Mirror Linux hid-pidff default: Direction Enable = 1 (polar), axis flags = 0,
    // Direction = 90 deg (25% of [logicalMin..logicalMax] -> East / +X).
    const fDirEn = findField(report, USAGE.DIRECTION_ENABLE);
    if (fDirEn) {
      writeFieldBits(buf, fDirEn, 1);
    } else {
      // Fallback if firmware only exposes Cartesian X enable
      const fX = findField(report, USAGE.GD_X);
      if (fX) writeFieldBits(buf, fX, 1);
    }

    // Direction fields may be tagged directly as USAGE.DIRECTION (0x000f0057) OR as
    // Ordinal Instance 1/2 (0x000a0001 / 0x000a0002) right after Direction Enable (e.g. MOZA 0..36000)
    let dirFields = findFields(report, USAGE.DIRECTION);
    if (dirFields.length === 0) {
      const minBit = fDirEn ? fDirEn.bitOffset : 0;
      const ord1 = report.fields.find((f) => f.bitOffset > minBit && f.usage === USAGE.ORDINAL_1);
      const ord2 = ord1
        ? report.fields.find((f) => f.bitOffset > ord1.bitOffset && f.usage === USAGE.ORDINAL_2)
        : null;
      if (ord1) {
        dirFields = ord2 ? [ord1, ord2] : [ord1];
      }
    }

    if (dirFields.length > 0) {
      const d0 = dirFields[0];
      const dir90 = Math.round(d0.logicalMin + (d0.logicalMax - d0.logicalMin) * 0.25);
      writeFieldBits(buf, d0, dir90);
      for (let i = 1; i < dirFields.length; i++) {
        writeFieldBits(buf, dirFields[i], dirFields[i].logicalMin);
      }
    }

    return buf;
  }

  function buildConstantForcePayload(report, effectBlockIndex, normalizedForce) {
    if (!report) return null;
    const buf = new Uint8Array(Math.max(1, report.byteLength));
    const fIdx = findField(report, USAGE.EFFECT_BLOCK_INDEX);
    if (fIdx) writeFieldBits(buf, fIdx, effectBlockIndex);

    const fMag = findField(report, USAGE.MAGNITUDE);
    if (!fMag) return null;

    const clamped = clamp(normalizedForce, -1, 1);
    let val;
    if (fMag.logicalMin < 0) {
      val = clamped >= 0
        ? Math.round(clamped * fMag.logicalMax)
        : Math.round(clamped * Math.abs(fMag.logicalMin));
    } else {
      const mid = (fMag.logicalMin + fMag.logicalMax) / 2;
      const half = (fMag.logicalMax - fMag.logicalMin) / 2;
      val = Math.round(mid + clamped * half);
    }
    writeFieldBits(buf, fMag, val);
    return buf;
  }

  function buildEffectOperationPayload(report, effectBlockIndex, opUsage, loopCount, useCanonicalOrder) {
    if (!report) return null;
    const buf = new Uint8Array(Math.max(1, report.byteLength));

    const fIdx = findField(report, USAGE.EFFECT_BLOCK_INDEX);
    if (fIdx) writeFieldBits(buf, fIdx, effectBlockIndex);

    const bitFlag = findField(report, opUsage);
    if (bitFlag && !bitFlag.isArray) {
      writeFieldBits(buf, bitFlag, 1);
    } else {
      const sel = findSelectorField(report, 'effectOperation', USAGE.EFFECT_OPERATION);
      if (sel) {
        const val = resolveSelectorValue(sel, opUsage, useCanonicalOrder);
        writeFieldBits(buf, sel, val !== null ? val : 1);
      }
    }

    const fLoop = findField(report, USAGE.LOOP_COUNT);
    if (fLoop) writeFieldBits(buf, fLoop, loopCount);
    return buf;
  }

  class MozaFfbManager {
    constructor(options) {
      this.options = options || {};
      this.onStatusChange = typeof this.options.onStatusChange === 'function' ? this.options.onStatusChange : null;

      this.config = Object.assign({}, DEFAULT_FFB_CONFIG);
      this.device = null;
      this.layout = null;
      this.effectBlockIndex = 1;
      this.connected = false;
      this.ready = false;
      this.testing = false;
      this.statusMessage = 'Disconnected';

      // Physics & smoothing state
      this.lastOutputForce = 0;      // -1..+1 sent to wheel (pre-invert for UI meter)
      this.lastMotorForce = 0;       // -1..+1 actual motor command (post-invert)
      this._smoothedForce = 0;
      this._prevSteerNorm = null;
      this._filteredSteerVel = 0;
      this._joltTimer = 0;
      this._joltDuration = 0.14;
      this._joltAmp = 0;

      // Single serialized writer state
      this._writing = false;
      this._pendingForce = null;
      this._lastSentMotorForce = null;
      this._lastSendMs = 0;
      this._lastUpdateMs = 0;
      this._watchdogTimer = null;
      this._consecutiveErrors = 0;

      // Diagnostics
      this._diag = {
        deviceName: '',
        vendorId: 0,
        productId: 0,
        selectorMode: '',
        setupTraffic: [],
        writeCount: 0,
        errorCount: 0,
        lastError: '',
        lastForces: []
      };

      this._boundDisconnect = (ev) => {
        if (this.device && ev && ev.device === this.device) {
          this._handleUnexpectedDisconnect('USB wheel disconnected');
        }
      };
      if (global.navigator && global.navigator.hid && typeof global.navigator.hid.addEventListener === 'function') {
        global.navigator.hid.addEventListener('disconnect', this._boundDisconnect);
      }
    }

    isWebHidSupported() {
      return !!(global.navigator && global.navigator.hid && typeof global.navigator.hid.requestDevice === 'function');
    }

    setConfig(partial) {
      if (!partial || typeof partial !== 'object') return;
      if (partial.enabled !== undefined) this.config.enabled = !!partial.enabled;
      if (typeof partial.strength === 'number') this.config.strength = clamp(partial.strength, 0, 1);
      if (typeof partial.staticReturn === 'number') this.config.staticReturn = clamp(partial.staticReturn, 0, 0.4);
      if (typeof partial.damping === 'number') this.config.damping = clamp(partial.damping, 0, 0.5);
      if (typeof partial.curbJolt === 'number') this.config.curbJolt = clamp(partial.curbJolt, 0, 1);
      if (partial.invert !== undefined) this.config.invert = !!partial.invert;

      if (!this.config.enabled && this.ready && !this.testing) {
        this.setZero();
      }
    }

    _notifyStatus(msg) {
      if (msg !== undefined) this.statusMessage = msg;
      if (this.onStatusChange) {
        this.onStatusChange({
          connected: this.connected,
          ready: this.ready,
          testing: this.testing,
          deviceName: this._diag.deviceName,
          statusMessage: this.statusMessage
        });
      }
    }

    _logTraffic(dir, kind, reportId, buf, note) {
      this._diag.setupTraffic.push(
        `${dir} ${kind} id=0x${reportId.toString(16).padStart(2, '0')} [${hexBytes(buf)}]${note ? ' (' + note + ')' : ''}`
      );
      if (this._diag.setupTraffic.length > 40) this._diag.setupTraffic.shift();
    }

    async _sendOutput(reportId, buf, note) {
      if (!this.device || !this.device.opened) return;
      this._logTraffic('OUT', 'report', reportId, buf, note);
      await this.device.sendReport(reportId, buf);
    }

    async _sendFeature(reportId, buf, note) {
      if (!this.device || !this.device.opened) return;
      this._logTraffic('OUT', 'feature', reportId, buf, note);
      await this.device.sendFeatureReport(reportId, buf);
    }

    async _readFeature(reportId, note) {
      if (!this.device || !this.device.opened) return null;
      const view = await this.device.receiveFeatureReport(reportId);
      this._logTraffic('IN ', 'feature', reportId, view, note);
      return view;
    }

    async _pickHidDevice(explicitDevice) {
      if (explicitDevice) return explicitDevice;
      if (!this.isWebHidSupported()) {
        throw new Error('WebHID is not supported in this browser/runtime.');
      }

      // 1. Reuse already-permitted PID device if available
      try {
        const granted = await global.navigator.hid.getDevices();
        const existing = granted.find((d) => parsePidLayout(d, this.options).supported);
        if (existing) return existing;
      } catch (_e) {
        // Continue to requestDevice
      }

      // 2. Request MOZA Joystick/Gamepad/PID interfaces first (avoids vendor 0xFF00 interfaces)
      let picked = await global.navigator.hid.requestDevice({
        filters: [
          { vendorId: MOZA_VID, usagePage: PID_PAGE },
          { vendorId: MOZA_VID, usagePage: GD_PAGE, usage: 0x0004 },
          { vendorId: MOZA_VID, usagePage: GD_PAGE, usage: 0x0005 }
        ]
      });

      // 3. Fallback for non-MOZA HID-PID wheelbases
      if (!picked || picked.length === 0) {
        picked = await global.navigator.hid.requestDevice({
          filters: [
            { usagePage: PID_PAGE },
            { usagePage: GD_PAGE, usage: 0x0004 }
          ]
        });
      }

      if (!picked || picked.length === 0) {
        throw new Error('No HID wheelbase selected. Make sure your MOZA base is powered ON and connected via USB.');
      }
      return picked[0];
    }

    async connect(explicitDevice) {
      if (this.connected) {
        await this.disconnect();
      }

      this._diag.setupTraffic = [];
      this._diag.writeCount = 0;
      this._diag.errorCount = 0;
      this._diag.lastError = '';
      this._diag.lastForces = [];
      this._diag.rawDescriptor = [];
      this._diag.hidSelection = null;
      this._consecutiveErrors = 0;

      let dev = null;
      try {
        this._notifyStatus('Connecting to MOZA wheelbase…');
        dev = await this._pickHidDevice(explicitDevice);

        if (global.busSimDesktop && typeof global.busSimDesktop.getLastHidSelection === 'function') {
          try {
            this._diag.hidSelection = await global.busSimDesktop.getLastHidSelection();
          } catch (_e) {
            // Ignore IPC error
          }
        }

        // Capture raw WebHID collections & report items for exact hardware debugging
        const rawLines = [];
        const dumpCol = (col, depth) => {
          const pad = '  '.repeat(depth);
          const up = typeof col.usagePage === 'number' ? col.usagePage.toString(16).padStart(4, '0') : '????';
          const us = typeof col.usage === 'number' ? col.usage.toString(16).padStart(4, '0') : '????';
          rawLines.push(`${pad}Col up=0x${up} u=0x${us} out=${(col.outputReports || []).length} feat=${(col.featureReports || []).length} in=${(col.inputReports || []).length}`);
          const dumpReps = (label, reps) => {
            (reps || []).forEach((r) => {
              const itemsStr = (r.items || []).map((it) => {
                const usgs = it.isRange
                  ? `${hexUsage(it.usageMinimum)}..${hexUsage(it.usageMaximum)}`
                  : (it.usages || []).map((x) => hexUsage(x)).join('|');
                return `[sz=${it.reportSize} cnt=${it.reportCount}${it.isArray ? ' ARR' : ''}${it.isConstant ? ' CONST' : ''} ${it.logicalMinimum}..${it.logicalMaximum} u=${usgs || 'none'}]`;
              }).join(' ');
              rawLines.push(`${pad}  ${label} id=0x${(r.reportId || 0).toString(16).padStart(2, '0')}: ${itemsStr}`);
            });
          };
          dumpReps('OUT', col.outputReports);
          dumpReps('FEAT', col.featureReports);
          (col.children || []).forEach((ch) => dumpCol(ch, depth + 1));
        };
        (dev.collections || []).forEach((c) => dumpCol(c, 1));
        this._diag.rawDescriptor = rawLines;

        const layout = parsePidLayout(dev, this.options);
        this._diag.deviceName = dev.productName || `USB HID ${dev.vendorId.toString(16)}:${dev.productId.toString(16)}`;
        this._diag.vendorId = dev.vendorId || 0;
        this._diag.productId = dev.productId || 0;
        this._diag.selectorMode = layout.useCanonicalOrder ? 'canonical-usb-pid (Windows fix)' : 'verbatim';

        if (!layout.supported) {
          this.layout = layout;
          throw new Error(
            `Device "${this._diag.deviceName}" does not expose USB HID-PID Force Feedback reports (Set Constant Force / Effect Operation missing).`
          );
        }

        if (!dev.opened) {
          await dev.open();
        }

        this.device = dev;
        this.layout = layout;
        this.connected = true;

        await this._initPidSession();

        this.ready = true;
        this._lastUpdateMs = Date.now();
        this._startWatchdog();
        this._notifyStatus(`Connected: ${this._diag.deviceName}`);
        return { ok: true, deviceName: this._diag.deviceName };
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        this._diag.lastError = msg;
        this._diag.errorCount++;
        // Roll back any partial state safely
        if (this.device && this.device.opened) {
          try {
            await this._safeShutdownReports();
          } catch (_e) {
            // Ignore cleanup errors
          }
          try {
            await this.device.close();
          } catch (_e) {
            // Ignore close errors
          }
        }
        this.device = null;
        this.connected = false;
        this.ready = false;
        this._stopWatchdog();
        this._notifyStatus(`FFB Error: ${msg}`);
        return { ok: false, error: msg };
      }
    }

    async _initPidSession() {
      const L = this.layout;
      const canon = L.useCanonicalOrder;

      // 1. Read PID Pool feature report (expected by many HID-PID firmwares before allocation)
      if (L.pidPool) {
        try {
          await this._readFeature(L.pidPool.reportId, 'PID Pool');
        } catch (err) {
          this._diag.setupTraffic.push(`WARN PID Pool read skipped: ${err && err.message ? err.message : err}`);
        }
      }

      // 2. Device Control: Reset -> Stop All -> Enable Actuators (mirrors Linux hid-pidff)
      if (L.deviceControl) {
        const pReset = buildDeviceControlPayload(L.deviceControl, USAGE.DC_RESET, canon);
        if (pReset) {
          await this._sendOutput(L.deviceControl.reportId, pReset, 'DC Reset');
          await delay(30);
        }
        const pStopAll = buildDeviceControlPayload(L.deviceControl, USAGE.DC_STOP_ALL, canon);
        if (pStopAll) {
          await this._sendOutput(L.deviceControl.reportId, pStopAll, 'DC Stop All');
          await delay(20);
        }
        const pEnable = buildDeviceControlPayload(L.deviceControl, USAGE.DC_ENABLE_ACTUATORS, canon);
        if (pEnable) {
          await this._sendOutput(L.deviceControl.reportId, pEnable, 'DC Enable Actuators');
          await delay(20);
        }
      }

      // 3. Device Gain = 100%
      if (L.deviceGain) {
        const pGain = buildDeviceGainPayload(L.deviceGain, 1.0);
        if (pGain) {
          await this._sendOutput(L.deviceGain.reportId, pGain, 'Device Gain 100%');
          await delay(10);
        }
      }

      // 4. Create New Effect (ET Constant Force) + read Block Load for effectBlockIndex
      this.effectBlockIndex = 1;
      if (L.createNewEffect) {
        const pCreate = buildCreateNewEffectPayload(L.createNewEffect, USAGE.ET_CONSTANT_FORCE, canon);
        if (pCreate) {
          await this._sendFeature(L.createNewEffect.reportId, pCreate, 'Create New Effect (Constant Force)');
          await delay(15);
        }
      }
      if (L.blockLoad) {
        try {
          const view = await this._readFeature(L.blockLoad.reportId, 'Block Load');
          const fIdx = findField(L.blockLoad, USAGE.EFFECT_BLOCK_INDEX);
          if (view && fIdx) {
            // WebHID receiveFeatureReport includes the 1-byte reportId prefix when report IDs are used
            const hasPrefix = L.blockLoad.reportId > 0 &&
              view.byteLength >= L.blockLoad.byteLength + 1 &&
              view.getUint8(0) === L.blockLoad.reportId;
            const payloadView = hasPrefix
              ? new DataView(view.buffer, view.byteOffset + 1, view.byteLength - 1)
              : view;
            const idx = readFieldBits(payloadView, fIdx);
            if (idx >= fIdx.logicalMin && idx <= fIdx.logicalMax) {
              this.effectBlockIndex = idx;
            }
          }
        } catch (err) {
          this._diag.setupTraffic.push(`WARN Block Load read fallback idx=1: ${err && err.message ? err.message : err}`);
        }
      }

      // 5. Set Effect (Constant Force, infinite duration, full gain, polar direction = 90 deg / +X)
      if (L.setEffect) {
        const pSetEff = buildSetEffectPayload(L.setEffect, this.effectBlockIndex, USAGE.ET_CONSTANT_FORCE, canon);
        if (pSetEff) {
          await this._sendOutput(L.setEffect.reportId, pSetEff, `Set Effect idx=${this.effectBlockIndex}`);
          await delay(10);
        }
      }

      // 6. Set Constant Force = 0 (always start at zero torque!)
      const pZero = buildConstantForcePayload(L.setConstantForce, this.effectBlockIndex, 0);
      if (pZero) {
        await this._sendOutput(L.setConstantForce.reportId, pZero, 'Set Constant Force 0');
        await delay(10);
      }

      // 7. Effect Operation = Start (loopCount = 0xFF / max = infinite loop per USB HID PID)
      const fLoop = findField(L.effectOperation, USAGE.LOOP_COUNT);
      const infLoop = fLoop ? fLoop.logicalMax : 0xff;
      const pStart = buildEffectOperationPayload(
        L.effectOperation,
        this.effectBlockIndex,
        USAGE.OP_EFFECT_START,
        infLoop,
        canon
      );
      if (pStart) {
        await this._sendOutput(L.effectOperation.reportId, pStart, `Effect Op Start (loop=${infLoop})`);
      }

      this._lastSentMotorForce = 0;
      this.lastOutputForce = 0;
      this.lastMotorForce = 0;
      this._smoothedForce = 0;
    }

    _startWatchdog() {
      this._stopWatchdog();
      this._watchdogTimer = setInterval(() => {
        if (!this.ready || this.testing) return;
        if (Date.now() - this._lastUpdateMs > IDLE_ZERO_MS && Math.abs(this.lastMotorForce) > 0.001) {
          this.setZero('idle-watchdog');
        }
      }, 200);
    }

    _stopWatchdog() {
      if (this._watchdogTimer) {
        clearInterval(this._watchdogTimer);
        this._watchdogTimer = null;
      }
    }

    _queueForce(motorForce, forceImmediate) {
      if (!this.ready || !this.device || !this.device.opened || !this.layout || !this.layout.setConstantForce) {
        return;
      }
      const clamped = clamp(motorForce, -MAX_SAFE_FORCE, MAX_SAFE_FORCE);
      this.lastMotorForce = clamped;

      const now = Date.now();
      const sinceLastSend = now - this._lastSendMs;
      const needsKeepAlive = Math.abs(clamped) > 0.002 && sinceLastSend >= 150;

      if (!forceImmediate && !needsKeepAlive) {
        if (this._lastSentMotorForce !== null && Math.abs(clamped - this._lastSentMotorForce) < 0.003) {
          return;
        }
        if (sinceLastSend < STREAM_INTERVAL_MS) {
          this._pendingForce = clamped;
          return;
        }
      }

      this._pendingForce = clamped;
      if (!this._writing) {
        this._drainWriter();
      }
    }

    async _drainWriter() {
      if (this._writing) return;
      this._writing = true;
      try {
        while (this._pendingForce !== null && this.ready && this.device && this.device.opened) {
          const val = this._pendingForce;
          this._pendingForce = null;

          const payload = buildConstantForcePayload(this.layout.setConstantForce, this.effectBlockIndex, val);
          if (!payload) break;

          await this.device.sendReport(this.layout.setConstantForce.reportId, payload);
          this._lastSentMotorForce = val;
          this._lastSendMs = Date.now();
          this._consecutiveErrors = 0;
          this._diag.writeCount++;
          this._diag.lastForces.push(Number(val.toFixed(3)));
          if (this._diag.lastForces.length > 20) this._diag.lastForces.shift();
        }
      } catch (err) {
        this._consecutiveErrors++;
        this._diag.errorCount++;
        this._diag.lastError = err && err.message ? err.message : String(err);
        if (this._consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          this._handleUnexpectedDisconnect(`Write failed (${this._diag.lastError})`);
        }
      } finally {
        this._writing = false;
      }
    }

    _handleUnexpectedDisconnect(reason) {
      this._stopWatchdog();
      this.connected = false;
      this.ready = false;
      this.testing = false;
      this.device = null;
      this.lastOutputForce = 0;
      this.lastMotorForce = 0;
      this._smoothedForce = 0;
      this._notifyStatus(`Disconnected: ${reason}`);
    }

    // Trigger a short damped kerb-touch pulse (sideSign: -1 = left kerb hit, +1 = right kerb hit)
    triggerCurbJolt(sideSign) {
      if (!this.ready || !this.config.enabled || this.config.curbJolt <= 0.01) return;
      // Left kerb hit kicks wheel gently right (+1); right kerb hit kicks left (-1)
      const dir = sideSign < 0 ? 1 : -1;
      this._joltAmp = dir * this.config.curbJolt * 0.42;
      this._joltTimer = this._joltDuration;
    }

    // Compute and stream safe speed-sensitive return-to-center force + damping
    update(dt, state) {
      this._lastUpdateMs = Date.now();
      if (!this.ready || this.testing) return 0;

      if (!this.config.enabled || !state) {
        this.lastOutputForce = 0;
        this._smoothedForce = 0;
        this._prevSteerNorm = null;
        this._filteredSteerVel = 0;
        if (this._lastSentMotorForce && Math.abs(this._lastSentMotorForce) > 0.001) {
          this._queueForce(0, true);
        }
        return 0;
      }

      const safeDt = clamp(dt || 0.016, 0.001, 0.05);
      const steerNorm = clamp(state.steerNorm || 0, -1, 1);
      const speedMps = state.speedMps || 0;
      const vehicleId = state.vehicleId || 'bus';

      // Estimate smooth angular velocity of the wheel rim
      if (this._prevSteerNorm === null) {
        this._prevSteerNorm = steerNorm;
      }
      const rawVel = clamp((steerNorm - this._prevSteerNorm) / safeDt, -6, 6);
      this._prevSteerNorm = steerNorm;
      const alpha = clamp(safeDt * 18, 0, 1);
      this._filteredSteerVel += (rawVel - this._filteredSteerVel) * alpha;

      // 1. Speed-sensitive self-aligning caster torque (pulls smoothly toward center 0 across full 1440 deg)
      const speedKmh = Math.abs(speedMps) * 3.6;
      this._diag.lastSteerNorm = steerNorm;
      this._diag.lastSpeedKmh = speedKmh;

      // Smooth sqrt ramp so low-speed HK corners (4-10 km/h) keep steady, predictable return feel
      const forwardFactor = speedMps >= -0.05
        ? Math.sqrt(clamp(speedKmh / 10.0, 0, 1))
        : 0; // Minimal self-aligning in reverse

      const vehMul = vehicleId === 'dd12' ? 1.05
        : vehicleId === 'bus' ? 1.0
        : vehicleId === 'van' ? 0.94
        : 0.90;

      const baseCenter = speedMps < -0.05
        ? this.config.staticReturn * 0.6
        : this.config.staticReturn + (1 - this.config.staticReturn) * forwardFactor;

      // Normalized tanh(1.8) curve: smooth deadband at 0 deg and steady build all the way to +/-100% lock
      const centerShape = Math.abs(steerNorm) < 0.006
        ? 0
        : (Math.tanh(steerNorm * 1.8) / Math.tanh(1.8));
      const springTorque = -centerShape * baseCenter * this.config.strength * vehMul;

      // 2. Hydraulic damping scaled to strength so damping prevents oscillation without stalling return force
      const dampScale = clamp(this.config.strength, 0.2, 1.0);
      let dampTorque = clamp(-this._filteredSteerVel * this.config.damping * 0.45 * dampScale, -0.30, 0.30);
      if (Math.abs(steerNorm) > 0.05 && springTorque * dampTorque < 0) {
        const maxOppose = Math.abs(springTorque) * 0.55;
        if (Math.abs(dampTorque) > maxOppose) {
          dampTorque = Math.sign(dampTorque) * maxOppose;
        }
      }

      // 3. Optional short kerb-hit jolt
      let joltTorque = 0;
      if (this._joltTimer > 0) {
        const phase = 1 - (this._joltTimer / this._joltDuration);
        joltTorque = this._joltAmp * Math.sin(phase * Math.PI);
        this._joltTimer = Math.max(0, this._joltTimer - safeDt);
      }

      const rawTarget = clamp(springTorque + dampTorque + joltTorque, -MAX_SAFE_FORCE, MAX_SAFE_FORCE);

      // Slew-rate limiter so torque always ramps smoothly (safe on Direct Drive bases)
      const maxStep = 6.0 * safeDt;
      const diff = rawTarget - this._smoothedForce;
      if (Math.abs(diff) <= maxStep) this._smoothedForce = rawTarget;
      else this._smoothedForce += Math.sign(diff) * maxStep;

      this.lastOutputForce = this._smoothedForce;
      const motorForce = this.config.invert ? -this._smoothedForce : this._smoothedForce;
      this._queueForce(motorForce, false);
      return this.lastOutputForce;
    }

    setZero(reason) {
      if (reason) this._diag.lastZeroReason = `${reason} @ ${new Date().toLocaleTimeString()}`;
      this._smoothedForce = 0;
      this.lastOutputForce = 0;
      this._joltTimer = 0;
      this._prevSteerNorm = null;
      this._filteredSteerVel = 0;
      if (this.ready && this.device && this.device.opened) {
        this._queueForce(0, true);
      }
    }

    // Gentle 25% pulse: Left (350ms) -> Pause (150ms) -> Right (350ms) -> Zero
    async testPulse() {
      if (!this.ready || !this.device || !this.device.opened) {
        return { ok: false, error: 'Connect MOZA FFB first.' };
      }
      if (this.testing) return { ok: false, error: 'Test already running.' };

      this.testing = true;
      const pulseStrength = clamp(Math.max(0.18, Math.min(0.32, this.config.strength || 0.25)), 0.15, 0.35);
      const sign = this.config.invert ? -1 : 1;
      const cf = this.layout && this.layout.setConstantForce;

      const sendTestForce = async (val, label) => {
        if (!cf) return;
        const payload = buildConstantForcePayload(cf, this.effectBlockIndex, val);
        if (payload) {
          this.lastMotorForce = val;
          await this._sendOutput(cf.reportId, payload, label);
          this._diag.writeCount++;
        }
      };

      try {
        this._notifyStatus('Testing force: Pulling LEFT…');
        this.lastOutputForce = -pulseStrength;
        await sendTestForce(-pulseStrength * sign, `Test LEFT (${(-pulseStrength * sign).toFixed(2)})`);
        await delay(350);

        this._notifyStatus('Testing force: Pause…');
        this.lastOutputForce = 0;
        await sendTestForce(0, 'Test Pause (0)');
        await delay(160);

        this._notifyStatus('Testing force: Pulling RIGHT…');
        this.lastOutputForce = pulseStrength;
        await sendTestForce(pulseStrength * sign, `Test RIGHT (${(pulseStrength * sign).toFixed(2)})`);
        await delay(350);

        this.lastOutputForce = 0;
        await sendTestForce(0, 'Test End (0)');
        this.testing = false;
        this._notifyStatus(`Connected: ${this._diag.deviceName}`);
        return { ok: true };
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        this._diag.lastError = msg;
        this._diag.errorCount++;
        this.testing = false;
        this.setZero();
        this._notifyStatus(`FFB Error: ${msg}`);
        return { ok: false, error: msg };
      }
    }

    async _safeShutdownReports() {
      if (!this.device || !this.device.opened || !this.layout) return;
      const L = this.layout;
      const canon = L.useCanonicalOrder;

      const pZero = buildConstantForcePayload(L.setConstantForce, this.effectBlockIndex, 0);
      if (pZero) await this._sendOutput(L.setConstantForce.reportId, pZero, 'Shutdown Force 0');

      if (L.effectOperation) {
        const pStop = buildEffectOperationPayload(L.effectOperation, this.effectBlockIndex, USAGE.OP_EFFECT_STOP, 0, canon);
        if (pStop) await this._sendOutput(L.effectOperation.reportId, pStop, 'Shutdown Op Stop');
      }

      if (L.deviceControl) {
        const pStopAll = buildDeviceControlPayload(L.deviceControl, USAGE.DC_STOP_ALL, canon);
        if (pStopAll) await this._sendOutput(L.deviceControl.reportId, pStopAll, 'Shutdown DC Stop All');
      }
    }

    // Synchronous emergency stop (safe to call in beforeunload / pagehide without await)
    emergencyStop() {
      this._stopWatchdog();
      this.testing = false;
      this._pendingForce = null;
      this._smoothedForce = 0;
      this.lastOutputForce = 0;
      this.lastMotorForce = 0;
      this._joltTimer = 0;

      if (!this.device || !this.device.opened || !this.layout) return;
      const L = this.layout;
      const canon = L.useCanonicalOrder;

      try {
        const pZero = buildConstantForcePayload(L.setConstantForce, this.effectBlockIndex, 0);
        if (pZero) this.device.sendReport(L.setConstantForce.reportId, pZero).catch(() => {});
        if (L.effectOperation) {
          const pStop = buildEffectOperationPayload(L.effectOperation, this.effectBlockIndex, USAGE.OP_EFFECT_STOP, 0, canon);
          if (pStop) this.device.sendReport(L.effectOperation.reportId, pStop).catch(() => {});
        }
        if (L.deviceControl) {
          const pStopAll = buildDeviceControlPayload(L.deviceControl, USAGE.DC_STOP_ALL, canon);
          if (pStopAll) this.device.sendReport(L.deviceControl.reportId, pStopAll).catch(() => {});
        }
      } catch (_e) {
        // Best-effort emergency halt
      }
    }

    async disconnect() {
      this._stopWatchdog();
      this.testing = false;
      this.ready = false;
      this._pendingForce = null;
      this._smoothedForce = 0;
      this.lastOutputForce = 0;
      this.lastMotorForce = 0;

      if (this.device) {
        try {
          if (this.device.opened) {
            await this._safeShutdownReports();
            await this.device.close();
          }
        } catch (_e) {
          // Ignore close errors
        }
      }
      this.device = null;
      this.connected = false;
      this._notifyStatus('Disconnected');
    }

    getDiagnostics() {
      const describeReport = (name, rep) => {
        if (!rep) return `  ${name}: MISSING`;
        const fSummary = rep.fields
          .map((f) => `${f.usage ? hexUsage(f.usage) : (f.selectorFamily || 'arr')}@${f.bitOffset}:${f.bitSize}b[${f.logicalMin}..${f.logicalMax}]${f.fixedZeroRange ? '(0..0->fix)' : ''}`)
          .join(', ');
        return `  ${name}: id=0x${rep.reportId.toString(16).padStart(2, '0')} (${rep.byteLength}B) -> ${fSummary}`;
      };

      const L = this.layout;
      const lines = [
        `MOZA WebHID FFB Diagnostics`,
        `Status: ${this.statusMessage} (connected=${this.connected}, ready=${this.ready}, enabled=${this.config.enabled})`,
        `Device: ${this._diag.deviceName || 'None'} (VID=0x${this._diag.vendorId.toString(16).padStart(4, '0')} PID=0x${this._diag.productId.toString(16).padStart(4, '0')})`,
        `Selector Order: ${this._diag.selectorMode || 'n/a'} | EffectBlockIndex: ${this.effectBlockIndex}`,
        `Config: strength=${Math.round(this.config.strength * 100)}% static=${Math.round(this.config.staticReturn * 100)}% damp=${Math.round(this.config.damping * 100)}% jolt=${Math.round(this.config.curbJolt * 100)}% invert=${this.config.invert}`,
        `Stream: writes=${this._diag.writeCount}, errors=${this._diag.errorCount}, lastForce=${this.lastMotorForce.toFixed(3)}, lastSteer=${(this._diag.lastSteerNorm || 0).toFixed(3)}, lastSpeed=${(this._diag.lastSpeedKmh || 0).toFixed(1)}km/h`,
        `Last Zero Reason: ${this._diag.lastZeroReason || 'none'}`,
        this._diag.lastForces.length > 0 ? `Recent Forces: [${this._diag.lastForces.slice(-12).join(', ')}]` : 'Recent Forces: []',
        this._diag.lastError ? `Last Error: ${this._diag.lastError}` : 'Last Error: none'
      ];
      if (this._diag.hidSelection && Array.isArray(this._diag.hidSelection.devices) && this._diag.hidSelection.devices.length > 0) {
        lines.push('Electron select-hid-device Candidates:');
        this._diag.hidSelection.devices.forEach((d) => {
          const picked = d.deviceId === this._diag.hidSelection.chosenId ? ' [CHOSEN]' : '';
          lines.push(`  ${d.name || 'Unnamed'} VID=0x${(d.vendorId || 0).toString(16).padStart(4, '0')} PID=0x${(d.productId || 0).toString(16).padStart(4, '0')} score=${d.score}${picked}`);
        });
      }
      lines.push('Parsed PID Reports:');
      if (L) {
        lines.push(describeReport('Set Effect', L.setEffect));
        lines.push(describeReport('Set Constant Force', L.setConstantForce));
        lines.push(describeReport('Effect Operation', L.effectOperation));
        lines.push(describeReport('Device Control', L.deviceControl));
        lines.push(describeReport('Device Gain', L.deviceGain));
        lines.push(describeReport('Create New Effect', L.createNewEffect));
        lines.push(describeReport('Block Load', L.blockLoad));
        lines.push(describeReport('PID Pool', L.pidPool));
      } else {
        lines.push('  (not connected yet)');
      }
      if (this._diag.setupTraffic.length > 0) {
        lines.push('Setup/Test/Teardown Traffic:');
        this._diag.setupTraffic.forEach((t) => lines.push('  ' + t));
      }
      if (this._diag.rawDescriptor && this._diag.rawDescriptor.length > 0) {
        lines.push('Raw WebHID Descriptor:');
        this._diag.rawDescriptor.forEach((r) => lines.push(r));
      }
      return lines.join('\n');
    }
  }

  global.MozaFfbManager = MozaFfbManager;
  global.MOZA_FFB_DEFAULT_CONFIG = DEFAULT_FFB_CONFIG;
  global.MozaFfbInternals = {
    USAGE,
    SPEC_SELECTOR_ORDER,
    parsePidLayout,
    resolveSelectorValue,
    buildDeviceControlPayload,
    buildDeviceGainPayload,
    buildCreateNewEffectPayload,
    buildSetEffectPayload,
    buildConstantForcePayload,
    buildEffectOperationPayload,
    readFieldBits,
    writeFieldBits
  };
})(typeof window !== 'undefined' ? window : globalThis);
