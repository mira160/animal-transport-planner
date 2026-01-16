// Модуль валидации заявок и маршрутов
class TransportValidator {
    constructor() {
        // Матрица биобезопасности из ТЗ
        this.bioSafetyMatrix = {
            animal: {
                1: {1: 'C', 2: 'C', 3: 'C', 4: 'C', 5: 'D', 's': 'C'},
                2: {1: 'C*', 2: 'C', 3: 'C', 4: 'C', 5: 'D', 's': 'C'},
                3: {1: 'C*', 2: 'C*', 3: 'C', 4: 'C', 5: 'D', 's': 'C'},
                4: {1: 'D', 2: 'D', 3: 'D', 4: 'C', 5: 'D', 's': 'C'},
                5: {1: 'D', 2: 'D', 3: 'D', 4: 'D', 5: 'D', 's': 'C'},
                's': {1: 'C*', 2: 'C*', 3: 'C*', 4: 'C', 5: 'C', 's': 'C'}
            }
        };

        // Особые правила
        this.specialRules = {
            // Бойня - можно с любых ферм
            slaughterhouse: {
                allowedFrom: [1, 2, 3, 4, 5, 's'],
                rule: 'Животные могут ехать на бойню (БПСЖ) с любых ферм'
            },
            // Фидлоты работают как чистые фермы
            fidlot: {
                groupAs: 1,
                rule: 'Фидлоты работают как чистые фермы (1 группа) при перевозках'
            }
        };

        // Запрещенные комбинации для товарного убоя
        this.forbiddenCombinations = {
            товарный_убой: ['сан_брак', 'тех_брак']
        };
    }

    // Проверка совместимости типов перевозок
    validateMoveTypeCompatibility(moveType, additionalTypes = []) {
        const forbidden = this.forbiddenCombinations[moveType];
        
        if (forbidden) {
            for (const additionalType of additionalTypes) {
                if (forbidden.includes(additionalType)) {
                    return {
                        valid: false,
                        reason: `Тип перевозки "${moveType}" несовместим с "${additionalType}"`
                    };
                }
            }
        }
        
        return { valid: true };
    }

    // Проверка биобезопасности маршрута
    validateBioSafety(fromGroup, toGroup, moveType = 'animal', fromPoint = null, toPoint = null) {
        // Особые правила для статических точек
        if (toPoint && toPoint.isStatic) {
            // Бойня - можно с любых ферм
            if (toPoint.name === "БПСЖ") {
                return {
                    valid: true,
                    rule: this.specialRules.slaughterhouse.rule,
                    code: 'C',
                    requiresApproval: false
                };
            }
            
            // Фидлоты работают как группа 1
            if (toPoint.type && toPoint.type.includes("Фидлот")) {
                const effectiveToGroup = 1; // Фидлот как чистая ферма
                const rule = this.getBioSafetyRule(fromGroup, effectiveToGroup, moveType);
                
                return {
                    valid: rule.code !== 'D',
                    rule: `${this.specialRules.fidlot.rule}. ${rule.description}`,
                    code: rule.code,
                    requiresApproval: rule.requiresApproval,
                    originalRule: rule
                };
            }
        }

        // Стандартная проверка по матрице
        const rule = this.getBioSafetyRule(fromGroup, toGroup, moveType);
        
        return {
            valid: rule.code !== 'D',
            rule: rule.description,
            code: rule.code,
            requiresApproval: rule.requiresApproval
        };
    }

    // Получение правила из матрицы
    getBioSafetyRule(fromGroup, toGroup, moveType = 'animal') {
        const matrix = this.bioSafetyMatrix[moveType] || this.bioSafetyMatrix.animal;
        const fromRules = matrix[fromGroup];
        
        if (!fromRules) {
            return {
                code: 'D',
                description: 'Правило не найдено',
                requiresApproval: false
            };
        }

        const code = fromRules[toGroup] || 'D';
        
        const rules = {
            'C': {
                description: 'Перемещение разрешено',
                requiresApproval: false
            },
            'C*': {
                description: 'Перемещение разрешено с согласования ОЖ',
                requiresApproval: true
            },
            'D': {
                description: 'Перемещение запрещено',
                requiresApproval: false
            },
            'A': {
                description: 'Перемещение разрешено (мойка при выезде/въезде)',
                requiresApproval: false
            },
            'B': {
                description: 'Перемещение запрещено',
                requiresApproval: false
            }
        };

        return {
            code,
            ...rules[code] || { description: 'Неизвестное правило', requiresApproval: false }
        };
    }

    // Проверка времени работы объектов
    validateWorkingHours(point, arrivalTime, isLoading = true) {
        if (point.isStatic) {
            // Статические точки работают круглосуточно
            return { valid: true, message: 'Круглосуточная работа' };
        }

        // Фермы работают с 8:00 до 17:00
        const workStart = 8; // 8:00
        const workEnd = 17;  // 17:00
        
        // Погрузка начинается в 8:00
        if (isLoading && arrivalTime < workStart) {
            return {
                valid: false,
                message: `Погрузка возможна только с ${workStart}:00`
            };
        }

        if (arrivalTime >= workStart && arrivalTime <= workEnd) {
            return { valid: true, message: 'В рабочее время' };
        } else {
            return {
                valid: false,
                message: `Объект работает с ${workStart}:00 до ${workEnd}:00`
            };
        }
    }

    // Проверка времени погрузки
    validateLoadingTime(currentSchedule, newLoadingTime) {
        // Время на погрузку 40 минут
        const loadingDuration = 40; // минут
        
        // Проверяем конфликты в расписании
        for (const scheduled of currentSchedule) {
            const scheduledStart = scheduled.startTime;
            const scheduledEnd = scheduled.startTime + loadingDuration;
            
            const newStart = newLoadingTime;
            const newEnd = newLoadingTime + loadingDuration;
            
            // Проверяем пересечение интервалов
            if ((newStart >= scheduledStart && newStart < scheduledEnd) ||
                (newEnd > scheduledStart && newEnd <= scheduledEnd) ||
                (newStart <= scheduledStart && newEnd >= scheduledEnd)) {
                return {
                    valid: false,
                    message: `Конфликт с погрузкой ТС ${scheduled.vehicle} (${scheduledStart}-${scheduledEnd} мин)`,
                    conflictWith: scheduled
                };
            }
        }
        
        return { valid: true, message: 'Время доступно' };
    }

    // Комплексная проверка заявки
    validateTransportRequest(request, allObjects, schedule = []) {
        const errors = [];
        const warnings = [];
        
        // 1. Проверка наличия точек
        const fromPoint = allObjects.find(obj => obj.name === request.fromPoint);
        const toPoint = allObjects.find(obj => obj.name === request.toPoint);
        
        if (!fromPoint) {
            errors.push(`Точка отправления не найдена: ${request.fromPoint}`);
        }
        
        if (!toPoint) {
            errors.push(`Точка назначения не найдена: ${request.toPoint}`);
        }
        
        if (!fromPoint || !toPoint) {
            return { valid: false, errors, warnings };
        }
        
        // 2. Проверка биобезопасности
        const bioSafetyCheck = this.validateBioSafety(
            fromPoint.group, 
            toPoint.group, 
            'animal',
            fromPoint,
            toPoint
        );
        
        if (!bioSafetyCheck.valid) {
            errors.push(`Нарушение биобезопасности: ${bioSafetyCheck.rule}`);
        } else if (bioSafetyCheck.requiresApproval) {
            warnings.push(`Требуется согласование ОЖ: ${bioSafetyCheck.rule}`);
        }
        
        // 3. Проверка совместимости типов перевозок
        const moveTypeCheck = this.validateMoveTypeCompatibility(
            request.moveType,
            [] // дополнительные типы можно добавить
        );
        
        if (!moveTypeCheck.valid) {
            errors.push(moveTypeCheck.reason);
        }
        
        // 4. Проверка времени работы (упрощенная)
        const timeCheck = this.validateWorkingHours(fromPoint, 8, true); // Предполагаем прибытие в 8:00
        
        if (!timeCheck.valid) {
            warnings.push(`Время работы: ${timeCheck.message}`);
        }
        
        // 5. Проверка расписания погрузки (если есть расписание)
        if (schedule.length > 0) {
            const loadingCheck = this.validateLoadingTime(schedule, 0); // Предполагаем начало в 0 минут
            if (!loadingCheck.valid) {
                warnings.push(`Расписание: ${loadingCheck.message}`);
            }
        }
        
        return {
            valid: errors.length === 0,
            errors,
            warnings,
            bioSafety: bioSafetyCheck
        };
    }

    // Генерация рекомендаций
    generateRecommendations(request, validationResult) {
        const recommendations = [];
        
        if (validationResult.warnings.length > 0) {
            recommendations.push({
                type: 'warning',
                message: 'Обратите внимание на предупреждения',
                details: validationResult.warnings
            });
        }
        
        if (validationResult.bioSafety && validationResult.bioSafety.requiresApproval) {
            recommendations.push({
                type: 'approval',
                message: 'Требуется согласование с отделом животноводства',
                action: 'Связаться с ОЖ для получения разрешения'
            });
        }
        
        // Рекомендации по времени
        recommendations.push({
            type: 'info',
            message: 'Рекомендуемое время погрузки: 8:00-16:00',
            details: ['Погрузка занимает 40 минут', 'Одновременно грузится только один ТС']
        });
        
        return recommendations;
    }
}

// Экспортируем
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TransportValidator;
} else {
    window.TransportValidator = TransportValidator;
}