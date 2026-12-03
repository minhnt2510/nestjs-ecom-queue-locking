@echo off
cd /d "%~dp0server"
title KhoaLuan - chuan bi
where docker >nul 2>nul && docker compose up -d
call npx prisma migrate deploy
call npx prisma generate
start "KhoaLuan BE" cmd /k npm run start:dev
cd /d "%~dp0client\my-app"
start "KhoaLuan FE" cmd /k npm run dev
echo Da mo BE (cong 3000) va FE (Vite). Co the dong cua so nay.
timeout /t 5
