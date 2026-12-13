/* Logica Lab – impostazioni.
   - Pannello GLOBALE: vale per tutte le app (testo, animazioni, tempo, nome).
   - Pannello LOCALE: ogni app registra le proprie impostazioni con registerLocal().
   Tutto è salvato in localStorage, solo su questo dispositivo. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.settings = (function () {
  const KEY = 'logicalab.settings.v1';

  /* Impostazioni globali: id, etichetta, tipo e valore iniziale. */
  const GLOBAL_FIELDS = [
    { id: 'fontScale', label: 'Dimensione del testo', type: 'select', default: '1',
      options: [['1', 'Normale'], ['1.15', 'Grande'], ['1.3', 'Molto grande']] },
    { id: 'reduceMotion', label: 'Riduci le animazioni', type: 'checkbox', default: false },
    { id: 'showTimer', label: 'Mostra il tempo', type: 'checkbox', default: false,
      help: 'Il tempo è solo per te: si confronta con il tuo record, mai con quello degli altri.' }
    // Il nome non è più qui: appartiene alla sessione (vedi session.js).
  ];

  const localDefs = {};   // appId -> elenco dei campi locali

  function readAll() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function writeAll(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignora */ }
  }

  function defaultOf(fields, id) {
    const f = fields.find(x => x.id === id);
    return f ? f.default : undefined;
  }

  function getGlobal(id) {
    const v = (readAll().global || {})[id];
    return v === undefined ? defaultOf(GLOBAL_FIELDS, id) : v;
  }
  function getLocal(appId, id) {
    const v = ((readAll().local || {})[appId] || {})[id];
    return v === undefined ? defaultOf(localDefs[appId] || [], id) : v;
  }

  function set(scope, appId, id, value) {
    const all = readAll();
    if (scope === 'global') {
      all.global = all.global || {};
      all.global[id] = value;
    } else {
      all.local = all.local || {};
      all.local[appId] = all.local[appId] || {};
      all.local[appId][id] = value;
    }
    writeAll(all);
    applyGlobal();
    document.dispatchEvent(new CustomEvent('logicalab:settings', { detail: { scope, appId, id, value } }));
  }

  /* Applica le impostazioni globali alla pagina. */
  function applyGlobal() {
    const root = document.documentElement;
    root.style.setProperty('--font-scale', getGlobal('fontScale'));
    root.dataset.reduceMotion = getGlobal('reduceMotion') ? 'true' : 'false';
  }

  function registerLocal(appId, fields) { localDefs[appId] = fields; }

  /* ---------- Pannello ---------- */

  function buildField(f, current, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const id = 'set-' + Math.random().toString(36).slice(2, 8);
    let input;

    if (f.type === 'select') {
      input = document.createElement('select');
      input.className = 'btn';
      f.options.forEach(([value, text]) => {
        const o = document.createElement('option');
        o.value = value; o.textContent = text;
        input.appendChild(o);
      });
      input.value = String(current);
      input.addEventListener('change', () => onChange(input.value));
    } else if (f.type === 'checkbox') {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!current;
      input.addEventListener('change', () => onChange(input.checked));
    } else {
      input = document.createElement('input');
      input.type = 'text';
      input.className = 'text-input';
      input.maxLength = 40;
      input.value = current || '';
      input.addEventListener('input', () => onChange(input.value));
    }
    input.id = id;

    const label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = f.label;

    if (f.type === 'checkbox') { wrap.classList.add('field--check'); wrap.append(input, label); }
    else { wrap.append(label, input); }

    if (f.help) {
      const p = document.createElement('p');
      p.className = 'field__help';
      p.textContent = f.help;
      wrap.appendChild(p);
    }
    return wrap;
  }

  function buildPane(fields, scope, appId) {
    const pane = document.createElement('div');
    pane.className = 'settings-pane stack';
    fields.forEach(f => {
      const current = scope === 'global' ? getGlobal(f.id) : getLocal(appId, f.id);
      pane.appendChild(buildField(f, current, value => set(scope, appId, f.id, value)));
    });
    return pane;
  }

  /* Apre il pannello. appId è l'app corrente (assente nella home). */
  function open(appId) {
    const wrap = document.createElement('div');
    const panes = [];
    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.setAttribute('role', 'tablist');

    function addTab(label, pane) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab';
      b.setAttribute('role', 'tab');
      b.textContent = label;
      b.addEventListener('click', () => select(b, pane));
      tabs.appendChild(b);
      panes.push({ b, pane });
      return b;
    }
    function select(btn, pane) {
      panes.forEach(p => {
        const on = p.b === btn;
        p.b.setAttribute('aria-selected', on ? 'true' : 'false');
        p.pane.hidden = !on;
      });
    }

    const globalPane = buildPane(GLOBAL_FIELDS, 'global');
    const firstTab = addTab('Per tutte le app', globalPane);
    wrap.appendChild(tabs);
    wrap.appendChild(globalPane);

    const localFields = appId && localDefs[appId];
    if (localFields && localFields.length) {
      const localPane = buildPane(localFields, 'local', appId);
      addTab('Solo per questa app', localPane);
      wrap.appendChild(localPane);
    } else {
      tabs.hidden = true;     // un solo pannello: niente schede
    }
    select(firstTab, globalPane);

    LogicaLab.ui.dialog('Impostazioni', wrap);
  }

  applyGlobal();

  return { getGlobal, getLocal, set, registerLocal, open, GLOBAL_FIELDS };
})();
