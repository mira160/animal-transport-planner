// Конфигурация карты
let map;
let markers = [];
let markerLayer;

function initMap() {
    // Центр карты - Брянская область
    map = L.map('map').setView([53.5, 34.0], 8);
    
    // Добавляем слой OpenStreetMap
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18
    }).addTo(map);
    
    // Слой для маркеров
    markerLayer = L.layerGroup().addTo(map);
    
    console.log('Карта инициализирована');
}

// Создание маркера
function createMarker(point) {
    const group = point.group;
    const config = groupConfig[group] || groupConfig[0];
    
    // Создаем HTML для иконки
    const iconHtml = `
        <div class="marker marker-group-${group}" title="${point.name}">
            ${config.icon}
        </div>
    `;
    
    const icon = L.divIcon({
        html: iconHtml,
        className: 'custom-marker',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
    });
    
    const marker = L.marker([point.lat, point.lon], { icon: icon })
        .addTo(markerLayer)
        .bindPopup(`
            <strong>${point.name}</strong><br>
            <small>${point.type}</small><br>
            Подразделение: ${point.subdivision}<br>
            Группа: ${group} - ${config.name}<br>
            Координаты: ${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}
        `);
    
    // Сохраняем данные точки в маркере
    marker.pointData = point;
    
    return marker;
}

// Добавление всех объектов на карту
function addObjectsToMap(farms, staticPoints) {
    // Очищаем предыдущие маркеры
    markerLayer.clearLayers();
    markers = [];
    
    // Добавляем фермы
    farms.forEach(farm => {
        const marker = createMarker(farm);
        markers.push(marker);
    });
    
    // Добавляем статические точки
    staticPoints.forEach(point => {
        const marker = createMarker(point);
        markers.push(marker);
    });
    
    console.log(`Добавлено ${markers.length} маркеров на карту`);
}

// Фильтрация маркеров на карте
function filterMarkers(activeGroups, subdivision) {
    markers.forEach(marker => {
        const point = marker.pointData;
        const groupMatch = activeGroups.includes(point.group.toString());
        const subdivisionMatch = subdivision === 'all' || point.subdivision === subdivision;
        
        if (groupMatch && subdivisionMatch) {
            if (!markerLayer.hasLayer(marker)) {
                marker.addTo(markerLayer);
            }
        } else {
            if (markerLayer.hasLayer(marker)) {
                markerLayer.removeLayer(marker);
            }
        }
    });
}