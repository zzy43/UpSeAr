@echo off
chcp 65001 >nul
setlocal
rem ============================================================
rem  一次性注册：让网页里「更新数据」那个按钮能启动 更新数据.bat
rem  只写 HKCU（当前用户），不需要管理员权限。
rem  以后搜动文件夹 / 重装系统后，重新双击本文件一次就行。
rem  注意：命令末尾带 "%1" —— 网页会把日期当参数传过来（gpsupdate://run/2026-12-19）。
rem ============================================================

set "BAT=%~dp0更新数据.bat"
set "KEY=HKCU\Software\Classes\gpsupdate"

reg add "%KEY%" /ve /d "URL:GpsUpdate" /f >nul
reg add "%KEY%" /v "URL Protocol" /d "" /f >nul
reg add "%KEY%\shell\open\command" /ve /d "\"%BAT%\" \"%%1\"" /f >nul

if errorlevel 1 (
  echo 注册失败。
) else (
  echo 已注册：gpsupdate:// → "%BAT%"
  echo 现在回到网页，点「更新数据」按钮就会运行它。
)
echo.
pause
