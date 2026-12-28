@echo off
setlocal
if not defined ELECTRON_BUILDER_COMPRESSION_LEVEL set ELECTRON_BUILDER_COMPRESSION_LEVEL=3
cd /d "%~dp0" || exit /b 1
if not exist node_modules\.bin\electron-builder.cmd (
 call npm ci || exit /b 1
)
if exist dist rmdir /s /q dist
if exist dist exit /b 1
call npm run build || exit /b 1
if not exist "APLIKASI JADI" mkdir "APLIKASI JADI"
copy /y "dist\ELING.exe" "APLIKASI JADI\ELING.exe" || exit /b 1
echo ELING portable siap.
