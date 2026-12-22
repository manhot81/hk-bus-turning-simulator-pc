# 7m Bus Turning Simulator 3D (HK RHD) — PC Edition (MOZA Wheel & Pedal Support)

Standalone Windows desktop application built with **Electron** + **Three.js r128** (100% offline — no CDN required), featuring full support for **MOZA Racing wheelbases** (R3, R5, R9, R12, R16, R21) and **integrated or separate USB pedals** (SR-P Lite, SR-P, CRP, CRP2).

## Features
- **Direct 1:1 MOZA Wheel Steering** with configurable Pit House Max Angle (`360°–1800°`, default `1440°` = 4 turns lock-to-lock, 720° left to 720° right), deadzone, invert, and linearity.
- **Analog Gas & Brake Pedal Support** with two-point auto-calibration (automatically detects resting vs. full-press values, inverted MOZA axes, and separate USB pedal devices).
- **D / N / R Transmission** controlled by MOZA paddle shifters, keyboard (`Q`/`E`), or on-screen buttons.
- **Wheel Button Bindings** for Shift Up, Shift Down, Cycle Camera (`Chase / Driver / Top`), Reset Scenario, Log Run, and 9 km/h Cruise.
- **Persistent Wheel Profiles** saved automatically to your Windows `%APPDATA%` folder.
- **All 6 HK RHD Scenarios** with split dual-view 3D wing mirrors (`M / L / XL / Off`), live curb-distance telemetry (`Now / Min / Max`), wheel trails, reference lines, and curb-hit audio/haptic cue.

## Running on Windows PC
1. Install [Node.js 20+](https://nodejs.org/) on your Windows PC.
2. Open PowerShell or Command Prompt in the `bus-turning-sim-pc` folder and run:
   ```bash
   npm install
   npm start
   ```
   *(If your npm version blocks Electron's postinstall script, run `node node_modules/electron/install.js` once, then `npm start`.)*

## Building a Standalone Windows `.exe`
To generate a Windows installer (NSIS) and portable `.exe` in the `dist/` folder:
```bash
npm run dist:win
```
Or for a single-file portable `.exe` only:
```bash
npm run dist:win-portable
```

## Quick MOZA Setup Guide
1. Open **MOZA Pit House** and create a profile (e.g. *Bus Practice*):
   - **Maximum Steering Angle:** `1440°` (full range left-to-right: 720° left, 720° right / 4 turns lock-to-lock)
   - **Wheel Damper:** `35% – 50%`
   - **Wheel Friction:** `20% – 30%`
   - **Mechanical Spring:** `15% – 25%` (provides smooth low-speed self-centering)
2. Launch the simulator and click **Wheel Setup** in the top bar.
3. Turn the wheel slightly so Windows wakes the USB Gamepad API, then click **Auto-Detect MOZA**.
4. Click **Bind Steering**, **Bind Gas Pedal**, and **Bind Brake Pedal** (press each pedal fully to calibrate exact rest-to-floor travel).
5. Optionally bind your **Right Paddle** to *Shift Up (R→N→D)* and **Left Paddle** to *Shift Down (D→N→R)*.
6. Click **Done** — your profile is saved automatically.
