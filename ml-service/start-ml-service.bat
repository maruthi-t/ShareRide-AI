@echo off
REM start-ml-service.bat
REM Double-click this file to start the ML service, no typing required.
REM It only activates the existing venv and runs the app - it never
REM reinstalls packages. If this fails with "venv not found", follow
REM the one-time setup steps below first.

cd /d "%~dp0"
call venv\Scripts\activate.bat
python app.py
pause