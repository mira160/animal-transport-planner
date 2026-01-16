// Модуль генерации расписания и визуализации
class ScheduleGenerator {
    constructor(routePlanner) {
        this.planner = routePlanner;
        this.currentDate = new Date();
        this.ganttData = [];
    }

    // Генерация таблицы маршрутов
    generateRoutesTable() {
        const routes = this.planner.routes;
        if (!routes || routes.length === 0) {
            return '<tr><td colspan="8" class="text-center text-muted">Нет запланированных маршрутов</td></tr>';
        }

        return routes.map(route => `
            <tr>
                <td>
                    <strong>${route.vehicleName}</strong>
                    <br><small>${route.vehicle}</small>
                </td>
                <td>
                    <div class="small">
                        ${route.sequence.map((p, i) => 
                            `${i+1}. ${p.name}${p.type === 'pickup' ? ' (П)' : ' (В)'}`
                        ).join('<br>')}
                    </div>
                </td>
                <td>${route.timeSchedule.length} остановок</td>
                <td>
                    ${route.totalAnimals} голов
                    <br><small>${Math.round(route.totalWeight)}кг</small>
                </td>
                <td>${route.totalDistance} км</td>
                <td>
                    ${route.timeSchedule[0]?.arrivalTime || '--:--'} - 
                    ${route.timeSchedule[route.timeSchedule.length-1]?.departureTime || '--:--'}
                </td>
                <td>
                    <span class="badge bg-info">Запланирован</span>
                </td>
                <td>
                    <button class="btn btn-sm btn-outline-primary" onclick="window.scheduleUI.showRouteDetails('${route.id}')">
                        👁️
                    </button>
                    <button class="btn btn-sm btn-outline-warning" onclick="window.scheduleUI.editRoute('${route.id}')">
                        ✏️
                    </button>
                </td>
            </tr>
        `).join('');
    }

    // Генерация детального расписания
    generateDetailedSchedule() {
        const schedule = this.planner.schedule;
        if (!schedule || schedule.length === 0) {
            return '<tr><td colspan="8" class="text-center text-muted">Нет запланированных перевозок</td></tr>';
        }

        return schedule.map((item, index) => {
            const timeStatus = this.getTimeStatus(item.departureTime);
            return `
                <tr>
                    <td>${item.vehicle}</td>
                    <td>
                        <span class="${timeStatus.class}">${item.departureTime}</span>
                    </td>
                    <td>${item.fromPoint || '-'}</td>
                    <td>${item.arrivalTime}</td>
                    <td>
                        <strong>${item.toPoint}</strong>
                        <br><small>${item.operation}</small>
                    </td>
                    <td>
                        ${item.animals} голов
                        <br><small>${Math.round(item.avgWeight)}кг/голова</small>
                    </td>
                    <td>${item.moveType}</td>
                    <td>
                        <small>${item.comment}</small>
                        ${item.distance ? `<br><small>${item.distance} км</small>` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Генерация диаграммы Ганта
    generateGanttChart() {
        const routes = this.planner.routes;
        if (!routes || routes.length === 0) {
            return '<div class="text-center text-muted p-5">Нет данных для отображения</div>';
        }

        // Подготавливаем данные для Ганта
        this.prepareGanttData(routes);

        // Генерируем временную шкалу (6:00 - 22:00)
        let timelineHtml = '<div class="gantt-timeline">';
        for (let hour = 6; hour <= 22; hour++) {
            timelineHtml += `<div class="gantt-hour">${hour}:00</div>`;
        }
        timelineHtml += '</div>';

        // Генерируем строки для каждого ТС
        const vehiclesData = this.groupByVehicle(this.ganttData);
        let ganttHtml = timelineHtml;

        Object.entries(vehiclesData).forEach(([vehicleName, tasks]) => {
            ganttHtml += this.generateGanttRow(vehicleName, tasks);
        });

        return `<div class="gantt-container">${ganttHtml}</div>`;
    }

    // Подготовка данных для Ганта
    prepareGanttData(routes) {
        this.ganttData = [];
        
        routes.forEach(route => {
            if (!route.timeSchedule || route.timeSchedule.length === 0) return;

            route.timeSchedule.forEach((scheduleItem, index) => {
                const startTime = this.timeToMinutes(scheduleItem.arrivalTime);
                let endTime = this.timeToMinutes(scheduleItem.departureTime);
                
                // Если это не последняя точка, добавляем время движения к следующей
                if (index < route.timeSchedule.length - 1) {
                    const nextItem = route.timeSchedule[index + 1];
                    const travelStart = this.timeToMinutes(scheduleItem.departureTime);
                    const travelEnd = this.timeToMinutes(nextItem.arrivalTime);
                    
                    // Добавляем задачу движения
                    this.ganttData.push({
                        vehicle: route.vehicleName,
                        vehicleId: route.vehicle,
                        type: 'transit',
                        start: travelStart,
                        end: travelEnd,
                        duration: travelEnd - travelStart,
                        from: scheduleItem.point,
                        to: nextItem.point,
                        description: `Движение: ${scheduleItem.point} → ${nextItem.point}`
                    });
                }

                // Добавляем задачу операции (погрузка/выгрузка)
                this.ganttData.push({
                    vehicle: route.vehicleName,
                    vehicleId: route.vehicle,
                    type: scheduleItem.operation === 'Погрузка' ? 'loading' : 'unloading',
                    start: startTime,
                    end: endTime,
                    duration: endTime - startTime,
                    location: scheduleItem.point,
                    operation: scheduleItem.operation,
                    description: `${scheduleItem.operation} в ${scheduleItem.point}`
                });
            });
        });
    }

    // Группировка по ТС
    groupByVehicle(tasks) {
        const groups = {};
        tasks.forEach(task => {
            if (!groups[task.vehicle]) {
                groups[task.vehicle] = [];
            }
            groups[task.vehicle].push(task);
        });
        return groups;
    }

    // Генерация строки Ганта для одного ТС
    generateGanttRow(vehicleName, tasks) {
        // Сортируем задачи по времени начала
        tasks.sort((a, b) => a.start - b.start);
        
        let rowHtml = `
            <div class="gantt-vehicle">
                <div class="gantt-vehicle-label">${vehicleName}</div>
                <div class="gantt-vehicle-timeline">
        `;
        
        // Шкала от 6:00 (360 минут) до 22:00 (1320 минут)
        const dayStart = 360;
        const dayEnd = 1320;
        const dayDuration = dayEnd - dayStart;
        
        tasks.forEach(task => {
            // Приводим время к шкале дня
            const taskStart = Math.max(task.start, dayStart);
            const taskEnd = Math.min(task.end, dayEnd);
            
            if (taskStart >= taskEnd) return;
            
            // Рассчитываем позицию и ширину
            const position = ((taskStart - dayStart) / dayDuration) * 100;
            const width = ((taskEnd - taskStart) / dayDuration) * 100;
            
            if (width <= 0) return;
            
            const taskClass = `gantt-task gantt-task-${task.type}`;
            const title = `${task.description}\\n${this.minutesToTime(task.start)} - ${this.minutesToTime(task.end)}`;
            
            rowHtml += `
                <div class="${taskClass}" 
                     style="left: ${position}%; width: ${width}%;"
                     title="${title}"
                     onclick="window.scheduleUI.showTaskDetails('${task.vehicleId}', '${task.type}')">
                    ${task.type === 'loading' ? 'П' : task.type === 'unloading' ? 'В' : '→'}
                </div>
            `;
        });
        
        rowHtml += '</div></div>';
        return rowHtml;
    }

    // Генерация статистики использования ТС
    generateVehiclesStats() {
        const vehicles = this.planner.vehicles;
        if (!vehicles || vehicles.length === 0) {
            return '<div class="col-12 text-center text-muted">Нет данных об использовании ТС</div>';
        }

        return vehicles.map(vehicle => {
            const utilization = vehicle.currentLoad ? (vehicle.currentLoad / vehicle.tonnage) * 100 : 0;
            const usageClass = utilization < 50 ? 'usage-low' : 
                              utilization < 80 ? 'usage-medium' : 'usage-high';
            
            const scheduleCount = vehicle.schedule ? vehicle.schedule.length : 0;
            
            return `
                <div class="col-md-6 col-lg-4">
                    <div class="vehicle-stat-card">
                        <div class="vehicle-stat-header">
                            <div class="vehicle-stat-name">${vehicle.name}</div>
                            <span class="badge ${scheduleCount > 0 ? 'bg-primary' : 'bg-secondary'}">
                                ${scheduleCount} рейсов
                            </span>
                        </div>
                        
                        <div class="vehicle-stat-usage">
                            <div class="vehicle-stat-usage-bar ${usageClass}" 
                                 style="width: ${Math.min(utilization, 100)}%"></div>
                        </div>
                        
                        <div class="vehicle-stat-details">
                            <div>Загрузка: ${Math.round(vehicle.currentLoad || 0)} / ${vehicle.tonnage}кг</div>
                            <div>Использование: ${Math.round(utilization)}%</div>
                            <div>Маршруты: ${scheduleCount}</div>
                            ${vehicle.availableFrom ? 
                                `<div>Доступен с: ${this.minutesToTime(vehicle.availableFrom)}</div>` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Генерация общей статистики
    generatePlanningStats() {
        const stats = this.planner.getPlanningStats();
        
        return `
            <div class="row text-center">
                <div class="col-6 col-md-3 mb-3">
                    <div class="display-6">${stats.totalRoutes}</div>
                    <small class="text-muted">Маршрутов</small>
                </div>
                <div class="col-6 col-md-3 mb-3">
                    <div class="display-6">${stats.totalVehicles}</div>
                    <small class="text-muted">ТС задействовано</small>
                </div>
                <div class="col-6 col-md-3 mb-3">
                    <div class="display-6">${stats.totalAnimals}</div>
                    <small class="text-muted">Животных</small>
                </div>
                <div class="col-6 col-md-3 mb-3">
                    <div class="display-6">${stats.totalDistance}км</div>
                    <small class="text-muted">Общее расстояние</small>
                </div>
            </div>
            
            <div class="row mt-3">
                <div class="col-12">
                    <div class="progress mb-2" style="height: 20px;">
                        <div class="progress-bar" role="progressbar" 
                             style="width: ${stats.vehicleUtilization}%">
                            ${stats.vehicleUtilization}% загрузка ТС
                        </div>
                    </div>
                    <small class="text-muted">Использование грузоподъемности транспорта</small>
                </div>
            </div>
            
            ${stats.timeWindows.violations > 0 ? `
                <div class="alert alert-warning mt-3">
                    ⚠️ Нарушений временных окон: ${stats.timeWindows.violations} 
                    (${stats.timeWindows.percent}% от общего числа остановок)
                </div>
            ` : `
                <div class="alert alert-success mt-3">
                    ✅ Все остановки запланированы в рабочее время объектов
                </div>
            `}
        `;
    }

    // Обновление даты расписания
    updateScheduleDate(daysOffset = 0) {
        const newDate = new Date(this.currentDate);
        newDate.setDate(newDate.getDate() + daysOffset);
        this.currentDate = newDate;
        
        return newDate.toLocaleDateString('ru-RU', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    // Вспомогательные методы
    minutesToTime(minutes) {
        const hours = Math.floor(minutes / 60) % 24;
        const mins = minutes % 60;
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    }

    timeToMinutes(timeStr) {
        if (!timeStr) return 0;
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + (minutes || 0);
    }

    getTimeStatus(timeStr) {
        const minutes = this.timeToMinutes(timeStr);
        const hour = Math.floor(minutes / 60);
        
        if (hour < 8) {
            return { class: 'text-danger', label: 'До начала работы' };
        } else if (hour >= 8 && hour < 12) {
            return { class: 'text-success', label: 'Утренний рейс' };
        } else if (hour >= 12 && hour < 15) {
            return { class: 'text-primary', label: 'Дневной рейс' };
        } else if (hour >= 15 && hour < 17) {
            return { class: 'text-warning', label: 'Вечерний рейс' };
        } else {
            return { class: 'text-secondary', label: 'После работы' };
        }
    }

    // Экспорт данных для Excel
    exportForExcel() {
        const schedule = this.planner.schedule;
        
        return schedule.map((item, index) => ({
            'День нед.': this.getDayOfWeek(this.currentDate),
            'Дата': this.currentDate.toLocaleDateString('ru-RU'),
            'отлич.признак рейса': item.vehicle,
            'Ферма': item.fromPoint || '',
            'Линия отгрузки': `тс${index + 1}`,
            'Время отправки': item.departureTime,
            'Наименование': this.getAnimalType(item.moveType),
            'Кол-во голов к отгрузке': item.animals,
            'Средний вес': Math.round(item.avgWeight),
            'Поставщик': 'БМК',
            'КМ': item.distance || 0,
            'Время прибытия': item.arrivalTime,
            'Пункт доставки': item.toPoint,
            'Комментарии': item.comment
        }));
    }

    getDayOfWeek(date) {
        const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
        return days[date.getDay()];
    }

    getAnimalType(moveType) {
        const types = {
            'товарный_убой': 'БЫЧКИ.ОТК.',
            'межферменные': 'БЫЧКИ.ДОР',
            'сан_брак': 'БЫЧКИ.РЕМ.ДОР.',
            'тех_брак': 'КОРОВЫ.ОТК.',
            'продажа': 'ТЕЛКИ.ОТК.',
            'вывоз_на_поля': 'БЫЧКИ.ПОД.'
        };
        return types[moveType] || 'БЫЧКИ.ДОР';
    }
}

// UI компонент для работы с расписанием
class ScheduleUI {
    constructor(scheduleGenerator, routePlanner) {
        this.generator = scheduleGenerator;
        this.planner = routePlanner;
        this.isScheduleVisible = false;
    }

    // Показать/скрыть панель расписания
    toggleSchedule(show = true) {
        const scheduleCard = document.getElementById('scheduleCard');
        const planningResults = document.getElementById('planningResults');
        
        if (show) {
            scheduleCard.classList.remove('d-none');
            planningResults.classList.remove('d-none');
            this.isScheduleVisible = true;
            this.updateScheduleDisplay();
        } else {
            scheduleCard.classList.add('d-none');
            planningResults.classList.add('d-none');
            this.isScheduleVisible = false;
        }
    }

    // Обновление отображения расписания
    updateScheduleDisplay() {
        // Обновляем дату
        const dateElement = document.getElementById('scheduleDate');
        if (dateElement) {
            dateElement.textContent = this.generator.updateScheduleDate(0);
        }
        
        // Обновляем таблицу маршрутов
        const routesBody = document.getElementById('routesBody');
        if (routesBody) {
            routesBody.innerHTML = this.generator.generateRoutesTable();
        }
        
        // Обновляем детальное расписание
        const scheduleBody = document.getElementById('scheduleBody');
        if (scheduleBody) {
            scheduleBody.innerHTML = this.generator.generateDetailedSchedule();
        }
        
        // Обновляем диаграмму Ганта
        const ganttTab = document.getElementById('gantt');
        if (ganttTab) {
            const ganttContainer = ganttTab.querySelector('.gantt-container');
            if (ganttContainer) {
                ganttContainer.innerHTML = this.generator.generateGanttChart();
            }
        }
        
        // Обновляем статистику ТС
        const vehiclesTab = document.getElementById('vehiclesUsage');
        if (vehiclesTab) {
            vehiclesTab.innerHTML = this.generator.generateVehiclesStats();
        }
        
        // Обновляем общую статистику
        const planStats = document.getElementById('planStats');
        if (planStats) {
            planStats.innerHTML = this.generator.generatePlanningStats();
        }
    }

    // Показать детали маршрута
    showRouteDetails(routeId) {
        const route = this.planner.routes.find(r => r.id === routeId);
        if (!route) {
            alert('Маршрут не найден');
            return;
        }
        
        let detailsHtml = `
            <h5>Маршрут ${route.vehicleName}</h5>
            <p><strong>ID:</strong> ${route.id}</p>
            <p><strong>Статус:</strong> ${route.status}</p>
            <p><strong>Животных:</strong> ${route.totalAnimals} голов (${Math.round(route.totalWeight)}кг)</p>
            <p><strong>Расстояние:</strong> ${route.totalDistance} км</p>
            
            <h6 class="mt-3">Точки маршрута:</h6>
            <div class="list-group">
        `;
        
        route.sequence.forEach((point, index) => {
            detailsHtml += `
                <div class="list-group-item">
                    <div class="d-flex justify-content-between">
                        <div>
                            <strong>${index + 1}. ${point.name}</strong>
                            <br><small>${point.type === 'pickup' ? 'Погрузка' : 'Выгрузка'}</small>
                        </div>
                        <div class="text-end">
                            <small>${point.animals || 0} голов</small>
                            <br><small>${route.timeSchedule[index]?.arrivalTime || '--:--'}</small>
                        </div>
                    </div>
                </div>
            `;
        });
        
        detailsHtml += `
            </div>
            
            <div class="mt-3">
                <button class="btn btn-primary" onclick="window.scheduleUI.showOnMap('${routeId}')">
                    🗺️ Показать на карте
                </button>
                <button class="btn btn-outline-secondary" onclick="$('#routeModal').modal('hide')">
                    Закрыть
                </button>
            </div>
        `;
        
        // Создаем модальное окно, если его нет
        this.showModal('Детали маршрута', detailsHtml);
    }

    // Показать маршрут на карте
    showOnMap(routeId) {
        const route = this.planner.routes.find(r => r.id === routeId);
        if (!route || !route.sequence || route.sequence.length < 2) {
            alert('Недостаточно данных для отображения маршрута');
            return;
        }
        
        // Очищаем предыдущие маршруты
        if (window.currentRouteLayer) {
            window.currentRouteLayer.remove();
        }
        
        // Создаем полилинию
        const points = route.sequence.map(point => [point.lat, point.lon]);
        window.currentRouteLayer = L.polyline(points, {
            color: '#007bff',
            weight: 4,
            opacity: 0.7,
            dashArray: '5, 10'
        }).addTo(window.map);
        
        // Добавляем маркеры
        route.sequence.forEach((point, index) => {
            const icon = L.divIcon({
                html: `
                    <div class="marker" style="background-color: ${point.type === 'pickup' ? '#28a745' : '#dc3545'};">
                        ${index + 1}
                    </div>
                `,
                className: 'custom-marker',
                iconSize: [30, 30],
                iconAnchor: [15, 15]
            });
            
            L.marker([point.lat, point.lon], { icon })
                .addTo(window.map)
                .bindPopup(`
                    <strong>${point.name}</strong><br>
                    <small>${point.type === 'pickup' ? 'Погрузка' : 'Выгрузка'}</small><br>
                    ${point.animals ? `${point.animals} голов` : ''}
                `);
        });
        
        // Приближаем карту к маршруту
        const bounds = window.currentRouteLayer.getBounds();
        window.map.fitBounds(bounds.pad(0.1));
        
        // Закрываем модальное окно
        $('#routeModal').modal('hide');
    }

    // Показать все маршруты на карте
    showAllRoutesOnMap() {
        if (!this.planner.routes || this.planner.routes.length === 0) {
            alert('Нет маршрутов для отображения');
            return;
        }
        
        // Очищаем предыдущие маршруты
        if (window.allRoutesLayer) {
            window.allRoutesLayer.clearLayers();
        } else {
            window.allRoutesLayer = L.layerGroup().addTo(window.map);
        }
        
        // Цвета для разных маршрутов
        const colors = ['#007bff', '#28a745', '#dc3545', '#ffc107', '#6f42c1', '#fd7e14'];
        
        this.planner.routes.forEach((route, index) => {
            if (!route.sequence || route.sequence.length < 2) return;
            
            const color = colors[index % colors.length];
            const points = route.sequence.map(point => [point.lat, point.lon]);
            
            const polyline = L.polyline(points, {
                color: color,
                weight: 3,
                opacity: 0.6
            }).addTo(window.allRoutesLayer);
            
            // Добавляем попап
            polyline.bindPopup(`
                <strong>${route.vehicleName}</strong><br>
                <small>Маршрут #${index + 1}</small><br>
                ${route.totalAnimals} голов, ${route.totalDistance} км
            `);
        });
        
        // Приближаем ко всем маршрутам
        if (window.allRoutesLayer.getLayers().length > 0) {
            const bounds = window.allRoutesLayer.getBounds();
            window.map.fitBounds(bounds.pad(0.1));
        }
    }

    // Показать детали задачи
    showTaskDetails(vehicleId, taskType) {
        alert(`Детали задачи:\nТС: ${vehicleId}\nТип: ${taskType}`);
    }

    // Редактирование маршрута
    editRoute(routeId) {
        alert(`Редактирование маршрута ${routeId}\n(функционал в разработке)`);
    }

    // Показать модальное окно
    showModal(title, content) {
        // Создаем или обновляем модальное окно
        let modal = document.getElementById('routeModal');
        
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'routeModal';
            modal.className = 'modal fade';
            modal.innerHTML = `
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">${title}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            ${content}
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        } else {
            modal.querySelector('.modal-title').textContent = title;
            modal.querySelector('.modal-body').innerHTML = content;
        }
        
        // Показываем модальное окно
        $(modal).modal('show');
    }

    // Навигация по дням
    setupDayNavigation() {
        const prevBtn = document.getElementById('prevDay');
        const todayBtn = document.getElementById('today');
        const nextBtn = document.getElementById('nextDay');
        const dateElement = document.getElementById('scheduleDate');
        
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                dateElement.textContent = this.generator.updateScheduleDate(-1);
                this.updateScheduleDisplay();
            });
        }
        
        if (todayBtn) {
            todayBtn.addEventListener('click', () => {
                this.generator.currentDate = new Date();
                dateElement.textContent = this.generator.updateScheduleDate(0);
                this.updateScheduleDisplay();
            });
        }
        
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                dateElement.textContent = this.generator.updateScheduleDate(1);
                this.updateScheduleDisplay();
            });
        }
    }

    // Настройка обработчиков событий
    setupEventListeners() {
        const showOnMapBtn = document.getElementById('showOnMap');
        const showScheduleBtn = document.getElementById('showSchedule');
        const exportBtn = document.getElementById('exportToExcel');
        
        if (showOnMapBtn) {
            showOnMapBtn.addEventListener('click', () => {
                this.showAllRoutesOnMap();
            });
        }
        
        if (showScheduleBtn) {
            showScheduleBtn.addEventListener('click', () => {
                this.toggleSchedule(true);
            });
        }
        
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                window.excelExporter.exportSchedule();
            });
        }
        
        // Навигация по дням
        this.setupDayNavigation();
        
        // Переключение вкладок
        const scheduleTabs = document.getElementById('scheduleTabs');
        if (scheduleTabs) {
            scheduleTabs.addEventListener('click', (e) => {
                if (e.target.tagName === 'BUTTON') {
                    // Обновляем отображение при переключении вкладок
                    setTimeout(() => this.updateScheduleDisplay(), 50);
                }
            });
        }
    }
}

// Экспортируем
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ScheduleGenerator, ScheduleUI };
} else {
    window.ScheduleGenerator = ScheduleGenerator;
    window.ScheduleUI = ScheduleUI;
}