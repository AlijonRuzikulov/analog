// Sayt skriptlari (js/*.js) `window.AB` ga yoziladi — Worker ichida `window` yo'q, shuning uchun globalThis.
globalThis.window = globalThis;
