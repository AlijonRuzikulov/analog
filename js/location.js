/*
 * Joylashuv — fair-valuejs qo'shish formasidagi kabi:
 *   kichik xarita (OSM / GRAYSCALE, qidiruv tugmasi, suriladigan belgi);
 *   viloyat → tuman → mo'ljal: tumanning mo'ljallari ro'yxatda (lotincha), yozib saralanadi;
 *   mo'ljal tanlanganda xaritada o'zi topiladi va belgilanadi;
 *   nuqta qo'yilganda manzil, viloyat va tuman (bo'sh bo'lsa) o'zi to'ldiriladi.
 * Koordinatalar yashirin maydonlarda — qo'lda yozilmaydi.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, esc = U.esc;

    /* ---------- Kirill → lotin (fair-valuejs FV.toLatin) --------------- */

    var LATIN = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': 'g‘', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y',
        'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ў': 'o‘', 'ф': 'f',
        'х': 'x', 'ҳ': 'h', 'ц': 's', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '’', 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya' };
    var CYR_VOWELS = 'аеёиоуўэюя';
    var isLetter = function (c) { return c !== '' && c.toLowerCase() !== c.toUpperCase(); };
    var isUpper = function (c) { return isLetter(c) && c === c.toUpperCase(); };
    var isLower = function (c) { return isLetter(c) && c === c.toLowerCase(); };

    function toLatin(text) {
        var chars = Array.from(String(text === null || text === undefined ? '' : text)), out = '';
        chars.forEach(function (ch, i) {
            var lower = ch.toLowerCase();
            if (LATIN[lower] === undefined) { out += ch; return; }
            var prev = (chars[i - 1] || '').toLowerCase();
            var afterVowel = prev !== '' && (CYR_VOWELS.indexOf(prev) >= 0 || prev === 'ъ' || prev === 'ь');
            var latin;
            if (lower === 'е') latin = (prev === '' || !isLetter(prev) || afterVowel) ? 'ye' : 'e';
            else if (lower === 'ц') latin = prev !== '' && CYR_VOWELS.indexOf(prev) >= 0 ? 'ts' : 's';
            else latin = LATIN[lower];
            if (ch !== lower && latin !== '') {
                var next = chars[i + 1] || '', before = chars[i - 1] || '';
                var upperWord = isUpper(next) || (isUpper(before) && !isLower(next));
                latin = upperWord ? latin.toUpperCase() : latin.charAt(0).toUpperCase() + latin.slice(1);
            }
            out += latin;
        });
        return out;
    }
    AB.toLatin = toLatin;

    // Qidiruv kaliti: kichik harf, tutuq belgisiz, kirill → lotin ("Чорсу" ham, "chorsu" ham topiladi).
    var FOLD = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y',
        'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ў': 'o', 'ф': 'f',
        'х': 'x', 'ҳ': 'h', 'ц': 's', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya' };
    function searchable(text) {
        return String(text || '').toLowerCase().replace(/[‘’ʻʼ'`´]/g, '').replace(/[а-яёғқўҳ]/g, function (c) { return FOLD[c]; });
    }
    AB.searchable = searchable;

    /* ---------- Mo'ljallar ------------------------------------------------ */

    /** Tumanning mo'ljallari: avval bazada ishlatilganlari (xaritadagi nuqtasi bilan), keyin tuman ro'yxati. */
    function landmarksOf(did) {
        var seen = {}, out = [];
        var add = function (name, point) {
            name = String(name || '').trim();
            var k = searchable(name);
            if (!k || seen[k]) { if (k && point && !seen[k].point) seen[k].point = point; return; }
            seen[k] = { name: name, point: point || null };
            out.push(seen[k]);
        };
        AB.Store.all().filter(function (a) { return a.district_id === Number(did) && U.has(a.landmark); })
            .sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); })
            .forEach(function (a) { add(a.landmark, U.has(a.lat) && U.has(a.lng) ? { lat: Number(a.lat), lng: Number(a.lng) } : null); });
        var used = out.length;
        ((window.FV_LANDMARKS || {})[did] || []).forEach(function (n) { add(toLatin(n)); });
        out.used = used;
        return out;
    }
    AB.landmarksOf = landmarksOf;

    /* ---------- OpenStreetMap qidiruvi (Nominatim) ------------------------ */

    var OSM = 'https://nominatim.openstreetmap.org/';
    function ask(path, params) {
        var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
        return fetch(OSM + path + '?' + q, { headers: { Accept: 'application/json' } }).then(function (r) {
            if (!r.ok) throw new Error('Xarita xizmati javob bermadi (' + r.status + ').');
            return r.json();
        });
    }
    function search(q) {
        return ask('search', { format: 'jsonv2', limit: 6, countrycodes: 'uz', 'accept-language': 'uz,ru', q: q }).then(function (list) {
            return (Array.isArray(list) ? list : []).map(function (p) { return { lat: Number(p.lat), lng: Number(p.lon), label: toLatin(p.display_name) }; });
        });
    }
    function reverse(lat, lng) {
        return ask('reverse', { format: 'jsonv2', lat: lat, lon: lng, zoom: 18, addressdetails: 1, 'accept-language': 'uz,ru' });
    }
    // Qisqa manzil: mahalla / ko'cha, uy.
    function shortAddress(res) {
        var a = (res && res.address) || {};
        var street = a.road || a.pedestrian || a.residential || a.footway || '';
        var place = a.neighbourhood || a.quarter || a.suburb || a.hamlet || a.village || '';
        var parts = [];
        if (place && place !== street) parts.push(place);
        if (street) parts.push(street + (a.house_number ? ', ' + a.house_number : ''));
        if (!parts.length && res && res.name) parts.push(res.name);
        if (!parts.length && res && res.display_name) parts = res.display_name.split(',').slice(0, 2).map(function (s) { return s.trim(); });
        return toLatin(parts.join(', '));
    }
    // OSM viloyat kodi (ISO 3166-2) → bazadagi viloyat id si.
    var ISO_REGION = { 'UZ-TK': 1, 'UZ-TO': 2, 'UZ-AN': 3, 'UZ-BU': 4, 'UZ-FA': 5, 'UZ-JI': 6, 'UZ-XO': 7, 'UZ-NG': 8, 'UZ-NW': 9,
        'UZ-QA': 10, 'UZ-SA': 11, 'UZ-SI': 12, 'UZ-SU': 13, 'UZ-QR': 14 };
    // Nuqtaning tumani: OSM javobidagi nomlardan (avval tuman, keyin shahar), bo'lmasa eng yaqin tuman markazi.
    function districtAt(res, lat, lng, rid) {
        var a = (res && res.address) || {}, p = { lat: lat, lng: lng };
        var osmRegion = ISO_REGION[a['ISO3166-2-lvl4']] || null;
        if (!rid && osmRegion) rid = osmRegion;
        var texts = [a.city_district, a.district, a.county, a.city, a.town, a.municipality, a.suburb].filter(Boolean);
        for (var i = 0; i < texts.length; i++) {
            var did = Geo.matchDistrict(texts[i], rid) || Geo.matchDistrict(toLatin(texts[i]), rid);
            var km = did ? Geo.km(p, Geo.center(did)) : null;
            if (km !== null && km < 40) return did;
        }
        var best = null, bestKm = Infinity;
        (rid ? Geo.districtsOf(rid) : Geo.allDistricts()).forEach(function (d) {
            var km = Geo.km(p, Geo.center(d.id));
            if (km !== null && km < bestKm) { bestKm = km; best = d.id; }
        });
        return bestKm < 80 ? best : null;
    }

    /* ---------- Belgilash ------------------------------------------------- */

    /** Formadagi xarita bloki: yashirin lat/lng + kichik xarita (fair-valuejs O.mapPicker(item, true)). */
    AB.mapPickerHtml = function (v) {
        return '<input type="hidden" name="lat" id="f-lat" value="' + esc(U.has(v.lat) ? v.lat : '') + '">' +
            '<input type="hidden" name="lng" id="f-lng" value="' + esc(U.has(v.lng) ? v.lng : '') + '">' +
            '<div class="field span-12 map-picker map-compact" data-map-picker>' +
            '<div class="map-search" hidden data-map-search-box><input class="input" type="search" data-map-query autocomplete="off" placeholder="Manzilni toping: shahar, ko\'cha, uy" aria-label="Manzilni topish">' +
            '<button type="button" class="btn btn-sm" data-map-find>' + AB.icon('search', 14) + ' Topish</button></div>' +
            '<div class="map-results" data-map-results hidden></div>' +
            '<div class="map-canvas" data-map-canvas aria-label="Xarita"></div>' +
            '<p class="field-error" data-map-error hidden>Xarita foni yuklanmadi (xarita serveri javob bermadi). Nuqtani baribir belgilash mumkin.</p>' +
            '<p class="field-hint map-note" data-map-note></p></div>';
    };

    /**
     * form: region_id, district_id, landmark, address, lat, lng maydonlari bor forma.
     * onChange: hudud yoki nuqta o'zgarganda (tezkor tekshiruv uchun).
     */
    AB.locationPicker = function (form, onChange) {
        var box = form.querySelector('[data-map-picker]');
        var regionSel = form.region_id, districtSel = form.district_id, landmark = form.landmark, address = form.address;
        var lat = form.lat, lng = form.lng;
        var note = box.querySelector('[data-map-note]');
        var changed = function () { if (onChange) onChange(); };
        var hasPoint = function () { return U.has(lat.value) && U.has(lng.value) && isFinite(lat.value) && isFinite(lng.value); };
        var autoAddress = !U.has(address.value);   // manzil bo'sh bo'lsa — nuqtadan o'zi yoziladi (qo'lda o'zgartirilguncha)
        var pinnedByHand = hasPoint();             // qo'lda qo'yilgan nuqta mo'ljal tanlanganda surilmaydi
        address.addEventListener('input', function () { autoAddress = !U.has(address.value); });

        /* Xarita */
        var map = null, marker = null;
        if (window.L) {
            var start = hasPoint() ? [Number(lat.value), Number(lng.value)] : null;
            var dc = !start && districtSel.value ? Geo.center(Number(districtSel.value)) : null;
            map = L.map(box.querySelector('[data-map-canvas]'), { scrollWheelZoom: false })
                .setView(start || (dc ? [dc.lat, dc.lng] : [41.3111, 69.2797]), start ? 16 : dc ? zoomFor(districtSel.value) : 6);
            map.attributionControl.setPrefix('Leaflet');
            var url = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attr = '© OpenStreetMap';
            var tiles = L.tileLayer(url, { maxZoom: 19, attribution: attr }).addTo(map);
            L.control.layers({ OSM: tiles, GRAYSCALE: L.tileLayer(url, { maxZoom: 19, attribution: attr, className: 'map-tiles-grey' }) }, null, { position: 'topleft', collapsed: false }).addTo(map);
            var searchBox = box.querySelector('[data-map-search-box]');
            var SearchButton = L.Control.extend({
                options: { position: 'topleft' },
                onAdd: function () {
                    var b = L.DomUtil.create('button', 'map-search-button leaflet-bar');
                    b.type = 'button'; b.title = 'Manzilni topish'; b.setAttribute('aria-label', b.title);
                    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
                    L.DomEvent.disableClickPropagation(b);
                    L.DomEvent.on(b, 'click', function () {
                        searchBox.hidden = !searchBox.hidden;
                        if (searchBox.hidden) results.hidden = true; else query.focus();
                    });
                    return b;
                }
            });
            new SearchButton().addTo(map);
            tiles.once('tileerror', function () { box.querySelector('[data-map-error]').hidden = false; });
            if (start) place(L.latLng(start[0], start[1]), false);
            map.on('click', function (e) { pinnedByHand = true; put(e.latlng, false); });
        } else {
            box.querySelector('[data-map-canvas]').innerHTML = '<p class="empty-note">Xarita kutubxonasi yuklanmadi.</p>';
        }

        function zoomFor(did) { return Geo.isCity(Number(did)) || Number(regionSel.value) === 1 ? 12 : 11; }
        function place(point, zoomIn) {
            if (!map) return;
            if (!marker) {
                marker = L.marker(point, { draggable: true, icon: L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [28, 40], iconAnchor: [14, 40] }) }).addTo(map);
                marker.on('dragend', function () { pinnedByHand = true; put(marker.getLatLng(), false, true); });
            } else marker.setLatLng(point);
            if (zoomIn) map.setView(point, Math.max(map.getZoom(), 16));
        }
        /** Nuqtani qo'yish va undan manzil / hududni to'ldirish. */
        var asked = 0;
        function put(point, zoomIn, moved) {
            if (!moved) place(point, zoomIn);
            lat.value = point.lat.toFixed(6);
            lng.value = point.lng.toFixed(6);
            changed();
            var mine = ++asked;
            var needArea = !regionSel.value || !districtSel.value;
            if (!autoAddress && !needArea) return;
            reverse(point.lat, point.lng).then(function (res) {
                if (mine !== asked) return;
                fill(res, point);
            }, function () { if (mine === asked) fill(null, point); });
        }
        function fill(res, point) {
            if (!regionSel.value || !districtSel.value) {
                var did = districtAt(res, point.lat, point.lng, regionSel.value ? Number(regionSel.value) : null);
                if (did) {
                    var d = Geo.district(did);
                    if (!regionSel.value) { regionSel.value = d.region_id; districtSel.innerHTML = AB.districtOptions(d.region_id, '', '— tanlang —'); }
                    if (!districtSel.value && String(d.region_id) === String(regionSel.value)) { districtSel.value = did; loadLandmarks(); }
                    changed();
                }
            }
            if (autoAddress && res) {
                var text = shortAddress(res);
                if (text) { address.value = text; autoAddress = true; flash(address); }
            }
        }
        function flash(input) { input.classList.add('is-auto'); setTimeout(function () { input.classList.remove('is-auto'); }, 1200); }

        /* Manzil qidiruvi (xaritadagi lupa) */
        var query = box.querySelector('[data-map-query]'), results = box.querySelector('[data-map-results]'), find = box.querySelector('[data-map-find]');
        function showPlaces(places) {
            results.innerHTML = places.length ? '' : '<p class="muted">Hech narsa topilmadi. Shahar, ko\'cha va uyni yozing yoki nuqtani xaritada belgilang.</p>';
            results.hidden = false;
            places.forEach(function (p) {
                var b = document.createElement('button');
                b.type = 'button'; b.className = 'map-result'; b.textContent = p.label;
                b.addEventListener('click', function () { pinnedByHand = true; put(L.latLng(p.lat, p.lng), true); results.hidden = true; searchBox.hidden = true; });
                results.appendChild(b);
            });
        }
        // Birinchi natija bergan so'rov (eng torroqdan boshlab).
        function searchAll(queries) {
            queries = queries.filter(function (q) { return q.trim().length >= 3; });
            if (!queries.length) return Promise.resolve([]);
            find.disabled = true;
            var next = function (i) {
                return search(queries[i]).then(function (places) { return places.length || i === queries.length - 1 ? places : next(i + 1); });
            };
            return next(0).then(function (places) { find.disabled = false; return places; }, function (err) { find.disabled = false; throw err; });
        }
        function runSearch() {
            searchAll([query.value.trim()]).then(showPlaces, function (err) { results.hidden = false; results.textContent = err.message; });
        }
        find.addEventListener('click', runSearch);
        query.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });

        /* Mo'ljal ro'yxati (combobox) */
        var wrap = document.createElement('div');
        wrap.className = 'input-wrap combo';
        landmark.parentNode.insertBefore(wrap, landmark);
        wrap.appendChild(landmark);
        var list = document.createElement('div');
        list.className = 'combo-list landmark-list';
        list.id = 'f-landmark-list';
        list.setAttribute('role', 'listbox');
        list.tabIndex = -1;
        list.hidden = true;
        wrap.appendChild(list);
        var status = document.createElement('p');
        status.className = 'field-hint landmark-status';
        wrap.after(status);
        var found = document.createElement('p');
        found.className = 'field-hint landmark-found';
        status.after(found);
        landmark.setAttribute('role', 'combobox');
        landmark.setAttribute('aria-autocomplete', 'list');
        landmark.setAttribute('aria-controls', list.id);
        landmark.setAttribute('aria-expanded', 'false');
        landmark.setAttribute('autocomplete', 'off');

        var all = [], shown = [], focused = -1, quiet = false;
        function close() { list.hidden = true; list.innerHTML = ''; focused = -1; landmark.setAttribute('aria-expanded', 'false'); }
        function reveal() {
            var opts = list.querySelectorAll('.combo-option');
            opts.forEach(function (o, i) { o.classList.toggle('is-focused', i === focused); });
            var o = opts[focused];
            if (!o) return;
            if (o.offsetTop < list.scrollTop) list.scrollTop = o.offsetTop - 6;
            else if (o.offsetTop + o.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = o.offsetTop + o.offsetHeight - list.clientHeight + 6;
        }
        function open(everything) {
            if (!all.length) { close(); return; }
            var q = everything ? '' : searchable(landmark.value.trim());
            var current = landmark.value.trim().toLowerCase();
            shown = q ? all.filter(function (it) { return searchable(it.name).indexOf(q) !== -1; }) : all;
            if (shown.length > 400) shown = shown.slice(0, 400);
            focused = -1;
            list.innerHTML = shown.length ? shown.map(function (it, i) {
                var on = it.name.toLowerCase() === current;
                if (on) focused = i;
                return '<button type="button" tabindex="-1" class="combo-option' + (on ? ' is-current' : '') + '" role="option" aria-selected="' + on + '" data-i="' + i + '">' +
                    esc(it.name) + (it.used ? ' <small>bazada bor</small>' : '') + '</button>';
            }).join('') : '<div class="combo-empty">Ro\'yxatda bunday mo\'ljal yo\'q — shunday yozib qoldirish mumkin.</div>';
            list.hidden = false;
            landmark.setAttribute('aria-expanded', 'true');
            if (focused >= 0) reveal(); else list.scrollTop = 0;
        }
        function pick(i) {
            var it = shown[i];
            if (!it) return;
            landmark.value = it.name;
            close();
            quiet = true;
            if (document.activeElement !== landmark) landmark.focus();
            landmark.dispatchEvent(new Event('change', { bubbles: true }));
            quiet = false;
        }
        function move(step) {
            if (list.hidden) { open(true); return; }
            if (!shown.length) return;
            focused = focused < 0 ? (step > 0 ? 0 : shown.length - 1) : Math.max(0, Math.min(shown.length - 1, focused + step));
            reveal();
        }
        landmark.addEventListener('focus', function () { if (!quiet) open(true); });
        landmark.addEventListener('mousedown', function () { if (list.hidden && document.activeElement === landmark) open(true); });
        landmark.addEventListener('input', function () { if (!quiet) open(false); });
        landmark.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
            else if ((e.key === 'PageDown' || e.key === 'PageUp') && !list.hidden) { e.preventDefault(); move(e.key === 'PageDown' ? 8 : -8); }
            else if (e.key === 'Enter' && !list.hidden && focused >= 0) { e.preventDefault(); pick(focused); }
            else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
        });
        list.addEventListener('mousedown', function (e) {
            var o = e.target.closest('.combo-option');
            if (o) { e.preventDefault(); pick(+o.dataset.i); }
        });
        var leave = function () { setTimeout(function () { if (document.activeElement !== landmark && !list.contains(document.activeElement)) close(); }, 0); };
        landmark.addEventListener('blur', leave);
        list.addEventListener('focusout', leave);

        function loadLandmarks() {
            if (!districtSel.value) { all = []; status.textContent = 'Avval tuman / shaharni tanlang — uning mo\'ljallari ro\'yxatda chiqadi.'; return; }
            all = landmarksOf(Number(districtSel.value)).map(function (it, i, arr) { return { name: it.name, point: it.point, used: i < arr.used }; });
            status.textContent = all.length ? all.length + ' ta mo\'ljal: ro\'yxatdan tanlang yoki yozing.' : 'Bu tuman uchun ro\'yxat yo\'q — mo\'ljalni yozing.';
            if (document.activeElement === landmark) open(true); else close();
        }

        // Mo'ljal yozilgach xaritada topiladi: tuman va viloyat bilan, keyin viloyat bilan, keyin o'zi.
        landmark.addEventListener('change', function () {
            var text = landmark.value.trim();
            found.textContent = '';
            if (text.length < 3) return;
            var known = all.filter(function (it) { return it.point && it.name.toLowerCase() === text.toLowerCase(); })[0];
            if (known) {
                if (!pinnedByHand) put(L.latLng(known.point.lat, known.point.lng), true);
                found.textContent = 'Xaritada belgilandi: ' + known.name + ' (bazadagi analog nuqtasi)';
                return;
            }
            var nameOf = function (sel) { return sel.value && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text.trim() : ''; };
            var district = nameOf(districtSel), region = nameOf(regionSel);
            var queries = [[text, district, region], [text, region], [text]].map(function (p) { return p.filter(Boolean).join(', '); })
                .filter(function (q, i, arr) { return arr.indexOf(q) === i; });
            query.value = queries[0];
            found.textContent = 'Xaritadan qidirilmoqda…';
            searchAll(queries).then(function (places) {
                if (landmark.value.trim() !== text) return;
                if (!places.length) { found.textContent = 'Mo\'ljal xaritada topilmadi: nuqtani xaritada o\'zingiz belgilang.'; return; }
                if (!pinnedByHand) put(L.latLng(places[0].lat, places[0].lng), true);
                found.textContent = 'Xaritada belgilandi: ' + places[0].label;
                if (places.length > 1) { searchBox.hidden = false; showPlaces(places); }
            }, function (err) { found.textContent = err.message + ' Nuqtani xaritada belgilang.'; });
        });

        /* Viloyat / tuman */
        regionSel.addEventListener('change', function () {
            districtSel.innerHTML = AB.districtOptions(regionSel.value, '', '— tanlang —');
            loadLandmarks(); changed();
        });
        districtSel.addEventListener('change', function () {
            loadLandmarks(); changed();
            if (map && !hasPoint() && districtSel.value) { var c = Geo.center(Number(districtSel.value)); if (c) map.setView([c.lat, c.lng], zoomFor(districtSel.value)); }
        });
        loadLandmarks();
        return { map: map };
    };
})();
