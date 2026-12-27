@echo off
chcp 65001 >nul
title Satranç Uygulaması
set "PATH=C:\Program Files\nodejs;C:\Program Files\Git\cmd;%PATH%"
cd /d "%~dp0"
echo Satranç başlatılıyor... Tarayıcıda otomatik açılacak.
echo Kapatmak için bu pencereyi kapatabilirsiniz.
call npm.cmd run dev -- --host 127.0.0.1 --port 5173 --open
pause
