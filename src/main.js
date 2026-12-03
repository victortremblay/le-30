// Boot: storage, language, navigation.
import { createStore } from './store.js';
import { setLang, detectLang, t } from './i18n/index.js';
import { h } from './ui/dom.js';
import * as setup from './ui/setup.js';
import * as game from './ui/game.js';
import * as profiles from './ui/profiles.js';
import * as stats from './ui/stats.js';
import * as settings from './ui/settings.js';

const store = createStore();
const initialDB = store.load();

export const app = {
  db: initialDB,
  store,
  screen: 'game',
  lang: 'fr',
  warning: store.available ? store.loadError : 'store.unavailable',
  save() {
    const r = store.save(app.db);
    // A corrupt-data notice stays for the session; save errors come and go.
    if (app.warning !== 'store.corrupt') app.warning = r.ok ? null : r.error;
    renderBanner();
    return r.ok;
  },
  go(screen) {
    app.screen = screen;
    render();
    window.scrollTo(0, 0);
  },
  applyLang() {
    app.lang = app.db.settings.lang ?? detectLang(navigator.language);
    setLang(app.lang);
    document.documentElement.lang = app.lang;
  },
  render: () => render(),
};

const ICONS = {
  game: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm8 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm-8 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm8 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  profiles: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20c0-3.3 3.1-6 7-6s7 2.7 7 6v1H2v-1Zm15.5 1v-1c0-1.9-.8-3.6-2.1-4.8.5-.1 1-.2 1.6-.2 2.8 0 5 2 5 4.5V21h-4.5Z',
  stats: 'M4 20h16v1.5H4V20Zm1-8h3v7H5v-7Zm5.5-6h3v13h-3V6ZM16 10h3v9h-3v-9Z',
  settings: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.6 4.6-1.9-.4a7 7 0 0 0-.6-1.5l1.1-1.6-1.7-1.7-1.6 1.1c-.5-.3-1-.5-1.5-.6l-.4-1.9h-2.4l-.4 1.9c-.5.1-1 .3-1.5.6L6 7.9 4.4 9.6l1.1 1.6c-.3.5-.5 1-.6 1.5l-1.9.4v2.4l1.9.4c.1.5.3 1 .6 1.5l-1.1 1.6L6 20.7l1.6-1.1c.5.3 1 .5 1.5.6l.4 1.9h2.4l.4-1.9c.5-.1 1-.3 1.5-.6l1.6 1.1 1.7-1.7-1.1-1.6c.3-.5.5-1 .6-1.5l1.9-.4v-2.4Z',
};
const TABS = [['game', 'nav.game'], ['profiles', 'nav.players'], ['stats', 'nav.stats'], ['settings', 'nav.settings']];

function renderTabs() {
  const nav = document.getElementById('tabs');
  nav.setAttribute('aria-label', t('nav.label'));
  nav.replaceChildren(...TABS.map(([id, key]) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ICONS[id]);
    path.setAttribute('fill', 'currentColor');
    svg.append(path);
    return h('button', {
      type: 'button', dataset: { testid: `nav-${id}` }, 'aria-current': app.screen === id ? 'page' : null,
      onclick: () => app.go(id),
    }, svg, t(key));
  }));
}

function renderBanner() {
  const b = document.getElementById('banner');
  b.hidden = !app.warning;
  b.textContent = app.warning ? t(app.warning) : '';
}

const SCREENS = { profiles, stats, settings };

function render() {
  app.applyLang();
  const root = document.getElementById('screen');
  root.replaceChildren();
  if (app.screen === 'game') (app.db.current ? game : setup).render(app, root);
  else SCREENS[app.screen].render(app, root);
  renderTabs();
  renderBanner();
}

render();
