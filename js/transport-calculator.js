// Модуль расчета транспорта на основе веса животных
class TransportCalculator {
    constructor() {
        this.vehicles = []; // Массив ТС загрузится из JSON
        this.loadVehiclesData();
    }

    // Загрузка данных о транспорте из JSON
    loadVehiclesData() {
        // В реальном приложении это будет fetch запрос к data/transport.json
        // Для примера используем встроенные данные
        try {
            // Данные из data/transport.json
            const transportData = {
                "vehicles": [
                    {
                        "id": "15t",
                        "name": "Контейнер",
                        "shortName": "15т",
                        "tonnage": 14000,
                        "type": "container",
                        "capacityMatrix": {
                            "до 150": 50,
                            "150-200": 44,
                            // ... все категории как в вашем JSON
                        }
                    },
                    // ... все остальные транспортные средства
                ]
            };
            
            this.vehicles = transportData.vehicles;
            console.log(`Загружено ${this.vehicles.length} типов ТС`);
            
        } catch (error) {
            console.error('Ошибка загрузки данных ТС:', error);
            this.vehicles = [];
        }
    }

    // Получение вместимости для конкретного ТС и весовой категории
    getVehicleCapacity(vehicleId, weightCategory) {
        const vehicle = this.vehicles.find(v => v.id === vehicleId);
        if (!vehicle || !vehicle.capacityMatrix) {
            return 0;
        }
        
        return vehicle.capacityMatrix[weightCategory] || 0;
    }

    // Подбор подходящего транспорта по весу животных и количеству
    findSuitableVehicles(animalWeight, animalCount) {
        // Определяем весовую категорию
        const weightCategory = this.getWeightCategory(animalWeight);
        const suitableVehicles = [];

        // Проверяем каждое ТС
        for (const vehicle of this.vehicles) {
            const capacity = this.getVehicleCapacity(vehicle.id, weightCategory);
            
            if (capacity > 0) {
                // Рассчитываем количество рейсов
                const tripsNeeded = Math.ceil(animalCount / capacity);
                const utilization = (animalCount / (capacity * tripsNeeded)) * 100;
                
                suitableVehicles.push({
                    vehicle: vehicle,
                    capacity: capacity,
                    tripsNeeded: tripsNeeded,
                    utilization: Math.round(utilization),
                    totalAnimals: capacity * tripsNeeded
                });
            }
        }

        // Сортируем по оптимальности (минимум рейсов, максимальная загрузка)
        return suitableVehicles.sort((a, b) => {
            // Сначала по количеству рейсов
            if (a.tripsNeeded !== b.tripsNeeded) {
                return a.tripsNeeded - b.tripsNeeded;
            }
            // Затем по загрузке (в обратном порядке - выше загрузка лучше)
            return b.utilization - a.utilization;
        });
    }

    // Определение весовой категории
    getWeightCategory(animalWeight) {
        const categories = [
            { max: 150, name: "до 150" },
            { max: 200, name: "150-200" },
            { max: 250, name: "200-250" },
            { max: 300, name: "250-300" },
            { max: 350, name: "300-350" },
            { max: 400, name: "350-400" },
            { max: 450, name: "400-450" },
            { max: 500, name: "450-500" },
            { max: 550, name: "500-550" },
            { max: 600, name: "550-600" },
            { max: 650, name: "600-650" },
            { max: 700, name: "650-700" },
            { max: 750, name: "700-750" },
            { max: 800, name: "750-800" },
            { max: 850, name: "800-850" },
            { max: 900, name: "850-900" },
            { max: 950, name: "900-950" },
            { max: 1000, name: "950-1000" }
        ];

        for (const category of categories) {
            if (animalWeight <= category.max) {
                return category.name;
            }
        }
        
        return "950-1000"; // По умолчанию, если вес больше 1000 кг
    }

    // Расчет общего тоннажа для партии животных
    calculateTotalWeight(animalWeight, animalCount) {
        return animalWeight * animalCount;
    }

    // Проверка, не превышает ли вес грузоподъемность ТС
    validateWeightLimit(vehicleId, totalWeight) {
        const vehicle = this.vehicles.find(v => v.id === vehicleId);
        if (!vehicle) return false;
        
        return totalWeight <= vehicle.tonnage;
    }

    // Получение рекомендуемого транспорта для заявки
    getRecommendedTransport(request) {
        const { animalWeight, animalCount } = request;
        
        if (!animalWeight || !animalCount) {
            return {
                error: "Не указан вес или количество животных"
            };
        }

        const suitableVehicles = this.findSuitableVehicles(animalWeight, animalCount);
        
        if (suitableVehicles.length === 0) {
            return {
                error: "Не найдено подходящего транспорта"
            };
        }

        const bestOption = suitableVehicles[0];
        const totalWeight = this.calculateTotalWeight(animalWeight, animalCount);
        const weightValid = this.validateWeightLimit(bestOption.vehicle.id, totalWeight);

        return {
            recommended: bestOption,
            alternatives: suitableVehicles.slice(1, 3), // Следующие 2 варианта
            totalWeight: totalWeight,
            weightValid: weightValid,
            details: {
                weightCategory: this.getWeightCategory(animalWeight),
                animalsPerTrip: bestOption.capacity,
                totalTrips: bestOption.tripsNeeded
            }
        };
    }

    // Получение списка всех ТС
    getAllVehicles() {
        return this.vehicles.map(v => ({
            id: v.id,
            name: v.name,
            shortName: v.shortName,
            tonnage: v.tonnage,
            type: v.type
        }));
    }
}

// Экспорт модуля
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TransportCalculator;
} else {
    // Для использования в браузере
    window.TransportCalculator = TransportCalculator;
    
    // Автоматическая инициализация при загрузке
    document.addEventListener('DOMContentLoaded', function() {
        if (!window.transportCalculator) {
            window.transportCalculator = new TransportCalculator();
            console.log('Калькулятор транспорта инициализирован');
        }
    });
}