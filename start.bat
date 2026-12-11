@echo off
rem RIDEOUT — opens the demo in your default browser. No install needed.
cd /d "%~dp0"
if not exist "index.html" (
  echo [ERROR] index.html was not found in %CD%.
  echo         Extract the whole ZIP first, then run start.bat from inside that folder.
  pause
  exit /b 1
)
echo Opening RIDEOUT in your browser...
echo Internet is needed for the map tiles, Leaflet and OSRM routing.
start "" "%~dp0index.html"
