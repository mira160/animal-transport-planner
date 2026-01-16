// Модуль экспорта в Excel
class ExcelExporter {
    constructor(scheduleGenerator) {
        this.generator = scheduleGenerator;
    }

    // Основной метод экспорта
    exportSchedule() {
        try {
            const data = this.generator.exportForExcel();
            if (!data || data.length === 0) {
                alert('Нет данных для экспорта');
                return;
            }

            // Создаем книгу Excel
            const wb = this.createWorkbook(data);
            
            // Сохраняем файл
            this.saveWorkbook(wb, 'План_перевозок.xlsx');
            
            alert(`Файл успешно экспортирован! Записей: ${data.length}`);
            
        } catch (error) {
            console.error('Ошибка экспорта в Excel:', error);
            alert('Ошибка при экспорте в Excel: ' + error.message);
        }
    }

    // Создание книги Excel
    createWorkbook(data) {
        // Заголовки как в примере ТЗ
        const headers = [
            'День нед.',
            'Дата',
            'отлич.признак рейса',
            'Ферма',
            'Линия отгрузки',
            'Время отправки',
            'Наименование',
            'Кол-во голов к отгрузке',
            'Средний вес',
            'Поставщик',
            'КМ',
            'Время прибытия',
            'Пункт доставки',
            'Комментарии'
        ];

        // Подготавливаем данные
        const worksheetData = [
            headers,
            ...data.map(row => [
                row['День нед.'],
                row['Дата'],
                row['отлич.признак рейса'],
                row['Ферма'],
                row['Линия отгрузки'],
                row['Время отправки'],
                row['Наименование'],
                row['Кол-во голов к отгрузке'],
                row['Средний вес'],
                row['Поставщик'],
                row['КМ'],
                row['Время прибытия'],
                row['Пункт доставки'],
                row['Комментарии']
            ])
        ];

        // Создаем рабочий лист
        const ws = XLSX.utils.aoa_to_sheet(worksheetData);
        
        // Настраиваем ширину столбцов
        const colWidths = [
            { wch: 10 }, // День нед.
            { wch: 12 }, // Дата
            { wch: 15 }, // отлич.признак рейса
            { wch: 20 }, // Ферма
            { wch: 15 }, // Линия отгрузки
            { wch: 12 }, // Время отправки
            { wch: 20 }, // Наименование
            { wch: 12 }, // Кол-во голов
            { wch: 12 }, // Средний вес
            { wch: 10 }, // Поставщик
            { wch: 8 },  // КМ
            { wch: 12 }, // Время прибытия
            { wch: 20 }, // Пункт доставки
            { wch: 25 }  // Комментарии
        ];
        
        ws['!cols'] = colWidths;
        
        // Добавляем стили (жирный шрифт для заголовков)
        const range = XLSX.utils.decode_range(ws['!ref']);
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const cellAddress = XLSX.utils.encode_cell({ r: 0, c: C });
            if (!ws[cellAddress]) continue;
            
            ws[cellAddress].s = {
                font: { bold: true },
                fill: { fgColor: { rgb: "E0E0E0" } },
                alignment: { horizontal: "center" }
            };
        }

        // Создаем книгу
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'План перевозок');
        
        // Добавляем дополнительный лист с тех группами
        this.addTechGroupsSheet(wb);
        
        // Добавляем лист с ТС
        this.addTransportSheet(wb);
        
        return wb;
    }

    // Добавление листа с тех группами
    addTechGroupsSheet(wb) {
        const techGroups = [
            'КОРОВЫ СТЕЛЬН.',
            'НЕТЕЛИ',
            'ТЕЛКИ.РЕМ.',
            'КОРОВЫ.ОТК.',
            'ТЕЛКИ.ДОР.',
            'ТЕЛКИ.ОТК.',
            'КОРОВЫ НЕСТЕЛЬН.',
            'ТЕЛКИ.РЕМ.ДОР.',
            'ТЕЛКИ.ПОД.',
            'БЫКИ',
            'БЫКИ.ОТК.',
            'БЫЧКИ.ДОР',
            'БЫЧКИ.ОТК.',
            'БЫЧКИ.ПОД.',
            'БЫЧКИ.РЕМ.',
            'БЫЧКИ.РЕМ.ДОР.'
        ];
        
        const data = [['Технические группы животных'], ...techGroups.map(g => [g])];
        const ws = XLSX.utils.aoa_to_sheet(data);
        ws['!cols'] = [{ wch: 25 }];
        
        XLSX.utils.book_append_sheet(wb, ws, 'Тех группы');
    }

    // Добавление листа с ТС
    addTransportSheet(wb) {
        const transportData = [
            ['Транспорт', 'Краткое имя', 'Тонаж'],
            ['Контейнер', '15т', '14 000'],
            ['Спец.прицеп 1-этажный (14м)', '18т', '17 000'],
            ['Спец.прицеп 1-этажный (16м)', '24т', '23 000'],
            ['Спец.прицеп 2-этажный (пицеоль)', 'ГАЗ', '4 500'],
            ['Спец.прицеп 2-этажный (меррит)', 'ДФ', '4 500'],
            ['IPV', 'МАЗ', '11 000'],
            ['ДФ', 'ОДАЗ', '11 000'],
            ['Газон', 'пц', '16 000']
        ];
        
        const ws = XLSX.utils.aoa_to_sheet(transportData);
        ws['!cols'] = [{ wch: 35 }, { wch: 10 }, { wch: 10 }];
        
        XLSX.utils.book_append_sheet(wb, ws, 'Транспорт');
    }

    // Сохранение файла
    saveWorkbook(wb, filename) {
        // Генерируем бинарные данные
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' });
        
        // Создаем blob
        const blob = new Blob([this.s2ab(wbout)], { type: 'application/octet-stream' });
        
        // Создаем ссылку для скачивания
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        
        // Очистка
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    }

    // Вспомогательная функция для конвертации строки в ArrayBuffer
    s2ab(s) {
        const buf = new ArrayBuffer(s.length);
        const view = new Uint8Array(buf);
        for (let i = 0; i < s.length; i++) {
            view[i] = s.charCodeAt(i) & 0xFF;
        }
        return buf;
    }

    // Экспорт матрицы вместимости
    exportCapacityMatrix() {
        const vehicles = window.transportCalculator?.vehicles || [];
        if (vehicles.length === 0) {
            alert('Нет данных о транспорте');
            return;
        }

        // Создаем заголовки
        const headers = ['Весовая категория КГ', ...vehicles.map(v => v.name)];
        
        // Весовые категории
        const weightCategories = [
            'до 150', '150-200', '200-250', '250-300', '300-350', 
            '350-400', '400-450', '450-500', '500-550', '550-600',
            '600-650', '650-700', '700-750', '750-800', '800-850',
            '850-900', '900-950', '950-1000'
        ];

        // Создаем данные
        const data = [headers];
        
        weightCategories.forEach(category => {
            const row = [category];
            vehicles.forEach(vehicle => {
                const capacity = vehicle.capacityMatrix[category] || 0;
                row.push(capacity);
            });
            data.push(row);
        });

        // Создаем книгу
        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Вместимость ТС');
        
        // Сохраняем
        this.saveWorkbook(wb, 'Матрица_вместимости_ТС.xlsx');
    }

    // Экспорт статистики
    exportStatistics() {
        const stats = this.generator.planner.getPlanningStats();
        const schedule = this.generator.planner.schedule || [];
        
        const data = [
            ['Статистика планирования перевозок'],
            ['Дата генерации:', new Date().toLocaleDateString('ru-RU')],
            [''],
            ['Общая статистика:'],
            ['Всего маршрутов:', stats.totalRoutes],
            ['Задействовано ТС:', stats.totalVehicles],
            ['Всего животных:', stats.totalAnimals],
            ['Общее расстояние:', `${stats.totalDistance} км`],
            ['Общее время:', stats.totalTime],
            ['Загрузка ТС:', `${stats.vehicleUtilization}%`],
            ['Нарушения временных окон:', `${stats.timeWindows.violations} (${stats.timeWindows.percent}%)`],
            [''],
            ['Детали по ТС:']
        ];

        // Добавляем данные по ТС
        const vehicles = this.generator.planner.vehicles || [];
        vehicles.forEach(vehicle => {
            data.push([
                vehicle.name,
                `Загрузка: ${Math.round(vehicle.currentLoad || 0)} / ${vehicle.tonnage}кг`,
                `Рейсов: ${vehicle.schedule ? vehicle.schedule.length : 0}`
            ]);
        });

        data.push(['', '', '']);
        data.push(['Детальное расписание:']);
        data.push([
            'ТС', 'Отправление', 'Откуда', 'Прибытие', 'Куда', 'Животные', 'Тип'
        ]);

        schedule.forEach(item => {
            data.push([
                item.vehicle,
                item.departureTime,
                item.fromPoint,
                item.arrivalTime,
                item.toPoint,
                `${item.animals} голов`,
                item.moveType
            ]);
        });

        // Создаем книгу
        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Статистика');
        
        // Сохраняем
        this.saveWorkbook(wb, 'Статистика_планирования.xlsx');
    }
}

// Проверяем наличие библиотеки XLSX
function checkXLSXLibrary() {
    if (typeof XLSX === 'undefined') {
        // Динамически загружаем библиотеку
        const script = document.createElement('script');
        script.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js';
        script.onload = function() {
            console.log('Библиотека XLSX загружена');
        };
        document.head.appendChild(script);
        return false;
    }
    return true;
}

// Экспортируем
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExcelExporter;
} else {
    window.ExcelExporter = ExcelExporter;
    window.checkXLSXLibrary = checkXLSXLibrary;
}