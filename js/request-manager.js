// Модуль управления заявками
class RequestManager {
    constructor() {
        this.requests = [];
        this.currentId = 1;
        this.loadFromStorage();
    }

    // Загрузка из localStorage
    loadFromStorage() {
        try {
            const saved = localStorage.getItem('transportRequests');
            if (saved) {
                this.requests = JSON.parse(saved);
                if (this.requests.length > 0) {
                    this.currentId = Math.max(...this.requests.map(r => r.id)) + 1;
                }
            }
        } catch (error) {
            console.error('Ошибка загрузки заявок:', error);
        }
    }

    // Сохранение в localStorage
    saveToStorage() {
        try {
            localStorage.setItem('transportRequests', JSON.stringify(this.requests));
        } catch (error) {
            console.error('Ошибка сохранения заявок:', error);
        }
    }

    // Создание новой заявки
    createRequest(data) {
        const request = {
            id: this.currentId++,
            ...data,
            status: 'pending',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        this.requests.push(request);
        this.saveToStorage();
        this.notifyChange();
        
        return request;
    }

    // Обновление заявки
    updateRequest(id, updates) {
        const index = this.requests.findIndex(r => r.id === id);
        if (index !== -1) {
            this.requests[index] = {
                ...this.requests[index],
                ...updates,
                updatedAt: new Date().toISOString()
            };
            this.saveToStorage();
            this.notifyChange();
            return this.requests[index];
        }
        return null;
    }

    // Удаление заявки
    deleteRequest(id) {
        const index = this.requests.findIndex(r => r.id === id);
        if (index !== -1) {
            this.requests.splice(index, 1);
            this.saveToStorage();
            this.notifyChange();
            return true;
        }
        return false;
    }

    // Получение всех заявок
    getAllRequests() {
        return [...this.requests];
    }

    // Получение заявок по статусу
    getRequestsByStatus(status) {
        return this.requests.filter(r => r.status === status);
    }

    // Фильтрация заявок
    filterRequests(filters = {}) {
        return this.requests.filter(request => {
            for (const [key, value] of Object.entries(filters)) {
                if (request[key] !== value) {
                    return false;
                }
            }
            return true;
        });
    }

    // Группировка заявок по дате
    groupRequestsByDate() {
        const groups = {};
        
        this.requests.forEach(request => {
            const date = request.createdAt.split('T')[0];
            if (!groups[date]) {
                groups[date] = [];
            }
            groups[date].push(request);
        });
        
        return groups;
    }

    // Уведомление об изменениях
    notifyChange() {
        const event = new CustomEvent('requestsChanged', {
            detail: { count: this.requests.length }
        });
        document.dispatchEvent(event);
    }

    // Экспорт в Excel формат (упрощенный)
    exportToExcel() {
        const headers = [
            'ID', 'Тип перевозки', 'Откуда', 'Куда', 
            'Тех группа', 'Кол-во голов', 'Ср. вес', 
            'ТС', 'Статус', 'Дата создания'
        ];

        const data = this.requests.map(request => [
            request.id,
            request.moveType,
            request.fromPoint,
            request.toPoint,
            request.techGroup,
            request.animalCount,
            request.avgWeight,
            request.vehicleType,
            request.status,
            new Date(request.createdAt).toLocaleDateString('ru-RU')
        ]);

        return { headers, data };
    }

    // Импорт данных
    importFromData(data) {
        // Валидация и импорт данных
        // (в реальном приложении будет более сложная логика)
        if (Array.isArray(data)) {
            this.requests = [...this.requests, ...data];
            this.saveToStorage();
            this.notifyChange();
            return true;
        }
        return false;
    }
}

// Хелпер для отображения заявок в UI
class RequestUI {
    constructor(requestManager) {
        this.requestManager = requestManager;
        this.init();
    }

    init() {
        this.renderRequestsList();
        this.setupEventListeners();
    }

    // Рендеринг списка заявок
    renderRequestsList() {
        const container = document.getElementById('requestsList');
        const countElement = document.getElementById('requestsCount');
        const requests = this.requestManager.getAllRequests();

        countElement.textContent = requests.length;

        if (requests.length === 0) {
            container.innerHTML = `
                <div class="list-group-item text-center text-muted">
                    Нет активных заявок
                </div>
            `;
            return;
        }

        container.innerHTML = requests.map(request => this.createRequestElement(request)).join('');
    }

    // Создание HTML элемента заявки
    createRequestElement(request) {
        const statusClass = this.getStatusClass(request.status);
        const date = new Date(request.createdAt).toLocaleDateString('ru-RU');
        
        return `
            <div class="list-group-item request-item ${statusClass} new-request" data-id="${request.id}">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <h6 class="mb-1">Заявка #${request.id}</h6>
                        <small class="text-muted">${date} • ${request.moveType}</small>
                    </div>
                    <span class="badge ${this.getStatusBadgeClass(request.status)}">
                        ${this.getStatusText(request.status)}
                    </span>
                </div>
                <div class="mt-2">
                    <div><strong>Маршрут:</strong> ${request.fromPoint} → ${request.toPoint}</div>
                    <div><strong>Животные:</strong> ${request.animalCount} голов, ${request.avgWeight}кг</div>
                    <div><strong>ТС:</strong> ${request.vehicleType}</div>
                </div>
                <div class="mt-2 d-flex gap-1">
                    <button class="btn btn-sm btn-outline-primary" onclick="window.requestUI.viewRequest(${request.id})">
                        👁️ Просмотр
                    </button>
                    <button class="btn btn-sm btn-outline-success" onclick="window.requestUI.approveRequest(${request.id})">
                        ✅ Одобрить
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="window.requestUI.deleteRequest(${request.id})">
                        🗑️ Удалить
                    </button>
                </div>
            </div>
        `;
    }

    // Просмотр заявки
    viewRequest(id) {
        const request = this.requestManager.getAllRequests().find(r => r.id === id);
        if (request) {
            alert(`
                Детали заявки #${request.id}:
                
                Тип перевозки: ${request.moveType}
                Маршрут: ${request.fromPoint} → ${request.toPoint}
                Группа животных: ${request.techGroup}
                Количество: ${request.animalCount} голов
                Средний вес: ${request.avgWeight}кг
                Общий вес: ${request.animalCount * request.avgWeight}кг
                Транспорт: ${request.vehicleType}
                Статус: ${this.getStatusText(request.status)}
                Создано: ${new Date(request.createdAt).toLocaleString('ru-RU')}
            `);
        }
    }

    // Одобрение заявки
    approveRequest(id) {
        if (confirm('Одобрить эту заявку?')) {
            this.requestManager.updateRequest(id, { status: 'approved' });
            this.renderRequestsList();
        }
    }

    // Удаление заявки
    deleteRequest(id) {
        if (confirm('Удалить эту заявку?')) {
            this.requestManager.deleteRequest(id);
            this.renderRequestsList();
        }
    }

    // Вспомогательные методы
    getStatusClass(status) {
        const classes = {
            pending: 'pending',
            approved: 'approved',
            rejected: 'rejected'
        };
        return classes[status] || '';
    }

    getStatusBadgeClass(status) {
        const classes = {
            pending: 'bg-warning',
            approved: 'bg-success',
            rejected: 'bg-danger'
        };
        return classes[status] || 'bg-secondary';
    }

    getStatusText(status) {
        const texts = {
            pending: 'На рассмотрении',
            approved: 'Одобрена',
            rejected: 'Отклонена'
        };
        return texts[status] || status;
    }

    // Настройка обработчиков событий
    setupEventListeners() {
        document.addEventListener('requestsChanged', () => {
            this.renderRequestsList();
        });
    }
}

// Экспортируем
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RequestManager, RequestUI };
} else {
    window.RequestManager = RequestManager;
    window.RequestUI = RequestUI;
}