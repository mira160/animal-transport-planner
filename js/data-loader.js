// Данные ферм из ТЗ (выдержка, полный список в отдельном файле)
const farmCoordinates = {
    "Кретово": { lat: 52.7624769380001, lon: 34.777481134, subdivision: "БРАСОВО" },
    "Молодовое": { lat: 52.861117719, lon: 35.3470114100001, subdivision: "БРАСОВО" },
    "Осотское": { lat: 52.6182720410001, lon: 34.6745767140001, subdivision: "БРАСОВО" },
    // ... остальные фермы
};

// Статические точки
const staticPoints = [
    {
        name: "БПСЖ",
        description: "Бойня КРС (животные с любых ферм)",
        type: "Бойня",
        lat: 53.0390647350001,
        lon: 33.924643706,
        group: 's'
    },
    {
        name: "Фидлот Орел",
        description: "Откормочная площадка КРС (работает как чистая ферма - 1 группа)",
        type: "Откорм",
        lat: 52.866394776,
        lon: 35.064594589,
        group: 's'
    },
    // ... остальные точки
];

// Конфигурация групп
const groupConfig = {
    0: { name: "Неопределенный статус", color: "#808080", icon: "?" },
    1: { name: "Чистая ферма", color: "#28a745", icon: "1" },
    2: { name: "Низкий уровень риска", color: "#ffc107", icon: "2" },
    3: { name: "Высокий уровень риска", color: "#fd7e14", icon: "3" },
    4: { name: "Внутренний очаг", color: "#dc3545", icon: "4" },
    5: { name: "ГОС очаг", color: "#8b0000", icon: "5" },
    's': { name: "Статичная точка", color: "#007bff", icon: "S" }
};

// Загрузка данных (в реальном приложении будет AJAX запрос)
function loadFarmsData() {
    return Object.keys(farmCoordinates).map((name, index) => ({
        id: index,
        name: name,
        type: 'Ферма',
        subdivision: farmCoordinates[name].subdivision,
        group: 0, // По умолчанию неопределено
        lat: farmCoordinates[name].lat,
        lon: farmCoordinates[name].lon,
        code: `БМК${index + 1}`.padStart(3, '0'),
        status: 'Статус не определен'
    }));
}

function loadStaticPointsData() {
    return staticPoints.map((point, index) => ({
        id: `s${index}`,
        name: point.name,
        type: point.type,
        subdivision: 'Статичная точка',
        group: 's',
        lat: point.lat,
        lon: point.lon,
        code: '',
        status: point.description,
        isStatic: true
    }));
}