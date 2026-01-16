// Конфигурация и управление картой
class MapManager {
    constructor() {
        this.map = null;
        this.markers = {};
        this.markerLayers = {};
        this.currentRouteLayer = null;
        this.allRoutesLayer = null;
        this.vehicleMarkers = {};
        this.initMap();
    }

    // Инициализация карты
    initMap() {
        // Центр карты - средние координаты всех ферм
        const centerLat = 53.5;
        const centerLon = 35.0;
        const zoom = 8;

        // Создаем карту
        this.map = L.map('map').setView([centerLat, centerLon], zoom);

        // Добавляем слой OpenStreetMap
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 18
        }).addTo(this.map);

        console.log('Карта инициализирована');
    }

    // Добавление объектов на карту
    addObjectsToMap(farms, staticPoints) {
        this.clearAllMarkers();
        
        // Добавляем фермы
        farms.forEach(farm => {
            this.addFarmMarker(farm);
        });

        // Добавляем статические точки
        staticPoints.forEach(point => {
            this.addStaticPointMarker(point);
        });

        // Создаем слои для группировки по подразделениям
        this.createSubdivisionLayers();
        
        // Показываем все маркеры
        this.showAllMarkers();
        
        // Добавляем легенду
        this.addLegend();
    }

    // Добавление маркера фермы
    addFarmMarker(farm) {
        const group = farm.group || 0;
        const icon = this.createMarkerIcon(group, farm.subdivision);
        
        const marker = L.marker([farm.lat, farm.lon], { icon })
            .bindPopup(this.createFarmPopup(farm))
            .addTo(this.map);

        // Сохраняем маркер
        this.markers[farm.id] = {
            marker: marker,
            type: 'farm',
            group: group,
            subdivision: farm.subdivision,
            visible: true
        };

        // Добавляем в слой подразделения
        this.addToSubdivisionLayer(farm.subdivision, marker);
    }

    // Добавление маркера статической точки
    addStaticPointMarker(point) {
        const group = point.group || 's';
        const icon = this.createMarkerIcon(group, 'static');
        
        const marker = L.marker([point.lat, point.lon], { icon })
            .bindPopup(this.createStaticPointPopup(point))
            .addTo(this.map);

        // Сохраняем маркер
        this.markers[point.id] = {
            marker: marker,
            type: 'static',
            group: group,
            subdivision: 'static',
            visible: true
        };

        // Добавляем в слой статических точек
        this.addToSubdivisionLayer('static', marker);
    }

    // Создание иконки маркера
    createMarkerIcon(group, subdivision) {
        const groupColors = {
            0: '#808080', 1: '#28a745', 2: '#ffc107',
            3: '#fd7e14', 4: '#dc3545', 5: '#8b0000',
            's': '#007bff'
        };

        const color = groupColors[group] || groupColors[0];
        const iconHtml = `<div class="marker marker-group-${group}" style="background-color: ${color}">
            <span>${group}</span>
        </div>`;

        return L.divIcon({
            html: iconHtml,
            className: 'custom-marker',
            iconSize: [30, 30],
            iconAnchor: [15, 15],
            popupAnchor: [0, -15]
        });
    }

    // Создание всплывающего окна для фермы
    createFarmPopup(farm) {
        const groupNames = {
            0: "Неопределенный статус", 1: "Чистая ферма",
            2: "Низкий уровень риска", 3: "Высокий уровень риска",
            4: "Внутренний очаг", 5: "ГОС очаг"
        };

        return `
            <div class="farm-popup">
                <h6>${farm.name}</h6>
                <hr>
                <p><strong>Тип:</strong> ${farm.type || 'Ферма'}</p>
                <p><strong>Подразделение:</strong> ${farm.subdivision}</p>
                <p><strong>Группа биобезопасности:</strong> ${farm.group} (${groupNames[farm.group] || 'Неизвестно'})</p>
                <p><strong>Координаты:</strong> ${farm.lat.toFixed(6)}, ${farm.lon.toFixed(6)}</p>
                ${farm.code ? `<p><strong>Код:</strong> ${farm.code}</p>` : ''}
                <hr>
                <button class="btn btn-sm btn-primary w-100" onclick="setAsFromPoint('${farm.name}')">
                    Отсюда
                </button>
                <button class="btn btn-sm btn-success w-100 mt-1" onclick="setAsToPoint('${farm.name}')">
                    Сюда
                </button>
            </div>
        `;
    }

    // Создание всплывающего окна для статической точки
    createStaticPointPopup(point) {
        return `
            <div class="static-popup">
                <h6>${point.name}</h6>
                <hr>
                <p><strong>Тип:</strong> ${point.type}</p>
                <p><strong>Описание:</strong> ${point.description || point.status}</p>
                <p><strong>Координаты:</strong> ${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}</p>
                <hr>
                <button class="btn btn-sm btn-primary w-100" onclick="setAsFromPoint('${point.name}')">
                    Отсюда
                </button>
                <button class="btn btn-sm btn-success w-100 mt-1" onclick="setAsToPoint('${point.name}')">
                    Сюда
                </button>
            </div>
        `;
    }

    // Создание слоев для подразделений
    createSubdivisionLayers() {
        // Создаем FeatureGroup для каждого подразделения
        this.markerLayers = {
            'БРАСОВО': L.featureGroup(),
            'СЕВЕР': L.featureGroup(),
            'ЗАПАД': L.featureGroup(),
            'ВОСТОК': L.featureGroup(),
            'КАЛУГА 1': L.featureGroup(),
            'КАЛУГА 2': L.featureGroup(),
            'КЛИМОВСКОЕ': L.featureGroup(),
            'МГЛИНСКОЕ': L.featureGroup(),
            'ПОЧЕПСКОЕ': L.featureGroup(),
            'РОГНЕДИНСК': L.featureGroup(),
            'ТРУБЧЕВСК': L.featureGroup(),
            'ТУЛА 1': L.featureGroup(),
            'ТУЛА 2': L.featureGroup(),
            'СМОЛЕНСКОЕ': L.featureGroup(),
            'static': L.featureGroup() // Для статических точек
        };
    }

    // Добавление маркера в слой подразделения
    addToSubdivisionLayer(subdivision, marker) {
        const layer = this.markerLayers[subdivision];
        if (layer) {
            layer.addLayer(marker);
        }
    }

    // Показать все маркеры
    showAllMarkers() {
        Object.values(this.markerLayers).forEach(layer => {
            layer.addTo(this.map);
        });
        console.log('Все маркеры отображены');
    }

    // Фильтрация маркеров по подразделению
    filterBySubdivision(subdivision) {
        if (subdivision === 'all') {
            this.showAllMarkers();
            return;
        }

        // Скрываем все слои
        Object.values(this.markerLayers).forEach(layer => {
            this.map.removeLayer(layer);
        });

        // Показываем выбранное подразделение + статические точки
        if (this.markerLayers[subdivision]) {
            this.markerLayers[subdivision].addTo(this.map);
        }
        
        // Всегда показываем статические точки
        this.markerLayers['static'].addTo(this.map);
    }

    // Фильтрация по группам биобезопасности
    filterByGroups(activeGroups) {
        Object.values(this.markers).forEach(markerData => {
            const isVisible = activeGroups.includes(markerData.group.toString());
            const marker = markerData.marker;
            
            if (isVisible && !this.map.hasLayer(marker)) {
                marker.addTo(this.map);
            } else if (!isVisible && this.map.hasLayer(marker)) {
                this.map.removeLayer(marker);
            }
            
            markerData.visible = isVisible;
        });
    }

    // Поиск и центрирование на ферме
    searchAndCenterFarm(farmName) {
        const markerData = Object.values(this.markers).find(data => {
            const popup = data.marker.getPopup();
            if (popup) {
                const content = popup.getContent();
                return content && content.includes(farmName);
            }
            return false;
        });

        if (markerData) {
            const marker = markerData.marker;
            this.map.setView(marker.getLatLng(), 12);
            marker.openPopup();
            return true;
        }
        return false;
    }

    // Очистка всех маркеров
    clearAllMarkers() {
        Object.values(this.markers).forEach(data => {
            if (data.marker) {
                this.map.removeLayer(data.marker);
            }
        });
        this.markers = {};
    }

    // Добавление легенды
    addLegend() {
        const legend = L.control({ position: 'bottomright' });

        legend.onAdd = function(map) {
            const div = L.DomUtil.create('div', 'info legend');
            const groups = [
                {group: 1, name: 'Чистые фермы', color: '#28a745'},
                {group: 2, name: 'Низкий риск', color: '#ffc107'},
                {group: 3, name: 'Высокий риск', color: '#fd7e14'},
                {group: 4, name: 'Внутренний очаг', color: '#dc3545'},
                {group: 5, name: 'ГОС очаг', color: '#8b0000'},
                {group: 's', name: 'Статические точки', color: '#007bff'},
                {group: 0, name: 'Неопределено', color: '#808080'}
            ];

            div.innerHTML = '<h6>📊 Легенда</h6>';
            groups.forEach(g => {
                div.innerHTML += `
                    <div class="legend-item">
                        <span class="legend-color" style="background-color:${g.color}"></span>
                        <span>${g.group} - ${g.name}</span>
                    </div>
                `;
            });

            return div;
        };

        legend.addTo(this.map);
    }

    // Добавление маршрута на карту
    addRoute(routePoints, options = {}) {
        if (this.currentRouteLayer) {
            this.map.removeLayer(this.currentRouteLayer);
        }

        const polyline = L.polyline(routePoints, {
            color: options.color || '#007bff',
            weight: 4,
            opacity: 0.7,
            dashArray: '10, 10'
        }).addTo(this.map);

        this.currentRouteLayer = polyline;
        
        // Фит карты под маршрут
        if (routePoints.length > 0) {
            this.map.fitBounds(polyline.getBounds());
        }

        return polyline;
    }

    // Очистка маршрута
    clearRoute() {
        if (this.currentRouteLayer) {
            this.map.removeLayer(this.currentRouteLayer);
            this.currentRouteLayer = null;
        }
    }
}

// Глобальные функции для вызова из HTML
function initMap() {
    if (!window.mapManager) {
        window.mapManager = new MapManager();
    }
    return window.mapManager;
}

function addObjectsToMap(farms, staticPoints) {
    if (window.mapManager) {
        window.mapManager.addObjectsToMap(farms, staticPoints);
    }
}

function filterBySubdivision() {
    const select = document.getElementById('subdivisionFilter');
    if (select && window.mapManager) {
        window.mapManager.filterBySubdivision(select.value);
    }
}

function searchFarm() {
    const input = document.getElementById('searchInput');
    if (input && window.mapManager) {
        const found = window.mapManager.searchAndCenterFarm(input.value);
        if (!found) {
            alert('Ферма не найдена: ' + input.value);
        }
    }
}

function clearSearch() {
    const input = document.getElementById('searchInput');
    if (input) input.value = '';
    if (window.mapManager) window.mapManager.showAllMarkers();
}

function showAllMarkers() {
    if (window.mapManager) {
        window.mapManager.showAllMarkers();
    }
}

function resetFilters() {
    const buttons = document.querySelectorAll('#groupFilters button');
    buttons.forEach(btn => btn.classList.add('active'));
    
    const select = document.getElementById('subdivisionFilter');
    if (select) select.value = 'all';
    
    if (window.mapManager) {
        window.mapManager.showAllMarkers();
    }
}

// Экспорт
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MapManager;
} else {
    window.MapManager = MapManager;
}