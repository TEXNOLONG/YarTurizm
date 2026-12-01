@echo off
chcp 65001 >nul
echo.
echo  ============================================
echo   MORIZO — Городские квесты
echo  ============================================
echo.

:: Check pnpm
where pnpm >nul 2>&1
if %errorlevel% neq 0 (
    echo  [ОШИБКА] pnpm не найден.
    echo  Установи его командой: npm install -g pnpm
    echo.
    pause
    exit /b 1
)

:: Check if node_modules were installed on Linux
if exist "node_modules\.pnpm\rollup@*\node_modules\rollup\dist\native.js" (
    findstr /c:"win32" "node_modules\.pnpm\rollup@*\node_modules\rollup\dist\native.js" >nul 2>&1
    if %errorlevel% neq 0 (
        echo  [!] Найдены Linux-зависимости. Переустанавливаю для Windows...
        rmdir /s /q node_modules 2>nul
        pnpm install
    )
)

:: Create DB if missing
if not exist "morizo.db" (
    echo  [*] Создаю базу данных...
    pnpm --filter @workspace/db run push-force
)

echo  [*] Запускаю сервер...
echo  [*] Открой браузер: http://localhost:5000
echo.

set PORT=5000
set BASE_PATH=/
pnpm --filter @workspace/morizo run dev
