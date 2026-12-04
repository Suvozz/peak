/* ============================================================
   Страница «Ивенты»: GET /api/events — последние завершённые
   ивенты с результатами всех команд.
   ============================================================ */

/** Игроки строки состава «uuid|ник,uuid|ник» → список ников. */
function rosterNames(players) {
    if (!players) return [];
    return players.split(",")
        .map(entry => entry.split("|")[1] || "")
        .filter(Boolean);
}

function eventCard(e) {
    const date = fmtDateTime(e.ended * 1000);
    const winner = e.winner
        ? 'Победитель: <b style="color:var(--blue-700)">' + esc(e.winner) + '</b>'
        : '<span style="color:var(--muted)">Победитель не определён</span>';

    const results = (e.results || []).map(r => {
        const placeCls = r.place === 1 ? "placement top" : "placement";
        const names = rosterNames(r.players);
        const namesLine = names.length
            ? '<div style="font-size:12.5px;color:var(--muted);margin-top:3px">' +
              esc(names.join(", ")) + '</div>'
            : "";
        return '<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px dashed var(--blue-200)">' +
            '<span class="' + placeCls + '">#' + r.place + '</span>' +
            '<b style="color:var(--ink)">' + esc(r.team) + '</b>' +
            '<span style="font-family:var(--mono);color:var(--ink-soft)">' + fmt(r.points) + ' очк.</span>' +
            '<span class="' + (r.eloDelta > 0 ? "positive" : r.eloDelta < 0 ? "negative" : "") + '" ' +
            'style="font-family:var(--mono);font-size:13px">' +
            (r.eloDelta > 0 ? "+" : "") + (Math.round(r.eloDelta * 10) / 10) + ' ELO</span>' +
            '</div>' +
            '<div style="padding-left:56px;margin-top:-4px;margin-bottom:4px">' + namesLine + '</div>';
    }).join("");

    const teamsCount = (e.results || []).length;

    return '<div class="event-card" style="display:block">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">' +
        '  <div>' +
        '    <div class="when">' + date + '</div>' +
        '    <div class="meta">' + winner + ' · ' +
                 teamsCount + ' ' + pluralTeams(teamsCount) + '</div>' +
        '  </div>' +
        '</div>' +
        '<div style="margin-top:12px">' + results + '</div>' +
        '</div>';
}

function pluralTeams(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "команда";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "команды";
    return "команд";
}

async function load() {
    const list = document.getElementById("events-list");
    let data;
    try {
        data = await api("/api/events");
    } catch (e) {
        list.innerHTML = '<div class="error-box">Не удалось загрузить ивенты — сервер статистики недоступен.</div>';
        return;
    }

    const events = data.events || [];
    if (events.length === 0) {
        list.innerHTML = '<div class="empty">Ивентов пока нет — история появится после первого завершённого ивента.</div>';
        return;
    }
    list.innerHTML = events.map(eventCard).join("");
}

document.addEventListener("DOMContentLoaded", load);
