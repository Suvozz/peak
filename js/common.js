/* ============================================================
   Общий код страниц: онлайн-статус, поиск игроков.

   Два режима работы (задаётся в js/config.js):
   1. Режим репозитория (по умолчанию, для GitHub Pages): сайт
      читает файл data/stats.json из того же репозитория — все
      «эндпоинты» API отдаются из этого снимка. Работает всегда,
      пока сайт доступен; актуальность — до интервала публикации
      плагина (см. github.interval-seconds в config.yml).
   2. Режим прямого API: window.API_BASE = "http://адрес:8085" —
      запросы идут напрямую к плагину (только для http-сайта,
      иначе браузер блокирует обращение к http как небезопасному).
   ============================================================ */

const API_BASE = (typeof window.API_BASE !== "undefined" && window.API_BASE)
    ? window.API_BASE.replace(/\/+$/, "")
    : (localStorage.getItem("api_base") || "").replace(/\/+$/, "");

/** Кэш снимка data/stats.json (режим репозитория). */
let snapshotPromise = null;

function loadSnapshot() {
    if (!snapshotPromise) {
        // t= — обход кэша CDN GitHub Pages (снимок меняется не чаще интервала)
        snapshotPromise = fetch("data/stats.json?t=" + Date.now(), { cache: "no-store" })
            .then(res => {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            })
            .catch(err => {
                snapshotPromise = null; // даём повторить попытку
                throw err;
            });
    }
    return snapshotPromise;
}

/** Ответ на «эндпоинт» из снимка data/stats.json. */
function fromSnapshot(snap, path) {
    const qIndex = path.indexOf("?");
    const endpoint = qIndex >= 0 ? path.slice(0, qIndex) : path;
    const query = qIndex >= 0 ? path.slice(qIndex + 1) : "";
    const players = snap.players || [];
    const events = snap.events || [];
    // Один ник — одна строка в топе: у ника бывает два UUID (смена
    // режима авторизации), оставляем запись с бо́льшим ELO (список
    // уже отсортирован по убыванию).
    const seen = new Set();
    const unique = players.filter(p => {
        const key = (p.name || "").toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    switch (endpoint) {
        case "/api/status":
            return snap.status || {};
        case "/api/leaderboard":
            return { players: unique };
        case "/api/players":
            return { players: unique.map(p => ({ name: p.name, uuid: p.uuid })) };
        case "/api/events":
            return { events };
        case "/api/player": {
            const params = new URLSearchParams(query);
            const name = (params.get("name") || "").toLowerCase();
            const uuid = params.get("uuid") || "";
            let found = null;
            if (uuid) {
                found = players.find(p => p.uuid === uuid) || null;
            } else if (name) {
                found = players.find(p => (p.name || "").toLowerCase() === name) || null;
            }
            if (!found) return { found: false };
            // История: из последних ивентов, где игрок был в составе команды.
            // Состав: «uuid|ник|киллы|смерти,…»; ищем по UUID, а если он
            // сменился — по нику (старые записи — «uuid|ник», киллов нет).
            const history = [];
            for (const e of events) {
                for (const r of (e.results || [])) {
                    const entries = (r.players || "").split(",");
                    const entry = entries.find(s => s.startsWith(found.uuid + "|"))
                        || entries.find(s => {
                            const p = s.split("|");
                            return p.length >= 2
                                && (p[1] || "").toLowerCase() === (found.name || "").toLowerCase();
                        });
                    if (!entry) continue;
                    const parts = entry.split("|");
                    const hasKd = parts.length >= 4;
                    history.push({
                        ended: e.ended, team: r.team, place: r.place,
                        points: r.points, eloDelta: r.eloDelta,
                        kills: hasKd ? Number(parts[2]) || 0 : undefined,
                        deaths: hasKd ? Number(parts[3]) || 0 : undefined
                    });
                    break; // в ивенте игрок играет за одну команду
                }
            }
            history.sort((a, b) => b.ended - a.ended);
            return { found: true, ...found, history };
        }
        default:
            throw new Error("Неизвестный эндпоинт: " + endpoint);
    }
}

/** Запрос к API: напрямую (API_BASE) или из снимка репозитория. */
async function api(path) {
    if (API_BASE) {
        const res = await fetch(API_BASE + path, { cache: "no-store" });
        if (!res.ok) {
            throw new Error("HTTP " + res.status);
        }
        return res.json();
    }
    return fromSnapshot(await loadSnapshot(), path);
}

/** Безопасное получение значения из query (?name=… / ?uuid=…). */
function queryParam(key) {
    return new URLSearchParams(location.search).get(key) || "";
}

/** Форматирование числа с разделителями разрядов (1 140). */
function fmt(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return "—";
    return Number(n).toLocaleString("ru-RU");
}

/** Форматирование даты из ISO/epoch в «4 дек. 2026». */
function fmtDate(d) {
    if (!d) return "—";
    const date = typeof d === "number" ? new Date(d) : new Date(d);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("ru-RU", {
        day: "numeric", month: "short", year: "numeric"
    });
}

/** Форматирование даты и времени. */
function fmtDateTime(d) {
    if (!d) return "—";
    const date = typeof d === "number" ? new Date(d) : new Date(d);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("ru-RU", {
        day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit"
    });
}

/** Скин-аватар игрока (mc-heads.net, как на эталонных сайтах). */
function headUrl(uuidOrName, size) {
    const id = encodeURIComponent(uuidOrName || "Steve");
    return "https://mc-heads.net/avatar/" + id + "/" + (size || 64);
}

/** Полный скин игрока. */
function skinUrl(uuidOrName) {
    const id = encodeURIComponent(uuidOrName || "Steve");
    return "https://mc-heads.net/player/" + id + "/180";
}

/* Глобальный фолбэк аватаров mc-heads: у некоторых аккаунтов запрос
   по UUID зависает у mc-heads — тогда пробуем по нику (alt картинки),
   затем показываем Steve. Ловим error в фазе capture, т.к. он не всплывает. */
document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG") return;
    const m = (img.src || "").match(/mc-heads\.net\/avatar\/([^/?]+)\/(\d+)/);
    if (!m) return;
    const id = decodeURIComponent(m[1]);
    const size = m[2];
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const name = (img.alt || "").trim();
    if (img.dataset.fb !== "1") {
        img.dataset.fb = "1";
        if (isUuid && name && name !== id) {
            img.src = headUrl(name, size); // повтор по нику
        } else {
            img.src = headUrl("Steve", size);
        }
        return;
    }
    if (img.dataset.fb !== "2") {
        img.dataset.fb = "2";
        img.src = headUrl("Steve", size);
    }
}, true);

/** KDR с двумя знаками. */
function fmtKdr(kills, deaths) {
    if (deaths === 0) return kills > 0 ? kills.toFixed(2) : "0.00";
    return (kills / deaths).toFixed(2);
}

/** HTML-экранирование. */
function esc(s) {
    return String(s ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

/* ---------------- Онлайн в шапке ---------------- */

async function initOnline() {
    const pill = document.getElementById("online-pill");
    const text = document.getElementById("online-text");
    const infoOnline = document.getElementById("info-online");
    const infoTotal = document.getElementById("info-players-total");
    if (!pill && !infoOnline) return;

    try {
        const s = await api("/api/status");
        const online = s.online ?? 0;
        const max = s.max ?? "?";
        if (text) text.textContent = online + " / " + max + " онлайн";
        if (infoOnline) infoOnline.textContent = online + " / " + max;
        if (infoTotal) {
            infoTotal.textContent = "Игроков с статистикой: " + fmt(s.players ?? 0);
        }
        const ip = document.getElementById("server-ip");
        if (ip && s.ip) ip.textContent = s.ip;
        pill.classList.toggle("offline", online === 0);

        // «Игроков в топе» — число записей рейтинга
        const topInfo = document.getElementById("info-players");
        if (topInfo) {
            try {
                const lb = await api("/api/leaderboard");
                topInfo.textContent = fmt((lb.players || []).length);
            } catch (e) {
                topInfo.textContent = "—";
            }
        }
    } catch (e) {
        if (text) text.textContent = "сервер недоступен";
        pill.classList.add("offline");
        if (infoOnline) infoOnline.textContent = "—";
        if (infoTotal) infoTotal.textContent = "Не удалось получить данные сервера";
        const topInfo = document.getElementById("info-players");
        if (topInfo) topInfo.textContent = "—";
    }
}

/* ---------------- Поиск игроков в шапке ---------------- */

function initSearch() {
    const input = document.getElementById("search-input");
    const box = document.getElementById("search-results");
    if (!input || !box) return;

    let timer = null;
    let names = null; // кэш всех ников: [{name, uuid}] — подгружаем один раз

    async function loadNames() {
        if (names) return names;
        try {
            const data = await api("/api/players");
            names = data.players || [];
        } catch (e) {
            names = [];
        }
        return names;
    }

    function render(list, q) {
        if (!q) {
            box.classList.remove("open");
            return;
        }
        const lower = q.toLowerCase();
        const hits = list
            .filter(p => (p.name || "").toLowerCase().includes(lower))
            .slice(0, 8);

        if (hits.length === 0) {
            box.innerHTML = '<div class="hint">Ник не найден</div>';
        } else {
            box.innerHTML = hits.map(p =>
                '<a href="player.html?name=' + encodeURIComponent(p.name) + '">' +
                '<img src="' + headUrl(p.uuid || p.name, 48) + '" alt="" loading="lazy">' +
                esc(p.name) + '</a>'
            ).join("");
        }
        box.classList.add("open");
    }

    input.addEventListener("input", () => {
        clearTimeout(timer);
        const q = input.value.trim();
        timer = setTimeout(async () => {
            const list = await loadNames();
            render(list, q);
        }, 180);
    });

    input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            const q = input.value.trim();
            if (q) location.href = "player.html?name=" + encodeURIComponent(q);
        }
        if (e.key === "Escape") {
            box.classList.remove("open");
            input.blur();
        }
    });

    document.addEventListener("click", e => {
        if (!box.contains(e.target) && e.target !== input) {
            box.classList.remove("open");
        }
    });

    input.addEventListener("focus", () => {
        if (input.value.trim()) input.dispatchEvent(new Event("input"));
    });
}

/* ---------------- Переключатель дневной/ночной темы ----------------
   Ранний скрипт в <head> ставит html[data-theme="dark"] из localStorage,
   здесь — только обработка кнопки в правом нижнем углу. */

function initTheme() {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;

    function apply() {
        const dark = document.documentElement.getAttribute("data-theme") === "dark";
        btn.textContent = dark ? "☀️" : "🌙";
        btn.title = dark ? "Дневной режим" : "Ночной режим";
    }

    btn.addEventListener("click", () => {
        const dark = document.documentElement.getAttribute("data-theme") === "dark";
        if (dark) {
            document.documentElement.removeAttribute("data-theme");
        } else {
            document.documentElement.setAttribute("data-theme", "dark");
        }
        try {
            localStorage.setItem("theme", dark ? "light" : "dark");
        } catch (e) { /* приватный режим браузера — тема не сохранится */ }
        apply();
    });

    apply();
}

document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initOnline();
    initSearch();
});
