@echo off
chcp 65001 >nul
cd /d F:\MV\hachimi-mv
echo 正在启动 76 镜卡点校验工作台 (http://127.0.0.1:8765/hachimi-mv/cue_studio.html) ...
start "" "http://127.0.0.1:8765/hachimi-mv/cue_studio.html"
python preview_server.py
pause
