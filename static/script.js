// static/script.js

// ============================================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ И УТИЛИТЫ
// ============================================================

const API_BASE = '';  // Все запросы на тот же домен

// Текущий пользователь (заполняется из шаблона)
let currentUser = null;

// Состояние приложения
const AppState = {
    map: null,
    currentSession: null,
    checkpoints: [],
    currentCheckpointIndex: 0,
    hintsUsed: 0,
    questStarted: false,
};

// ============================================================
// ИНИЦИАЛИЗАЦИЯ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    initMobileMenu();
    initUserData();
    initPageSpecific();

    // Анимация появления элементов
    animateOnScroll();
});

// ============================================================
// МОБИЛЬНОЕ МЕНЮ
// ============================================================

function initMobileMenu() {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');

    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('hidden');
        });
    }
}

// ============================================================
// ДАННЫЕ ПОЛЬЗОВАТЕЛЯ
// ============================================================

function initUserData() {
    // Пытаемся получить данные пользователя из data-атрибутов
    const userDataEl = document.getElementById('user-data');
    if (userDataEl) {
        try {
            currentUser = JSON.parse(userDataEl.dataset.user);
        } catch (e) {
            currentUser = null;
        }
    }
}

// ============================================================
// АНИМАЦИЯ ПРИ СКРОЛЛЕ
// ============================================================

function animateOnScroll() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in-up');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.animate-on-scroll').forEach(el => {
        observer.observe(el);
    });
}

// ============================================================
// СПЕЦИФИЧНАЯ ИНИЦИАЛИЗАЦИЯ ДЛЯ КАЖДОЙ СТРАНИЦЫ
// ============================================================

function initPageSpecific() {
    const path = window.location.pathname;

    if (path.includes('/quests/create') || path.includes('/checkpoints/add')) {
        initQuestForm();
    }

    if (path.includes('/quests/') && path.includes('/play')) {
        initQuestPlay();
    }

    if (path.includes('/quests/') && !path.includes('/play') && !path.includes('/create') && !path.includes('/checkpoints')) {
        initQuestDetail();
    }

    if (path.includes('/map')) {
        initFullMap();
    }

    if (path.includes('/rating')) {
        initRatingPage();
    }
}

// ============================================================
// ФИЛЬТРЫ НА ГЛАВНОЙ СТРАНИЦЕ
// ============================================================

function applyFilters() {
    const difficulty = document.getElementById('filter-difficulty')?.value || '';
    const district = document.getElementById('filter-district')?.value || '';

    const params = new URLSearchParams();
    if (difficulty) params.append('difficulty', difficulty);
    if (district) params.append('district', district);

    window.location.href = `/?${params.toString()}`;
}

function resetFilters() {
    window.location.href = '/';
}

// ============================================================
// ФОРМА СОЗДАНИЯ КВЕСТА
// ============================================================

let checkpointCounter = 0;

function initQuestForm() {
    const addButton = document.getElementById('add-checkpoint-btn');
    if (addButton) {
        addButton.addEventListener('click', addCheckpoint);
    }

    // Добавляем первый чекпоинт автоматически, если форма пустая
    const container = document.getElementById('checkpoints-container');
    if (container && container.children.length === 0) {
        addCheckpoint();
    }

    // Инициализация карты для выбора координат
    initMapPicker();
}

function addCheckpoint() {
    const container = document.getElementById('checkpoints-container');
    if (!container) return;

    const index = checkpointCounter++;

    const template = `
        <div class="checkpoint-block neon-card p-6 mb-4 slide-in" id="checkpoint-${index}">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-neon-purple">
                    📍 Точка ${index + 1}
                </h3>
                <button type="button" onclick="removeCheckpoint(${index})"
                        class="text-red-400 hover:text-red-300 transition-colors">
                    ✕ Удалить
                </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label class="form-label">Название точки</label>
                    <input type="text" name="cp_name_${index}" required
                           class="form-input" placeholder="Например: Старый дуб">
                </div>

                <div>
                    <label class="form-label">Тип задания</label>
                    <select name="cp_type_${index}" required
                            class="form-input select-input"
                            onchange="toggleTaskType(${index}, this.value)">
                        <option value="code_word">🔤 Кодовое слово</option>
                        <option value="quiz">❓ Викторина</option>
                        <option value="photo">📸 Фото</option>
                    </select>
                </div>

                <div class="md:col-span-2">
                    <label class="form-label">Задание</label>
                    <textarea name="cp_task_${index}" required
                              class="form-input" rows="3"
                              placeholder="Опиши, что нужно сделать..."></textarea>
                </div>

                <!-- Координаты -->
                <div>
                    <label class="form-label">Широта (lat)</label>
                    <input type="number" step="any" name="cp_lat_${index}" required
                           class="form-input cp-lat" placeholder="55.751244"
                           data-index="${index}">
                </div>

                <div>
                    <label class="form-label">Долгота (lng)</label>
                    <input type="number" step="any" name="cp_lng_${index}" required
                           class="form-input cp-lng" placeholder="37.618423"
                           data-index="${index}">
                </div>

                <!-- Ответ для code_word -->
                <div class="answer-field-code_word" id="answer-code-${index}">
                    <label class="form-label">Правильный ответ</label>
                    <input type="text" name="cp_answer_${index}"
                           class="form-input" placeholder="Секретное слово">
                </div>

                <!-- Викторина -->
                <div class="md:col-span-2 answer-field-quiz hidden" id="quiz-${index}">
                    <label class="form-label">Варианты ответа</label>
                    <div id="quiz-options-${index}" class="space-y-2">
                        ${[0,1,2,3].map(i => `
                            <div class="flex items-center space-x-2">
                                <input type="radio" name="quiz_correct_${index}" value="${i}"
                                       ${i === 0 ? 'checked' : ''}>
                                <input type="text" name="quiz_option_${index}_${i}"
                                       class="form-input flex-1" placeholder="Вариант ${i+1}">
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- Подсказка -->
                <div>
                    <label class="form-label">Подсказка</label>
                    <input type="text" name="cp_hint_${index}"
                           class="form-input" placeholder="Необязательно">
                </div>

                <!-- Безопасность -->
                <div>
                    <label class="form-label">Информация о безопасности</label>
                    <input type="text" name="cp_safety_${index}"
                           class="form-input" placeholder="Осторожно, ступеньки!">
                </div>
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', template);

    // Анимируем появление
    setTimeout(() => {
        const block = document.getElementById(`checkpoint-${index}`);
        if (block) {
            block.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, 100);
}

function removeCheckpoint(index) {
    const block = document.getElementById(`checkpoint-${index}`);
    if (block) {
        block.style.opacity = '0';
        block.style.transform = 'translateX(100px)';
        block.style.transition = 'all 0.3s ease';

        setTimeout(() => {
            block.remove();
            renumberCheckpoints();
        }, 300);
    }
}

function renumberCheckpoints() {
    const blocks = document.querySelectorAll('.checkpoint-block');
    blocks.forEach((block, i) => {
        const title = block.querySelector('h3');
        if (title) {
            title.textContent = `📍 Точка ${i + 1}`;
        }
    });
}

function toggleTaskType(index, type) {
    const codeField = document.getElementById(`answer-code-${index}`);
    const quizField = document.getElementById(`quiz-${index}`);

    if (codeField) {
        codeField.classList.toggle('hidden', type !== 'code_word');
    }
    if (quizField) {
        quizField.classList.toggle('hidden', type !== 'quiz');
    }
}

// ============================================================
// КАРТА ДЛЯ ВЫБОРА КООРДИНАТ (ФОРМА СОЗДАНИЯ)
// ============================================================

let mapPicker = null;
let mapPlacemark = null;

function initMapPicker() {
    const mapContainer = document.getElementById('map-picker');
    if (!mapContainer) return;

    if (typeof ymaps === 'undefined') {
        console.warn('Yandex Maps API not loaded');
        return;
    }

    ymaps.ready(() => {
        mapPicker = new ymaps.Map(mapContainer, {
            center: [55.751244, 37.618423], // Москва
            zoom: 12,
            controls: ['zoomControl', 'searchControl']
        });

        // Клик по карте — ставим метку и заполняем координаты
        mapPicker.events.add('click', function(e) {
            const coords = e.get('coords');

            if (mapPlacemark) {
                mapPlacemark.geometry.setCoordinates(coords);
            } else {
                mapPlacemark = new ymaps.Placemark(coords, {}, {
                    preset: 'islands#violetDotIcon'
                });
                mapPicker.geoObjects.add(mapPlacemark);
            }

            // Заполняем координаты в активный чекпоинт
            updateCheckpointCoordinates(coords);
        });
    });
}

function updateCheckpointCoordinates(coords) {
    // Находим последний активный блок чекпоинта
    const blocks = document.querySelectorAll('.checkpoint-block');
    if (blocks.length === 0) return;

    const lastBlock = blocks[blocks.length - 1];
    const latInput = lastBlock.querySelector('.cp-lat');
    const lngInput = lastBlock.querySelector('.cp-lng');

    if (latInput && lngInput) {
        latInput.value = coords[0].toFixed(6);
        lngInput.value = coords[1].toFixed(6);

        // Визуальная обратная связь
        latInput.style.borderColor = '#10B981';
        lngInput.style.borderColor = '#10B981';
        setTimeout(() => {
            latInput.style.borderColor = '';
            lngInput.style.borderColor = '';
        }, 2000);
    }
}

// Функция для поиска адреса и установки координат
function geocodeAddress(address, checkpointIndex) {
    if (typeof ymaps === 'undefined') return;

    ymaps.ready(() => {
        const geocoder = ymaps.geocode(address);
        geocoder.then(function(result) {
            const firstGeoObject = result.geoObjects.get(0);
            if (firstGeoObject) {
                const coords = firstGeoObject.geometry.getCoordinates();

                const latInput = document.querySelector(`[name="cp_lat_${checkpointIndex}"]`);
                const lngInput = document.querySelector(`[name="cp_lng_${checkpointIndex}"]`);

                if (latInput && lngInput) {
                    latInput.value = coords[0].toFixed(6);
                    lngInput.value = coords[1].toFixed(6);
                }

                // Перемещаем карту
                if (mapPicker) {
                    mapPicker.setCenter(coords, 15);
                }
            }
        });
    });
}

// ============================================================
// ПРОХОЖДЕНИЕ КВЕСТА
// ============================================================

function initQuestPlay() {
    const startBtn = document.getElementById('start-quest-btn');
    const answerForm = document.getElementById('answer-form');
    const hintBtn = document.getElementById('hint-btn');

    if (startBtn) {
        startBtn.addEventListener('click', startQuest);
    }

    if (answerForm) {
        answerForm.addEventListener('submit', submitAnswer);
    }

    if (hintBtn) {
        hintBtn.addEventListener('click', requestHint);
    }

    // Загружаем данные чекпоинтов из data-атрибута
    loadCheckpointsData();

    // Инициализируем карту для прохождения
    initPlayMap();
}

function loadCheckpointsData() {
    const mapEl = document.getElementById('play-map');
    if (mapEl && mapEl.dataset.checkpoints) {
        try {
            AppState.checkpoints = JSON.parse(mapEl.dataset.checkpoints);
        } catch (e) {
            console.error('Failed to parse checkpoints data');
        }
    }
}

function initPlayMap() {
    const mapContainer = document.getElementById('play-map');
    if (!mapContainer || typeof ymaps === 'undefined') return;

    ymaps.ready(() => {
        AppState.map = new ymaps.Map(mapContainer, {
            center: [55.751244, 37.618423],
            zoom: 13,
            controls: ['zoomControl']
        });

        // Добавляем маркеры чекпоинтов
        renderCheckpointMarkers();
    });
}

function renderCheckpointMarkers() {
    if (!AppState.map || AppState.checkpoints.length === 0) return;

    // Очищаем старые маркеры
    AppState.map.geoObjects.removeAll();

    AppState.checkpoints.forEach((cp, index) => {
        let color;
        if (index < AppState.currentCheckpointIndex) {
            color = 'islands#greenDotIcon'; // Пройден
        } else if (index === AppState.currentCheckpointIndex) {
            color = 'islands#violetDotIcon'; // Текущий
        } else {
            color = 'islands#grayDotIcon'; // Заблокирован
        }

        const placemark = new ymaps.Placemark(
            [cp.lat, cp.lng],
            {
                balloonContent: `
                    <div style="padding: 10px;">
                        <strong>${cp.name}</strong><br>
                        <span style="color: #8B5CF6;">
                            ${index < AppState.currentCheckpointIndex ? '✅ Пройдена' :
                              index === AppState.currentCheckpointIndex ? '📍 Текущая' : '🔒 Заблокирована'}
                        </span>
                    </div>
                `
            },
            { preset: color }
        );

        AppState.map.geoObjects.add(placemark);
    });

    // Центрируем на текущем чекпоинте
    if (AppState.checkpoints[AppState.currentCheckpointIndex]) {
        const current = AppState.checkpoints[AppState.currentCheckpointIndex];
        AppState.map.setCenter([current.lat, current.lng], 15);
    }
}

async function startQuest() {
    const sessionId = document.getElementById('session-id')?.value;
    if (!sessionId) return;

    try {
        const response = await fetch(`/api/sessions/${sessionId}/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        if (response.ok) {
            AppState.questStarted = true;

            // Показываем экран прохождения
            document.getElementById('pre-game-screen')?.classList.add('hidden');
            document.getElementById('game-screen')?.classList.remove('hidden');

            // Обновляем информацию о первой точке
            updateCurrentCheckpointUI();
        }
    } catch (error) {
        console.error('Failed to start quest:', error);
        showNotification('Ошибка при старте квеста', 'error');
    }
}

async function submitAnswer(e) {
    e.preventDefault();

    const sessionId = document.getElementById('session-id')?.value;
    const answer = document.getElementById('answer-input')?.value;

    if (!sessionId || !answer) return;

    const submitBtn = document.getElementById('submit-answer-btn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '⏳ Проверяем...';
    }

    try {
        const formData = new FormData();
        formData.append('answer', answer);

        const response = await fetch(`/api/sessions/${sessionId}/answer`, {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (result.correct) {
            showNotification('✅ Правильно!', 'success');

            if (result.completed) {
                showQuestComplete(result);
            } else {
                AppState.currentCheckpointIndex = result.next_checkpoint - 1;
                updateCurrentCheckpointUI();
                renderCheckpointMarkers();
            }
        } else {
            showNotification('❌ Неправильно, попробуй ещё', 'error');
            shakeElement(document.getElementById('answer-input'));
        }
    } catch (error) {
        console.error('Failed to submit answer:', error);
        showNotification('Ошибка при отправке ответа', 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '📝 Ответить';
        }
    }
}

async function requestHint() {
    const sessionId = document.getElementById('session-id')?.value;
    if (!sessionId) return;

    try {
        const response = await fetch(`/api/sessions/${sessionId}/hint`, {
            method: 'POST'
        });

        const result = await response.json();

        if (result.hint) {
            AppState.hintsUsed++;
            showHint(result.hint);
        } else {
            showNotification('Подсказка недоступна', 'warning');
        }
    } catch (error) {
        console.error('Failed to get hint:', error);
    }
}

function updateCurrentCheckpointUI() {
    const current = AppState.checkpoints[AppState.currentCheckpointIndex];
    if (!current) return;

    // Обновляем название точки
    const titleEl = document.getElementById('current-point-name');
    if (titleEl) titleEl.textContent = current.name;

    // Обновляем задание
    const taskEl = document.getElementById('current-task');
    if (taskEl) taskEl.textContent = current.task;

    // Показываем нужный тип поля ввода
    const codeInput = document.getElementById('code-input-group');
    const quizInput = document.getElementById('quiz-input-group');
    const photoInput = document.getElementById('photo-input-group');

    if (codeInput) codeInput.classList.add('hidden');
    if (quizInput) quizInput.classList.add('hidden');
    if (photoInput) photoInput.classList.add('hidden');

    if (current.task_type === 'code_word' && codeInput) {
        codeInput.classList.remove('hidden');
    } else if (current.task_type === 'quiz' && quizInput) {
        quizInput.classList.remove('hidden');
    } else if (current.task_type === 'photo' && photoInput) {
        photoInput.classList.remove('hidden');
    }

    // Обновляем прогресс
    const progressEl = document.getElementById('quest-progress');
    if (progressEl) {
        const progress = ((AppState.currentCheckpointIndex) / AppState.checkpoints.length) * 100;
        progressEl.style.width = `${progress}%`;
    }

    // Обновляем счётчик
    const counterEl = document.getElementById('checkpoint-counter');
    if (counterEl) {
        counterEl.textContent = `${AppState.currentCheckpointIndex + 1} / ${AppState.checkpoints.length}`;
    }
}

function showQuestComplete(result) {
    const gameScreen = document.getElementById('game-screen');
    const completeScreen = document.getElementById('complete-screen');

    if (gameScreen) gameScreen.classList.add('hidden');
    if (completeScreen) {
        completeScreen.classList.remove('hidden');

        // Заполняем результаты
        const scoreEl = document.getElementById('final-score');
        const timeEl = document.getElementById('final-time');
        const achievementsEl = document.getElementById('new-achievements');

        if (scoreEl) scoreEl.textContent = result.score;
    }

    // Конфетти!
    createConfetti();
}

function showHint(hint) {
    const hintContainer = document.getElementById('hint-container');
    if (hintContainer) {
        hintContainer.innerHTML = `
            <div class="bg-neon-yellow/20 border border-neon-yellow rounded-lg p-4 animate-fadeIn">
                <span class="text-neon-yellow">💡 ${hint}</span>
            </div>
        `;
        hintContainer.classList.remove('hidden');
    }
}

// ============================================================
// ДЕТАЛЬНАЯ СТРАНИЦА КВЕСТА
// ============================================================

function initQuestDetail() {
    const mapContainer = document.getElementById('quest-map');
    if (!mapContainer || typeof ymaps === 'undefined') return;

    const checkpointsData = mapContainer.dataset.checkpoints;
    if (!checkpointsData) return;

    try {
        const checkpoints = JSON.parse(checkpointsData);

        ymaps.ready(() => {
            const map = new ymaps.Map(mapContainer, {
                center: [55.751244, 37.618423],
                zoom: 13,
                controls: ['zoomControl']
            });

            // Строим маршрут через все точки
            if (checkpoints.length > 0) {
                const points = checkpoints.map(cp => [cp.lat, cp.lng]);

                // Добавляем маркеры
                checkpoints.forEach((cp, index) => {
                    const placemark = new ymaps.Placemark(
                        [cp.lat, cp.lng],
                        {
                            balloonContent: `<strong>${index + 1}. ${cp.name}</strong><br>${cp.task}`
                        },
                        { preset: 'islands#violetDotIcon' }
                    );
                    map.geoObjects.add(placemark);
                });

                // Строим линию маршрута
                if (points.length > 1) {
                    const polyline = new ymaps.Polyline(points, {}, {
                        strokeColor: '#8B5CF6',
                        strokeWidth: 4,
                        strokeOpacity: 0.8
                    });
                    map.geoObjects.add(polyline);
                }

                // Центрируем карту по маршруту
                map.setBounds(map.geoObjects.getBounds());
            }
        });
    } catch (e) {
        console.error('Failed to load quest map');
    }
}

// ============================================================
// ПОЛНАЯ КАРТА (СТРАНИЦА /MAP)
// ============================================================

function initFullMap() {
    const mapContainer = document.getElementById('full-map');
    if (!mapContainer || typeof ymaps === 'undefined') return;

    ymaps.ready(() => {
        const map = new ymaps.Map(mapContainer, {
            center: [55.751244, 37.618423],
            zoom: 11,
            controls: ['zoomControl', 'searchControl', 'typeSelector']
        });

        // Загружаем квесты с сервера
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    loadNearbyQuests(
                        position.coords.latitude,
                        position.coords.longitude,
                        map
                    );
                },
                () => {
                    // Если геолокация недоступна, загружаем всё
                    loadNearbyQuests(55.751244, 37.618423, map);
                }
            );
        } else {
            loadNearbyQuests(55.751244, 37.618423, map);
        }
    });
}

async function loadNearbyQuests(lat, lng, map) {
    try {
        const response = await fetch(`/api/quests/geo?lat=${lat}&lng=${lng}&radius=10`);
        const quests = await response.json();

        // Кластеризатор
        const clusterer = new ymaps.Clusterer({
            preset: 'islands#violetClusterIcons',
            clusterDisableClickZoom: true,
            clusterOpenBalloonOnClick: true
        });

        quests.forEach(quest => {
            const placemark = new ymaps.Placemark(
                [quest.start_lat, quest.start_lng],
                {
                    balloonContent: `
                        <div style="padding: 10px; max-width: 250px;">
                            <h3 style="color: #8B5CF6; margin-bottom: 5px;">${quest.title}</h3>
                            <p style="font-size: 12px; color: #666;">${quest.district}</p>
                            <p style="font-size: 12px;">Сложность: ${'⭐'.repeat(quest.difficulty)}</p>
                            <p style="font-size: 12px;">Расстояние: ${quest.distance} км</p>
                            <a href="/quests/${quest.id}"
                               style="display: inline-block; margin-top: 10px; padding: 5px 15px;
                                      background: linear-gradient(135deg, #8B5CF6, #EC4899);
                                      color: white; text-decoration: none; border-radius: 5px;">
                                Подробнее
                            </a>
                        </div>
                    `
                },
                { preset: 'islands#violetDotIcon' }
            );
            clusterer.add(placemark);
        });

        map.geoObjects.add(clusterer);

        // Добавляем метку пользователя
        const userPlacemark = new ymaps.Placemark(
            [lat, lng],
            {
                balloonContent: '📍 Вы здесь'
            },
            { preset: 'islands#blueCircleDotIcon' }
        );
        map.geoObjects.add(userPlacemark);

    } catch (error) {
        console.error('Failed to load quests:', error);
    }
}

// ============================================================
// РЕЙТИНГ
// ============================================================

function initRatingPage() {
    const tabs = document.querySelectorAll('.rating-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const target = this.dataset.tab;

            // Обновляем активный таб
            tabs.forEach(t => t.classList.remove('border-neon-purple', 'text-neon-purple'));
            this.classList.add('border-neon-purple', 'text-neon-purple');

            // Показываем нужную таблицу
            document.querySelectorAll('.rating-table-container').forEach(el => {
                el.classList.add('hidden');
            });
            document.getElementById(`rating-${target}`)?.classList.remove('hidden');
        });
    });
}

// ============================================================
// УВЕДОМЛЕНИЯ
// ============================================================

function showNotification(message, type = 'info') {
    const container = document.getElementById('notifications') || createNotificationsContainer();

    const colors = {
        success: 'bg-green-500/20 border-green-500 text-green-400',
        error: 'bg-red-500/20 border-red-500 text-red-400',
        warning: 'bg-yellow-500/20 border-yellow-500 text-yellow-400',
        info: 'bg-blue-500/20 border-blue-500 text-blue-400'
    };

    const notification = document.createElement('div');
    notification.className = `border rounded-lg px-4 py-3 mb-2 slide-in ${colors[type]}`;
    notification.textContent = message;

    container.appendChild(notification);

    // Автоматически удаляем через 3 секунды
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transition = 'opacity 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function createNotificationsContainer() {
    const container = document.createElement('div');
    container.id = 'notifications';
    container.className = 'fixed top-4 right-4 z-50 max-w-sm';
    document.body.appendChild(container);
    return container;
}

// ============================================================
// АНИМАЦИИ
// ============================================================

function shakeElement(element) {
    if (!element) return;

    element.classList.add('shake');
    setTimeout(() => element.classList.remove('shake'), 500);
}

function createConfetti() {
    const colors = ['#8B5CF6', '#EC4899', '#06B6D4', '#10B981', '#F59E0B'];

    for (let i = 0; i < 50; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.cssText = `
                position: fixed;
                width: 10px;
                height: 10px;
                background: ${colors[Math.floor(Math.random() * colors.length)]};
                left: ${Math.random() * 100}%;
                top: -10px;
                border-radius: ${Math.random() > 0.5 ? '50%' : '0'};
                z-index: 9999;
                pointer-events: none;
                animation: confettiFall ${2 + Math.random() * 3}s linear;
            `;

            document.body.appendChild(confetti);

            setTimeout(() => confetti.remove(), 5000);
        }, i * 50);
    }
}

// Добавляем стили для конфетти и анимаций
const style = document.createElement('style');
style.textContent = `
    @keyframes confettiFall {
        0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
        }
        100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
        }
    }

    @keyframes shake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-10px); }
        75% { transform: translateX(10px); }
    }

    .shake {
        animation: shake 0.3s ease-in-out;
    }

    .line-clamp-2 {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }

    @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    .animate-fadeIn {
        animation: fadeIn 0.5s ease;
    }
`;
document.head.appendChild(style);

// ============================================================
// AJAX-ЗАГРУЗКА (БЕСКОНЕЧНЫЙ СКРОЛЛ ДЛЯ ЛЕНТЫ)
// ============================================================

let isLoadingMore = false;
let currentPage = 1;

function initInfiniteScroll() {
    window.addEventListener('scroll', () => {
        if (isLoadingMore) return;

        const scrollHeight = document.documentElement.scrollHeight;
        const scrollTop = window.scrollY;
        const clientHeight = window.innerHeight;

        if (scrollHeight - scrollTop - clientHeight < 200) {
            loadMoreQuests();
        }
    });
}

async function loadMoreQuests() {
    isLoadingMore = true;
    currentPage++;

    try {
        const response = await fetch(`/api/quests?page=${currentPage}`);
        const quests = await response.json();

        if (quests.length === 0) {
            window.removeEventListener('scroll', loadMoreQuests);
            return;
        }

        const grid = document.querySelector('.quest-grid');
        if (!grid) return;

        quests.forEach(quest => {
            const card = createQuestCard(quest);
            grid.appendChild(card);
        });
    } catch (error) {
        console.error('Failed to load more quests:', error);
    } finally {
        isLoadingMore = false;
    }
}

function createQuestCard(quest) {
    const card = document.createElement('a');
    card.href = `/quests/${quest.id}`;
    card.className = 'quest-card block fade-in-up';
    card.innerHTML = `
        <div class="relative">
            ${quest.cover_image
                ? `<img src="${quest.cover_image}" alt="${quest.title}" class="quest-card-image">`
                : `<div class="quest-card-image bg-gradient-to-br from-neon-purple/30 to-neon-pink/30 flex items-center justify-center">
                     <span class="text-6xl">🗺️</span>
                   </div>`
            }
            <div class="absolute top-2 right-2 difficulty-stars">
                ${Array(5).fill(0).map((_, i) =>
                    `<div class="difficulty-star ${i < quest.difficulty ? 'active' : 'inactive'}"></div>`
                ).join('')}
            </div>
        </div>
        <div class="p-4">
            <h3 class="text-lg font-semibold mb-2">${quest.title}</h3>
            <p class="text-gray-400 text-sm mb-3 line-clamp-2">${quest.description}</p>
            <div class="flex items-center justify-between text-sm">
                <span class="text-neon-cyan">📍 ${quest.district}</span>
                <span class="text-gray-500">⏱️ ${quest.duration_min} мин</span>
            </div>
        </div>
    `;
    return card;
}

// ============================================================
// ВСПЛЫВАЮЩИЕ ПОДСКАЗКИ (ТУЛТИПЫ)
// ============================================================

function initTooltips() {
    document.querySelectorAll('[data-tooltip]').forEach(el => {
        el.addEventListener('mouseenter', function(e) {
            const tooltip = document.createElement('div');
            tooltip.className = 'tooltip';
            tooltip.textContent = this.dataset.tooltip;
            tooltip.style.cssText = `
                position: absolute;
                background: #1A1A2E;
                border: 1px solid #8B5CF6;
                padding: 8px 12px;
                border-radius: 6px;
                font-size: 12px;
                z-index: 1000;
                pointer-events: none;
                left: ${e.pageX}px;
                top: ${e.pageY - 30}px;
                animation: fadeIn 0.2s ease;
            `;
            document.body.appendChild(tooltip);

            this.addEventListener('mouseleave', () => tooltip.remove(), { once: true });
        });
    });
}

// Инициализируем тултипы после загрузки
document.addEventListener('DOMContentLoaded', initTooltips);

// ============================================================
// ЭКСПОРТ ДЛЯ ГЛОБАЛЬНОГО ДОСТУПА
// ============================================================

window.addCheckpoint = addCheckpoint;
window.removeCheckpoint = removeCheckpoint;
window.toggleTaskType = toggleTaskType;
window.geocodeAddress = geocodeAddress;
window.applyFilters = applyFilters;
window.resetFilters = resetFilters;