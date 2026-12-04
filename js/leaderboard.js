/* ============================================================
   Главная страница: подиум топ-3 + таблица лидеров по ELO.
   Данные: GET /api/leaderboard
   ============================================================ */

const PAGE_SIZE = 25;

let allRows = [];   // весь рейтинг
let shown = 0;      // сколько строк уже отрисовано

function podiumCard(p, place) {
    const cls = place === 1 ? "first" : place === 2 ? "second" : "third";
    const kdr = (p.kills ?? 0) + "/" + (p.deaths ?? 0);
    return '' +
        '<div class="podium-card ' + cls + '">' +
        '  <div class="podium-rank">#' + place + '</div>' +
        '  <div class="podium-main">' +
        '    <img class="podium-avatar" src="' + headUrl(p.uuid || p.name, 128) + '" alt="' + esc(p.name) + '" loading="lazy">' +
        '    <div>' +
        '      <a class="podium-name" href="player.html?name=' + encodeURIComponent(p.name) + '">' + esc(p.name) + '</a>' +
        '      <div style="font-size:13px;color:var(--muted);font-family:var(--mono);margin-top:4px">KDR ' + (p.kdr ?? fmtKdr(p.kills ?? 0, p.deaths ?? 0)) + '</div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="podium-stats">' +
        '    <div class="stat-cell"><span class="label">ELO</span><span class="value elo">' + fmt(p.elo) + '</span></div>' +
        '    <div class="stat-cell"><span class="label">Победы</span><span class="value">' + fmt(p.wins) + '</span></div>' +
        '    <div class="stat-cell"><span class="label">Ивенты</span><span class="value">' + fmt(p.events) + '</span></div>' +
        '  </div>' +
        '</div>';
}

function rowHtml(p, index) {
    const place = index + 1;
    const kdr = p.kdr ?? fmtKdr(p.kills ?? 0, p.deaths ?? 0);
    return '' +
        '<tr>' +
        '  <td class="rank-cell">#' + place + '</td>' +
        '  <td>' +
        '    <div class="player-cell">' +
        '      <img src="' + headUrl(p.uuid || p.name, 64) + '" alt="" loading="lazy">' +
        '      <a class="name" href="player.html?name=' + encodeURIComponent(p.name) + '">' + esc(p.name) + '</a>' +
        '    </div>' +
        '  </td>' +
        '  <td class="num elo-strong">' + fmt(p.elo) + '</td>' +
        '  <td class="num">' + fmt(p.events) + '</td>' +
        '  <td class="num">' + fmt(p.wins) + '</td>' +
        '  <td class="num">' + fmt(p.kills) + '</td>' +
        '  <td class="num">' + fmt(p.deaths) + '</td>' +
        '  <td class="num">' + kdr + '</td>' +
        '</tr>';
}

function renderPodium() {
    const top = allRows.slice(0, 3);
    const el = document.getElementById("podium");
    if (top.length === 0) {
        el.innerHTML = '<div class="empty" style="grid-column:1/-1">Пока нет данных — рейтинг появится после первого ивента.</div>';
        return;
    }
    el.innerHTML = top.map((p, i) => podiumCard(p, i + 1)).join("");
}

function renderRows(reset) {
    const body = document.getElementById("lb-body");
    const foot = document.getElementById("lb-foot");

    if (reset) {
        body.innerHTML = "";
        shown = 0;
    }

    const next = allRows.slice(shown, shown + PAGE_SIZE);
    if (reset && next.length === 0) {
        body.innerHTML = '<tr><td colspan="8"><div class="empty">Рейтинг пуст — сыграйте первый ивент.</div></td></tr>';
        foot.hidden = true;
        return;
    }

    body.insertAdjacentHTML("beforeend",
        next.map((p, i) => rowHtml(p, shown + i)).join(""));
    shown += next.length;

    foot.hidden = shown >= allRows.length;
    const btn = document.getElementById("lb-more");
    btn.textContent = "Показать ещё (" + Math.max(0, allRows.length - shown) + ")";
}

async function load() {
    try {
        const data = await api("/api/leaderboard");
        allRows = data.players || [];

        const count = document.getElementById("players-count");
        count.textContent = fmt(allRows.length) + " игроков";

        renderPodium();
        renderRows(true);
    } catch (e) {
        document.getElementById("podium").innerHTML =
            '<div class="error-box" style="grid-column:1/-1">Не удалось загрузить рейтинг. Сервер статистики недоступен.</div>';
        document.getElementById("lb-body").innerHTML =
            '<tr><td colspan="8"><div class="error-box">Нет данных</div></td></tr>';
    }
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("lb-more").addEventListener("click", () => renderRows(false));
    load();
});
