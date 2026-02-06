@echo off
chcp 65001 >nul
echo ==========================================
echo Discord Clone Desktop Client Build Script
echo ==========================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js 18+ from https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js version:
node --version
echo.

REM Install dependencies
echo [1/4] Installing Electron dependencies...
call npm install
if errorlevel 1 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)
echo ✓ Dependencies installed
echo.

REM Create icon
echo [2/4] Creating application icon...
node create-icon.js
if errorlevel 1 (
    echo WARNING: Failed to create icon, using default
)
echo ✓ Icon created
echo.

REM Build web client first
echo [3/4] Building web client...
cd ..\client
call npm install
if errorlevel 1 (
    echo ERROR: Failed to install web client dependencies
    pause
    exit /b 1
)

call npm run build
if errorlevel 1 (
    echo ERROR: Failed to build web client
    pause
    exit /b 1
)
echo ✓ Web client built
echo.

REM Build Electron app
echo [4/4] Building Windows application...
cd ..\electron-client
call npm run dist
if errorlevel 1 (
    echo ERROR: Failed to build Windows application
    pause
    exit /b 1
)
echo ✓ Windows application built
echo.

echo ==========================================
echo BUILD COMPLETED SUCCESSFULLY!
echo ==========================================
echo.
echo Output files in 'dist' folder:
echo   - Discord Clone Setup.exe (Installer)
echo   - Discord Clone.exe (Portable)
echo   - Discord Clone-1.0.0-win-x64.zip (Zip archive)
echo.
echo To install: Run 'Discord Clone Setup.exe'
echo To run portable: Run 'Discord Clone.exe'
echo.
pause
