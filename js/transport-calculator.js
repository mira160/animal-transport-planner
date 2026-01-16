// Модуль расчета вместимости ТС
class TransportCalculator {
    constructor() {
        this.vehicles = [];
        this.techGroups = [];
        this.loadData();
    }

    // Загрузка данных
    async loadData() {
        try {
            // В реальном приложении будет fetch
            this.vehicles = window.transportData?.vehicles || [];
            this.techGroups = window.techGroupsData?.techGroups || [];
        } catch (error) {
            console.error('Ошибка загрузки данных:', error);
        }
    }

    // Определение весовой категории
    getWeightCategory(weight) {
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
            if (weight <= category.max) {
                return category.name;
            }
        }
        return "950-1000";
    }

    // Расчет вместимости для конкретного ТС
    calculateVehicleCapacity(vehicleId, avgWeight) {
        const vehicle = this.vehicles.find(v => v.id === vehicleId);
        if (!vehicle) return 0;

        const weightCategory = this.getWeightCategory(avgWeight);
        return vehicle.capacityMatrix[weightCategory] || 0;
    }

    // Подбор оптимального ТС
    findOptimalVehicle(animalCount, avgWeight, availableVehicles = []) {
        const suitableVehicles = [];
        
        // Если не указаны доступные ТС, используем все
        const vehiclesToCheck = availableVehicles.length > 0 
            ? this.vehicles.filter(v => availableVehicles.includes(v.id))
            : this.vehicles;

        // Ищем ТС, которые могут перевезти нужное количество
        vehiclesToCheck.forEach(vehicle => {
            const capacity = this.calculateVehicleCapacity(vehicle.id, avgWeight);
            
            if (capacity >= animalCount) {
                const efficiency = (animalCount / capacity) * 100;
                const totalWeight = animalCount * avgWeight;
                const loadPercentage = (totalWeight / vehicle.tonnage) * 100;
                
                suitableVehicles.push({
                    vehicle,
                    capacity,
                    efficiency,
                    loadPercentage,
                    tripsNeeded: 1,
                    utilization: Math.min(efficiency, loadPercentage)
                });
            } else {
                // Если вместимости недостаточно, считаем сколько рейсов нужно
                const tripsNeeded = Math.ceil(animalCount / capacity);
                const efficiency = (animalCount / (capacity * tripsNeeded)) * 100;
                const totalWeight = animalCount * avgWeight;
                const loadPercentage = (totalWeight / (vehicle.tonnage * tripsNeeded)) * 100;
                
                suitableVehicles.push({
                    vehicle,
                    capacity,
                    efficiency,
                    loadPercentage,
                    tripsNeeded,
                    utilization: Math.min(efficiency, loadPercentage)
                });
            }
        });

        // Сортируем по эффективности использования
        suitableVehicles.sort((a, b) => {
            // Сначала по количеству рейсов
            if (a.tripsNeeded !== b.tripsNeeded) {
                return a.tripsNeeded - b.tripsNeeded;
            }
            // Затем по эффективности использования
            return b.utilization - a.utilization;
        });

        return suitableVehicles;
    }

    // Расчет общего тоннажа
    calculateTotalWeight(animalCount, avgWeight) {
        return animalCount * avgWeight;
    }

    // Проверка ограничений по весу
    checkWeightLimits(vehicleId, animalCount, avgWeight) {
        const vehicle = this.vehicles.find(v => v.id === vehicleId);
        if (!vehicle) return { valid: false, reason: "ТС не найден" };

        const totalWeight = this.calculateTotalWeight(animalCount, avgWeight);
        const maxWeight = vehicle.tonnage;
        
        if (totalWeight > maxWeight) {
            return {
                valid: false,
                reason: `Превышен лимит веса: ${totalWeight}кг > ${maxWeight}кг`,
                totalWeight,
                maxWeight
            };
        }

        const loadPercentage = (totalWeight / maxWeight) * 100;
        
        return {
            valid: true,
            totalWeight,
            maxWeight,
            loadPercentage,
            warning: loadPercentage > 90 ? "Высокая загрузка" : null
        };
    }

    // Получение информации о ТС для отображения
    getVehicleInfo(vehicleId) {
        const vehicle = this.vehicles.find(v => v.id === vehicleId);
        if (!vehicle) return null;

        return {
            name: vehicle.name,
            shortName: vehicle.shortName,
            tonnage: vehicle.tonnage,
            type: vehicle.type,
            capacities: Object.entries(vehicle.capacityMatrix)
                .map(([category, capacity]) => `${category}кг: ${capacity} голов`)
                .join(', ')
        };
    }
}

// Экспортируем класс
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TransportCalculator;
} else {
    window.TransportCalculator = TransportCalculator;
}