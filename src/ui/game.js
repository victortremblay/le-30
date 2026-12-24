// Game screen: score panel, turn entry (dice by dice or quick), punishment, live comments, journal.
import { resolveTurn, replay, checkKeptRolls, punishStep, classifyTotal } from '../engine/rules.js';
import { turnPreview } from '../engine/preview.js';
import { situationRecord, isTense } from '../engine/situations.js';
import { playerFeats } from '../engine/feats.js';
import { renderPanel } from './panel.js';
import { pReach30, pExact30Best } from '../engine/proba.js';
import { playerStats, nameOf } from '../engine/stats.js';
import { pickComment, MIN_SAMPLE } from '../engine/commentary.js';
import { t, tn, fmtChance, getLang, fmtNumber, fmtPercent } from '../i18n/index.js';
import { newId } from '../store.js';
import { h, die, dot, confirmInline } from './dom.js';

// In-turn draft: memory only, reset whenever the game or its turn count changes.
let draft = null;
let lastCommentId = null;
let panelOpen = false;
let repaintPanel = () => {};

function freshDraft(g, comment) {
  return {
    key: `${g.id}:${g.turns.length}`, mode: g.mode, rolls: [], open: [], phase: 'keep',
    punishRolls: [], inHand: 6, count: 0, justReprised: false, quickTotal: 30, quickF: 0, comment,
  };
}

const profile = (app, id) => app.db.profiles.find((p) => p.id === id);
const nameFor = (app, id) => nameOf(app.db, id) ?? t('player.deleted');

function nextAliveAfter(state, id) {
  const ids = state.playerIds;
  const from = ids.indexOf(id);
  for (let k = 1; k < ids.length; k++) {
    const j = ids[(from + k) % ids.length];
    if (state.points[j] > 0) return j;
  }
  return null;
}

function comment(app, moment, state, extra = {}) {
  const throwerId = extra.throwerId ?? state.playerIds[state.currentIdx];
  const victimId = extra.victimId !== undefined ? extra.victimId : nextAliveAfter(state, throwerId);
  const ctx = {
    thrower: { id: throwerId, name: nameFor(app, throwerId), stats: playerStats(app.db, throwerId), feats: playerFeats(app.db, throwerId) },
    victim: victimId ? { id: victimId, name: nameFor(app, victimId), stats: playerStats(app.db, victimId), feats: playerFeats(app.db, victimId) } : null,
    face: null, inHand: null, total: 0, remaining: 6, pReach: null, damage: null, ...extra,
  };
  const c = pickComment(getLang(), moment, ctx, Math.random, lastCommentId);
  if (!c) return null;
  lastCommentId = c.id;
  // Keep what produced it, so a language switch can pick the same moment again (spec 2.5).
  return { ...c, moment, lang: getLang(), extra };
}

const keptTotal = (d) => checkKeptRolls(d.rolls);
const punishSum = (d) => d.punishRolls.reduce((a, b) => a + b, 0);

/** Recompute dice in hand from the recorded punishment rolls. */
function inHandAfter(punishRolls) {
  let inHand = 6;
  for (const c of punishRolls) inHand = punishStep(inHand, c).inHand;
  return inHand;
}

function turnInput(app, state, d) {
  const playerId = state.playerIds[state.currentIdx];
  const at = new Date().toISOString();
  if (d.mode === 'dice') return { playerId, mode: 'dice', rolls: d.rolls, punishRolls: d.punishRolls, at };
  return { playerId, mode: 'quick', total: d.quickTotal, fCount: d.quickF, at };
}

function finishGame(app, g, winnerId) {
  g.endedAt = new Date().toISOString();
  g.winnerId = winnerId;
}

function archiveCurrent(app) {
  const g = app.db.current;
  if (g) app.db.games.push(g);
  app.db.current = null;
}

// ---------- rendering

/** One line about the thrower's past turns (spec: remarks from history during the turn). */
function historyLine(app, playerId) {
  const st = playerStats(app.db, playerId);
  if (!st.turns) return null;
  const parts = [t('game.hist.best', { n: st.bestTotal }), t('game.hist.avg', { n: fmtNumber(st.avgTotal, 1) })];
  if (st.exact30) parts.push(t('game.hist.exact', { n: st.exact30 }));
  if (st.turns >= MIN_SAMPLE) parts.push(t('game.hist.over', { pct: fmtPercent(st.over30 / st.turns) }));
  return h('p', { class: 'history muted small', dataset: { testid: 'history-line' } },
    h('b', null, t('game.hist.label', { name: nameFor(app, playerId) })), ' ', parts.join(' · '));
}

/** What the panel shows for the turn so far. */
function previewFor(state, d) {
  const playerId = state.playerIds[state.currentIdx];
  if (d.mode === 'quick') {
    const ok = Number.isInteger(d.quickTotal) && d.quickTotal >= 6 && d.quickTotal <= 36;
    const f = ok && d.quickTotal > 30 && Number.isInteger(d.quickF) && d.quickF > 0 ? d.quickF : 0;
    return { total: ok ? d.quickTotal : null, preview: turnPreview(state, { playerId, total: ok ? d.quickTotal : null, punishSum: f, inHand: null, punishing: false }) };
  }
  const k = keptTotal(d);
  const total = k.complete ? k.total : null;
  return { total, preview: turnPreview(state, { playerId, total, punishSum: punishSum(d), inHand: d.inHand, punishing: d.phase === 'punish' }) };
}

/** "In the same situation" line, only at tense moments (spec 2.3). */
function situationLine(app, playerId, remaining, total) {
  if (!isTense(remaining, total)) return null;
  const name = nameFor(app, playerId);
  const rate = (rec, failKey, okKey, vars) => {
    const fail = 1 - rec.reached / rec.n;
    return fail >= 0.5 ? t(failKey, { ...vars, pct: fmtPercent(fail) }) : t(okKey, { ...vars, pct: fmtPercent(1 - fail) });
  };
  const mine = situationRecord(app.db, playerId, remaining, total);
  let text = null;
  if (mine.n >= MIN_SAMPLE) text = rate(mine, 'sit.failRate', 'sit.okRate', { name });
  else if (mine.n >= 1) {
    text = mine.reached * 2 < mine.n || mine.reached === 0
      ? t('sit.countFail', { name, fail: mine.n - mine.reached, n: mine.n })
      : t('sit.countOk', { name, ok: mine.reached, n: mine.n });
  }
  else {
    const all = situationRecord(app.db, null, remaining, total);
    if (all.n >= MIN_SAMPLE) text = rate(all, 'sit.groupFail', 'sit.groupOk', {});
  }
  return text ? h('p', { class: 'situation', dataset: { testid: 'situation-line' } }, text) : null;
}

function commentLine(d) {
  return h('p', { class: 'comment', dataset: { testid: 'comment', moment: d.comment?.moment ?? '', lang: d.comment?.lang ?? '' }, 'aria-live': 'polite' }, d.comment?.text ?? '');
}

function trayView(d) {
  const groups = d.rolls.map((r, i) => h('div', { class: 'grp', 'aria-label': t('game.rollN', { n: i + 1 }) }, r.map((f) => die(f, 'sm'))));
  const open = d.open.length ? h('div', { class: 'grp open', dataset: { testid: 'open-roll' } }, d.open.map((f) => die(f, 'sm red'))) : h('div', { class: 'grp open', dataset: { testid: 'open-roll' } });
  const k = keptTotal(d);
  const openSum = d.open.reduce((a, b) => a + b, 0);
  return h('div', { class: 'tray' },
    h('div', { class: 'tray-dice' }, groups, open),
    h('div', { class: 'tray-total' },
      h('span', { class: 'big', dataset: { testid: 'tray-total' } }, String(k.total + openSum)),
      h('span', { class: 'muted small' }, t('game.remaining', { n: k.remaining - d.open.length }))));
}

function chanceView(d) {
  const k = keptTotal(d);
  return h('div', { class: 'chances', dataset: { testid: 'chance-line' } },
    h('div', null, h('span', { class: 'muted small' }, t('game.chance30')), h('b', null, fmtChance(pReach30(k.remaining, k.total)))),
    h('div', null, h('span', { class: 'muted small' }, t('game.chanceExact')), h('b', null, fmtChance(pExact30Best(k.remaining, k.total)))));
}

function keepPhase(app, state, d, rerender) {
  const k = keptTotal(d);
  const full = k.kept + d.open.length >= 6;
  const faces = h('div', { class: 'faces' }, [1, 2, 3, 4, 5, 6].map((f) => h('button', {
    type: 'button', class: 'face', dataset: { testid: `face-${f}` }, disabled: full, 'aria-label': t('game.keepFace', { f }),
    onclick: () => { d.open.push(f); rerender(); },
  }, die(f))));
  const undo = () => {
    if (d.open.length) d.open.pop();
    else if (d.rolls.length) { d.open = d.rolls.pop(); d.open.pop(); }
    rerender();
  };
  const confirm = () => {
    d.rolls.push(d.open);
    d.open = [];
    const after = keptTotal(d);
    if (!after.complete) {
      const p = pReach30(after.remaining, after.total);
      d.comment = comment(app, p < 0.25 ? 'badShape' : 'rolling', state, { total: after.total, remaining: after.remaining, pReach: p }) ?? d.comment;
    } else {
      const { outcome, face } = classifyTotal(after.total);
      if (outcome === 'over') {
        d.phase = 'punish';
        d.comment = comment(app, 'punishStart', state, { total: after.total, remaining: 0, face, inHand: 6 }) ?? d.comment;
      } else {
        d.phase = 'review';
        if (outcome === 'exact') d.comment = comment(app, 'exact30', state, { total: 30, remaining: 0 }) ?? d.comment;
      }
    }
    rerender();
  };
  return [
    trayView(d),
    chanceView(d),
    situationLine(app, state.playerIds[state.currentIdx], k.remaining, k.total),
    faces,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn-ghost', dataset: { testid: 'roll-undo' }, disabled: !d.open.length && !d.rolls.length, onclick: undo }, t('game.undoDie')),
      h('button', { type: 'button', class: 'btn-primary grow', dataset: { testid: 'roll-confirm' }, disabled: !d.open.length, onclick: confirm },
        d.open.length ? t('game.confirmRoll', { n: d.open.length }) : t('game.pickDice'))),
  ];
}

function punishPhase(app, state, d, rerender) {
  const { face } = classifyTotal(keptTotal(d).total);
  d.count = Math.min(d.count, d.inHand);
  const reprised = d.justReprised;
  const set = (v) => { d.count = Math.max(0, Math.min(d.inHand, v)); rerender(); };
  const confirm = () => {
    const step = punishStep(d.inHand, d.count);
    d.punishRolls.push(d.count);
    d.inHand = step.inHand;
    d.justReprised = step.reprise;
    d.count = 0;
    if (step.reprise) d.comment = comment(app, 'punishReprise', state, { face, inHand: 6 }) ?? d.comment;
    // The last opponent is out: the punishment stops, only validation remains (spec 2.2).
    const allOut = !step.ended && previewFor(state, d).preview.allOut;
    if (step.ended || allOut) {
      d.phase = 'review';
      d.allOut = allOut;
      d.comment = comment(app, 'punishEnd', state, { face, damage: face * punishSum(d) }) ?? d.comment;
    }
    rerender();
  };
  const undo = () => {
    if (d.punishRolls.length) { d.punishRolls.pop(); d.inHand = inHandAfter(d.punishRolls); d.justReprised = false; d.count = 0; }
    else { d.phase = 'keep'; d.open = d.rolls.pop(); }
    rerender();
  };
  return [
    trayView(d),
    h('div', { class: 'punish' },
      h('div', { class: 'row' }, die(face, 'red'),
        h('div', { class: 'grow' }, h('b', null, t('game.punishTitle', { f: face })),
          h('p', { class: 'muted small' }, t('game.punishHelp', { f: face })))),
      reprised ? h('p', { class: 'reprise', dataset: { testid: 'reprise' } }, t('game.reprise')) : null,
      h('div', { class: 'row stats-line' },
        h('span', null, t('game.inHand'), ' ', h('b', { dataset: { testid: 'in-hand' } }, String(d.inHand))),
        h('span', null, t('game.fSoFar', { f: face }), ' ', h('b', null, String(punishSum(d)))),
        h('span', null, t('game.damageSoFar'), ' ', h('b', null, String(face * punishSum(d))))),
      h('div', { class: 'stepper' },
        h('button', { type: 'button', dataset: { testid: 'punish-minus' }, 'aria-label': t('game.less'), disabled: d.count <= 0, onclick: () => set(d.count - 1) }, '−'),
        h('div', { class: 'big', 'aria-live': 'polite' }, String(d.count)),
        h('button', { type: 'button', dataset: { testid: 'punish-plus' }, 'aria-label': t('game.more'), disabled: d.count >= d.inHand, onclick: () => set(d.count + 1) }, '+')),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn-ghost', onclick: undo }, t('game.undoDie')),
        h('button', { type: 'button', class: 'btn-primary grow', dataset: { testid: 'punish-confirm' }, onclick: confirm },
          d.count === 0 ? t('game.punishNone', { f: face }) : t('game.punishConfirm', { n: d.count, f: face })))),
  ];
}

function quickPhase(app, state, d, rerender, isFallback, setComment) {
  const validTotal = () => (Number.isInteger(d.quickTotal) && d.quickTotal >= 6 && d.quickTotal <= 36 ? d.quickTotal : null);
  // Inputs are never re-created while typing (that would move the cursor); only the
  // f field's visibility, its label and the preview are updated in place.
  const field = (id, value, min, max, onset, label) => {
    const input = h('input', { type: 'number', inputmode: 'numeric', id, min: String(min), max: max ? String(max) : null,
      value: String(value), dataset: { testid: id }, 'aria-label': label });
    input.addEventListener('input', () => { onset(parseInt(input.value, 10)); refresh(); });
    return input;
  };
  const setTotal = (v) => { d.quickTotal = v; };
  const setF = (v) => { d.quickF = v; };
  // An empty or invalid field counts as the minimum, so ± always does something.
  const cur = (get, min) => (Number.isInteger(get()) ? get() : min);
  const stepper = (testid, get, set, min, max, label) => h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': t('game.less'), onclick: () => { set(Math.max(min, cur(get, min) - 1)); rerender(); } }, '−'),
    field(testid, Number.isInteger(get()) ? get() : '', min, max, set, label),
    h('button', { type: 'button', 'aria-label': t('game.more'), onclick: () => { set(Math.min(max ?? 99, cur(get, min) + 1)); rerender(); } }, '+'));
  const fLabel = h('label', { for: 'quick-f' });
  const fBox = h('div', { class: 'field' }, fLabel, stepper('quick-f', () => d.quickF, setF, 0, null, t('game.quickF', { f: '' })));
  const previewBox = h('div');
  function refresh() {
    const total = validTotal();
    const over = total !== null && total > 30;
    fBox.hidden = !over;
    if (over) fLabel.textContent = t('game.quickF', { f: total - 30 });
    if (over && d.quickOverFace !== total - 30) {
      d.quickOverFace = total - 30;
      setComment(comment(app, 'punishStart', state, { total, remaining: 0, face: total - 30, inHand: 6 }));
    }
    if (!over) d.quickOverFace = null;
    previewBox.replaceChildren(previewView(app, state, d));
    repaintPanel();
  }
  refresh();
  return [
    isFallback ? h('p', { class: 'note' }, t('game.quickNote')) : null,
    h('div', { class: 'field' }, h('label', { for: 'quick-total' }, t('game.quickTotal')),
      stepper('quick-total', () => d.quickTotal, setTotal, 6, 36, t('game.quickTotal'))),
    fBox,
    previewBox,
  ];
}

/** Outcome preview built from the real rules, plus the validate button. */
function previewView(app, state, d) {
  let ev;
  try { ev = resolveTurn(state, turnInput(app, state, d)); } catch { ev = null; }
  if (!ev) return h('p', { class: 'muted' }, t('game.quickInvalid'));
  const me = nameFor(app, ev.playerId);
  let text;
  if (ev.outcome === 'under') {
    const lost = Math.min(-ev.selfDelta, state.points[ev.playerId]); // never below 0
    text = tn('game.prev.under', lost, { name: me, total: ev.total });
    if (ev.selfKilled) text += ` ${t('game.prev.selfOut', { name: me })}`;
  }
  else if (ev.outcome === 'exact') text = t('game.prev.exact', { name: me });
  else {
    text = t('game.prev.over', { name: me, total: ev.total, f: ev.gainF });
    text += ' ' + (ev.damage
      ? t('game.prev.damage', { n: ev.fCount, f: ev.gainF, pts: tn('unit.points', ev.damage), hits: ev.hits.map((x) => `${nameFor(app, x.playerId)} −${x.dmg}${x.killed ? ` (${t('game.out').toLocaleLowerCase()})` : ''}`).join(', ') })
      : t('game.prev.noDamage', { f: ev.gainF }));
  }
  return h('div', { class: 'preview' },
    h('p', { dataset: { testid: 'turn-preview' } }, text),
    h('button', { type: 'button', class: 'btn-primary', dataset: { testid: 'turn-validate' }, onclick: () => validate(app, state, d) }, t('game.validate')));
}

function validate(app, state, d) {
  const g = app.db.current;
  const ev = resolveTurn(state, turnInput(app, state, d));
  g.turns.push(ev);
  const after = replay(g.playerIds, g.turns);
  if (after.winnerId) finishGame(app, g, after.winnerId);
  app.save();
  // Elimination comment wins over the next turn's opening line.
  const killed = ev.hits.find((x) => x.killed)?.playerId ?? (ev.selfKilled ? ev.playerId : null);
  let c = null;
  if (killed) c = comment(app, 'elimination', after, { throwerId: ev.playerId, victimId: killed, total: ev.total, damage: ev.damage });
  // Quick entry has no punishment screen: close the punishment here.
  if (!c && ev.mode === 'quick' && ev.outcome === 'over') {
    c = comment(app, 'punishEnd', state, { throwerId: ev.playerId, total: ev.total, face: ev.gainF, damage: ev.damage });
  }
  if (!c && !after.winnerId) c = comment(app, 'turnStart', after);
  draft = freshDraft(g, c);
  app.render();
}

function turnPanel(app, state, g, rerender) {
  const d = draft;
  const curId = state.playerIds[state.currentIdx];
  const cl = commentLine(d);
  const setComment = (c) => {
    if (!c) return;
    d.comment = c;
    cl.textContent = c.text;
    cl.dataset.moment = c.moment;
    cl.dataset.lang = c.lang;
  };
  let body;
  if (d.mode === 'quick') body = quickPhase(app, state, d, rerender, g.mode === 'dice', setComment);
  else if (d.phase === 'keep') body = keepPhase(app, state, d, rerender);
  else if (d.phase === 'punish') body = punishPhase(app, state, d, rerender);
  else {
    const back = () => {
      if (d.punishRolls.length) { d.phase = 'punish'; d.punishRolls.pop(); d.inHand = inHandAfter(d.punishRolls); d.justReprised = false; }
      else { d.phase = 'keep'; d.open = d.rolls.pop(); }
      d.allOut = false;
      rerender();
    };
    body = [trayView(d),
      d.allOut ? h('p', { class: 'note', dataset: { testid: 'all-out' } }, t('game.allOut')) : null,
      previewView(app, state, d), h('button', { type: 'button', class: 'btn-ghost', dataset: { testid: 'review-back' }, onclick: back }, t('game.undoDie'))];
  }
  const switcher = g.mode === 'dice'
    ? h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: d.mode === 'dice' ? 'quick-switch' : 'dice-switch' },
      onclick: () => { d.mode = d.mode === 'dice' ? 'quick' : 'dice'; rerender(); } },
    d.mode === 'dice' ? t('game.toQuick') : t('game.toDice'))
    : null;
  return h('section', { class: 'panel turn' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' }, h('h2', null, t('game.turnOf', { n: state.turnNumber })),
        h('div', { class: 'who', dataset: { testid: 'current-player' } }, dot(profile(app, curId)?.color), nameFor(app, curId))),
      switcher),
    cl,
    historyLine(app, curId),
    body);
}

function winnerPanel(app, state, g) {
  const w = state.winnerId;
  const ids = g.playerIds.filter((id) => app.db.profiles.some((p) => p.id === id && !p.archived));
  const rematch = () => {
    const mode = g.mode;
    archiveCurrent(app);
    app.db.current = { id: newId(), startedAt: new Date().toISOString(), endedAt: null, mode, playerIds: ids, winnerId: null, turns: [] };
    draft = null;
    app.save();
    app.go('game');
  };
  return h('section', { class: 'panel winner', dataset: { testid: 'winner' } },
    die(6, 'red'),
    h('h2', null, t('game.winner')),
    h('div', { class: 'crown' }, nameFor(app, w)),
    h('p', { class: 'muted' }, t('game.winnerLine', { pts: tn('unit.points', state.points[w]), turns: tn('unit.turns', g.turns.length) })),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn-primary grow', dataset: { testid: 'rematch' }, onclick: rematch, disabled: ids.length < 2 }, t('game.rematch')),
      h('button', { type: 'button', class: 'grow', dataset: { testid: 'new-game' }, onclick: () => { archiveCurrent(app); draft = null; app.save(); app.go('game'); } }, t('game.newGame'))));
}

function abandonGame(app, g) {
  if (g.turns.length) {
    g.endedAt = new Date().toISOString();
    g.winnerId = null;
    g.abandoned = true;
    app.db.games.push(g);
  }
  app.db.current = null;
  draft = null;
  app.save();
  app.go('game');
}

/** Points each under-30 turn really cost (losses stop at 0), indexed like g.turns. */
function realLosses(g) {
  const out = [];
  for (let i = 0; i < g.turns.length; i++) {
    const ev = g.turns[i];
    const before = replay(g.playerIds, g.turns.slice(0, i)).points[ev.playerId];
    out.push(Math.min(Math.max(0, -ev.selfDelta), before));
  }
  return out;
}

function journal(app, g, rerender) {
  let panel;
  const undoBtn = h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: 'undo-turn' }, disabled: !g.turns.length,
    onclick: async () => {
      undoBtn.disabled = true;
      const ok = await confirmInline(panel, t('game.undoConfirm'), t('game.undoTurn'));
      undoBtn.disabled = false;
      if (!ok) return;
      g.turns.pop();
      g.endedAt = null;
      g.winnerId = null;
      app.save();
      draft = null;
      rerender();
    } }, t('game.undoTurn'));
  const losses = realLosses(g);
  const items = [...g.turns].map((ev, i) => ({ ev, n: i + 1 })).reverse().map(({ ev, n }) => {
    const me = nameFor(app, ev.playerId);
    let line;
    if (ev.outcome === 'under') line = t('game.log.under', { name: me, total: ev.total, n: losses[n - 1] });
    else if (ev.outcome === 'exact') line = t('game.log.exact', { name: me });
    else line = t('game.log.over', { name: me, total: ev.total, f: ev.gainF }) + (ev.hits.length ? ` · ${ev.hits.map((x) => `${nameFor(app, x.playerId)} −${x.dmg}`).join(', ')}` : '');
    if (ev.hits.some((x) => x.killed) || ev.selfKilled) line += ` · ${t('game.log.out')}`;
    return h('li', null, h('span', { class: 't' }, `#${n}`), h('span', null, line, ev.mode === 'quick' && g.mode === 'dice' ? h('span', { class: 'muted small' }, ` (${t('setup.mode.quick').toLocaleLowerCase()})`) : null));
  });
  panel = h('section', { class: 'panel' },
    h('div', { class: 'row' }, h('h2', { class: 'grow' }, t('game.journal')), undoBtn),
    items.length ? h('ol', { class: 'log' }, items) : h('p', { class: 'muted small' }, t('game.noTurns')));
  if (!g.winnerId) {
    const btn = h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: 'abandon' },
      onclick: async () => {
        btn.disabled = true;
        const ok = await confirmInline(panel, g.turns.length ? t('game.abandonConfirm') : t('game.abandonEmpty'), t('game.abandon'));
        btn.disabled = false;
        if (ok) abandonGame(app, g);
      } }, t('game.abandon'));
    panel.append(btn);
  }
  return panel;
}

export function render(app, root) {
  const g = app.db.current;
  const state = replay(g.playerIds, g.turns);
  if (!draft || draft.key !== `${g.id}:${g.turns.length}`) {
    draft = freshDraft(g, state.winnerId ? null : comment(app, 'turnStart', state));
  }
  if (draft.comment && draft.comment.lang !== getLang()) {
    draft.comment = comment(app, draft.comment.moment, state, draft.comment.extra) ?? null;
  }
  const rerender = () => { root.replaceChildren(); render(app, root); };
  const buildPanel = () => {
    const p = state.winnerId ? { total: null, preview: null } : previewFor(state, draft);
    return renderPanel(app, state, p.preview, {
      total: p.total, rollNumber: draft.rolls.length + 1, open: panelOpen,
      onToggle: () => { panelOpen = !panelOpen; rerender(); },
    });
  };
  // The panel goes into the DOM before the turn body is built: quick entry repaints it while
  // building, and a repaint of a detached panel would be lost.
  let panel = buildPanel();
  root.replaceChildren(panel);
  repaintPanel = () => { const next = buildPanel(); panel.replaceWith(next); panel = next; };
  root.append(
    state.winnerId ? winnerPanel(app, state, g) : turnPanel(app, state, g, rerender),
    journal(app, g, rerender),
  );
}

