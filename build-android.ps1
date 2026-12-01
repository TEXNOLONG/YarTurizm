# MORIZO — Сборка Android APK (PowerShell)
# Требования: Android Studio установлен, Node.js 22+, pnpm
#
# Запуск: .\build-android.ps1

Write-Host ""
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host "   MORIZO — Сборка Android APK" -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host ""

# Проверка pnpm
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host "  [ОШИБКА] pnpm не найден. Установи: npm install -g pnpm" -ForegroundColor Red
    exit 1
}

# Установка зависимостей если нужно
if (-not (Test-Path "node_modules")) {
    Write-Host "  [*] Устанавливаю зависимости..." -ForegroundColor Green
    pnpm install
}

# 1. Сборка фронтенда
Write-Host "  [1/3] Собираю фронтенд..." -ForegroundColor Green
$env:BASE_PATH = "/"
pnpm --filter @workspace/morizo run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [ОШИБКА] Сборка фронтенда не удалась." -ForegroundColor Red
    exit 1
}

# 2. Синхронизация с Capacitor
Write-Host "  [2/3] Синхронизирую с Android..." -ForegroundColor Green
Set-Location artifacts\morizo
node_modules\.bin\cap sync android
if ($LASTEXITCODE -ne 0) {
    Write-Host "  [ОШИБКА] cap sync не удался." -ForegroundColor Red
    Set-Location ..\..
    exit 1
}

# 3. Открыть Android Studio
Write-Host "  [3/3] Открываю Android Studio..." -ForegroundColor Green
node_modules\.bin\cap open android
Set-Location ..\..

Write-Host ""
Write-Host "  В Android Studio нажми:" -ForegroundColor Cyan
Write-Host "  Build -> Build Bundle(s) / APK(s) -> Build APK(s)" -ForegroundColor Yellow
Write-Host ""
Write-Host "  APK будет здесь:" -ForegroundColor Cyan
Write-Host "  artifacts\morizo\android\app\build\outputs\apk\debug\app-debug.apk" -ForegroundColor White
Write-Host ""
