// Statistiques: per-player summary, totals histogram, face distribution, game history.
import { playerStats, gameSummaries, nameOf } from '../engine/stats.js';
import { playerFeats } from '../engine/feats.js';
import { fullName } from '../people.js';
import { t, tn, fmtPercent, fmtNumber, fmtDate, plural } from '../i18n/index.js';
import { h, die, dot } from './dom.js';

let picked = null; // remembered during the session

const SVG = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs ?? {})) el.setAttribute(k, String(v));
  for (const c of kids) if (c != null) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
};

/** Totals 6..36 as bars. One series: no legend; native tooltip per bar. */
function histogram(stats) {
  const W = 340; const H = 150; const padL = 4; const padR = 4; const padT = 16; const padB = 22;
  const n = 31; const slot = (W - padL - padR) / n; const bw = slot - 2;
  const max = Math.max(1, ...Object.values(stats.totals));
  const y = (v) => padT + (H - padT - padB) * (1 - v / max);
  const bars = [];
  for (let k = 0; k < n; k++) {
    const total = 6 + k;
    const v = stats.totals[total] ?? 0;
    const x = padL + k * slot + 1;
    if (v > 0) {
      const top = y(v); const base = H - padB; const r = Math.min(4, bw / 2, base - top);
      // Rounded data-end, square at the baseline.
      const d = `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${base} Z`;
      bars.push(s('path', { d, class: `hbar${total === 30 ? ' x30' : ''}` },
        s('title', null, t('stats.histTip', { total, n: v }))));
    }
    if ((total - 6) % 6 === 0) {
      bars.push(s('text', { x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', class: `tick${total === 30 ? ' strong' : ''}` }, total));
    }
  }
  const maxLabel = s('text', { x: padL, y: 10, class: 'tick' }, t('stats.histMax', { n: max }));
  return h('figure', { class: 'chart', dataset: { testid: 'histogram' } },
    s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': t('stats.histAria') },
      s('line', { x1: padL, x2: W - padR, y1: H - padB, y2: H - padB, class: 'axis' }), maxLabel, ...bars),
    h('figcaption', { class: 'muted small' }, t('stats.histCaption')));
}

function facesView(stats) {
  const total = stats.faceCounts.reduce((a, b) => a + b, 0);
  return h('div', { class: 'faces-dist' },
    [1, 2, 3, 4, 5, 6].map((f) => {
      const share = total ? stats.faceCounts[f] / total : 0;
      return h('div', { class: 'frow' }, die(f, 'sm'),
        h('div', { class: 'ftrack' }, h('span', { style: { width: `${share * 100}%` } })),
        h('span', { class: 'fval' }, total ? fmtPercent(share) : '—'));
    }),
    h('p', { class: 'muted small', dataset: { testid: 'faces-caption' } },
      t('stats.facesCaption', { n: stats.diceTurns, turns: plural(stats.diceTurns, { one: t('stats.turnOne'), other: t('stats.turnOther') }) }),
      ' ', t('stats.facesTheory')));
}

const tile = (label, value) => h('div', { class: 'tile' }, h('span', { class: 'muted small' }, label), h('b', null, value));
const rowItem = (label, value, testid) => h('div', { class: 'srow' }, h('span', null, label), h('b', { dataset: testid ? { testid } : null }, value));

/** Fun facts: only the ones that happened (spec 2.4). */
function featsView(db, id) {
  const f = playerFeats(db, id);
  const times = (n) => tn('unit.times', n);
  const items = [
    ['miracle6', f.miracle6.tries > 0, t('feats.miracle6.v', { made: f.miracle6.made, tries: f.miracle6.tries })],
    ['comeback', f.comeback > 0, times(f.comeback)],
    ['collapse', f.collapse > 0, times(f.collapse)],
    ['grandSlam', f.grandSlam > 0, times(f.grandSlam)],
    ['allAtOnce', f.allAtOnce > 0, times(f.allAtOnce)],
    ['longestPunish', f.longestPunish >= 2, t('feats.longestPunish.v', { rolls: tn('unit.rolls', f.longestPunish), reprises: tn('unit.reprises', f.reprises) })],
    ['kamikaze', f.kamikaze > 0, times(f.kamikaze)],
    ['closeCalls', f.closeCalls > 0, times(f.closeCalls)],
    ['nemesis', !!f.nemesis, f.nemesis ? t('feats.nemesis.v', { name: nameOf(db, f.nemesis.id) ?? t('player.deleted'), pts: tn('unit.points', f.nemesis.dmg) }) : ''],
    ['style', !!f.style, f.style ? t(`feats.style.${f.style}`, { avg: fmtNumber(f.avgRolls, 1) }) : ''],
  ].filter(([, show]) => show);
  return h('div', { class: 'srows', dataset: { testid: 'feats' } },
    items.length
      ? items.map(([key, , value]) => h('div', { class: 'srow', dataset: { testid: `feat-${key}` } }, h('span', null, t(`feats.${key}`)), h('b', null, value)))
      : h('p', { class: 'muted', dataset: { testid: 'feats-none' } }, t('feats.none')),
    items.length ? h('p', { class: 'muted small' }, t('feats.diceOnly')) : null);
}

export function render(app, root) {
  const db = app.db;
  const played = db.games.length + (db.current && db.current.turns.length ? 1 : 0);
  root.append(h('h1', null, t('stats.title')));
  if (!played || !db.profiles.length) {
    root.append(h('section', { class: 'panel empty', dataset: { testid: 'stats-empty' } },
      die(3, 'red big-die'), h('h2', null, t('stats.empty.title')), h('p', { class: 'muted' }, t('stats.empty.body'))));
    return;
  }

  const withTurns = db.profiles.filter((p) => playerStats(db, p.id).turns > 0);
  const list = withTurns.length ? withTurns : db.profiles;
  if (!list.some((p) => p.id === picked)) picked = list[0].id;
  const st = playerStats(db, picked);

  const picker = h('div', { class: 'chips pick', role: 'group', 'aria-label': t('stats.pick') },
    list.map((p) => h('button', {
      type: 'button', class: `chip${p.id === picked ? ' on' : ''}`, 'aria-pressed': String(p.id === picked),
      dataset: { testid: 'stats-pick' }, onclick: () => { picked = p.id; root.replaceChildren(); render(app, root); },
    }, dot(p.color), p.name, p.archived ? h('span', { class: 'muted small' }, ` (${t('players.archived').toLocaleLowerCase()})`) : null)));

  const summary = h('div', { class: 'tiles' },
    tile(t('stats.games'), fmtNumber(st.gamesPlayed)),
    tile(t('stats.wins'), fmtNumber(st.wins)),
    tile(t('stats.winRate'), st.gamesFinished ? fmtPercent(st.winRate) : '—'),
    tile(t('stats.avg'), st.turns ? fmtNumber(st.avgTotal, 1) : '—'));

  const rows = h('div', { class: 'srows' },
    rowItem(t('stats.turns'), fmtNumber(st.turns)),
    rowItem(t('stats.best'), st.bestTotal ?? '—'),
    rowItem(t('stats.exact30'), fmtNumber(st.exact30)),
    rowItem(t('stats.over30'), fmtNumber(st.over30)),
    rowItem(t('stats.punish'), `${st.punishSuccesses} / ${st.punishAttempts}`, 'stat-punish'),
    rowItem(t('stats.dealt'), fmtNumber(st.damageDealt)),
    rowItem(t('stats.biggest'), fmtNumber(st.biggestHit), 'stat-biggest'),
    rowItem(t('stats.elims'), fmtNumber(st.eliminationsCaused)),
    rowItem(t('stats.taken'), fmtNumber(st.damageTaken)),
    st.lastExact30At ? rowItem(t('stats.lastExact'), fmtDate(st.lastExact30At)) : null);

  const history = gameSummaries(db).filter((g) => g.turnCount > 0);
  const histList = h('ol', { class: 'hist' }, history.map((g) => h('li', { dataset: { testid: 'history-row' } },
    h('div', { class: 'row' }, h('b', { class: 'grow' }, fmtDate(g.startedAt)),
      h('span', { class: 'muted small' }, t(g.mode === 'dice' ? 'setup.mode.dice' : 'setup.mode.quick'))),
    h('span', null, g.playerNames.map((n) => n ?? t('player.deleted')).join(', ')),
    h('span', { class: 'muted small' }, g.abandoned
      ? t('stats.histAbandoned', { turns: tn('unit.turns', g.turnCount) })
      : g.endedAt
        ? t('stats.histWinner', { name: g.winnerName ?? t('player.deleted'), turns: tn('unit.turns', g.turnCount) })
        : t('stats.histOngoing', { turns: tn('unit.turns', g.turnCount) })))));

  root.append(
    picker,
    h('section', { class: 'panel' },
      h('p', { class: 'fullname', dataset: { testid: 'stats-fullname' } }, (() => {
        const p = db.profiles.find((x) => x.id === picked);
        return p ? `${fullName(p)}${p.nickname ? ` · ${p.nickname}` : ''}` : '';
      })()),
      summary, rows),
    h('section', { class: 'panel' }, h('h2', null, t('stats.histTitle')), st.turns ? histogram(st) : h('p', { class: 'muted' }, t('stats.noTurns'))),
    h('section', { class: 'panel' }, h('h2', null, t('feats.title')), featsView(db, picked)),
    h('section', { class: 'panel' }, h('h2', null, t('stats.facesTitle')), facesView(st)),
    h('section', { class: 'panel' }, h('h2', null, t('stats.historyTitle')), histList),
  );
}
