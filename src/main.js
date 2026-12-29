const { app, BrowserWindow, Menu, ipcMain, session, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');

// Keep WebGL, Gamepad polling, and Web Audio responsive on Windows PCs (even with MOZA wheel-only input)
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('enable-gamepad-extensions');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const MOZA_VID = 0x346e;
const MOZA_WHEELBASE_PIDS = new Set([0x0000, 0x0002, 0x0004, 0x0005, 0x0006, 0x0012]);
const MOZA_PERIPHERAL_PIDS = new Set([0x0001, 0x0003, 0x0022]);

let mainWindow = null;
let lastHidSelection = { devices: [], chosenId: '' };

function getProfilePath() {
  return path.join(app.getPath('userData'), 'moza-wheel-profile.json');
}

function scoreHidDevice(dev) {
  const name = String((dev && dev.name) || '').toLowerCase();
  const vid = dev && typeof dev.vendorId === 'number' ? dev.vendorId : 0;
  const pid = dev && typeof dev.productId === 'number' ? dev.productId : 0;

  // Strongly penalize pedals, shifters, handbrakes, hubs, and displays
  const isAccessory =
    name.includes('pedal') ||
    name.includes('sr-p') ||
    name.includes('srp') ||
    name.includes('crp') ||
    name.includes('shifter') ||
    name.includes('handbrake') ||
    name.includes('hgp') ||
    name.includes('hbp') ||
    name.includes('stalk') ||
    name.includes('dash') ||
    name.includes('hub');

  let score = 0;
  if (vid === MOZA_VID) score += 100;
  if (vid === MOZA_VID && MOZA_WHEELBASE_PIDS.has(pid)) score += 60;
  if (vid === MOZA_VID && MOZA_PERIPHERAL_PIDS.has(pid)) score -= 80;
  if (name.includes('base') || name.includes('wheel') || /\br(3|5|9|12|16|21)\b/.test(name)) score += 40;
  if (isAccessory) score -= 120;
  return score;
}

function setupWebHidPermissions(ses) {
  if (!ses) return;

  ses.setPermissionCheckHandler((_webContents, permission) => {
    if (permission === 'hid') return true;
    return true;
  });

  ses.setDevicePermissionHandler((details) => {
    if (details && details.deviceType === 'hid') return true;
    return false;
  });

  ses.on('select-hid-device', (event, details, callback) => {
    event.preventDefault();
    const list = (details && Array.isArray(details.deviceList)) ? details.deviceList : [];
    if (list.length === 0) {
      lastHidSelection = { devices: [], chosenId: '' };
      callback('');
      return;
    }

    const ranked = list
      .map((d, idx) => ({ dev: d, score: scoreHidDevice(d), idx }))
      .sort((a, b) => (b.score - a.score) || (a.idx - b.idx));

    const chosen = ranked[0].dev;
    const chosenId = chosen && chosen.deviceId ? chosen.deviceId : '';
    lastHidSelection = {
      devices: ranked.map((r) => ({
        deviceId: r.dev.deviceId,
        name: r.dev.name,
        vendorId: r.dev.vendorId,
        productId: r.dev.productId,
        score: r.score
      })),
      chosenId
    };
    callback(chosenId);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#0f172a',
    title: '7m Bus Turning Simulator 3D (HK RHD) — PC Edition',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  const menuTemplate = [
    {
      label: 'Simulator',
      submenu: [
        {
          label: 'Reload Simulator',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => mainWindow && mainWindow.reload()
        },
        {
          label: 'Toggle Fullscreen',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
          }
        },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'toggleDevTools', label: 'Developer Tools' }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('profile:load', async () => {
  try {
    const file = getProfilePath();
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load wheel profile:', err);
    return null;
  }
});

ipcMain.handle('profile:save', async (_event, profile) => {
  try {
    const file = getProfilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(profile, null, 2), 'utf8');
    return { ok: true, path: file };
  } catch (err) {
    console.error('Failed to save wheel profile:', err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('app:info', async () => ({
  isDesktop: true,
  version: app.getVersion(),
  platform: process.platform,
  profilePath: getProfilePath()
}));

ipcMain.handle('app:toggleFullscreen', async () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('clipboard:write', async (_event, text) => {
  try {
    clipboard.writeText(String(text || ''));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
});

ipcMain.handle('hid:lastSelection', async () => lastHidSelection);

ipcMain.handle('asset:read', async (_event, filename) => {
  try {
    const safe = path.basename(String(filename || ''));
    if (!safe || !/^[a-zA-Z0-9._-]+$/.test(safe)) return null;
    const fullPath = path.join(__dirname, 'renderer', 'assets', safe);
    if (!fs.existsSync(fullPath)) return null;
    const buf = await fs.promises.readFile(fullPath);
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } catch (err) {
    console.error('Failed to read renderer asset:', filename, err);
    return null;
  }
});

app.whenReady().then(() => {
  setupWebHidPermissions(session.defaultSession);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
