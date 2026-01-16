// Модуль планирования маршрутов
class RoutePlanner {
    constructor(transportCalculator, validator) {
        this.calculator = transportCalculator;
        this.validator = validator;
        this.routes = [];
        this.schedule = [];
        this.vehicles = [];
        this.currentDate = new Date();
        
        // Константы из ТЗ
        this.LOADING_TIME_MINUTES = 40;
        this.FARM_WORK_START = 8; // 8:00
        this.FARM_WORK_END = 17;  // 17:00
        this.AVG_SPEED_KMH = 60;  // Средняя скорость
    }

    // Инициализация с доступными ТС
    initialize(availableVehicles = []) {
        this.vehicles = availableVehicles.map(vehicle => ({
            ...vehicle,
            currentLoad: 0,
            currentLocation: null,
            schedule: [],
            availableFrom: this.FARM_WORK_START * 60 // Доступен с 8:00 в минутах
        }));
        
        this.routes = [];
        this.schedule = [];
    }

    // Основной метод планирования
    planRoutes(requests, allObjects, options = {}) {
        console.log('Начинаем планирование маршрутов...');
        
        const {
            mode = 'auto',
            priority = 'time',
            enableTimeWindows = true,
            enableLoadingTime = true,
            enableBioSafety = true,
            allowMultiPickup = true,
            maxRoutesPerVehicle = 3
        } = options;

        // Сортируем заявки по приоритету
        const sortedRequests = this.sortRequestsByPriority(requests, priority);
        
        // Группируем заявки для сборных рейсов
        const requestGroups = allowMultiPickup 
            ? this.groupRequestsForConsolidation(sortedRequests, allObjects)
            : sortedRequests.map(req => [req]);

        // Планируем маршруты для каждой группы
        const results = [];
        
        for (const group of requestGroups) {
            if (group.length === 0) continue;
            
            const route = this.planRouteForGroup(group, allObjects, options);
            if (route) {
                results.push(route);
            }
        }

        // Оптимизируем распределение по ТС
        this.routes = this.optimizeVehicleAssignment(results);
        
        // Генерируем детальное расписание
        this.generateDetailedSchedule(allObjects, options);
        
        console.log(`Планирование завершено. Создано ${this.routes.length} маршрутов`);
        return this.routes;
    }

    // Сортировка заявок по приоритету
    sortRequestsByPriority(requests, priority) {
        return [...requests].sort((a, b) => {
            switch (priority) {
                case 'time':
                    // Приоритет по срочности (ближайшая дата создания)
                    return new Date(a.createdAt) - new Date(b.createdAt);
                    
                case 'distance':
                    // Приоритет по расстоянию (пока не реализовано, нужны координаты)
                    return 0;
                    
                case 'vehicles':
                    // Приоритет по эффективности использования ТС
                    const aEfficiency = (a.animalCount * a.avgWeight) / this.getVehicleCapacity(a);
                    const bEfficiency = (b.animalCount * b.avgWeight) / this.getVehicleCapacity(b);
                    return bEfficiency - aEfficiency;
                    
                default:
                    return 0;
            }
        });
    }

    // Группировка заявок для сборных рейсов
    groupRequestsForConsolidation(requests, allObjects) {
        const groups = [];
        const usedRequests = new Set();
        
        for (let i = 0; i < requests.length; i++) {
            if (usedRequests.has(i)) continue;
            
            const group = [requests[i]];
            usedRequests.add(i);
            
            // Ищем совместимые заявки для сборного рейса
            for (let j = i + 1; j < requests.length; j++) {
                if (usedRequests.has(j)) continue;
                
                const candidate = requests[j];
                
                // Проверяем совместимость
                if (this.areRequestsCompatible(group[0], candidate, allObjects)) {
                    group.push(candidate);
                    usedRequests.add(j);
                    
                    // Ограничиваем размер группы (максимум 3 точки сбора)
                    if (group.length >= 3) break;
                }
            }
            
            groups.push(group);
        }
        
        return groups;
    }

    // Проверка совместимости заявок для сборного рейса
    areRequestsCompatible(request1, request2, allObjects) {
        // Нельзя смешивать товарный убой с сан/тех браком
        if (request1.moveType === 'товарный_убой' && 
            (request2.moveType === 'сан_брак' || request2.moveType === 'тех_брак')) {
            return false;
        }
        
        if (request2.moveType === 'товарный_убой' && 
            (request1.moveType === 'сан_брак' || request1.moveType === 'тех_брак')) {
            return false;
        }
        
        // Проверяем совместимость по биобезопасности
        const fromPoint1 = allObjects.find(obj => obj.name === request1.fromPoint);
        const toPoint1 = allObjects.find(obj => obj.name === request1.toPoint);
        const fromPoint2 = allObjects.find(obj => obj.name === request2.fromPoint);
        const toPoint2 = allObjects.find(obj => obj.name === request2.toPoint);
        
        if (!fromPoint1 || !toPoint1 || !fromPoint2 || !toPoint2) {
            return false;
        }
        
        // Проверяем возможность проезда через точки
        // (упрощенная проверка)
        return true;
    }

    // Планирование маршрута для группы заявок
    planRouteForGroup(requestGroup, allObjects, options) {
        if (requestGroup.length === 0) return null;
        
        // Находим оптимальную последовательность точек
        const points = this.extractRoutePoints(requestGroup, allObjects);
        const optimalSequence = this.findOptimalSequence(points);
        
        if (!optimalSequence || optimalSequence.length < 2) return null;
        
        // Подбираем ТС
        const vehicle = this.selectVehicleForGroup(requestGroup);
        if (!vehicle) return null;
        
        // Рассчитываем время
        const timeSchedule = this.calculateTimeSchedule(optimalSequence, vehicle, options);
        
        // Создаем маршрут
        const route = {
            id: `route_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            vehicle: vehicle.id,
            vehicleName: vehicle.name,
            requests: requestGroup.map(req => req.id),
            sequence: optimalSequence,
            timeSchedule,
            totalDistance: this.calculateRouteDistance(optimalSequence),
            totalAnimals: requestGroup.reduce((sum, req) => sum + req.animalCount, 0),
            totalWeight: requestGroup.reduce((sum, req) => sum + (req.animalCount * req.avgWeight), 0),
            status: 'planned',
            createdAt: new Date().toISOString()
        };
        
        // Обновляем состояние ТС
        this.updateVehicleAfterRoute(vehicle, route, timeSchedule);
        
        return route;
    }

    // Извлечение точек маршрута из заявок
    extractRoutePoints(requestGroup, allObjects) {
        const points = new Map(); // Используем Map для уникальности
        
        requestGroup.forEach(request => {
            const fromPoint = allObjects.find(obj => obj.name === request.fromPoint);
            const toPoint = allObjects.find(obj => obj.name === request.toPoint);
            
            if (fromPoint) {
                points.set(fromPoint.name, {
                    ...fromPoint,
                    type: 'pickup',
                    requestId: request.id,
                    animals: request.animalCount,
                    weight: request.avgWeight
                });
            }
            
            if (toPoint) {
                points.set(toPoint.name, {
                    ...toPoint,
                    type: 'delivery',
                    requestId: request.id,
                    animals: request.animalCount,
                    weight: request.avgWeight
                });
            }
        });
        
        return Array.from(points.values());
    }

    // Поиск оптимальной последовательности точек (упрощенный алгоритм TSP)
    findOptimalSequence(points) {
        if (points.length <= 2) return points;
        
        // Простой алгоритм ближайшего соседа
        const unvisited = [...points];
        const sequence = [];
        
        // Начинаем с первой точки погрузки
        let current = unvisited.find(p => p.type === 'pickup') || unvisited[0];
        sequence.push(current);
        this.removeFromArray(unvisited, current);
        
        while (unvisited.length > 0) {
            // Ищем ближайшую точку того же типа или следующую по логике
            const next = this.findNextPoint(current, unvisited);
            if (next) {
                sequence.push(next);
                this.removeFromArray(unvisited, next);
                current = next;
            } else {
                break;
            }
        }
        
        return sequence;
    }

    // Поиск следующей точки
    findNextPoint(currentPoint, availablePoints) {
        // Приоритет: доставка после погрузки, погрузка перед доставкой
        if (currentPoint.type === 'pickup') {
            // Ищем соответствующую точку доставки
            const delivery = availablePoints.find(p => 
                p.type === 'delivery' && p.requestId === currentPoint.requestId
            );
            if (delivery) return delivery;
        }
        
        // Ищем ближайшую точку по расстоянию
        let closest = null;
        let minDistance = Infinity;
        
        for (const point of availablePoints) {
            const distance = this.calculateDistance(
                currentPoint.lat, currentPoint.lon,
                point.lat, point.lon
            );
            
            if (distance < minDistance) {
                minDistance = distance;
                closest = point;
            }
        }
        
        return closest;
    }

    // Подбор ТС для группы заявок
    selectVehicleForGroup(requestGroup) {
        if (!this.vehicles || this.vehicles.length === 0) {
            console.warn('Нет доступных ТС');
            return null;
        }
        
        const totalAnimals = requestGroup.reduce((sum, req) => sum + req.animalCount, 0);
        const avgWeight = requestGroup.reduce((sum, req) => sum + req.avgWeight, 0) / requestGroup.length;
        const totalWeight = requestGroup.reduce((sum, req) => sum + (req.animalCount * req.avgWeight), 0);
        
        // Ищем подходящий ТС
        const suitableVehicles = this.vehicles.filter(vehicle => {
            // Проверяем доступность
            if (vehicle.schedule && vehicle.schedule.length >= 3) return false; // Максимум 3 рейса
            
            // Проверяем вместимость
            const capacity = this.calculator.calculateVehicleCapacity(vehicle.id, avgWeight);
            if (capacity < totalAnimals) return false;
            
            // Проверяем грузоподъемность
            if (vehicle.tonnage < totalWeight) return false;
            
            return true;
        });
        
        if (suitableVehicles.length === 0) {
            console.warn('Нет подходящих ТС для группы заявок');
            return null;
        }
        
        // Выбираем наименее загруженный ТС
        return suitableVehicles.reduce((best, current) => {
            const bestLoad = best.currentLoad / best.tonnage;
            const currentLoad = current.currentLoad / current.tonnage;
            return currentLoad < bestLoad ? current : best;
        });
    }

    // Расчет расписания времени
    calculateTimeSchedule(sequence, vehicle, options) {
        const schedule = [];
        let currentTime = Math.max(
            vehicle.availableFrom,
            this.FARM_WORK_START * 60
        );
        
        for (let i = 0; i < sequence.length; i++) {
            const point = sequence[i];
            const isFarm = !point.isStatic;
            
            // Время прибытия
            const arrivalTime = currentTime;
            
            // Проверяем время работы ферм
            if (isFarm && options.enableTimeWindows) {
                const arrivalHour = Math.floor(arrivalTime / 60);
                if (arrivalHour < this.FARM_WORK_START) {
                    // Ждем начала работы
                    currentTime = this.FARM_WORK_START * 60;
                } else if (arrivalHour >= this.FARM_WORK_END) {
                    // Переносим на следующий день
                    currentTime = (this.FARM_WORK_START + 24) * 60;
                }
            }
            
            // Время операции
            let operationTime = 0;
            if (point.type === 'pickup') {
                operationTime = options.enableLoadingTime ? this.LOADING_TIME_MINUTES : 20;
            } else {
                operationTime = 15; // Выгрузка
            }
            
            // Время отправления
            const departureTime = currentTime + operationTime;
            
            // Сохраняем в расписание
            schedule.push({
                point: point.name,
                type: point.type,
                arrivalTime: this.minutesToTime(currentTime),
                departureTime: this.minutesToTime(departureTime),
                operation: point.type === 'pickup' ? 'Погрузка' : 'Выгрузка',
                duration: operationTime
            });
            
            // Время до следующей точки
            if (i < sequence.length - 1) {
                const nextPoint = sequence[i + 1];
                const travelTime = this.calculateTravelTime(point, nextPoint);
                currentTime = departureTime + travelTime;
            } else {
                currentTime = departureTime;
            }
        }
        
        // Обновляем время доступности ТС
        vehicle.availableFrom = currentTime + 30; // +30 минут на возврат/подготовку
        
        return schedule;
    }

    // Расчет времени движения между точками
    calculateTravelTime(point1, point2) {
        const distance = this.calculateDistance(
            point1.lat, point1.lon,
            point2.lat, point2.lon
        );
        
        // Время в минутах = (расстояние / скорость) * 60
        const hours = distance / this.AVG_SPEED_KMH;
        return Math.ceil(hours * 60);
    }

    // Расчет расстояния между точками (упрощенный)
    calculateDistance(lat1, lon1, lat2, lon2) {
        // Формула гаверсинусов
        const R = 6371; // Радиус Земли в км
        const dLat = this.toRad(lat2 - lat1);
        const dLon = this.toRad(lon2 - lon1);
        
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    }

    toRad(degrees) {
        return degrees * (Math.PI / 180);
    }

    // Обновление состояния ТС после маршрута
    updateVehicleAfterRoute(vehicle, route, schedule) {
        if (!vehicle.schedule) vehicle.schedule = [];
        
        vehicle.schedule.push({
            routeId: route.id,
            startTime: schedule[0]?.arrivalTime || '08:00',
            endTime: schedule[schedule.length - 1]?.departureTime || '17:00',
            sequence: route.sequence.map(p => p.name)
        });
        
        vehicle.currentLoad = (vehicle.currentLoad || 0) + route.totalWeight;
    }

    // Оптимизация распределения по ТС
    optimizeVehicleAssignment(routes) {
        // Простая оптимизация: перераспределяем маршруты для балансировки нагрузки
        const vehicleLoads = new Map();
        
        routes.forEach(route => {
            const currentLoad = vehicleLoads.get(route.vehicle) || 0;
            vehicleLoads.set(route.vehicle, currentLoad + route.totalWeight);
        });
        
        // Сортируем ТС по загрузке
        const sortedVehicles = [...vehicleLoads.entries()]
            .sort((a, b) => a[1] - b[1])
            .map(([vehicleId]) => vehicleId);
        
        // Перераспределяем маршруты (упрощенный алгоритм)
        const optimizedRoutes = [...routes];
        
        for (let i = 0; i < optimizedRoutes.length; i++) {
            const route = optimizedRoutes[i];
            const currentVehicle = this.vehicles.find(v => v.id === route.vehicle);
            
            if (currentVehicle) {
                // Ищем менее загруженный ТС
                const lessLoadedVehicle = this.vehicles.find(v => 
                    v.id === sortedVehicles[0] && v.id !== route.vehicle
                );
                
                if (lessLoadedVehicle && this.isVehicleSuitable(lessLoadedVehicle, route)) {
                    // Переносим маршрут на менее загруженный ТС
                    route.vehicle = lessLoadedVehicle.id;
                    route.vehicleName = lessLoadedVehicle.name;
                    
                    // Обновляем нагрузки
                    const oldLoad = vehicleLoads.get(currentVehicle.id) || 0;
                    const newLoad = vehicleLoads.get(lessLoadedVehicle.id) || 0;
                    
                    vehicleLoads.set(currentVehicle.id, oldLoad - route.totalWeight);
                    vehicleLoads.set(lessLoadedVehicle.id, newLoad + route.totalWeight);
                    
                    // Обновляем сортировку
                    sortedVehicles.sort((a, b) => 
                        (vehicleLoads.get(a) || 0) - (vehicleLoads.get(b) || 0)
                    );
                }
            }
        }
        
        return optimizedRoutes;
    }

    // Проверка пригодности ТС для маршрута
    isVehicleSuitable(vehicle, route) {
        // Проверяем вместимость и грузоподъемность
        const capacity = this.calculator.calculateVehicleCapacity(
            vehicle.id, 
            route.totalWeight / route.totalAnimals
        );
        
        return capacity >= route.totalAnimals && vehicle.tonnage >= route.totalWeight;
    }

    // Генерация детального расписания
    generateDetailedSchedule(allObjects, options) {
        this.schedule = [];
        
        this.routes.forEach(route => {
            route.timeSchedule.forEach((scheduleItem, index) => {
                const point = allObjects.find(obj => obj.name === scheduleItem.point);
                if (!point) return;
                
                this.schedule.push({
                    routeId: route.id,
                    vehicle: route.vehicleName,
                    departureTime: index === 0 ? scheduleItem.arrivalTime : route.timeSchedule[index-1]?.departureTime,
                    fromPoint: index === 0 ? '' : route.timeSchedule[index-1]?.point,
                    arrivalTime: scheduleItem.arrivalTime,
                    toPoint: scheduleItem.point,
                    operation: scheduleItem.operation,
                    animals: route.totalAnimals,
                    avgWeight: route.totalWeight / route.totalAnimals,
                    moveType: route.requests.length > 0 ? this.getMoveTypeForRequests(route.requests) : 'межферменные',
                    distance: this.calculateRouteDistanceUpToPoint(route.sequence, index),
                    comment: this.generateComment(route, point, index)
                });
            });
        });
        
        // Сортируем расписание по времени
        this.schedule.sort((a, b) => this.timeToMinutes(a.departureTime) - this.timeToMinutes(b.departureTime));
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

    removeFromArray(array, item) {
        const index = array.indexOf(item);
        if (index > -1) {
            array.splice(index, 1);
        }
    }

    calculateRouteDistance(sequence) {
        let totalDistance = 0;
        for (let i = 0; i < sequence.length - 1; i++) {
            totalDistance += this.calculateDistance(
                sequence[i].lat, sequence[i].lon,
                sequence[i+1].lat, sequence[i+1].lon
            );
        }
        return Math.round(totalDistance);
    }

    calculateRouteDistanceUpToPoint(sequence, pointIndex) {
        let distance = 0;
        for (let i = 0; i < Math.min(pointIndex, sequence.length - 1); i++) {
            distance += this.calculateDistance(
                sequence[i].lat, sequence[i].lon,
                sequence[i+1].lat, sequence[i+1].lon
            );
        }
        return Math.round(distance);
    }

    getMoveTypeForRequests(requestIds) {
        // Определяем основной тип перевозки по заявкам
        // В реальном приложении нужно получать данные из requestManager
        return 'товарный_убой'; // Заглушка
    }

    generateComment(route, point, index) {
        if (point.isStatic && point.name === "БПСЖ") {
            return "ТОВАР.УБОЙ.";
        } else if (point.isStatic && point.type && point.type.includes("Фидлот")) {
            return "Межферменные";
        } else if (index === 0) {
            return "Начало маршрута";
        } else if (index === route.timeSchedule.length - 1) {
            return "Конец маршрута";
        } else {
            return "Транзит";
        }
    }

    getVehicleCapacity(request) {
        // Заглушка - в реальном приложении нужно считать
        return 50;
    }

    // Получение статистики планирования
    getPlanningStats() {
        const totalRoutes = this.routes.length;
        const totalVehicles = new Set(this.routes.map(r => r.vehicle)).size;
        const totalAnimals = this.routes.reduce((sum, r) => sum + r.totalAnimals, 0);
        const totalDistance = this.routes.reduce((sum, r) => sum + r.totalDistance, 0);
        const totalTime = this.calculateTotalTime();
        
        return {
            totalRoutes,
            totalVehicles,
            totalAnimals,
            totalDistance,
            totalTime,
            vehicleUtilization: this.calculateVehicleUtilization(),
            timeWindows: this.checkTimeWindows()
        };
    }

    calculateTotalTime() {
        // Расчет общего времени всех маршрутов
        let totalMinutes = 0;
        
        this.routes.forEach(route => {
            if (route.timeSchedule && route.timeSchedule.length > 0) {
                const start = this.timeToMinutes(route.timeSchedule[0].arrivalTime);
                const end = this.timeToMinutes(route.timeSchedule[route.timeSchedule.length - 1].departureTime);
                totalMinutes += end - start;
            }
        });
        
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return `${hours}ч ${minutes}м`;
    }

    calculateVehicleUtilization() {
        if (this.vehicles.length === 0) return 0;
        
        const totalCapacity = this.vehicles.reduce((sum, v) => sum + v.tonnage, 0);
        const usedCapacity = this.vehicles.reduce((sum, v) => sum + (v.currentLoad || 0), 0);
        
        return Math.round((usedCapacity / totalCapacity) * 100);
    }

    checkTimeWindows() {
        // Проверка соблюдения временных окон
        let violations = 0;
        
        this.schedule.forEach(item => {
            const time = this.timeToMinutes(item.arrivalTime);
            const hour = Math.floor(time / 60) % 24;
            
            // Проверяем только для ферм (не статических точек)
            if (!item.toPoint.includes('БПСЖ') && 
                !item.toPoint.includes('Фидлот') && 
                !item.toPoint.includes('Мойка')) {
                if (hour < this.FARM_WORK_START || hour >= this.FARM_WORK_END) {
                    violations++;
                }
            }
        });
        
        return {
            violations,
            percent: this.schedule.length > 0 
                ? Math.round((violations / this.schedule.length) * 100) 
                : 0
        };
    }

    // Экспорт данных для отображения
    exportForDisplay() {
        return {
            routes: this.routes,
            schedule: this.schedule,
            vehicles: this.vehicles,
            stats: this.getPlanningStats()
        };
    }
}

// Экспортируем
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RoutePlanner;
} else {
    window.RoutePlanner = RoutePlanner;
}