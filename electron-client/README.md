# Discord Clone Desktop Client

A native Windows desktop application for the Discord Clone platform, built with Electron.

## Quick Start

### Option 1: One-Click Build (Recommended)

On Windows 10/11, simply run:

```cmd
cd electron-client
build-windows.bat
```

This will:
1. Install all dependencies
2. Build the web client
3. Create the Windows executable (.exe)
4. Output files to the `dist/` folder

### Option 2: Manual Build

```cmd
# Install dependencies
npm install

# Create icon
node create-icon.js

# Build the app
npm run dist
```

## Output Files

After building, the `dist/` folder contains:

| File | Description |
|------|-------------|
| `Discord Clone Setup.exe` | Full Windows installer with shortcuts |
| `Discord Clone.exe` | Portable executable (no install needed) |
| `Discord Clone-1.0.0-win-x64.zip` | Portable zip archive |

## Running the Application

### Development Mode

```cmd
# Requires the web dev server to be running
set DEV_MODE=true
npm start
```

### Production Mode

Simply double-click `Discord Clone.exe` or run the installer.

## Configuration

Edit `main.js` to change API endpoints:

```javascript
const API_URL = 'http://your-server:3000';
const WS_URL = 'ws://your-server:3004';
```

## System Requirements

- Windows 10 (64-bit) or Windows 11
- 4GB RAM minimum
- 200MB free disk space
- Internet connection for API/WebSocket

## Features

- ✓ Native Windows desktop app
- ✓ Custom frameless window
- ✓ System tray integration
- ✓ Native notifications
- ✓ Auto-updater ready
- ✓ Secure sandboxed environment

## Project Structure

```
electron-client/
├── package.json         # Electron config & dependencies
├── main.js             # Main Electron process
├── preload.js          # Preload script for security
├── create-icon.js      # Icon generator
├── build-windows.bat   # One-click build script
├── assets/             # Icons and images
└── dist/               # Build output (.exe files)
```

## Troubleshooting

**App won't start?**
- Ensure backend services are running (`docker compose ps`)
- Check API_URL in main.js matches your server

**Build fails?**
- Make sure Node.js 18+ is installed
- Run `npm run clean` then rebuild

**Icon not showing?**
- Run `node create-icon.js` to regenerate

## License

MIT
