@echo off
chcp 65001 >nul
cd /d F:\MV\hachimi-mv
set "URL=http://127.0.0.1:8765/hachimi-mv/cue_check.html"
set "PY=C:\Program Files\Python311\python.exe"
if not exist "%PY%" set "PY=python"

netstat -ano | findstr ":8765" | findstr "LISTENING" >nul
if %errorlevel%==0 goto already

echo 正在启动本地服务（preview_server.py，端口 8765），关闭本窗口即停止服务 ...
echo 页面：%URL%
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start %URL%"
"%PY%" preview_server.py
pause
goto :eof

:already
echo 本地服务已经在运行，直接打开页面：%URL%
start "" "%URL%"
timeout /t 2 >nul
