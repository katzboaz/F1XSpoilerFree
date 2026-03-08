# F1X Spoiler Free

A browser extension that hides Formula 1 posts on X.com (Twitter) to keep your timeline spoiler-free during race weekends.

## How It Works

- **Auto-activates** when an F1 qualifying, sprint, or race session starts
- **Stays active for 24 hours** (configurable up to 48h) to cover post-session discussion
- **Hides matching posts** and replaces them with fun F1 trivia facts
- **Click to reveal** any hidden post if you want to see it
- **Toggle off** anytime via the popup — it auto-reactivates for the next session

The extension fetches the official F1 calendar so it always knows when sessions are happening.

## Install

### Chrome

1. Download or clone this repo
2. Go to `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked**
5. Select the repo folder (or `dist/chrome` if you ran the build)

### Firefox

1. Download or clone this repo
2. Rename `manifest.firefox.json` to `manifest.json` (back up the original)
3. Go to `about:debugging#/runtime/this-firefox`
4. Click **Load Temporary Add-on**
5. Select the `manifest.json` file

## Features

- **Smart keyword matching** — uses two tiers of keywords. High-precision F1 terms (driver names, team names, circuits) are always matched. Ambiguous terms (like "Hamilton" or "Red Bull") are only matched during active session windows to reduce false positives.
- **F1 fun facts** — hidden posts show random F1 trivia instead of a blank space
- **Dark mode support** — placeholder styling adapts to X.com's dim and lights-out themes
- **Session-aware** — knows the full F1 calendar including sprint weekends
- **Badge indicator** — extension icon shows ON/OFF status during race weekends

## Popup Controls

- **Toggle switch** — turn filtering on/off
- **Hide window slider** — set how long posts stay hidden after a session starts (1-48 hours)
- **Next session** — shows when the next qualifying/sprint/race is scheduled

## Building

Run `./build.sh` to create packaged zip files for Chrome and Firefox in the `dist/` directory.

## Credits

F1 schedule data from [Jolpica-F1 API](https://github.com/jolpica/jolpica-f1) (Ergast replacement).
