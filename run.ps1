# MORIZO — запуск на Windows (PowerShell)
# Запуск: правой кнопкой мыши -> "Запустить с помощью PowerShell"
# Или в PowerShell: .\run.ps1

Write-Host ""
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host "   MORIZO — Городские квесты" -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host ""

# Проверка pnpm
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host "  [ОШИБКА] pnpm не найден." -ForegroundColor Red
    Write-Host "  Установи: npm install -g pnpm" -ForegroundColor Yellow
    Read-Host "Нажми Enter для выхода"
    exit 1
}

# Проверка node_modules (вдруг установлены под Linux)
$rollupNative = "node_modules\.pnpm\rollup@4.59.0\node_modules\rollup\dist\native.js"
if ((Test-Path $rollupNative) -and -not (Select-String -Path $rollupNative -Pattern "win32" -Quiet)) {
    Write-Host "  [!] Найдены Linux-зависимости — переустанавливаю для Windows..." -ForegroundColor Yellow
    Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
}

# Установка зависимостей если нужно
if (-not (Test-Path "node_modules")) {
    Write-Host "  [*] Устанавливаю зависимости..." -ForegroundColor Green
    pnpm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ОШИБКА] pnpm install не удался." -ForegroundColor Red
        Read-Host "Нажми Enter для выхода"
        exit 1
    }
}

# Создание БД если не существует
if (-not (Test-Path "morizo.db")) {
    Write-Host "  [*] Создаю базу данных..." -ForegroundColor Green
    pnpm --filter @workspace/db run push-force
}

Write-Host "  [*] Запускаю сервер..." -ForegroundColor Green
Write-Host "  [*] Открой браузер: http://localhost:5000" -ForegroundColor Cyan
Write-Host ""

$env:PORT = "5000"
$env:BASE_PATH = "/"
pnpm --filter @workspace/morizo run dev
