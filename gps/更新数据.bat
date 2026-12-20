@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

rem ============================================================
rem  下载 gpsjam 数据
rem    · 双击直接运行（或网页上点「更新数据」，日期栏留空）→ 下「最新一天」
rem    · 带日期 → 只下那一天：
rem        命令行： 更新数据.bat 2026-12-19
rem        网页：「更新数据」会传 gpsupdate://run/2026-12-19 过来
rem ============================================================

set "ARG=%~1"
set "DAY="
if not "%ARG%"=="" set "DAY=%ARG:~-10%"
rem 取出来最后 10 个字符，形状不是 YYYY-MM-DD 就当没参数
if not "%DAY:~4,1%"=="-" set "DAY="
if not "%DAY:~7,1%"=="-" set "DAY="

set "TARGET=最新一天"
if not "%DAY%"=="" set "TARGET=%DAY%"

echo 正在下载 %TARGET% 的数据（1 分钟左右，慢是正常的）……
echo.

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 download.py %DAY%
) else (
    python download.py %DAY%
)

echo.
echo 完成。网页会自动加载新数据（没有的话刷新一下）。
pause
