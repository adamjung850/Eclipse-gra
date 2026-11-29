@echo off
cd /d "%~dp0"
echo Uruchamianie strony Delverii (polaczonej z baza kont gry)...
start "" http://localhost:4174/
node website\server.mjs
pause
