/*
 * MASHINA VA TEXNIKA sayti — domen: toifalar, maydonlar, hisob va fair-valuejs ga eksport.
 * Maydon nomlari fair-valuejs dagi `vehicles` (brand, model, year_made, body_type, color, mileage,
 * engine_volume, fuel_type, transmission, condition) va `assets` (category, manufacturer, model,
 * year_made, quantity, unit, condition) jadvallari bilan bir xil; yoqilg'i va uzatmalar qutisi
 * kalitlari ham o'sha (FV.Enum.FuelType, vehicles.transmissions).
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, S = AB.Stats;

    var FUEL = [['petrol', 'Benzin'], ['methane', 'Benzin / metan'], ['propane', 'Benzin / propan'], ['diesel', 'Dizel'], ['electric', 'Elektr'], ['hybrid', 'Gibrid']];
    var TRANS = [['manual', 'Mexanik'], ['automatic', 'Avtomat'], ['robot', 'Robot'], ['cvt', 'Variator']];
    var UNITS = [['pcs', 'dona'], ['set', 'komplekt'], ['kg', 'kg'], ['t', 't'], ['m', 'm'], ['m2', 'm²'], ['l', 'l']];
    var CONDITION = ['Yangi', 'A\'lo', 'Yaxshi', 'Qoniqarli', 'Qoniqarsiz', 'Ta\'mirtalab'];
    var WEAR = { 'Yangi': 0, 'A\'lo': 5, 'Yaxshi': 15, 'Qoniqarli': 30, 'Qoniqarsiz': 45, 'Ta\'mirtalab': 60 };

    var CATS = [
        { id: 'car', label: 'Yengil avtomobil', short: 'Yengil avto', icon: 'car', group: 'vehicle', fv: 'vehicles', color: '#b87a0a', dep: 9, syn: ['yengil', 'avtomobil', 'легковой', 'car', 'mashina'] },
        { id: 'truck', label: 'Yuk avtomobili', short: 'Yuk avto', icon: 'truck', group: 'vehicle', fv: 'vehicles', color: '#b87a0a', dep: 9, syn: ['yuk', 'грузовой', 'truck', 'samosval', 'тягач'] },
        { id: 'bus', label: 'Avtobus va mikroavtobus', short: 'Avtobus', icon: 'bus', group: 'vehicle', fv: 'vehicles', color: '#b87a0a', dep: 10, syn: ['avtobus', 'автобус', 'mikroavtobus', 'bus'] },
        { id: 'special_vehicles', label: 'Maxsus texnika', short: 'Maxsus texnika', icon: 'forklift', group: 'machine', fv: 'assets', color: '#b87a0a', dep: 8, syn: ['maxsus', 'спецтехника', 'ekskavator', 'кран', 'buldozer', 'pogruzchik', 'special'] },
        { id: 'agricultural', label: 'Qishloq xo\'jaligi texnikasi', short: 'Qishloq xo\'jaligi', icon: 'tractor', group: 'machine', fv: 'assets', color: '#b87a0a', dep: 8, syn: ['qishloq', 'traktor', 'трактор', 'kombayn', 'комбайн', 'agricultural', 'сельхоз'] },
        { id: 'machinery', label: 'Dastgohlar va ishlab chiqarish liniyalari', short: 'Dastgohlar', icon: 'factory', group: 'equipment', fv: 'assets', color: '#b87a0a', dep: 10, syn: ['dastgoh', 'станок', 'liniya', 'линия', 'machinery'] },
        { id: 'equipment', label: 'Uskunalar', short: 'Uskunalar', icon: 'cpu', group: 'equipment', fv: 'assets', color: '#b87a0a', dep: 12, syn: ['uskuna', 'оборудование', 'equipment', 'generator', 'kompressor'] }
    ];
    var byId = {};
    CATS.forEach(function (c) { byId[c.id] = c; });
    var group = function (cat) { return byId[cat] ? byId[cat].group : 'vehicle'; };
    var isVeh = function (c) { return group(c) === 'vehicle'; };
    var isMach = function (c) { return group(c) === 'machine'; };
    var isEq = function (c) { return group(c) === 'equipment'; };
    var motor = function (c) { return !isEq(c); };

    /* O'zbekistonda uchraydigan markalar: har toifada avval eng ommaboplari (TOP ta), keyin qolganlari. */
    var TOP = { car: 12, truck: 8, bus: 7, special_vehicles: 10, agricultural: 7, machinery: 6, equipment: 8 };
    var MODELS = {
        car: {
            'Chevrolet': ['Cobalt', 'Nexia 3', 'Gentra', 'Spark', 'Damas', 'Labo', 'Onix', 'Tracker', 'Tracker 2', 'Malibu', 'Malibu 2', 'Captiva', 'Equinox', 'Traverse', 'Tahoe', 'Lacetti', 'Matiz', 'Monza', 'Orlando', 'Epica'],
            'BYD': ['Chazor', 'Song Plus', 'Song Pro', 'Han', 'Seal', 'Seagull', 'Yuan Up', 'Yuan Plus', 'Qin Plus', 'Destroyer 05', 'Tang', 'Leopard 3', 'E2'],
            'Kia': ['Sonet', 'Seltos', 'Sportage', 'K5', 'Carens', 'K8', 'Sorento', 'Carnival', 'Cerato', 'Rio', 'Morning', 'EV6'],
            'Hyundai': ['Elantra', 'Accent', 'Sonata', 'Tucson', 'Santa Fe', 'Creta', 'Palisade', 'Staria', 'Ioniq 5'],
            'Chery': ['Tiggo 2 Pro', 'Tiggo 4 Pro', 'Tiggo 7 Pro', 'Tiggo 8 Pro', 'Tiggo 9', 'Arrizo 6 Pro', 'Arrizo 8'],
            'Lada': ['Vesta', 'Granta', 'Largus', 'Niva Travel', 'Niva Legend', 'XRAY', 'Priora', '2107'],
            'Toyota': ['Camry', 'Corolla', 'RAV4', 'Land Cruiser 300', 'Land Cruiser 200', 'Land Cruiser Prado', 'Highlander', 'Hilux', 'Fortuner', 'bZ3'],
            'Ravon': ['R2', 'R3 Nexia', 'R4', 'Gentra', 'Matiz'],
            'Daewoo': ['Matiz', 'Nexia', 'Lacetti', 'Gentra', 'Damas', 'Tico'],
            'Haval': ['Jolion', 'H6', 'Dargo', 'M6', 'F7'],
            'Jetour': ['Dashing', 'X70 Plus', 'X90 Plus', 'T2', 'Traveller'],
            'Changan': ['CS35 Plus', 'CS55 Plus', 'CS75 Plus', 'Alsvin', 'Eado Plus', 'UNI-K', 'UNI-V', 'Hunter'],
            'Geely': ['Coolray', 'Monjaro', 'Atlas Pro', 'Tugella', 'Emgrand', 'Okavango'],
            'Kaiyi': ['X3 Pro', 'X7', 'E5'],
            'Mercedes-Benz': ['C-Class', 'E-Class', 'S-Class', 'GLC', 'GLE', 'GLS', 'G-Class', 'V-Class'],
            'BMW': ['3 Series', '5 Series', '7 Series', 'X3', 'X5', 'X6', 'X7', 'iX'],
            'Lexus': ['ES 350', 'RX 350', 'NX', 'GX 460', 'LX 570', 'LX 600'],
            'Volkswagen': ['Polo', 'Jetta', 'Passat', 'Tiguan', 'Touareg', 'ID.4', 'ID.6'],
            'Nissan': ['Patrol', 'X-Trail', 'Qashqai', 'Almera', 'Teana'],
            'Zeekr': ['001', '007', '7X', '9X', 'X'],
            'Li Auto': ['L6', 'L7', 'L8', 'L9'],
            'Hongqi': ['H5', 'H9', 'HS5', 'E-HS9'],
            'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X'],
            'Exeed': ['LX', 'TXL', 'VX', 'RX'],
            'Omoda': ['C5', 'S5'],
            'Tank': ['300', '500'],
            'Leapmotor': ['C10', 'C11', 'C16'],
            'Voyah': ['Free', 'Dream'],
            'Dongfeng': ['Shine Max', 'Aeolus', 'Forthing'],
            'Mitsubishi': ['Outlander', 'Pajero', 'L200'],
            'Honda': ['Civic', 'Accord', 'CR-V'],
            'Mazda': ['6', 'CX-5', 'CX-9'],
            'Audi': ['A4', 'A6', 'Q5', 'Q7', 'Q8'],
            'Land Rover': ['Range Rover', 'Range Rover Sport', 'Defender', 'Discovery'],
            'Porsche': ['Cayenne', 'Macan', 'Panamera']
        },
        truck: {
            'Isuzu': ['NMR 85', 'NPR 75', 'NPR 82', 'NQR 90', 'FVR 34', 'FVZ 34', 'Elf'],
            'Howo': ['A7 6x4 samosval', 'T5G', 'TX', 'TH7', 'NX'],
            'Shacman': ['X3000', 'F3000', 'H3000', 'X5000', 'L3000'],
            'KAMAZ': ['65115', '6520', '43118', '5490', '65116', '4308'],
            'MAN': ['TGS 26.440', 'TGS 33.400', 'TGX 18.480', 'TGM 18.290', 'TGL 12.250', 'CLA'],
            'FAW': ['J6P', 'J7', 'Tiger V', 'CA3250'],
            'Foton': ['Auman EST', 'Auman GTL', 'Aumark', 'Ollin'],
            'Chevrolet': ['Labo'],
            'JAC': ['N80', 'N120', 'N350', 'K7'],
            'Dongfeng': ['KX', 'KL', 'Captain', 'DFL3251'],
            'Hyundai': ['HD65', 'HD78', 'HD120', 'Mighty', 'Porter 2', 'Xcient'],
            'Mercedes-Benz': ['Actros', 'Arocs', 'Axor', 'Atego', 'Sprinter'],
            'Volvo': ['FH', 'FM', 'FMX'],
            'Scania': ['R 450', 'G 440', 'P 360'],
            'DAF': ['XF', 'CF'],
            'Iveco': ['S-Way', 'Stralis', 'Eurocargo', 'Daily'],
            'Sitrak': ['C7H', 'G7'],
            'GAZ': ['Gazelle Next', 'Gazelle Business', 'Gazon Next', 'GAZ-53'],
            'MAZ': ['5440', '5516', '6501'],
            'Kia': ['Bongo III'],
            'Hino': ['300', '500']
        },
        bus: {
            'Isuzu': ['Citiport', 'Novo', 'Novo Lux', 'Visigo', 'Turquoise', 'Grafic'],
            'Yutong': ['ZK6122H9', 'ZK6129H', 'ZK6118HGA', 'ZK6729D', 'E12'],
            'Higer': ['KLQ6129Q', 'KLQ6122', 'KLQ6728'],
            'Hyundai': ['County', 'Universe', 'Aero City', 'Solati'],
            'Mercedes-Benz': ['Sprinter', 'Tourismo', 'Travego', 'Citaro'],
            'Chevrolet': ['Damas'],
            'GAZ': ['Gazelle Next', 'Gazelle Business'],
            'King Long': ['XMQ6127', 'XMQ6900'],
            'Golden Dragon': ['XML6127', 'XML6102'],
            'MAN': ['Lion\'s City', 'Lion\'s Coach'],
            'Ford': ['Transit'],
            'Toyota': ['Hiace', 'Coaster'],
            'Zhongtong': ['LCK6122', 'LCK6809'],
            'Ankai': ['HFF6120', 'HFF6850'],
            'Iveco': ['Daily'],
            'PAZ': ['3205', '4234']
        },
        special_vehicles: {
            'Caterpillar': ['320D', '320 GC', '323', '330', '336', '950H', '966H', '980H', 'D6R', 'D8T', '140K', '428F', '432F'],
            'Komatsu': ['PC200-8', 'PC220', 'PC300', 'PC400', 'WA380', 'WA470', 'D65', 'D155', 'GD555'],
            'XCMG': ['XE215', 'XE370', 'XE490', 'ZL50GN', 'LW500FN', 'QY25K', 'QY50K', 'XCT25', 'GR215', 'XS143'],
            'SANY': ['SY215C', 'SY365H', 'SY500', 'STC250', 'STC500', 'SR155'],
            'Hyundai': ['R210W', 'R220LC-9', 'R300LC', 'HL757', 'HL770'],
            'JCB': ['3CX', '4CX', 'JS220', '531-70', '540-170'],
            'Hitachi': ['ZX200', 'ZX210', 'ZX330', 'ZX470'],
            'Shantui': ['SD16', 'SD22', 'SD32', 'L55', 'SG21'],
            'Liugong': ['CLG856H', 'CLG835', 'CLG922E', 'CLG4215'],
            'Doosan': ['DX225LCA', 'DX300', 'DX340', 'DL300', 'DL420'],
            'SDLG': ['LG956L', 'LG958L', 'E6210F', 'E6250'],
            'Zoomlion': ['ZTC250', 'ZTC500', 'ZE215', 'ZE330', 'LW500'],
            'Volvo': ['EC210', 'EC290', 'L120', 'L150', 'G940'],
            'Lonking': ['CDM855', 'CDM6225'],
            'Liebherr': ['LTM 1090', 'LTM 1100', 'R 924'],
            'Bobcat': ['S530', 'S650', 'T590'],
            'Case': ['580ST', '695', 'CX210'],
            'Hidromek': ['HMK 102B', 'HMK 220'],
            'Tadano': ['GR-500', 'ATF 100'],
            'Bomag': ['BW 213', 'BW 219'],
            'Heli': ['CPCD30', 'CPCD50'],
            'Hangcha': ['CPD20', 'CPCD30'],
            'Toyota': ['8FD25', '8FD30'],
            'KAMAZ': ['Ivanovets KS-45717', 'Galichanin KS-55713']
        },
        agricultural: {
            'Belarus (MTZ)': ['80.1', '82.1', '892', '920', '1021', '1221.2', '1523', '2022', '3022'],
            'TTZ': ['80.11', '811', '1030', 'TTZ-60'],
            'Case IH': ['Puma 185', 'Puma 210', 'Magnum 340', 'Farmall 120', 'Module Express 635', 'Axial-Flow 8250'],
            'Claas': ['Tucano 450', 'Tucano 570', 'Lexion 760', 'Dominator', 'Axion 850', 'Arion 640', 'Jaguar 940'],
            'New Holland': ['T7.270', 'T8.410', 'TD5.110', 'TC5.30', 'CX8.80'],
            'John Deere': ['6155M', '6M', '8R', '8370R', 'S770', 'CP690', 'W540'],
            'Lovol': ['TD824', 'TE904', 'TB1404', 'RG70'],
            'Rostselmash': ['Acros 585', 'Acros 595', 'Torum 785', 'Vector 410', 'RSM 2375'],
            'Agromash': ['MX-1.8 paxta terish', 'Seyalka'],
            'Massey Ferguson': ['MF 290', 'MF 7718', 'MF 8737'],
            'Kirovets': ['K-744', 'K-525'],
            'Kubota': ['M7060', 'L4508'],
            'Deutz-Fahr': ['Agrotron 6190'],
            'Fendt': ['724 Vario', '936 Vario'],
            'YTO': ['X1204', 'LX904']
        },
        machinery: {
            'Haas': ['VF-2', 'VF-4', 'ST-20'],
            'DMG Mori': ['CMX 1100 V', 'NLX 2500'],
            'Mazak': ['QTN 250', 'VCN 530C'],
            'Trumpf': ['TruLaser 3030', 'TruBend 5130'],
            'Bodor': ['i5', 'P3'],
            'Haitian': ['MA 2500', 'MA 3800'],
            'Biesse': ['Rover A'],
            'Homag': ['Edgeteq'],
            'Bystronic': ['ByStar Fiber'],
            'Amada': ['HG 1303'],
            'Okuma': ['Genos L300'],
            'Krones': ['Contiform'],
            'Stanko': ['16K20', '1K62']
        },
        equipment: {
            'Atlas Copco': ['GA 37', 'GA 75', 'XAS 97'],
            'Cummins': ['C150 D5', 'C500 D5'],
            'Caterpillar': ['DE200E0', 'DE550E0'],
            'Kaeser': ['ASD 35', 'SK 25'],
            'Aksa': ['APD 150', 'APD 500'],
            'Siemens': ['Sinamics', 'Simatic S7-1500'],
            'ABB': ['ACS580', 'Resibloc'],
            'Daikin': ['VRV IV', 'EWAD'],
            'Perkins': ['1106A'],
            'FG Wilson': ['P165', 'P500'],
            'Schneider Electric': ['Galaxy VS', 'Altivar'],
            'Huawei': ['FusionServer 2288H', 'UPS5000'],
            'Dell': ['PowerEdge R740', 'PowerEdge R750'],
            'Lincoln Electric': ['Invertec V350'],
            'ESAB': ['Origo Mig'],
            'Gree': ['GMV6'],
            'Midea': ['MDV V8']
        }
    };
    var BRANDS = {};
    Object.keys(MODELS).forEach(function (c) { BRANDS[c] = Object.keys(MODELS[c]); });
    /** Marka modellari: avval shu toifadan, bo'lmasa boshqa toifadagi o'sha markadan */
    function modelsOf(cat, brand) {
        if (!brand) return [];
        var k = U.key(brand), find = function (m) { var b = Object.keys(m || {}).filter(function (x) { return U.key(x) === k; })[0]; return b ? m[b] : null; };
        return find(MODELS[cat]) || Object.keys(MODELS).map(function (c) { return find(MODELS[c]); }).filter(Boolean)[0] || [];
    }
    var BODY = {
        car: ['Sedan', 'Xetchbek', 'Universal', 'Krossover', 'SUV (yo\'ltanlamas)', 'Miniven', 'Kupe', 'Pikap'],
        truck: ['Bortli', 'Tentli', 'Samosval', 'Furgon', 'Refrijerator', 'Shatakchi (tyagach)', 'Sisterna', 'Manipulyator'],
        bus: ['Mikroavtobus', 'Shahar avtobusi', 'Shaharlararo avtobus', 'Maktab avtobusi'],
        special_vehicles: ['Ekskavator', 'Ekskavator-yuklagich', 'Frontal yuklagich', 'Buldozer', 'Avtokran', 'Avtogreyder', 'Katok', 'Forklift (pogruzchik)', 'Beton aralashtirgich'],
        agricultural: ['Traktor', 'G\'alla kombayni', 'Paxta terish mashinasi', 'Seyalka', 'Purkagich', 'Pritsep'],
        machinery: ['Tokarlik dastgohi', 'Frezer (CNC)', 'Lazer kesish', 'Press', 'Qadoqlash liniyasi', 'Ishlab chiqarish liniyasi'],
        equipment: ['Generator', 'Kompressor', 'Transformator', 'Sovutish uskunasi', 'Payvandlash apparati', 'Server / IT uskuna']
    };
    var COLORS = ['Oq', 'Qora', 'Kumushrang', 'Kulrang', 'Ko\'k', 'Qizil', 'Yashil', 'Jigarrang', 'Sariq', 'Bej'];

    var FIELDS = [
        { key: 'brand', label: 'Marka', type: 'combo', options: function (cat) { return BRANDS[cat] || []; }, top: function (cat) { return TOP[cat] || 8; }, sec: 'main', span: 4, req: true, when: motor, fv: 'brand', csv: ['marka', 'brand', 'ishlab_chiqaruvchi', 'manufacturer', 'марка', 'производитель'] },
        { key: 'model', label: 'Model', type: 'combo', options: function (cat, rec) { return modelsOf(cat, rec && rec.brand); }, after: 'brand', sec: 'main', span: 4, req: true, when: motor, csv: ['model', 'модель'] },
        { key: 'year_made', label: 'Ishlab chiqarilgan yili', type: 'year', sec: 'main', span: 4, req: true, csv: ['yil', 'ishlab_chiqarilgan_yil', 'year_made', 'year', 'год выпуска', 'год'] },
        { key: 'body_type', label: 'Kuzov / turi', type: 'combo', options: function (cat) { return BODY[cat] || []; }, sec: 'specs', span: 4, csv: ['kuzov', 'turi', 'body_type', 'кузов', 'тип'] },
        { key: 'color', label: 'Rangi', type: 'combo', options: COLORS, sec: 'specs', span: 4, when: isVeh, csv: ['rangi', 'color', 'цвет'] },
        { key: 'mileage', label: 'Probeg', type: 'int', unit: 'km', sec: 'specs', span: 4, when: isVeh, csv: ['probeg', 'mileage', 'пробег'] },
        { key: 'hours', label: 'Moto-soat', type: 'int', unit: 'soat', sec: 'specs', span: 4, when: isMach, csv: ['moto_soat', 'motosoat', 'hours', 'моточасы'] },
        { key: 'engine_volume', label: 'Dvigatel hajmi', type: 'num', unit: 'l', dec: 1, sec: 'specs', span: 4, when: isVeh, csv: ['dvigatel', 'engine_volume', 'объем двигателя'] },
        { key: 'power', label: 'Quvvati', type: 'num', unit: 'o.k.', sec: 'specs', span: 4, when: function (c) { return !isEq(c); }, csv: ['quvvat', 'power', 'мощность', 'л.с.'] },
        { key: 'power_kw', label: 'Quvvati', type: 'num', unit: 'kVt', sec: 'specs', span: 4, when: isEq, csv: ['quvvat_kvt', 'power_kw', 'мощность квт'] },
        { key: 'fuel_type', label: 'Yoqilg\'i', type: 'select', options: FUEL, sec: 'specs', span: 4, when: motor, fv: 'fuel_type', csv: ['yoqilgi', 'fuel_type', 'fuel', 'топливо'] },
        { key: 'transmission', label: 'Uzatmalar qutisi', type: 'select', options: TRANS, sec: 'specs', span: 4, when: isVeh, fv: 'transmission', csv: ['uzatmalar_qutisi', 'kpp', 'transmission', 'кпп', 'коробка'] },
        { key: 'capacity', label: 'Yuk ko\'tarish', type: 'num', unit: 't', dec: 1, sec: 'specs', span: 4, when: function (c) { return c === 'truck' || c === 'special_vehicles'; }, csv: ['yuk_kotarish', 'capacity', 'грузоподъемность'] },
        { key: 'seats', label: 'O\'rindiqlar', type: 'int', sec: 'specs', span: 4, when: function (c) { return c === 'bus'; }, csv: ['orindiqlar', 'seats', 'мест'] },
        { key: 'quantity', label: 'Soni', type: 'num', sec: 'specs', span: 4, when: isEq, csv: ['soni', 'quantity', 'количество'] },
        { key: 'unit', label: 'O\'lchov birligi', type: 'select', options: UNITS, strict: true, sec: 'specs', span: 4, when: isEq, csv: ['birlik', 'unit', 'ед.изм'] },
        { key: 'condition', label: 'Texnik holati', type: 'select', options: CONDITION, strict: true, sec: 'state', span: 4, csv: ['holati', 'texnik_holati', 'condition', 'состояние'],
            match: function (t) { var k = U.key(t); if (/yangi|нов|new/.test(k)) return 'Yangi'; if (/alo|отлич/.test(k)) return 'A\'lo'; if (/qoniqarsiz|плох/.test(k)) return 'Qoniqarsiz'; if (/qoniqarli|средн|удовл/.test(k)) return 'Qoniqarli'; if (/tamir|ремонт|avariya|авар/.test(k)) return 'Ta\'mirtalab'; if (/yaxshi|хорош/.test(k)) return 'Yaxshi'; return null; } },
        { key: 'customs', label: 'Bojxonadan rasmiylashtirilgan', type: 'check', sec: 'state', span: 4, when: motor, csv: ['bojxona', 'customs', 'растаможен'] },
        { key: 'one_owner', label: 'Bitta egasi bo\'lgan', type: 'check', sec: 'state', span: 4, when: isVeh, csv: ['bitta_egasi', 'one_owner'] }
    ];

    var D = AB.D = {
        id: 'vehicles',
        storageKey: 'analog-texnika-v1',
        name: 'Qiyos — Mashina va texnika',
        brand: 'QIYOS',
        section: 'Mashina va texnika',
        order: 1,
        tagline: 'Avtotransport, maxsus texnika va uskunalar narxlari',
        siteIcon: 'truck',
        other: { label: 'Ko\'chmas mulk', icon: 'building', href: '../mulk/', order: 0 },
        map: false,
        unit: null,
        categories: CATS,
        category: function (id) { return byId[id] || CATS[0]; },
        categoryLabel: function (id) { return byId[id] ? byId[id].label : (id || '—'); },
        group: group,
        fields: FIELDS,
        WEAR: WEAR, BRANDS: BRANDS, MODELS: MODELS, modelsOf: modelsOf,
        sections: [
            { id: 'main', title: 'Asosiy', icon: 'file-text' },
            { id: 'specs', title: 'Texnik ko\'rsatkichlar', icon: 'gauge' },
            { id: 'state', title: 'Holati', icon: 'wrench' },
            { id: 'location', title: 'Joylashuv', icon: 'map-pin' },
            { id: 'price', title: 'Narx', icon: 'banknote' },
            { id: 'photos', title: 'Rasmlar', icon: 'image' }
        ],
        settings: { mileage_step: 1.0, hours_step: 1.5 },

        measure: function (a) { return isEq(a.category) && Number(a.quantity) > 0 ? Number(a.quantity) : 1; },
        measureLabel: function () { return 'Soni'; },
        title: function (a) {
            if (a.title) return a.title;
            var name = [a.brand, a.model].filter(Boolean).join(' ');
            return (name || (byId[a.category] ? byId[a.category].short : 'Texnika')) + (a.year_made ? ', ' + a.year_made : '');
        },
        searchText: function (a) { return [a.brand, a.model, a.body_type, a.color, a.condition, AB.Enum.label(FUEL, a.fuel_type)]; },
        specs: function (a) {
            var out = [];
            if (a.year_made) out.push(['calendar', a.year_made + ' y.']);
            if (a.mileage !== null && a.mileage !== undefined) out.push(['gauge', AB.F.n(a.mileage) + ' km']);
            if (a.hours) out.push(['timer', AB.F.n(a.hours) + ' m/s']);
            if (a.engine_volume) out.push(['zap', AB.F.n(a.engine_volume, 1) + ' l']);
            if (a.fuel_type) out.push(['fuel', AB.Enum.label(FUEL, a.fuel_type)]);
            if (a.transmission) out.push(['settings', AB.Enum.label(TRANS, a.transmission)]);
            if (a.capacity) out.push(['package', AB.F.n(a.capacity, 1) + ' t']);
            if (a.power && !a.engine_volume) out.push(['zap', AB.F.n(a.power) + ' o.k.']);
            if (a.quantity > 1) out.push(['boxes', AB.F.n(a.quantity) + ' ' + AB.Enum.label(UNITS, a.unit || 'pcs')]);
            if (a.condition) out.push(['sparkles', a.condition]);
            return out;
        },
        groupKey: function (r) { return r.category + '|' + U.key(r.brand) + '|' + U.key(r.model); },
        dupKey: function (r) { return [r.category, U.key(r.brand), U.key(r.model), r.year_made, r.mileage, r.price].join('|'); },
        filters: ['brand', 'fuel_type', 'transmission', 'condition'],
        ranges: [{ key: 'year_made', label: 'Yili' }, { key: 'mileage', label: 'Probeg, km' }],
        sorts: [['date', 'Eng yangi'], ['price', 'Narx: arzonidan'], ['-price', 'Narx: qimmatidan'], ['-year', 'Yili: yangisidan'], ['year', 'Yili: eskisidan'], ['mileage', 'Probeg: kamidan']],

        validate: function (d) {
            var e = [];
            if (motor(d.category)) {
                if (!U.has(d.brand)) e.push({ key: 'brand', msg: 'Markani kiriting.' });
                if (!U.has(d.model)) e.push({ key: 'model', msg: 'Modelni kiriting.' });
            } else if (!U.has(d.title)) e.push({ key: 'title', msg: 'Uskuna nomini kiriting.' });
            var y = U.num(d.year_made), now = new Date().getFullYear();
            if (!y) e.push({ key: 'year_made', msg: 'Ishlab chiqarilgan yilini kiriting.' });
            else if (y < 1950 || y > now + 1) e.push({ key: 'year_made', msg: 'Yil 1950–' + (now + 1) + ' oralig\'ida bo\'lsin.' });
            if (U.num(d.mileage) !== null && U.num(d.mileage) > 3000000) e.push({ key: 'mileage', msg: 'Probeg juda katta — kilometrda kiriting.' });
            return e;
        },
        normalize: function (o) {
            if (o.brand) { var hit = [].concat.apply([], Object.keys(BRANDS).map(function (k) { return BRANDS[k]; })).filter(function (b) { return U.key(b) === U.key(o.brand); })[0]; if (hit) o.brand = hit; }
            if (isEq(o.category) && !o.unit) o.unit = 'pcs';
        },

        csvExamples: [
            { category: '#Yengil avtomobil', deal: 'taklif', title: '', brand: 'Chevrolet', model: 'Cobalt', year_made: '2022', body_type: 'Sedan', color: 'Oq', mileage: '45 000', engine_volume: '1,5', fuel_type: 'Benzin / metan', transmission: 'Avtomat', condition: 'Yaxshi', region: 'Toshkent shahri', district: 'Chilonzor tumani', price: '12 800', currency: 'USD', listed_at: '15.11.2026' },
            { category: '#Maxsus texnika', deal: 'bitim', title: 'NAMUNA — # bilan boshlangan qator o\'qilmaydi', brand: 'Caterpillar', model: '320D', year_made: '2016', body_type: 'Ekskavator', hours: '9 800', power: '148', fuel_type: 'Dizel', condition: 'Qoniqarli', region: 'Navoiy viloyati', district: 'Zarafshon shahri', price: '1 150 000 000', currency: 'so\'m', usd_rate: '12 100', listed_at: '2026-09-20' }
        ],

        /** fair-valuejs ga: vehicles yoki assets jadvali ko'rinishi + analog ma'lumoti */
        toFV: function (a) {
            var c = AB.calc(a), cat = byId[a.category] || CATS[0];
            var common = { region_id: a.region_id, district_id: a.district_id, address: a.address, condition: a.condition, market_price_usd: c.usd !== null ? Math.round(c.usd) : null, market_price_uzs: c.uzs !== null ? Math.round(c.uzs) : null };
            var obj = cat.fv === 'vehicles'
                ? Object.assign({ table: 'vehicles', brand: a.brand, model: a.model, year_made: a.year_made, body_type: a.body_type, color: a.color, mileage: a.mileage, engine_volume: a.engine_volume, fuel_type: a.fuel_type, transmission: a.transmission }, common)
                : Object.assign({ table: 'assets', name: D.title(a), category: a.category, manufacturer: a.brand, model: a.model, year_made: a.year_made, quantity: a.quantity || 1, unit: a.unit || 'pcs' }, common);
            return {
                object: obj,
                analog: { status: 'ready', included: true, source: 'analog-bazasi', title: D.title(a), price: a.price, currency: a.currency, usd_rate: c.rate, price_uzs: c.uzs !== null ? Math.round(c.uzs) : null,
                    listed_at: a.listed_at, condition: a.condition, location: a.district_id ? Geo.districtName(a.district_id) : Geo.regionName(a.region_id), note: 'Qiyos #' + a.id }
            };
        }
    };

    /* ------------------------------------------------------------------ */
    /* Qiyosiy yondashuv                                                    */
    /* ------------------------------------------------------------------ */

    var Kit = AB.CompareKit;
    var wear = function (t) { return t && WEAR[t] !== undefined ? WEAR[t] : null; };

    /** Yillik eskirish, %: bazadagi narxlarning yoshga regressiyasi (model medianasiga nisbatan). */
    function depreciation(category) {
        var rows = AB.filter(AB.prepared(), { category: category }).filter(function (r) { return r.$.unit && r.year_made; });
        var rel = S.relative(rows);
        var now = new Date().getFullYear();
        var by = {};
        rel.forEach(function (x) { var k = D.groupKey(x.row); (by[k] = by[k] || []).push(x); });
        var pts = [];
        Object.keys(by).forEach(function (k) {
            var list = by[k];
            if (list.length < 3) return;
            var ym = S.mean(list.map(function (x) { return now - x.row.year_made; }));
            list.forEach(function (x) { pts.push([(now - x.row.year_made) - ym, Math.log(x.rel)]); });
        });
        var f = pts.length >= 12 ? S.fit(pts) : null;
        var def = byId[category] ? byId[category].dep : 10;
        if (!f || f.b >= 0) return { percent: def, auto: false, n: pts.length };
        return { percent: U.clamp((1 - Math.exp(f.b)) * 100, 2, 25), auto: true, n: pts.length };
    }
    D.depreciation = depreciation;

    D.compare = {
        fromAnalog: function (a) {
            return { category: a.category, region_id: a.region_id, district_id: a.district_id, brand: a.brand, model: a.model, year_made: a.year_made, mileage: a.mileage, hours: a.hours,
                condition: a.condition, fuel_type: a.fuel_type, transmission: a.transmission, quantity: a.quantity };
        },
        measure: function (s) { return D.measure(s); },
        ready: function (s) { return s.category && Number(s.year_made) > 1900 && (U.has(s.brand) || group(s.category) === 'equipment'); },
        run: function (subject, opts) {
            var st = AB.Store.settings();
            opts = Object.assign({ months: st.period, bargain: st.bargain, max: st.max_analogs, mileage_step: st.mileage_step, hours_step: st.hours_step, chosen: null }, opts || {});
            var date = subject.date || U.today();
            var dep = U.has(opts.dep) ? { percent: Number(opts.dep), auto: false } : depreciation(subject.category);
            var since = U.ago(opts.months), sYear = Number(subject.year_made), sWear = wear(subject.condition);
            var sBrand = U.key(subject.brand), sModel = U.key(subject.model);
            var all = AB.filter(AB.prepared(), { category: subject.category });
            var cands = all.filter(function (r) {
                if (!r.$.usable || (opts.exclude && r.id === opts.exclude)) return false;
                if (opts.deal && r.deal !== opts.deal) return false;
                return !(r.listed_at && r.listed_at < since);
            }).map(function (r) {
                var sameB = sBrand && U.key(r.brand) === sBrand, sameM = sameB && sModel && U.key(r.model) === sModel;
                var tier = sameM ? 0 : sameB ? 1 : 2;
                var d = 0;
                if (!sameB && sBrand) d += 1.2;
                if (!sameM && sModel) d += 0.6;
                if (sYear && r.year_made) d += 0.14 * Math.abs(sYear - r.year_made);
                if (U.has(subject.mileage) && U.has(r.mileage)) d += 0.35 * Math.abs(Math.log((Number(r.mileage) + 5000) / (Number(subject.mileage) + 5000)));
                if (U.has(subject.hours) && U.has(r.hours)) d += 0.35 * Math.abs(Math.log((Number(r.hours) + 500) / (Number(subject.hours) + 500)));
                if (sWear !== null && wear(r.condition) !== null) d += Math.abs(sWear - wear(r.condition)) / 50;
                if (subject.fuel_type && r.fuel_type && subject.fuel_type !== r.fuel_type) d += 0.15;
                if (subject.transmission && r.transmission && subject.transmission !== r.transmission) d += 0.1;
                if (subject.region_id && r.region_id !== Number(subject.region_id)) d += 0.08;
                var age = r.listed_at ? Math.max(0, U.months(r.listed_at, date)) : 12;
                d += 0.15 * age / 12;
                return { row: r, tier: tier, km: null, score: Math.round(100 * Math.exp(-d)), age: age };
            });
            cands.sort(function (a, b) { return a.tier !== b.tier ? a.tier - b.tier : b.score - a.score; });
            // Avval eng yaqin daraja (shu model, bo'lmasa shu marka); kam bo'lsa — 3 tagacha keyingilar bilan to'ldiriladi.
            var chosen;
            if (opts.chosen) chosen = cands.filter(function (c) { return opts.chosen.indexOf(c.row.id) >= 0; });
            else if (!cands.length) chosen = [];
            else {
                var best = cands[0].tier;
                chosen = cands.filter(function (c) { return c.tier === best; }).slice(0, opts.max);
                if (chosen.length < 3) chosen = chosen.concat(cands.filter(function (c) { return c.tier !== best; }).slice(0, 3 - chosen.length));
            }
            var rows = chosen.map(function (c) {
                var r = c.row, steps = [];
                steps.push(Kit.bargain(r, opts.bargain));
                steps.push(Kit.market(r, date, opts.index));
                var dy = sYear && r.year_made ? r.year_made - sYear : 0;
                steps.push({ key: 'age', label: 'Yoshi (ishlab chiqarilgan yili)', percent: dy ? (Math.pow(1 - dep.percent / 100, dy) - 1) * 100 : 0, note: (r.year_made || '—') + ' → ' + (sYear || '—') + (dy ? ' · ' + dep.percent.toFixed(1) + ' %/yil' : '') });
                var mil = U.has(subject.mileage) && U.has(r.mileage) ? (Number(r.mileage) - Number(subject.mileage)) / 10000 * Number(opts.mileage_step || 0) : 0;
                if (group(subject.category) === 'vehicle') steps.push({ key: 'mileage', label: 'Probeg', percent: U.clamp(mil, -30, 30), note: U.has(r.mileage) ? AB.F.n(r.mileage) + ' → ' + AB.F.n(subject.mileage) + ' km' : 'ma\'lumot yo\'q' });
                var hrs = U.has(subject.hours) && U.has(r.hours) ? (Number(r.hours) - Number(subject.hours)) / 1000 * Number(opts.hours_step || 0) : 0;
                if (group(subject.category) === 'machine') steps.push({ key: 'hours', label: 'Moto-soat', percent: U.clamp(hrs, -30, 30), note: U.has(r.hours) ? AB.F.n(r.hours) + ' → ' + AB.F.n(subject.hours) + ' soat' : 'ma\'lumot yo\'q' });
                var aWear = wear(r.condition);
                steps.push({ key: 'condition', label: 'Texnik holati', percent: sWear !== null && aWear !== null ? -(sWear - aWear) : 0, note: (r.condition || '—') + ' → ' + (subject.condition || '—') });
                var res = Kit.apply(r.$.unit, steps);
                return Object.assign({ row: r, km: null, tier: c.tier, score: c.score, steps: steps, base: r.$.unit }, res);
            });
            var warn = [];
            if (sBrand && !cands.some(function (c) { return c.tier <= 1; })) warn.push('Bazada shu markadagi analog yo\'q — boshqa markalar bilan taqqoslandi, natijani ehtiyotkorlik bilan oling.');
            var out = Kit.finish(rows, D.measure(subject), warn);
            out.candidates = cands; out.dep = dep;
            out.homeText = 'Yillik eskirish: <b>' + dep.percent.toFixed(1) + ' %</b>' + (dep.auto ? ' (bazadagi ' + dep.n + ' ta narxdan)' : ' (odatiy qiymat)');
            return out;
        }
    };

})();
