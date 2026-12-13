@echo off
cd /d "%~dp0"
node --preserve-symlinks --preserve-symlinks-main scripts/local-server.mjs
if errorlevel 1 pause
