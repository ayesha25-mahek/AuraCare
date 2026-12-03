@echo off
cd /d "C:\Users\Dell-5550\Downloads\aura-care"
start "" cmd /k "npm.cmd run dev"
timeout /t 5 /nobreak >nul
start msedge "http://localhost:3000"