/* ============================================================
   Профиль игрока: ?name=Ник или ?uuid=UUID
   Данные: GET /api/player?name=… | ?uuid=…
   ============================================================ */

function skeletonHero() {
    return '<div class="profile-hero skeleton" style="height:184px"></div>';
}

function statCard(label, value, cls, sub) {
    return '<div class="stat-card">' +
        '<div class="label">' + label + '</div>' +
        '<div class="value ' + (cls || "") + '">' + value + '</div>' +
        (sub ? '<div class="sub">' + sub + '</div>' : "") +
        '</div>';
}

function renderHero(p) {
    const rankChip = p.rank > 0
        ? '<span class="rank-chip"> #' + fmt(p.rank) + ' в рейтинге</span>'
        : "";
    const eventsLine = fmt(p.events) + " " + plural(p.events, "ивент", "ивента", "ивентов");
    return '' +
        '<div class="profile-hero">' +
        '  <img class="profile-skin" src="' + headUrl(p.uuid || p.name, 160) + '" alt="' + esc(p.name) + '">' +
        '  <div class="profile-id">' +
        '    <h1>' + esc(p.name) + '</h1>' +
        '    <p class="meta">Сыграно: <b>' + eventsLine + '</b> · Побед: <b>' + fmt(p.wins) + '</b></p>' +
        '    ' + rankChip +
        '  </div>' +
        '</div>';
}

function renderStats(p) {
    return statCard("ELO", fmt(p.elo), "elo", "Текущий рейтинг") +
        statCard("Победы", fmt(p.wins), "", "Место 1 в ивенте") +
        statCard("KDR", p.kdr.toFixed(2), "", fmt(p.kills) + " / " + fmt(p.deaths)) +
        statCard("Киллы", fmt(p.kills), "", "Смерти: " + fmt(p.deaths)) +
        statCard("Ивенты", fmt(p.events), "", "Всего сыграно");
}

function renderHistory(p) {
    const body = document.getElementById("history-body");
    const hint = document.getElementById("history-hint");
    const history = p.history || [];

    if (hint) {
        hint.textContent = history.length > 0
            ? "Последние " + history.length
            : "Пока пусто";
    }

    if (history.length === 0) {
        body.innerHTML = '<tr><td colspan="6">' +
            '<div class="empty">История пуста — игрок ещё не завершал ивенты.</div>' +
            '</td></tr>';
        return;
    }

    body.innerHTML = history.map(h => {
        const delta = Math.round(h.eloDelta * 10) / 10;
        const deltaCls = delta > 0 ? "positive" : delta < 0 ? "negative" : "";
        const deltaTxt = (delta > 0 ? "+" : "") + delta;
        const placeCls = h.place === 1 ? "placement top" : "placement";
        // Полоса справа: зелёная — победа в ивенте, красная — поражение
        const rowCls = h.place === 1 ? "win" : "lose";
        // KDR за ивент; в старых записях киллов/смертей нет
        const kdr = (h.kills !== undefined && h.kills !== null)
            ? fmtKdr(h.kills, h.deaths ?? 0)
            : "—";
        return '<tr class="' + rowCls + '">' +
            '<td><span class="history-row"><span class="date">' + fmtDate(h.ended * 1000) + '</span></span></td>' +
            '<td><b>' + esc(h.team) + '</b></td>' +
            '<td class="num">' + kdr + '</td>' +
            '<td class="num"><span class="' + placeCls + '">#' + h.place + '</span></td>' +
            '<td class="num">' + fmt(h.points) + '</td>' +
            '<td class="num ' + deltaCls + '">' + deltaTxt + '</td>' +
            '</tr>';
    }).join("");
}

/** Склонение: 1 ивент, 2 ивента, 5 ивентов. */
function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
}

function renderNotFound(query) {
    document.getElementById("hero-skeleton").outerHTML =
        '<div class="empty">Игрок «' + esc(query) + '» не найден в статистике.</div>';
    document.getElementById("stat-grid").innerHTML = "";
    document.getElementById("history-body").innerHTML =
        '<tr><td colspan="6"><div class="empty">Нет данных</div></td></tr>';
}

function renderError() {
    document.getElementById("hero-skeleton").outerHTML =
        '<div class="error-box">Не удалось загрузить профиль — сервер статистики недоступен.</div>';
    document.getElementById("stat-grid").innerHTML = "";
    document.getElementById("history-body").innerHTML =
        '<tr><td colspan="6"><div class="error-box">Нет данных</div></td></tr>';
}

async function load() {
    const name = queryParam("name");
    const uuid = queryParam("uuid");
    if (!name && !uuid) {
        renderNotFound("—");
        return;
    }

    const url = uuid
        ? "/api/player?uuid=" + encodeURIComponent(uuid)
        : "/api/player?name=" + encodeURIComponent(name);

    let data;
    try {
        data = await api(url);
    } catch (e) {
        renderError();
        return;
    }

    if (!data.found) {
        renderNotFound(name || uuid);
        return;
    }

    document.title = data.name + " — профиль — PEAK";

    document.getElementById("hero-skeleton").outerHTML = renderHero(data);
    document.getElementById("stat-grid").innerHTML = renderStats(data);
    renderHistory(data);
}

document.addEventListener("DOMContentLoaded", load);
