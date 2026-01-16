// Основное приложение (дополненное для этапа 3)
document.addEventListener('DOMContentLoaded', function() {
    // Проверяем наличие XLSX
    checkXLSXLibrary();
    
    // Инициализация
    if (window.mapManager) {
    window.mapManager.addObjectsToMap(farms, staticPoints);
}
    
    // Загрузка данных
    const farms = loadFarmsData();
    const staticPoints = loadStaticPointsData();
    const allObjects = [...farms, ...staticPoints];
    
    // Добавление объектов на карту
    addObjectsToMap(farms, staticPoints);
    
    // Инициализация интерфейса
    initInterface(allObjects);
    
    // Инициализация транспортных модулей
    initTransportModules(allObjects);
    
    // Инициализация планировщика
    initPlannerModules(allObjects);
    
    // Обработчики событий
    setupEventListeners(allObjects);
    setupPlanningEventListeners(allObjects);
    
    console.log('Приложение запущено с планировщиком маршрутов');
});

// Инициализация модулей планировщика
function initPlannerModules(allObjects) {
    // Инициализация планировщика маршрутов
    window.routePlanner = new RoutePlanner(
        window.transportCalculator,
        window.validator
    );
    
    // Доступные ТС (в реальном приложении данные будут из API)
    const availableVehicles = window.transportCalculator?.vehicles || [];
    window.routePlanner.initialize(availableVehicles);
    
    // Инициализация генератора расписания
    window.scheduleGenerator = new ScheduleGenerator(window.routePlanner);
    
    // Инициализация UI расписания
    window.scheduleUI = new ScheduleUI(window.scheduleGenerator, window.routePlanner);
    
    // Инициализация экспортера
    window.excelExporter = new ExcelExporter(window.scheduleGenerator);
    
    // Настройка обработчиков UI
    window.scheduleUI.setupEventListeners();
}

// Настройка обработчиков событий планирования
function setupPlanningEventListeners(allObjects) {
    const generateBtn = document.getElementById('generatePlan');
    const optimizeBtn = document.getElementById('optimizeRoutes');
    const exportBtn = document.getElementById('exportToExcel');
    const clearBtn = document.getElementById('clearSchedule');
    
    if (generateBtn) {
        generateBtn.addEventListener('click', function() {
            generateTransportPlan(allObjects);
        });
    }
    
    if (optimizeBtn) {
        optimizeBtn.addEventListener('click', function() {
            optimizeExistingRoutes(allObjects);
        });
    }
    
    if (exportBtn) {
        exportBtn.addEventListener('click', function() {
            if (window.excelExporter) {
                window.excelExporter.exportSchedule();
            } else {
                alert('Модуль экспорта не инициализирован');
            }
        });
    }
    
    if (clearBtn) {
        clearBtn.addEventListener('click', function() {
            clearTransportSchedule();
        });
    }
}

// Генерация плана перевозок
function generateTransportPlan(allObjects) {
    // Показываем индикатор прогресса
    showPlanningProgress(true);
    
    // Собираем настройки
    const options = collectPlanningOptions();
    
    // Получаем одобренные заявки
    const approvedRequests = window.requestManager.getRequestsByStatus('approved');
    
    if (approvedRequests.length === 0) {
        alert('Нет одобренных заявок для планирования');
        showPlanningProgress(false);
        return;
    }
    
    // Обновляем прогресс
    updateProgressText('Анализ заявок...', 25);
    
    // Планируем маршруты
    setTimeout(() => {
        try {
            updateProgressText('Оптимизация маршрутов...', 50);
            
            const routes = window.routePlanner.planRoutes(
                approvedRequests,
                allObjects,
                options
            );
            
            updateProgressText('Генерация расписания...', 75);
            
            // Показываем результаты
            if (routes && routes.length > 0) {
                // Обновляем UI
                window.scheduleUI.toggleSchedule(true);
                
                updateProgressText('Готово!', 100);
                
                // Показываем статистику
                showPlanningResults(routes.length);
                
                // Анимируем кнопку
                const generateBtn = document.getElementById('generatePlan');
                generateBtn.classList.add('planning-active');
                setTimeout(() => {
                    generateBtn.classList.remove('planning-active');
                }, 2000);
                
            } else {
                alert('Не удалось сгенерировать маршруты');
            }
            
        } catch (error) {
            console.error('Ошибка планирования:', error);
            alert('Ошибка при планировании: ' + error.message);
        } finally {
            showPlanningProgress(false);
        }
    }, 1000);
}

// Сбор настроек планирования
function collectPlanningOptions() {
    return {
        mode: document.getElementById('planningMode').value,
        priority: document.querySelector('input[name="optimizationPriority"]:checked')?.value || 'time',
        enableTimeWindows: document.getElementById('enableTimeWindows').checked,
        enableLoadingTime: document.getElementById('enableLoadingTime').checked,
        enableBioSafety: document.getElementById('enableBioSafety').checked,
        allowMultiPickup: document.getElementById('allowMultiPickup').checked,
        maxRoutesPerVehicle: 3
    };
}

// Оптимизация существующих маршрутов
function optimizeExistingRoutes(allObjects) {
    const routes = window.routePlanner.routes;
    if (!routes || routes.length === 0) {
        alert('Нет маршрутов для оптимизации');
        return;
    }
    
    showPlanningProgress(true);
    updateProgressText('Оптимизация...', 50);
    
    setTimeout(() => {
        try {
            // Собираем заявки из существующих маршрутов
            const requestIds = new Set();
            routes.forEach(route => {
                route.requests?.forEach(id => requestIds.add(id));
            });
            
            // Получаем заявки (упрощенно)
            const requests = Array.from(requestIds).map(id => ({ id }));
            
            // Перепланируем
            const options = collectPlanningOptions();
            const newRoutes = window.routePlanner.planRoutes(
                requests,
                allObjects,
                { ...options, mode: 'optimize' }
            );
            
            updateProgressText('Обновление расписания...', 75);
            
            // Обновляем UI
            window.scheduleUI.updateScheduleDisplay();
            
            updateProgressText('Готово!', 100);
            
            alert(`Маршруты оптимизированы! Улучшено: ${routes.length} → ${newRoutes.length}`);
            
        } catch (error) {
            console.error('Ошибка оптимизации:', error);
            alert('Ошибка при оптимизации: ' + error.message);
        } finally {
            showPlanningProgress(false);
        }
    }, 1500);
}

// Очистка расписания
function clearTransportSchedule() {
    if (confirm('Очистить все расписание? Это действие нельзя отменить.')) {
        window.routePlanner.routes = [];
        window.routePlanner.schedule = [];
        window.routePlanner.vehicles.forEach(v => {
            v.currentLoad = 0;
            v.schedule = [];
            v.availableFrom = window.routePlanner.FARM_WORK_START * 60;
        });
        
        window.scheduleUI.toggleSchedule(false);
        
        // Очищаем карту
        if (window.currentRouteLayer) {
            window.currentRouteLayer.remove();
        }
        if (window.allRoutesLayer) {
            window.allRoutesLayer.clearLayers();
        }
        
        alert('Расписание очищено');
    }
}

// Управление прогрессом
function showPlanningProgress(show) {
    const progressDiv = document.getElementById('planningProgress');
    if (progressDiv) {
        progressDiv.classList.toggle('d-none', !show);
    }
}

function updateProgressText(text, percent) {
    const progressBar = document.querySelector('#planningProgress .progress-bar');
    const progressText = document.getElementById('progressText');
    
    if (progressBar) {
        progressBar.style.width = `${percent}%`;
        progressBar.textContent = `${percent}%`;
    }
    
    if (progressText) {
        progressText.textContent = text;
    }
}

// Показ результатов
function showPlanningResults(routesCount) {
    const planningResults = document.getElementById('planningResults');
    if (planningResults) {
        planningResults.classList.remove('d-none');
        
        // Обновляем статистику
        const stats = window.routePlanner.getPlanningStats();
        const statsHtml = `
            <div class="alert alert-success">
                <h6>✅ Планирование завершено!</h6>
                <p>Создано <strong>${stats.totalRoutes}</strong> маршрутов</p>
                <p>Задействовано <strong>${stats.totalVehicles}</strong> ТС</p>
                <p>Перевезено <strong>${stats.totalAnimals}</strong> животных</p>
                <p>Общее расстояние: <strong>${stats.totalDistance} км</strong></p>
            </div>
        `;
        
        const planStats = document.getElementById('planStats');
        if (planStats) {
            planStats.innerHTML = statsHtml;
        }
    }
}