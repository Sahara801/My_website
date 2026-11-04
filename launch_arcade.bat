@echo off
echo Starting ARCADE AI local server...
start http://localhost:8080/arcade-ai/index.html
python -m http.server 8080
pause
