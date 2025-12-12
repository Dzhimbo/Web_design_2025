class Dashboard {
    constructor() {
        this.widgets = new Map();
        this.nextWidgetId = 1;
        this.init();
    }

    init() {
        this.loadFromStorage();
        this.setupEventListeners();
        this.render();
    }

    setupEventListeners() {
        document.getElementById('addWidgetBtn').addEventListener('click', () => {
            this.showWidgetModal();
        });

        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportConfig();
        });

        document.getElementById('importBtn').addEventListener('click', () => {
            document.getElementById('importFile').click();
        });

        document.getElementById('importFile').addEventListener('change', (e) => {
            this.importConfig(e.target.files[0]);
        });

        document.querySelector('.close-modal').addEventListener('click', () => {
            this.hideWidgetModal();
        });

        document.getElementById('widgetModal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) {
                this.hideWidgetModal();
            }
        });

        document.querySelectorAll('.widget-option').forEach(option => {
            option.addEventListener('click', (e) => {
                const type = e.currentTarget.dataset.type;
                this.addWidget(type);
                this.hideWidgetModal();
            });
        });
    }

    showWidgetModal() {
        document.getElementById('widgetModal').classList.add('active');
    }

    hideWidgetModal() {
        document.getElementById('widgetModal').classList.remove('active');
    }

    addWidget(type, config = {}) {
        const id = this.nextWidgetId++;
        const widget = new Widget(id, type, config, this);
        this.widgets.set(id, widget);
        this.saveToStorage();
        this.render();
        return widget;
    }

    removeWidget(id) {
        this.widgets.delete(id);
        this.saveToStorage();
        this.render();
    }

    updateWidget(id, updates) {
        const widget = this.widgets.get(id);
        if (widget) {
            Object.assign(widget.config, updates);
            this.saveToStorage();
            widget.render();
        }
    }

    render() {
        const dashboard = document.getElementById('dashboard');
        dashboard.innerHTML = '';

        this.widgets.forEach(widget => {
            dashboard.appendChild(widget.element);
        });

        this.setupDragAndDrop();
    }

    setupDragAndDrop() {
        const dashboard = document.getElementById('dashboard');
        let draggedWidget = null;

        dashboard.querySelectorAll('.widget').forEach(widget => {
            widget.setAttribute('draggable', true);

            widget.addEventListener('dragstart', (e) => {
                draggedWidget = widget;
                setTimeout(() => widget.classList.add('dragging'), 0);
            });

            widget.addEventListener('dragend', () => {
                widget.classList.remove('dragging');
                draggedWidget = null;
            });

            widget.addEventListener('dragover', (e) => {
                e.preventDefault();
                const afterElement = this.getDragAfterElement(dashboard, e.clientY);
                const draggable = document.querySelector('.dragging');
                if (afterElement == null) {
                    dashboard.appendChild(draggable);
                } else {
                    dashboard.insertBefore(draggable, afterElement);
                }
            });
        });
    }

    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.widget:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    saveToStorage() {
        const config = Array.from(this.widgets.values()).map(widget => ({
            id: widget.id,
            type: widget.type,
            config: widget.config
        }));
        localStorage.setItem('dashboardConfig', JSON.stringify(config));
        localStorage.setItem('nextWidgetId', this.nextWidgetId.toString());
    }

    loadFromStorage() {
        const savedConfig = localStorage.getItem('dashboardConfig');
        const savedNextId = localStorage.getItem('nextWidgetId');

        if (savedNextId) {
            this.nextWidgetId = parseInt(savedNextId);
        }

        if (savedConfig) {
            const config = JSON.parse(savedConfig);
            config.forEach(item => {
                this.addWidget(item.type, { ...item.config, id: item.id });
            });
        }
    }

    exportConfig() {
        const config = Array.from(this.widgets.values()).map(widget => ({
            type: widget.type,
            config: widget.config
        }));

        const dataStr = JSON.stringify(config, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = 'dashboard-config.json';
        link.click();
    }

    async importConfig(file) {
        try {
            const text = await file.text();
            const config = JSON.parse(text);

            this.widgets.clear();
            config.forEach(item => {
                this.addWidget(item.type, item.config);
            });

            alert('Конфигурация успешно импортирована!');
        } catch (error) {
            alert('Ошибка при импорте конфигурации: ' + error.message);
        }
    }
}

class Widget {
    constructor(id, type, config, dashboard) {
        this.id = id;
        this.type = type;
        this.config = config;
        this.dashboard = dashboard;
        this.element = this.createWidgetElement();
        this.init();
    }

    createWidgetElement() {
        const element = document.createElement('div');
        element.className = 'widget';
        element.dataset.widgetId = this.id;
        element.dataset.type = this.type;

        element.innerHTML = `
            <div class="widget-header">
                <h3 class="widget-title">${this.getWidgetTitle()}</h3>
                <div class="widget-controls">
                    <button class="widget-btn btn-update" title="Обновить">🔄</button>
                    <button class="widget-btn btn-remove" title="Удалить">✕</button>
                </div>
            </div>
            <div class="widget-content">
                <div class="loading">
                    <div class="spinner"></div>
                </div>
            </div>
        `;

        return element;
    }

    init() {
        this.setupEventListeners();
        this.loadData();
    }

    setupEventListeners() {
        this.element.querySelector('.btn-update').addEventListener('click', () => {
            this.loadData();
        });

        this.element.querySelector('.btn-remove').addEventListener('click', () => {
            this.dashboard.removeWidget(this.id);
        });
    }

    getWidgetTitle() {
        const titles = {
            weather: 'Погода',
            currency: 'Курсы валют',
            quote: 'Случайная цитата',
            timer: 'Таймер',
            notes: 'Заметки'
        };
        return titles[this.type] || 'Виджет';
    }

    async loadData() {
        this.showLoading();

        try {
            switch (this.type) {
                case 'weather':
                    await this.loadWeather();
                    break;
                case 'currency':
                    await this.loadCurrency();
                    break;
                case 'quote':
                    await this.loadQuote();
                    break;
                case 'timer':
                    this.renderTimer();
                    break;
                case 'notes':
                    this.renderNotes();
                    break;
            }
        } catch (error) {
            this.showError(error.message);
        }
    }

    async loadWeather() {
        const cityCoords = {
            'Москва': { latitude: 55.7558, longitude: 37.6173 },
            'Санкт-Петербург': { latitude: 59.9343, longitude: 30.3351 },
            'Новосибирск': { latitude: 55.0084, longitude: 82.9357 },
            'Екатеринбург': { latitude: 56.8389, longitude: 60.6057 }
        };

        const city = this.config.city || 'Москва';
        const coords = cityCoords[city];

        if (!coords) {
            this.showError('Город не найден');
            return;
        }

        try {
            const response = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current_weather=true&timezone=auto`
            );
            
            if (!response.ok) {
                throw new Error('Ошибка получения данных о погоде');
            }

            const data = await response.json();
            
            if (!data.current_weather) {
                throw new Error('Данные о погоде недоступны');
            }

            const weatherData = {
                temperature: Math.round(data.current_weather.temperature),
                description: this.getWeatherDescription(data.current_weather.weathercode),
                city: city,
                windSpeed: data.current_weather.windspeed
            };

            this.renderWeather(weatherData);
        } catch (error) {
            console.error('Ошибка загрузки погоды:', error);
            this.showError('Не удалось загрузить данные о погоде');
        }
    }

    getWeatherDescription(weatherCode) {
        const weatherCodes = {
            0: 'Ясно',
            1: 'Преимущественно ясно',
            2: 'Переменная облачность',
            3: 'Пасмурно',
            45: 'Туман',
            48: 'Туман с инеем',
            51: 'Лекая морось',
            53: 'Умеренная морось',
            55: 'Сильная морось',
            56: 'Лекая ледяная морось',
            57: 'Сильная ледяная морось',
            61: 'Небольшой дождь',
            63: 'Умеренный дождь',
            65: 'Сильный дождь',
            66: 'Ледяной дождь',
            67: 'Сильный ледяной дождь',
            71: 'Небольшой снег',
            73: 'Умеренный снег',
            75: 'Сильный снег',
            77: 'Снежные зерна',
            80: 'Небольшие ливни',
            81: 'Умеренные ливни',
            82: 'Сильные ливни',
            85: 'Небольшие снегопады',
            86: 'Сильные снегопады',
            95: 'Гроза',
            96: 'Гроза с градом',
            99: 'Сильная гроза с градом'
        };
        
        return weatherCodes[weatherCode] || 'Неизвестно';
    }

    async loadCurrency() {
        try {
            const response = await fetch('https://www.cbr-xml-daily.ru/daily_json.js');
            const data = await response.json();
            
            const currencies = [
                { code: 'USD', name: 'Доллар США', value: data.Valute.USD.Value, change: data.Valute.USD.Value - data.Valute.USD.Previous },
                { code: 'EUR', name: 'Евро', value: data.Valute.EUR.Value, change: data.Valute.EUR.Value - data.Valute.EUR.Previous }
            ];

            this.renderCurrency(currencies);
        } catch (error) {
            const mockCurrencies = [
                { code: 'USD', name: 'Доллар США', value: 90.5, change: 0.5 },
                { code: 'EUR', name: 'Евро', value: 98.2, change: -0.3 }
            ];
            this.renderCurrency(mockCurrencies);
        }
    }

    async loadQuote() {
        try {
            const response = await fetch('https://api.quotable.io/random');
            const data = await response.json();
            this.renderQuote(data);
        } catch (error) {
            const quotes = [
                { content: "Лучшая возможность — это та, которую вы создаете сами.", author: "Неизвестно" },
                { content: "Успех — это идти от неудачи к неудаче, не теряя энтузиазма.", author: "Уинстон Черчилль" }
            ];
            const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
            this.renderQuote(randomQuote);
        }
    }

    renderWeather(data) {
        const content = `
            <div class="weather-info">
                <h4>${data.city}</h4>
                <div class="weather-temp">${data.temperature}°C</div>
                <div class="weather-desc">${data.description}</div>
                ${data.windSpeed ? `<div class="weather-wind">Ветер: ${data.windSpeed} м/с</div>` : ''}
            </div>
            <div class="widget-settings">
                <select class="setting-select city-select">
                    <option value="Москва" ${this.config.city === 'Москва' ? 'selected' : ''}>Москва</option>
                    <option value="Санкт-Петербург" ${this.config.city === 'Санкт-Петербург' ? 'selected' : ''}>Санкт-Петербург</option>
                    <option value="Новосибирск" ${this.config.city === 'Новосибирск' ? 'selected' : ''}>Новосибирск</option>
                    <option value="Екатеринбург" ${this.config.city === 'Екатеринбург' ? 'selected' : ''}>Екатеринбург</option>
                </select>
            </div>
        `;

        this.updateContent(content);
        this.setupWeatherSettings();
    }

    renderCurrency(data) {
        const currencyItems = data.map(currency => `
            <div class="currency-item">
                <span>${currency.code} (${currency.name})</span>
                <div>
                    <strong>${currency.value.toFixed(2)} ₽</strong>
                    <span class="currency-change ${currency.change >= 0 ? 'positive' : 'negative'}">
                        ${currency.change >= 0 ? '+' : ''}${currency.change.toFixed(2)}
                    </span>
                </div>
            </div>
        `).join('');

        const content = `
            <div class="currency-list">
                ${currencyItems}
            </div>
        `;

        this.updateContent(content);
    }

    renderQuote(data) {
        const content = `
            <div class="quote-content">"${data.content}"</div>
            <div class="quote-author">— ${data.author}</div>
            <div style="text-align: center; margin-top: 1rem;">
                <button class="btn-primary next-quote-btn" style="padding: 0.5rem 1rem;">Следующая цитата</button>
            </div>
        `;

        this.updateContent(content);
        
        this.element.querySelector('.next-quote-btn').addEventListener('click', () => {
            this.loadQuote();
        });
    }

    renderTimer() {
        const content = `
            <div class="timer-display">25:00</div>
            <div class="timer-controls">
                <button class="timer-btn start">Старт</button>
                <button class="timer-btn pause">Пауза</button>
                <button class="timer-btn reset">Сброс</button>
            </div>
            <div class="widget-settings">
                <select class="setting-select timer-preset">
                    <option value="1500">Работа (25:00)</option>
                    <option value="300">Перерыв (5:00)</option>
                    <option value="600">Длинный перерыв (10:00)</option>
                </select>
            </div>
        `;

        this.updateContent(content);
        this.setupTimer();
    }

    renderNotes() {
        const notes = this.config.notes || [];
        const notesList = notes.map((note, index) => `
            <div class="note-item">
                <span class="note-text">${note}</span>
                <button class="note-delete" data-index="${index}">✕</button>
            </div>
        `).join('');

        const content = `
            <input type="text" class="notes-input" placeholder="Введите новую заметку...">
            <div class="notes-list">
                ${notesList}
            </div>
        `;

        this.updateContent(content);
        this.setupNotes();
    }

    setupWeatherSettings() {
        const select = this.element.querySelector('.city-select');
        select.addEventListener('change', (e) => {
            this.dashboard.updateWidget(this.id, { city: e.target.value });
            this.loadWeather();
        });
    }

    setupTimer() {
        let timeLeft = 1500;
        let timerId = null;
        const display = this.element.querySelector('.timer-display');
        const presetSelect = this.element.querySelector('.timer-preset');

        const updateDisplay = () => {
            const minutes = Math.floor(timeLeft / 60);
            const seconds = timeLeft % 60;
            display.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        };

        const startTimer = () => {
            if (timerId) return;
            
            timerId = setInterval(() => {
                timeLeft--;
                updateDisplay();
                
                if (timeLeft === 0) {
                    clearInterval(timerId);
                    timerId = null;
                    this.showNotification('Таймер завершен!');
                }
            }, 1000);
        };

        const pauseTimer = () => {
            if (timerId) {
                clearInterval(timerId);
                timerId = null;
            }
        };

        const resetTimer = () => {
            pauseTimer();
            timeLeft = parseInt(presetSelect.value);
            updateDisplay();
        };

        this.element.querySelector('.timer-btn.start').addEventListener('click', startTimer);
        this.element.querySelector('.timer-btn.pause').addEventListener('click', pauseTimer);
        this.element.querySelector('.timer-btn.reset').addEventListener('click', resetTimer);

        presetSelect.addEventListener('change', () => {
            resetTimer();
        });

        updateDisplay();
    }

    setupNotes() {
        const input = this.element.querySelector('.notes-input');
        const notesList = this.element.querySelector('.notes-list');

        const saveNotes = () => {
            const notes = Array.from(notesList.querySelectorAll('.note-text')).map(span => span.textContent);
            this.dashboard.updateWidget(this.id, { notes });
        };

        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && input.value.trim()) {
                const noteItem = document.createElement('div');
                noteItem.className = 'note-item';
                noteItem.innerHTML = `
                    <span class="note-text">${input.value.trim()}</span>
                    <button class="note-delete">✕</button>
                `;
                
                notesList.appendChild(noteItem);
                input.value = '';
                saveNotes();

                noteItem.querySelector('.note-delete').addEventListener('click', () => {
                    noteItem.remove();
                    saveNotes();
                });
            }
        });

        this.element.querySelectorAll('.note-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                btn.closest('.note-item').remove();
                saveNotes();
            });
        });
    }

    showLoading() {
        this.element.querySelector('.widget-content').innerHTML = `
            <div class="loading">
                <div class="spinner"></div>
            </div>
        `;
    }

    showError(message) {
        this.element.querySelector('.widget-content').innerHTML = `
            <div class="error">
                <p>Ошибка: ${message}</p>
                <button class="btn-primary retry-btn">Повторить</button>
            </div>
        `;

        this.element.querySelector('.retry-btn').addEventListener('click', () => {
            this.loadData();
        });
    }

    updateContent(html) {
        this.element.querySelector('.widget-content').innerHTML = html;
    }

    showNotification(message) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Дашборд', { body: message });
        } else {
            alert(message);
        }
    }

    render() {
        this.loadData();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
    
    window.dashboard = new Dashboard();
});