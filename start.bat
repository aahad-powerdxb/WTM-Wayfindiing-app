@echo off
cd wayfinder
start chrome http://localhost:5173 --new-tab --kiosk --disable-pinch
npm run dev
pause