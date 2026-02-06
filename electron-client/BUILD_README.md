# Discord Clone Desktop Client for Windows

## Prerequisites

- Node.js 18+ installed
- Windows 10/11 machine for building
- The backend services must be running

## Installation & Build

### 1. Install Dependencies

Open Command Prompt or PowerShell in the `electron-client` folder:

```cmd
cd electron-client
npm install
```

### 2. Development Mode

To run in development mode (requires the web client dev server running):

```cmd
set DEV_MODE=true
npm start
```

### 3. Build for Production

#### Build the Web Client First
```cmd
cd ..\client
npm install
npm run build
```

#### Build Windows Installer (.exe)

```cmd
cd ..\electron-client
npm run dist
```

This will create:
- `dist/Discord Clone Setup.exe` - NSIS installer
- `dist/Discord Clone.exe` - Portable version

### Build Outputs

After building, you'll find in the `dist` folder:
- **Discord Clone Setup.exe** - Full installer with shortcuts
- **Discord Clone.exe** - Portable executable (no installation needed)
- **Discord Clone-1.0.0-win-x64.zip** - Portable zip archive

## Configuration

### API Endpoints

Edit `main.js` to change the API URLs:

```javascript
const API_URL = 'http://your-server:3000';
const WS_URL = 'ws://your-server:3004';
```

Or set environment variables:
```cmd
set API_URL=http://your-server:3000
set WS_URL=ws://your-server:3004
npm start
```

## Features

- ✓ Native Windows desktop application
- ✓ Custom title bar with minimize/maximize/close buttons
- ✓ System tray integration
- ✓ Auto-updater support (can be configured)
- ✓ Native notifications
- ✓ Hardware acceleration
- ✓ Secure context isolation

## Distribution

### Single .exe File

The `Discord Clone.exe` is a portable executable that can be:
- Run directly without installation
- Copied to USB drives
- Shared easily with users

### Installer

The `Discord Clone Setup.exe` provides:
- Installation wizard
- Desktop shortcut creation
- Start menu entry
- Uninstaller

## Troubleshooting

### Build Errors

If you get build errors, try:
```cmd
npm run clean
npm install
npm run dist
```

### Icon Not Showing

Ensure `assets/icon.ico` exists. You can create one using:
- Online ICO generators
- Photoshop/GIMP
- Any icon editor

### Connection Issues

Make sure the backend services are running:
```cmd
docker compose ps
```

## License

MIT
