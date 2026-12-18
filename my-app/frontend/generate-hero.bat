@echo off
cd /d "%~dp0"
echo This makes your hero image and video. Keys are used only for this run and are not saved.
set /p OPENAI_API_KEY=Paste your OpenAI API key and press Enter: 
set /p FAL_KEY=Paste your fal.ai key and press Enter: 
node generate-hero.mjs
pause
