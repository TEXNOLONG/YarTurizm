# MORIZO — Запуск локально и сборка APK

## Быстрый старт на Windows

### Шаг 1. Установи Node.js и pnpm

1. **Node.js 22+** — скачай с [nodejs.org](https://nodejs.org) (кнопка LTS)
2. После установки Node.js открой **PowerShell** и выполни:
   ```powershell
   npm install -g pnpm
   ```

### Шаг 2. Распакуй проект

Распакуй ZIP в любую папку, например `C:\Users\ИМЯ\Projects\morizo\`

> **Важно:** Если в папке уже есть `node_modules` — удали её. Она собрана под Linux и не работает на Windows.

### Шаг 3. Перейди в папку проекта в PowerShell

```powershell
cd C:\Users\miraveta\Pictures\YarTurizm
```

### Шаг 4. Установи зависимости

```powershell
pnpm install
```

### Шаг 5. Создай базу данных

```powershell
pnpm --filter @workspace/db run push-force
```

### Шаг 6. Запусти приложение

**Самый простой способ** — запусти `run.ps1` (правой кнопкой → «Запустить с помощью PowerShell»).

Или в PowerShell вручную:
```powershell
$env:PORT = "5000"
$env:BASE_PATH = "/"
pnpm --filter @workspace/morizo run dev
```

> В PowerShell переменные задаются через `$env:ИМЯПЕРЕМЕННОЙ = "значение"`, а не через `SET` или `ПЕРЕМЕННАЯ=значение`

Открой браузер: **http://localhost:5000**

---

## Тестовые аккаунты

| Email | Пароль | Роль |
|-------|--------|------|
| `moderator@morizo.app` | `demo123` | Модератор / Админ |
| `alex@morizo.app` | `demo123` | Игрок |
| `kira@morizo.app` | `demo123` | Игрок |
| `max@morizo.app` | `demo123` | Игрок |

---

## Частые ошибки

### `BASE_PATH=/ is not recognized...`
Ты используешь Linux-синтаксис в PowerShell. Правильный способ:
```powershell
$env:BASE_PATH = "/"
pnpm --filter @workspace/morizo run dev
```
Или просто запусти `run.ps1`.

### `'sh' is not recognized...`
Это была ошибка в старой версии проекта — уже исправлена. Обнови проект и запусти `pnpm install` снова.

### `Cannot find module @rollup/rollup-win32-x64-msvc`
`node_modules` установлены под Linux. Удали и переустанови:
```powershell
Remove-Item -Recurse -Force node_modules
pnpm install
```

### `Port 5000 is already in use`
Используй другой порт:
```powershell
$env:PORT = "3000"
$env:BASE_PATH = "/"
pnpm --filter @workspace/morizo run dev
```
Открой: http://localhost:3000

### База данных пустая / нет тестовых данных
```powershell
pnpm --filter @workspace/db run push-force
```
Демо-данные (7 пользователей, 13 квестов) загружаются автоматически при первом запуске сервера.

---

## Сборка Android APK

### Требования
- **Android Studio** — [developer.android.com/studio](https://developer.android.com/studio)
- После установки: SDK Manager → Android SDK 34+

### Способ 1 — автоматически (PowerShell скрипт)

Запусти `build-android.ps1` — он сделает всё сам и откроет Android Studio.

### Способ 2 — вручную (PowerShell)

```powershell
# Шаг 1: Собери фронтенд
$env:BASE_PATH = "/"
pnpm --filter @workspace/morizo run build

# Шаг 2: Синхронизируй с Android
cd artifacts\morizo
node_modules\.bin\cap sync android

# Шаг 3: Открой в Android Studio
node_modules\.bin\cap open android
cd ..\..
```

В Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**

APK будет в: `artifacts\morizo\android\app\build\outputs\apk\debug\app-debug.apk`

### Установка APK на телефон

1. На телефоне: Настройки → О телефоне → нажми 7 раз на «Номер сборки»
2. Настройки → Для разработчиков → включи **USB-отладка**
3. Подключи телефон через USB
4. В Android Studio нажми **Run ▶️** — приложение установится автоматически

---

## Быстрый старт на macOS / Linux

```bash
npm install -g pnpm
cd morizo
pnpm install
pnpm --filter @workspace/db run push-force
PORT=5000 BASE_PATH=/ pnpm --filter @workspace/morizo run dev
```

---

## Структура проекта

```
morizo/
├── artifacts/
│   ├── morizo/          # React + Vite фронтенд + Capacitor
│   └── api-server/      # Express API (маршруты)
├── lib/
│   ├── db/              # Drizzle ORM + SQLite схема
│   └── api-spec/        # OpenAPI спецификация
├── morizo.db            # SQLite база данных (создаётся автоматически)
├── run.ps1              # Быстрый запуск на Windows (PowerShell)
├── run.bat              # Быстрый запуск на Windows (CMD)
├── build-android.ps1    # Сборка APK (PowerShell)
└── LOCAL_SETUP.md       # Это руководство
```

---

## Опциональные API-ключи

Создай файл `.env` в корне проекта:

```env
VITE_YANDEX_MAPS_API_KEY=...   # Яндекс.Карты (без ключа — заглушка)
MISTRAL_API_KEY=...             # Mistral AI для проверки квестов
GOOGLE_CLIENT_ID=...            # Вход через Google
GOOGLE_CLIENT_SECRET=...
VK_CLIENT_ID=...                # Вход через ВКонтакте
```
