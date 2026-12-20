/*
 * CCB Assistent (v2.28)
 * - Importa registros de CSV ou texto colado.
 * - Preenche o formulário "Lançar Lições", cadastro por cadastro.
 * - NUNCA clica em Salvar: a revisão e o envio são sempre manuais.
 * - Os dados ficam só no navegador (chrome.storage.local). Nada é enviado a servidores.
 */
(() => {
  'use strict';
  if (window.__preenchedorLicoes) return;

  const norm = (s) =>
    String(s ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\*/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Nome completo = pelo menos duas palavras com 2+ letras.
  const fullName = (s) => norm(s).split(' ').filter((p) => p.length > 1).length >= 2;
  const today = () => {
    const d = new Date();
    return [String(d.getDate()).padStart(2, '0'), String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear()].join('/');
  };

  /* ---------------------------------------------------------------- Colunas */
  const COLS = [
    ['aluno', 'Aluno'],
    ['tipo', 'Tipo'],
    ['data', 'Data'],
    ['modulo', 'Módulo'],
    ['licao_de', 'Lição de'],
    ['licao_ate', 'Lição até'],
    ['fase_de', 'Fase de'],
    ['fase_ate', 'Fase até'],
    ['pagina_de', 'Página de'],
    ['pagina_ate', 'Página até'],
    ['clave', 'Clave'],
    ['metodo', 'Método'],
    ['nota', 'Nota'],
    ['hino', 'Hino'],
    ['voz', 'Voz'],
    ['escala', 'Escala'],
    ['observacoes', 'Observações'],
    ['autorizado_por', 'Autorizante (nome completo)'],
  ];

  /* -------------------------------------------------- Mapa de cada aba/campo */
  const AUTF = { l: ['autorizado por', 'autorizante'], col: 'autorizado_por', req: true, exact: true };
  const SPEC = {
    mts: {
      tab: 'MTS',
      fields: [
        { l: ['data'], col: 'data', req: true },
        { l: ['modulo'], col: 'modulo', req: true },
        { l: ['licoes'], col: 'licao_de', i: 0 },
        { l: ['licoes'], col: 'licao_ate', i: 1 },
        { l: ['observacoes'], col: 'observacoes', req: true },
        AUTF,
      ],
    },
    msa: {
      tab: 'MSA',
      fields: [
        { l: ['data'], col: 'data', req: true },
        { l: ['fases'], col: 'fase_de', i: 0, req: true, clickOption: true },
        { l: ['fases'], col: 'fase_ate', i: 1, req: true, clickOption: true },
        { l: ['paginas'], col: 'pagina_de', i: 0, req: true },
        { l: ['paginas'], col: 'pagina_ate', i: 1, req: true },
        { l: ['licoes'], col: 'licao_de', i: 0 },
        { l: ['licoes'], col: 'licao_ate', i: 1 },
        { l: ['clave'], col: 'clave', kind: 'check' },
        { l: ['observacoes'], col: 'observacoes' },
        AUTF,
      ],
    },
    prova: {
      tab: 'Prova',
      fields: [
        { l: ['data'], col: 'data', req: true },
        { l: ['metodo'], col: 'metodo', kind: 'radio', req: true },
        { l: ['fases'], col: 'fase_de', i: 0, req: true, clickOption: true },
        { l: ['fases'], col: 'fase_ate', i: 1, req: true, clickOption: true },
        { l: ['nota'], col: 'nota', req: true },
        { l: ['observacoes'], col: 'observacoes' },
        AUTF,
      ],
    },
    metodo: {
      tab: 'Método',
      fields: [
        { l: ['data'], col: 'data', req: true },
        { l: ['metodo'], col: 'metodo', req: true, clickOption: true },
        { l: ['paginas'], col: 'pagina_de', i: 0 },
        { l: ['paginas'], col: 'pagina_ate', i: 1 },
        { l: ['licoes'], col: 'licao_de', i: 0 },
        { l: ['licoes'], col: 'licao_ate', i: 1 },
        { l: ['observacoes'], col: 'observacoes' },
        AUTF,
      ],
    },
    hinario: {
      tab: 'Hinário',
      fields: [
        { l: ['data'], col: 'data', req: true },
        { l: ['hino'], col: 'hino', i: 0, req: true },
        { l: ['hino'], col: 'voz', i: 1 },
        { l: ['observacoes'], col: 'observacoes' },
        AUTF,
      ],
      addHymn: true,
    },
    escalas: {
      tab: 'Escalas',
      fields: [
        { l: ['data'], col: 'data', req: true },
        { l: ['escala'], col: 'escala', clickOption: true, exactScaleName: true },
        { l: ['observacoes'], col: 'observacoes' },
        AUTF,
      ],
    },
  };
  const typeKey = (value) => {
    const key = norm(value);
    if (key === 'escala') return 'escalas';
    return key;
  };
  /* -------------------------------------------------------------------- CSV */
  function decodeBuffer(buf) {
    let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(buf); // CSV do Excel
    return t.replace(/^\uFEFF/, '');
  }

  function parseCSV(text) {
    const first = text.split(/\r?\n/)[0] || '';
    const delim = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
    const rows = [];
    let row = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
        } else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = ''; rows.push(row); row = [];
      } else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    const clean = rows.filter((r) => r.some((c) => c.trim() !== ''));
    if (clean.length < 2) return [];
    const aliases = {
      nome: 'aluno', aluno: 'aluno',
      modulo: 'modulo', licao: 'licao', licoes: 'licao',
      pagina: 'pagina', paginas: 'pagina', fase: 'fase', fases: 'fase',
      escala: 'escala', escalas: 'escala',
      autorizante: 'autorizado_por', autorizado: 'autorizado_por',
      autorizante_nome_completo: 'autorizado_por', autorizado_por_nome_completo: 'autorizado_por',
      observacao: 'observacoes', obs: 'observacoes',
    };
    const head = clean[0].map((h) => {
      const key = norm(h).replace(/[()]/g, '').replace(/\s+/g, '_');
      const range = key.match(/^(licao|pagina|fase)_(de|ate|inicial|final)$/);
      if (range) return `${range[1]}_${['de', 'inicial'].includes(range[2]) ? 'de' : 'ate'}`;
      return aliases[key] || key;
    });
    return clean.slice(1).map((r, i) => {
      const o = { _id: i + 1, _status: 'pendente' };
      head.forEach((h, j) => { o[h] = (r[j] ?? '').trim(); });
      for (const key of ['licao', 'pagina', 'fase']) {
        if (o[key]) {
          const [from, to] = parseRange(o[key]);
          o[`${key}_de`] ||= from;
          o[`${key}_ate`] ||= to;
          delete o[key];
        }
      }
      if (!String(o.tipo || '').trim()) o.tipo = inferTipo(o);
      else o.tipo = tipoLabel(o.tipo);
      return o;
    });
  }

  // Lista de problemas de uma linha (vazia = ok).
  function validateRow(r) {
    const p = [];
    const spec = SPEC[typeKey(r.tipo)];
    if (!String(r.aluno || '').trim()) p.push('aluno: obrigatório');
    if (!spec) {
      p.push(`tipo: "${r.tipo || 'vazio'}" inválido (use MTS, MSA, Prova, Método, Hinário ou Escalas)`);
      return p;
    }
    spec.fields.forEach((f) => {
      if (f.req && f.col !== 'autorizado_por' && !String(r[f.col] || '').trim()) {
        p.push(`${f.col}: obrigatório na aba ${spec.tab}`);
      }
    });
    if (!fullName(r.autorizado_por)) p.push('autorizado_por: informe o nome COMPLETO do autorizante');
    return p;
  }

  /* --------------------------------------------------- Texto simples (colar) */
  const KEYMAP = {
    nome: 'aluno', aluno: 'aluno', tipo: 'tipo', data: 'data', modulo: 'modulo',
    'licao de': 'licao_de', 'licao ate': 'licao_ate', 'licao inicial': 'licao_de', 'licao final': 'licao_ate',
    licao: 'licao', licoes: 'licao',
    'pagina de': 'pagina_de', 'pagina ate': 'pagina_ate', 'pagina inicial': 'pagina_de', 'pagina final': 'pagina_ate',
    pagina: 'pagina', paginas: 'pagina',
    'fase de': 'fase_de', 'fase ate': 'fase_ate', 'fase inicial': 'fase_de', 'fase final': 'fase_ate',
    fase: 'fase', fases: 'fase',
    metodo: 'metodo', nota: 'nota', hino: 'hino', voz: 'voz', escala: 'escala', escalas: 'escala', clave: 'clave',
    obs: 'observacoes', observacao: 'observacoes', observacoes: 'observacoes',
    'autorizado por': 'autorizado_por', autorizado: 'autorizado_por', autorizante: 'autorizado_por',
  };
  const KEYS_BY_LEN = Object.keys(KEYMAP).sort((a, b) => b.length - a.length);

  // "4 a 7", "12 e 12", "Fase 1 a 1", "4-7", "5" -> [de, ate]
  function parseRange(v) {
    const s = String(v || '').trim();
    if (!s) return ['', ''];
    const num = (x) => {
      const d = String(x).match(/\d+(?:[.,]\d+)?/);
      return d ? d[0].replace(',', '.') : String(x).trim();
    };
    const m = s.match(/^(.+?)\s+(?:a|até|ate|e|ao)\s+(.+)$/i) || s.match(/^(.+?)\s*[-–]\s*(.+)$/);
    return m ? [num(m[1]), num(m[2])] : [num(s), num(s)];
  }

  function splitVoiceOptions(value) {
    return [...new Set(String(value || '')
      .split(/\s*(?:[|/,;]|\be\b)\s*|\s+/i)
      .map((voice) => voice.trim())
      .filter(Boolean))];
  }

  // Cada cadastro começa em "Nome ..." (ou fica separado por linha em branco).
  function parseBlocks(text) {
    const blocks = [];
    const ignored = [];
    let cur = null;
    const push = () => {
      if (cur && Object.keys(cur).length) blocks.push(cur);
      cur = null;
    };
    String(text || '').split(/\r?\n/).forEach((line) => {
      const raw = line.trim();
      if (!raw) { push(); return; }
      const n = norm(raw);
      const key = KEYS_BY_LEN.find((k) => n === k || n.startsWith(k + ' ') || n.startsWith(k + ':'));
      if (!key) { ignored.push(raw); return; }
      const field = KEYMAP[key];
      const value = raw.slice(key.length).replace(/^[\s:：-]+/, '').trim();
      if (field === 'aluno' && cur && cur.aluno) push();
      cur = cur || {};
      cur[field] = value;
    });
    push();
    blocks.ignored = ignored;
    return blocks;
  }

  // Aceita nome incompleto por palavras completas ou prefixos (ex.: "joao sil" ou "abner").
  function nameMatch(text, name) {
    const n = norm(name);
    const t = norm(text);
    if (!n || !t) return false;
    if (t === n || t.includes(n) || n.includes(t)) return true;
    const textWords = t.split(' ').filter((w) => w.length > 1);
    const nameWords = n.split(' ').filter((w) => w.length > 1);
    return nameWords.length > 0 && nameWords.every((wanted) =>
      textWords.some((actual) => actual.startsWith(wanted) || wanted.startsWith(actual))
    );
  }

  const tipoLabel = (v) => (SPEC[typeKey(v)] ? SPEC[typeKey(v)].tab : String(v || '').trim());

  function inferTipo(r) {
    if (String(r.nota || '').trim()) return 'Prova';
    if (String(r.hino || '').trim() || String(r.voz || '').trim()) return 'Hinário';
    if (String(r.escala || r.escalas || '').trim()) return 'Escalas';
    if (String(r.modulo || '').trim()) return 'MTS';
    if (String(r.metodo || '').trim() && String(r.fase_de || r.fase || '').trim()) return 'Prova';
    if (String(r.metodo || '').trim() && (String(r.pagina_de || r.pagina || '').trim() || String(r.licao_de || r.licao || '').trim())) return 'Método';
    if (String(r.fase_de || r.fase || '').trim() || String(r.pagina_de || r.pagina || '').trim() || String(r.clave || '').trim()) return 'MSA';
    if (String(r.metodo || '').trim()) return 'Método';
    if (String(r.licao_de || r.licao || '').trim() || String(r.observacoes || '').trim()) return 'MTS';
    return '';
  }

  function rowFromBlock(b, def) {
    const r = {};
    COLS.forEach(([c]) => { r[c] = ''; });
    r.aluno = b.aluno || '';
    r.tipo = b.tipo
      ? tipoLabel(b.tipo)
      : def && def.tipo && SPEC[typeKey(def.tipo)]
        ? SPEC[typeKey(def.tipo)].tab
        : inferTipo({ ...b, licao_de: b.licao_de || b.licao, fase_de: b.fase_de || b.fase, pagina_de: b.pagina_de || b.pagina });
    r.data = b.data || today();
    r.modulo = b.modulo || '';
    [r.licao_de, r.licao_ate] = parseRange(b.licao);
    [r.pagina_de, r.pagina_ate] = parseRange(b.pagina);
    [r.fase_de, r.fase_ate] = parseRange(b.fase);
    r.licao_de = b.licao_de || r.licao_de;
    r.licao_ate = b.licao_ate || r.licao_ate;
    r.pagina_de = b.pagina_de || r.pagina_de;
    r.pagina_ate = b.pagina_ate || r.pagina_ate;
    r.fase_de = b.fase_de || r.fase_de;
    r.fase_ate = b.fase_ate || r.fase_ate;
    r.metodo = b.metodo || '';
    r.nota = b.nota || '';
    r.hino = b.hino || '';
    r.voz = b.voz || '';
    r.escala = b.escala || b.escalas || '';
    const CL = { sol: 'Sol', do: 'Dó', fa: 'Fá' };
    r.clave = norm(b.clave || '').split(/[^a-z]+/).map((t) => CL[t]).filter(Boolean).join('|');
    r.observacoes = b.observacoes || '';
    // Nome curto do autorizante só vale se for parte do nome completo padrão.
    const given = b.autorizado_por || '';
    const dflt = (def && def.autorizante) || '';
    r.autorizado_por = !given
      ? dflt
      : !fullName(given) && dflt && norm(dflt).split(' ').includes(norm(given))
        ? dflt
        : given;
    return r;
  }

  /* ------------------------------------------------------------ Preenchimento */
  const CTL = 'input:not([type=hidden]):not(.select2-search__field), select, textarea';

  function findControls(pane, labels) {
    const want = labels.map(norm);
    const lab = [...pane.querySelectorAll('label, legend, .control-label')].find((l) =>
      want.includes(norm(l.textContent))
    );
    if (!lab) return [];
    const box = lab.closest('.form-group');
    const list = box ? [...box.querySelectorAll(CTL)] : [];
    if (!list.length) {
      let n = lab.nextElementSibling;
      while (n && n.tagName !== 'LABEL') {
        if (n.matches(CTL)) list.push(n);
        else list.push(...n.querySelectorAll(CTL));
        n = n.nextElementSibling;
      }
    }
    return list;
  }

  const optText = (el) => norm((el.closest('label') || el.parentElement).textContent);

  function mark(el, cls) {
    const t =
      el.tagName === 'SELECT' && el.nextElementSibling && el.nextElementSibling.classList.contains('select2')
        ? el.nextElementSibling
        : el;
    t.classList.add(cls);
  }

  function setNative(el, value) {
    if (!el) throw new Error('campo do formulário não encontrado');
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // A comparação ignora maiúsculas, acentos e diferenças de pontuação.
  function mouseClick(el) {
    if (!el || typeof el.dispatchEvent !== 'function') return;
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window, button: 0, buttons: 1 }));
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window, button: 0, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, button: 0, buttons: 0, detail: 1 }));
  }

  function chooseSelectOptions(el, selected, clickOption = false) {
    mouseClick(el);
    selected.forEach((option) => {
      mouseClick(option);
      if (clickOption) option.click();
    });
    if (el.multiple) {
      const wanted = new Set(selected);
      [...el.options].forEach((option) => { option.selected = wanted.has(option); });
    } else {
      el.value = selected[0].value;
      [...el.options].forEach((option) => { option.selected = option === selected[0]; });
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return selected.every((option) => option.selected);
  }

  function setSelect(el, wanted, exact, clickOption = false, scalePrefix = false) {
    const w = norm(wanted);
    const opts = [...el.options];
    if (scalePrefix) {
      const normalizeScale = (value) => String(value ?? '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[♭]/g, 'b').replace(/[♯]/g, '#')
        .replace(/\b(bemol)\b/g, 'b').replace(/\b(sustenido)\b/g, '#')
        .replace(/\s+/g, ' ').trim();
      const prefix = normalizeScale(wanted);
      const matches = opts.filter((option) => {
        if (!option.value) return false;
        let label = normalizeScale(option.textContent || option.value);
        label = label.replace(/\b(do|re|mi|fa|sol|la|si)\s+b\b/g, '$1b')
          .replace(/\b(do|re|mi|fa|sol|la|si)\s+#/g, '$1#');
        if (label === prefix) return true;
        if (!prefix || !label.startsWith(prefix)) return false;
        const next = label[prefix.length] || '';
        if (/^(do|re|mi|fa|sol|la|si)$/.test(prefix) && (next === '#' || next === 'b')) return false;
        return !/[a-z0-9]$/.test(prefix) || !/[a-z0-9]/.test(next);
      });
      if (matches.length !== 1) return false;
      return chooseSelectOptions(el, [matches[0]], clickOption);
    }
    if (el.multiple) {
      const requested = String(wanted).split(/[|;,]+/).map((x) => x.trim()).filter(Boolean);
      const canonical = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
      const selected = requested.map((value) => {
        const target = canonical(value);
        const matches = opts.filter((o) => o.value !== '' &&
          (norm(o.textContent) === norm(value) || norm(o.value) === norm(value) || canonical(o.textContent) === target));
        return matches.length === 1 ? matches[0] : null;
      });
      if (selected.some((o) => !o)) return false;
      return chooseSelectOptions(el, selected, clickOption);
    }
    let opt = opts.find((o) => norm(o.textContent) === w || norm(o.value) === w);
    if (!opt) {
      const canonical = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
      const target = canonical(wanted);
      const available = opts.filter((o) => o.value !== '');
      const matches = available.filter((o) => {
        const text = canonical(o.textContent);
        return text && target && (text === target || text.includes(target) || target.includes(text));
      });
      if (matches.length === 1) opt = matches[0];
    }
    if (!opt && !exact) {
      const part = opts.filter((o) => o.value !== '' && norm(o.textContent).includes(w));
      if (part.length === 1) opt = part[0];
    }
    if (!opt && !exact && /^\d+$/.test(w)) {
      const re = new RegExp('(^|\\D)' + w + '(\\D|$)');
      const tok = opts.filter((o) => o.value !== '' && re.test(norm(o.textContent)));
      if (tok.length === 1) opt = tok[0];
    }
    if (!opt) return false;
    return chooseSelectOptions(el, [opt], clickOption);
  }

  function setAuthorizerByName(select, value) {
    const name = String(value).split(/\s+[-–—|]\s+/)[0].trim();
    const canonical = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
    const options = [...select.options].filter((o) => o.value !== '' && o.textContent.trim());
    const exact = options.filter((o) => canonical(o.textContent) === canonical(value));
    const byName = options.filter((o) => nameMatch(norm(o.textContent), name));
    const option = exact.length === 1 ? exact[0] : byName.length === 1 ? byName[0] : null;
    if (!option) return false;
    select.value = option.value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  async function selectAuthorizerByName(select, value) {
    const name = String(value).split(/\s+[-–—|]\s+/)[0].trim();
    if (!fullName(name)) return { ok: false, reason: 'não consegui separar o nome do complemento' };

    const containers = [select.nextElementSibling, select.parentElement, select.closest('.form-group')].filter(Boolean);
    const trigger = containers.map((el) => el.querySelector('.select2-selection, .select2-choice')).find(Boolean);
    if (!trigger) return { ok: false, reason: 'controle de busca do autorizante não localizado' };

    const isVisible = (el) => {
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
    };
    const findSearch = () => {
      const selectors = [
        '.select2-search__field',
        '.select2-input',
      ].join(', ');
      const scopedSearch = containers.flatMap((container) => [...container.querySelectorAll(selectors)])
        .find(isVisible);
      if (scopedSearch) return scopedSearch;
      const controlledIds = String(trigger.getAttribute('aria-controls') || trigger.getAttribute('aria-owns') || '')
        .split(/\s+/).filter(Boolean);
      const controlledSearch = controlledIds.flatMap((id) => {
        const node = document.getElementById(id);
        const parent = node && (node.closest('.select2-dropdown, .select2-drop, .select2-container') || node.parentElement);
        return parent ? [...parent.querySelectorAll(selectors)] : [];
      }).find(isVisible);
      if (controlledSearch) return controlledSearch;
      const openContainers = [...document.querySelectorAll('.select2-container--open, .select2-drop-active, .select2-dropdown')]
        .filter(isVisible);
      const openSearch = openContainers.flatMap((container) => [...container.querySelectorAll(selectors)]).find(isVisible);
      if (openSearch) return openSearch;
      const search = [...document.querySelectorAll(selectors)].find(isVisible);
      if (search) return search;
      const active = document.activeElement;
      return active && active.matches('input') && /select2/i.test(String(active.className)) && isVisible(active)
        ? active
        : null;
    };
    const waitForSearch = async () => {
      let found = findSearch();
      for (let i = 0; i < 8 && !found; i++) {
        await sleep(100);
        found = findSearch();
      }
      return found;
    };
    trigger.focus();
    trigger.dispatchEvent(new MouseEvent('mousedown', {
      bubbles: true, cancelable: true, view: window, button: 0, buttons: 1,
    }));
    trigger.dispatchEvent(new MouseEvent('mouseup', {
      bubbles: true, cancelable: true, view: window, button: 0, buttons: 0,
    }));
    let search = await waitForSearch();
    if (!search) {
      trigger.click();
      search = await waitForSearch();
    }
    if (!search) {
      trigger.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40, bubbles: true,
      }));
      search = await waitForSearch();
    }
    if (!search) {
      const visibleInputs = [...document.querySelectorAll('input')]
        .filter(isVisible)
        .map((el) => String(el.className || el.type || 'input').slice(0, 50))
        .slice(0, 5);
      const options = [...select.options]
        .filter((o) => o.value !== '' && o.textContent.trim())
        .slice(0, 5)
        .map((o) => o.textContent.trim());
      const uiClasses = [...document.querySelectorAll('[class*="select2"]')]
        .filter(isVisible)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).trim().replace(/\s+/g, '.')}`)
        .slice(0, 6);
      return {
        ok: false,
        reason: `a caixa de busca do autorizante não apareceu (campos visíveis: ${visibleInputs.join(', ') || 'nenhum'}; controles: ${uiClasses.join(', ') || 'nenhum'}; opções carregadas: ${options.join(' | ') || 'nenhuma'})`,
      };
    }
    setNative(search, name);
    // Select2 antigo atualiza os resultados em keyup, não apenas em input/change.
    search.dispatchEvent(new KeyboardEvent('keyup', {
      key: 'a', code: 'KeyA', keyCode: 65, which: 65, bubbles: true,
    }));

    const canonical = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
    let results = [];
    for (let i = 0; i < 10 && !results.length; i++) {
      await sleep(150);
      results = [...document.querySelectorAll(
        '.select2-results__option, .select2-result-selectable, [role="option"]'
      )]
        .filter((item) => isVisible(item) && nameMatch(norm(item.textContent), name));
    }
    if (!results.length) return { ok: false, reason: `a busca não retornou resultado para "${name}"` };
    const exactFull = results.filter((item) => canonical(item.textContent) === canonical(value));
    const chosen = exactFull.length === 1 ? exactFull[0] : results.length === 1 ? results[0] : null;
    if (!chosen) return { ok: false, reason: `a busca retornou ${results.length} opções para "${name}"` };
    const mouseEvent = (type, buttons) => new MouseEvent(type, {
      bubbles: true, cancelable: true, view: window, button: 0, buttons,
    });
    chosen.dispatchEvent(mouseEvent('mouseover', 1));
    chosen.dispatchEvent(mouseEvent('mousedown', 1));
    chosen.dispatchEvent(mouseEvent('mouseup', 0));
    await sleep(180);
    const readSelection = () => {
      const selectedText = containers
        .map((el) => el.querySelector('.select2-selection__rendered, .select2-chosen'))
        .find(Boolean);
      return Boolean(select.value) || Boolean(selectedText && nameMatch(norm(selectedText.textContent), name));
    };
    if (!readSelection()) {
      chosen.click();
      await sleep(250);
    }
    const selected = readSelection();
    return selected
      ? { ok: true }
      : { ok: false, reason: 'a opção foi clicada, mas o campo não confirmou o nome selecionado' };
  }

  async function selectScaleByName(select, value) {
    const normalize = (text) => String(text ?? '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[♭]/g, 'b').replace(/[♯]/g, '#')
      .replace(/\bbemol\b/g, 'b').replace(/\bsustenido\b/g, '#')
      .replace(/\b(do|re|mi|fa|sol|la|si)\s+b\b/g, '$1b')
      .replace(/\b(do|re|mi|fa|sol|la|si)\s+#/g, '$1#')
      .replace(/\s+/g, ' ').trim();
    const sameName = (label, name) => normalize(label) === normalize(name);
    const names = String(value).split(/[|;,]+/).map((part) => part.trim()).filter(Boolean);
    if (!names.length) return { ok: false, reason: 'informe o nome completo da escala' };
    const containers = [select.nextElementSibling, select.parentElement, select.closest('.form-group')].filter(Boolean);
    const trigger = containers.map((el) => el.querySelector('.select2-selection, .select2-choice')).find(Boolean);
    if (!trigger) return { ok: false, reason: 'controle de seleção das escalas não localizado' };
    const isVisible = (el) => {
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
    };
    const getResults = () => [...document.querySelectorAll(
      '.select2-results__option, .select2-result-selectable, [role="option"]'
    )].filter((item) => isVisible(item) && item.textContent.trim() && !item.matches('[aria-disabled="true"]'));
    const closeDropdown = () => {
      const active = document.activeElement;
      if (active && active.matches('input')) {
        active.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
        active.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
      }
      if (getResults().length) mouseClick(trigger);
    };
    const click = (el) => {
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window, button: 0, buttons: 1 }));
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window, button: 0, buttons: 1 }));
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window, button: 0, buttons: 0 }));
      el.click();
    };
    for (const name of names) {
      let results = getResults();
      if (!results.length) {
        trigger.focus();
        mouseClick(trigger);
        for (let i = 0; i < 10 && !results.length; i++) {
          await sleep(100);
          results = getResults();
        }
        if (!results.length) {
          trigger.click();
          for (let i = 0; i < 10 && !results.length; i++) {
            await sleep(100);
            results = getResults();
          }
        }
      }
      const matching = results.filter((item) => sameName(item.textContent, name));
      if (matching.length !== 1) {
        closeDropdown();
        return { ok: false, reason: matching.length
          ? `o nome "${name}" combina com ${matching.length} opções`
          : `a escala "${name}" não foi encontrada; use o nome completo igual ao da lista` };
      }
      const chosen = matching[0];
      click(chosen);
      await sleep(180);
      const selected = [...select.options].some((option) => option.selected && sameName(option.textContent || option.value, name));
      const selectedText = containers.flatMap((container) =>
        [...container.querySelectorAll('.select2-selection__choice, .select2-search-choice, .select2-chosen')]
      ).some((item) => sameName(item.textContent, name));
      if (!selected && !selectedText) {
        closeDropdown();
        return { ok: false, reason: `a opção "${chosen.textContent.trim()}" foi clicada, mas não ficou selecionada` };
      }
      closeDropdown();
    }
    return { ok: true };
  }

  // Devolve null se deu certo, ou o motivo da falha.
  async function applyValue(ctls, f, value) {
    if (f.kind === 'check') {
      const boxes = ctls.filter((c) => c.type === 'checkbox');
      if (!boxes.length) return 'campo não encontrado no formulário';
      const wanted = value.split(/[|;,/]+/).map(norm).filter(Boolean);
      const missing = wanted.filter((w) => !boxes.some((b) => optText(b) === w));
      boxes.forEach((b) => {
        const should = wanted.includes(optText(b));
        if (b.checked !== should) b.click();
        if (should) mark(b, 'pl-ok');
      });
      return missing.length ? `opção não existe: ${missing.join(', ')}` : null;
    }
    if (f.kind === 'radio') {
      const radios = ctls.filter((c) => c.type === 'radio');
      if (!radios.length) return 'campo não encontrado no formulário';
      const r = radios.find((x) => optText(x) === norm(value));
      if (!r) return `opção "${value}" não existe`;
      if (!r.checked) r.click();
      mark(r, 'pl-ok');
      return null;
    }
    const el = ctls[f.i || 0];
    if (!el) return 'campo não encontrado no formulário';
    if (el.tagName === 'SELECT') {
      if (f.exactScaleName) {
        const result = await selectScaleByName(el, value);
        if (!result.ok) {
          mark(el, 'pl-warn');
          return result.reason;
        }
        mark(el, 'pl-ok');
        return null;
      }
      if (!setSelect(el, value, f.exact, f.clickOption)) {
        if (f.col === 'autorizado_por') {
          if (setAuthorizerByName(el, value)) {
            mark(el, 'pl-ok');
            return null;
          }
          const result = await selectAuthorizerByName(el, value);
          if (result.ok) {
            mark(el, 'pl-ok');
            return null;
          }
          mark(el, 'pl-warn');
          return `${result.reason}. Confira se o nome aparece na lista.`;
        }
        mark(el, 'pl-warn');
        return f.exact
          ? `não encontrei uma opção única para "${value}". Pesquise o nome no campo Autorizado por`
          : `"${value}" não existe na lista`;
      }
    } else {
      setNative(el, value);
    }
    mark(el, 'pl-ok');
    return null;
  }

  const hymnAdds = new WeakMap();
  async function addHymn(pane, row) {
    const hino = findControls(pane, ['hino'])[0];
    if (!hino || !hino.value.trim()) return 'hino: campo não encontrado ou vazio';
    const key = `${row._id ?? ''}|${norm(row.hino)}|${norm(row.voz)}`;
    let added = hymnAdds.get(pane);
    if (!added) { added = new Set(); hymnAdds.set(pane, added); }
    if (added.has(key)) return null;

    let group = hino.parentElement;
    let plus = null;
    for (let i = 0; i < 5 && group && group !== pane && !plus; i++, group = group.parentElement) {
      plus = [...group.querySelectorAll('button, input[type="button"], a')]
        .find((el) => el.textContent.trim() === '+' || el.value?.trim() === '+' ||
          norm(el.getAttribute('aria-label') || el.title || el.getAttribute('data-original-title')).includes('adicionar hino') ||
          Boolean(el.querySelector('.fa-plus, .glyphicon-plus, [class*="plus"]')));
    }
    if (!plus) {
      const candidates = [...pane.querySelectorAll('button, input[type="button"], a')]
        .filter((el) => el.textContent.trim() === '+' || el.value?.trim() === '+' ||
          Boolean(el.querySelector('.fa-plus, .glyphicon-plus, [class*="plus"]')));
      if (candidates.length === 1) plus = candidates[0];
    }
    if (!plus) return 'hino: botão + para adicionar não encontrado';

    added.add(key);
    if (plus.tagName === 'BUTTON') plus.type = 'button';
    if (plus.tagName === 'INPUT') plus.type = 'button';
    if (plus.tagName === 'A') {
      plus.addEventListener('click', (event) => event.preventDefault(), { capture: true, once: true });
    }
    plus.click();
    await sleep(250);
    return null;
  }

  async function fillModal(modal, row) {
    const spec = SPEC[typeKey(row.tipo)];
    if (!spec) {
      return { ok: false, msg: `Tipo "${row.tipo}" não suportado. Use MTS, MSA, Prova, Método, Hinário ou Escalas.` };
    }
    modal.querySelectorAll('.pl-ok, .pl-warn').forEach((e) => e.classList.remove('pl-ok', 'pl-warn'));

    const tab = [...modal.querySelectorAll('.nav-tabs a, [role="tab"]')].find(
      (a) => norm(a.textContent) === norm(spec.tab)
    );
    if (!tab) return { ok: false, msg: `Aba "${spec.tab}" não encontrada neste formulário.` };
    tab.click();
    await sleep(250);

    let pane = null;
    const href = tab.getAttribute('href');
    if (href && href.length > 1 && href.startsWith('#')) {
      try { pane = modal.querySelector(href); } catch (e) { /* ignora */ }
    }
    pane = pane || modal.querySelector('.tab-pane.active') || modal;

    const done = [];
    const problems = [];
    for (const f of spec.fields) {
      if (spec.addHymn && ['hino', 'voz'].includes(f.col)) continue;
      const value = (row[f.col] ?? '').trim();
      if (!value) {
        if (f.req) problems.push(`${f.col}: vazio na planilha, preencha manualmente`);
        continue;
      }
      if (f.col === 'autorizado_por' && !fullName(value)) {
        problems.push('autorizado_por: informe o nome COMPLETO do autorizante (campo não preenchido)');
        const c = findControls(pane, f.l)[0];
        if (c) mark(c, 'pl-warn');
        continue;
      }
      const err = await applyValue(findControls(pane, f.l), f, value);
      if (err) problems.push(`${f.col}: ${err}`);
      else done.push(f.col);
    }
    if (spec.addHymn) {
      const hinoField = spec.fields.find((f) => f.col === 'hino');
      const vozField = spec.fields.find((f) => f.col === 'voz');
      const voices = splitVoiceOptions(row.voz);
      const repeatVoices = voices.length ? voices : [''];
      let addedCount = 0;
      for (let i = 0; i < repeatVoices.length; i++) {
        const voice = repeatVoices[i];
        const hinoError = await applyValue(findControls(pane, hinoField.l), hinoField, row.hino || '');
        if (hinoError) {
          problems.push(`hino: ${hinoError}`);
          break;
        }
        if (voice) {
          const vozError = await applyValue(findControls(pane, vozField.l), vozField, voice);
          if (vozError) {
            problems.push(`voz (${voice}): ${vozError}`);
            continue;
          }
        }
        const hymnRow = { ...row, _id: `${row._id ?? ''}:hino:${i}`, voz: voice };
        const addError = await addHymn(pane, hymnRow);
        if (addError) problems.push(addError);
        else addedCount++;
      }
      if (addedCount) done.push(addedCount > 1 ? `${addedCount} hinos/vozes adicionados` : 'hino adicionado');
    }
    return { ok: true, done, problems };
  }

  /* ------------------------------------------------------------- Modal aberto */
  function openModal() {
    return [...document.querySelectorAll('.modal')].find((m) => {
      const s = getComputedStyle(m);
      return (
        s.display !== 'none' &&
        s.visibility !== 'hidden' &&
        norm(m.textContent.slice(0, 400)).includes('lancar licoes')
      );
    });
  }

  function studentText(m) {
    const a = m.querySelector('.alert');
    return norm(a ? a.textContent : (m.querySelector('.modal-body') || m).textContent.slice(0, 200));
  }

  const studentName = (m) => studentText(m).split(' / ')[0].trim();

  /* ------------------------------------------------------------ Armazenamento */
  const store = {
    get: () => new Promise((r) => chrome.storage.local.get('rows', (d) => r((d && d.rows) || []))),
    set: (rows) => new Promise((r) => chrome.storage.local.set({ rows }, r)),
    getAutoRun: () => new Promise((r) => chrome.storage.local.get('autoRun', (d) => r(Boolean(d && d.autoRun)))),
    setAutoRun: (autoRun) => new Promise((r) => chrome.storage.local.set({ autoRun }, r)),
    getSavePending: () => new Promise((r) => chrome.storage.local.get('savePending', (d) => r(d && d.savePending))),
    setSavePending: (savePending) => new Promise((r) => chrome.storage.local.set({ savePending }, r)),
  };

  /* ------------------------------------------------------------------ Painel */
  function buildPanel() {
    const page = document.createElement('style');
    page.textContent =
      '.pl-ok{outline:2px solid #2e9e4f!important;outline-offset:1px}' +
      '.pl-warn{outline:2px solid #e8a317!important;outline-offset:1px;background-color:#fff6dc!important}';
    document.documentElement.appendChild(page);

    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483647;';
    // Impede que o foco do modal do Bootstrap "roube" o foco do nosso painel.
    host.addEventListener('focusin', (e) => e.stopPropagation());
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `
      <style>
        *{box-sizing:border-box;font-family:system-ui,Segoe UI,Roboto,sans-serif}
        [hidden]{display:none!important}
        .box{width:320px;background:#fff;border:1px solid #b9c4d0;border-radius:6px;
             box-shadow:0 4px 18px rgba(0,0,0,.25);font-size:13px;color:#1f2d3a}
        .head{display:flex;justify-content:space-between;align-items:center;background:#0d4072;
              color:#fff;padding:8px 10px;border-radius:6px 6px 0 0;font-weight:600}
        .head button{background:none;border:0;color:#fff;font-size:16px;cursor:pointer;line-height:1}
        .body{padding:10px;display:flex;flex-direction:column;gap:8px;max-height:calc(100vh - 90px);overflow:auto}
        .box.min .body{display:none}.box.min .head{border-radius:6px}
        .tabs{display:flex;border-bottom:1px solid #cfd8e1}
        .t{flex:1;background:none;border:0;border-bottom:3px solid transparent;padding:6px;cursor:pointer;
           font-weight:600;color:#5b6b7a}
        .t.on{color:#0d4072;border-bottom-color:#0d4072}
        section{display:flex;flex-direction:column;gap:8px}
        button.b{border:1px solid #0d4072;background:#fff;color:#0d4072;border-radius:4px;
                 padding:6px 8px;cursor:pointer;font-size:13px}
        button.b:hover:not(:disabled){background:#eaf1f8}
        button.main{background:#0d4072;color:#fff;font-weight:600}
        button.main:hover:not(:disabled){background:#0a3159}
        button.okb{background:#2e7d4f;border-color:#2e7d4f;color:#fff;font-weight:600}
        button.okb:hover:not(:disabled){background:#256a42}
        button.skipb{background:#fff7e8;border-color:#c88719;color:#7a5200;font-weight:600}
        button.skipb:hover:not(:disabled){background:#ffefcf}
        button:disabled{opacity:.45;cursor:not-allowed}
        .row{display:flex;gap:6px}.row .b{flex:1}
        .nav{display:flex;align-items:center;gap:6px}.nav .b{padding:4px 10px}
        #ctx{flex:1;white-space:pre-line;line-height:1.35}
        .bar{height:6px;background:#e3e9ef;border-radius:3px;overflow:hidden}
        #barIn{height:100%;width:0;background:#2e7d4f;transition:width .3s}
        #msg{white-space:pre-line;line-height:1.4;font-size:12px;max-height:190px;overflow:auto;
             padding:8px;border-radius:4px;border:1px solid}
        #msg.err{background:#fdecea;border-color:#e0a09b;color:#8c1d18;font-weight:600}
        #msg .msg-title{font-size:13px;margin-bottom:5px}
        #msg .msg-label{font-size:11px;text-transform:uppercase;letter-spacing:.03em;margin-top:5px}
        #msg .msg-detail{font-weight:400;white-space:pre-line}
        #msg .msg-fields{margin-top:6px;padding-top:5px;border-top:1px solid rgba(140,29,24,.2)}
        #msg .msg-next{margin-top:6px;font-weight:400}
        #msg.warn{background:#fff6dc;border-color:#e8c870;color:#7a5200}
        #msg.okmsg{background:#e8f5ec;border-color:#9fd0b0;color:#1d5a35}
        #msg.info{background:#eef3f8;border-color:#c5d3e0;color:#1f2d3a}
        #loadStatus{white-space:pre-line;line-height:1.4;font-size:12px;padding:8px;border-radius:4px;border:1px solid}
        #loadStatus.err{background:#fdecea;border-color:#e0a09b;color:#8c1d18;font-weight:600}
        #loadStatus.okmsg{background:#e8f5ec;border-color:#9fd0b0;color:#1d5a35;font-weight:600}
        #loadStatus.info{background:#eef3f8;border-color:#c5d3e0;color:#1f2d3a}
        .muted{color:#5b6b7a;font-size:12px}
        summary{cursor:pointer;margin:2px 0}
        details>*:not(summary){margin-top:6px}
        #paste{font-family:Consolas,monospace;font-size:12px}
        hr{border:0;border-top:1px solid #dde4ea;margin:2px 0;width:100%}
        .f{display:flex;flex-direction:column;gap:2px;margin-bottom:4px}
        .f>label{font-size:12px;font-weight:600}
        input[type=text],input:not([type]),select,textarea{width:100%;padding:5px 6px;border:1px solid #b9c4d0;
          border-radius:4px;font-size:13px}
        #studentChoice{display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid #e8c870;
          border-radius:4px;background:#fff6dc}
        #studentChoice label{font-size:12px;font-weight:600;color:#7a5200}
        label.chk{display:inline-flex;gap:4px;align-items:center;font-weight:400;margin-right:10px;font-size:13px}
      </style>
      <div class="box" id="box">
        <div class="head"><span>CCB Assistent</span><button id="min" title="Minimizar">–</button></div>
        <div class="body">
          <div class="tabs"><button class="t on" id="tFill">Preencher</button><button class="t" id="tSheet">Planilha</button></div>
          <div id="loadStatus" class="muted" role="status" aria-live="polite">Nenhum arquivo carregado nesta sessão.</div>
          <div id="msg" role="alert" aria-live="assertive" hidden></div>

          <section id="pFill">
            <div class="muted" id="count"></div>
            <div class="bar"><div id="barIn"></div></div>
            <div class="nav">
              <button class="b" id="prev" title="Cadastro anterior">‹</button>
              <div id="ctx"></div>
              <button class="b" id="next" title="Próximo cadastro">›</button>
            </div>
            <button class="b main" id="autoStart">Iniciar sequência automática</button>
            <div id="studentChoice" hidden>
              <label for="studentChoiceSelect">Foram encontrados nomes parecidos. Escolha o aluno correto:</label>
              <select id="studentChoiceSelect"></select>
              <button class="b main" id="studentChoiceConfirm">Usar este aluno e continuar</button>
            </div>
            <div class="muted">A sequência seleciona o aluno e preenche a ficha. Você confere e clica em Salvar; depois disso, ela segue para o próximo cadastro.</div>
            <button class="b" id="autoStop" hidden>Parar sequência</button>
            <button class="b main" id="fill" disabled>Repreencher (sem salvar)</button>
            <div class="muted">Com uma linha na planilha e o formulário do aluno aberto, o preenchimento acontece automaticamente. Confira e salve você mesmo.</div>
            <button class="b okb" id="done" disabled>2. Já salvei: concluir e ir para o próximo</button>
            <button class="b skipb" id="skip" disabled>Pular sem salvar e ir para o próximo</button>
          </section>

          <section id="pSheet" hidden>
            <input type="file" id="file" accept=".csv,text/csv" hidden>
            <button class="b main" id="pick">Carregar CSV</button>
            <div class="muted">Um CSV válido é carregado e processado automaticamente.</div>
            <hr>
            <label for="paste"><b>Colar texto</b></label>
            <textarea id="paste" rows="10" placeholder="Nome João Silva Santos&#10;Tipo MSA&#10;Fase 1 a 1&#10;Página 12 e 12&#10;Autorizante Nome Completo"></textarea>
            <div class="row">
              <button class="b" id="clearPaste" disabled>Apagar texto</button>
              <button class="b main" id="processPaste" disabled>Prosseguir</button>
            </div>
            <div class="muted">Cole os cadastros completos, revise o texto e clique em Prosseguir para iniciar o preenchimento.</div>
          </section>
        </div>
      </div>`;
    document.documentElement.appendChild(host);

    const $ = (s) => sh.querySelector(s);
    let rows = [];
    let curId = null;

    const say = (text, kind) => {
      const m = $('#msg');
      if (!m) return;
      m.hidden = !text;
      m.className = kind || 'info';
      m.replaceChildren();
      if (!text) return;
      if (kind !== 'err') {
        m.textContent = text;
        return;
      }

      const clean = String(text).replace(/^ERRO\s*[—–-]\s*/i, '').trim();
      const normalized = norm(clean);
      const fields = [
        ['aluno', 'Aluno'], ['tipo', 'Tipo de lição'], ['data', 'Data'], ['modulo', 'Módulo'],
        ['licao_de', 'Lição inicial'], ['licao_ate', 'Lição final'],
        ['fase_de', 'Fase inicial'], ['fase_ate', 'Fase final'],
        ['pagina_de', 'Página inicial'], ['pagina_ate', 'Página final'],
        ['clave', 'Clave'], ['metodo', 'Método'], ['nota', 'Nota'], ['hino', 'Hino'],
        ['voz', 'Voz'], ['escala', 'Escala'], ['observacoes', 'Observações'], ['autorizado_por', 'Autorizante'],
      ];
      const mentioned = fields.filter(([key]) =>
        new RegExp(`(^|[^a-z0-9_])${key}([^a-z0-9_]|$)`, 'i').test(normalized)
      );

      let title = 'Não foi possível concluir esta etapa';
      let next = 'Confira o detalhe acima, corrija o dado indicado e tente novamente.';
      if (normalized.includes('extension context invalidated')) {
        title = 'A página precisa ser atualizada';
        next = 'Recarregue o site com Ctrl+Shift+R e tente novamente.';
      } else if (normalized.includes('autorizado_por') || normalized.includes('autorizante')) {
        title = 'Não foi possível selecionar o autorizante';
        next = 'Confira o nome no cadastro, abra a lista “Autorizado por” e selecione a opção correspondente.';
      } else if (normalized.includes('csv')) {
        title = 'O CSV não foi carregado';
        next = 'Confira o cabeçalho e os dados da linha indicada; depois selecione o arquivo novamente.';
      } else if (normalized.includes('aluno nao encontrado') || normalized.includes('aluno não encontrado')) {
        title = 'Aluno não localizado';
        next = 'Confira a grafia do nome e se o aluno aparece na lista do sistema.';
      } else if (normalized.includes('obrigatorio') || normalized.includes('vazio') || normalized.includes('nao preenchido')) {
        title = 'Há campo obrigatório vazio';
        next = 'Preencha ou corrija os campos indicados antes de salvar.';
      } else if (normalized.includes('nao encontrei cadastros') || normalized.includes('nada foi processado')) {
        title = 'O texto não pôde ser interpretado';
        next = 'Comece cada cadastro com “Nome” e inclua os campos obrigatórios do tipo de lição.';
      }

      const heading = document.createElement('div');
      heading.className = 'msg-title';
      heading.textContent = title;
      const detail = document.createElement('div');
      detail.className = 'msg-detail';
      const happenedLabel = document.createElement('div');
      happenedLabel.className = 'msg-label';
      happenedLabel.textContent = 'O que aconteceu';
      let humanDetail = clean;
      fields.forEach(([key, label]) => {
        humanDetail = humanDetail.replace(new RegExp(`\\b${key}\\b`, 'gi'), label);
      });
      detail.textContent = humanDetail;
      m.append(heading, happenedLabel, detail);

      if (mentioned.length) {
        const fieldList = document.createElement('div');
        fieldList.className = 'msg-fields';
        const label = document.createElement('strong');
        label.textContent = 'Campo(s) faltando ou com erro: ';
        fieldList.append(label, document.createTextNode(mentioned.map(([, name]) => name).join(', ')));
        m.appendChild(fieldList);
      }
      const guidance = document.createElement('div');
      guidance.className = 'msg-next';
      const guidanceLabel = document.createElement('strong');
      guidanceLabel.textContent = 'Próximo passo: ';
      guidance.append(guidanceLabel, document.createTextNode(next));
      m.appendChild(guidance);
    };
    const setLoadStatus = (text, kind) => {
      const status = $('#loadStatus');
      if (!status) return;
      status.textContent = text;
      status.className = kind || 'muted';
    };
    const save = () => store.set(rows);
    const rowById = (id) => rows.find((r) => r._id === id);
    const live = () => rows.filter((r) => r._status !== 'concluida' && r._status !== 'pulado');
    const STATUS = { pendente: '', preenchida: ' · preenchida (falta salvar)', concluida: ' · concluída', pulado: ' · pulado sem salvar' };

    function navList(modal) {
      if (!modal) return live();
      const t = studentText(modal);
      return live().filter((r) => nameMatch(t, r.aluno));
    }

    /* ---- aba Preencher ---- */
    const autoApplied = new WeakMap();
    let autoInProgress = false;
    let autoState = 'idle';
    let autoSaveAt = 0;
    let autoAdvanceBusy = false;
    let autoRunId = 0;
    let pendingStudentChoice = null;

    async function fillAutomatically(modal, row) {
      let applied = autoApplied.get(modal);
      if (!applied) {
        applied = new Set();
        autoApplied.set(modal, applied);
      }
      if (applied.has(row._id) || autoInProgress) return;

      applied.add(row._id);
      autoInProgress = true;
      try {
        say('Aplicando automaticamente…');
        const res = await fillModal(modal, row);
        if (!res.ok) {
          say('ERRO — ' + res.msg, 'err');
          return;
        }
        if (row._status === 'pendente') row._status = 'preenchida';
        await save();
        refresh();
        if (res.problems.length) {
          say(
            `ERRO — ${res.problems.length} problema(s) neste cadastro:\n• ${res.problems.join('\n• ')}\n\n` +
              'Corrija os campos em amarelo antes de salvar.',
            'err'
          );
        } else {
          say(
            `${res.done.length} campo(s) preenchido(s) automaticamente ✔\nConfira tudo e clique em Salvar você mesmo.`,
            'okmsg'
          );
        }
      } catch (e) {
        say('ERRO — não consegui preencher automaticamente. Use o botão de preenchimento manual.', 'err');
      } finally {
        autoInProgress = false;
        refresh();
      }
    }

    function studentSearchInput() {
      return [...document.querySelectorAll('input[type="search"], input[placeholder]')].find((el) =>
        norm(el.getAttribute('placeholder') || '').includes('informe dados para a pesquisa')
      );
    }

    function visible(el) {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length > 0;
    }

    async function ensureStudentList() {
      let search = studentSearchInput();
      if (search) return search;

      const findAlunos = () => [...document.querySelectorAll('a, button, [role="button"]')].find((el) =>
        visible(el) && norm(el.textContent) === 'alunos'
      );
      let alunos = findAlunos();
      if (!alunos) {
        const gem = [...document.querySelectorAll('a, button, [role="button"]')].find((el) =>
          visible(el) && norm(el.textContent).replace(/\s/g, '') === 'g.e.m'
        );
        if (!gem) throw new Error('menu G.E.M. não encontrado');
        gem.click();
        for (let i = 0; i < 15 && !alunos; i++) {
          await sleep(150);
          alunos = findAlunos();
        }
      }
      if (!alunos) throw new Error('opção Alunos não encontrada no menu G.E.M.');
      alunos.click();

      for (let i = 0; i < 80; i++) {
        await sleep(250);
        search = studentSearchInput();
        if (search) return search;
      }
      throw new Error('a lista de alunos não carregou');
    }

    function exactStudentRows(name) {
      const wanted = norm(name);
      return [...document.querySelectorAll('table tbody tr')].filter((tr) => {
        const cell = tr.cells && tr.cells.length > 1 ? tr.cells[1] : tr.querySelector('td');
        const text = norm(cell ? cell.textContent : '').replace(/\s*\(compartilhado\)$/, '');
        return text === wanted;
      });
    }

    function studentRowName(tr) {
      const cell = tr && tr.cells && tr.cells.length > 1 ? tr.cells[1] : tr && tr.querySelector('td');
      return norm(cell ? cell.textContent : '').replace(/\s*\(compartilhado\)$/, '');
    }

    function partialStudentRows(name) {
      return [...document.querySelectorAll('table tbody tr')].filter((tr) => nameMatch(studentRowName(tr), name));
    }

    function showStudentChoice(row, runId, matches) {
      pendingStudentChoice = { row, runId, matches };
      const select = $('#studentChoiceSelect');
      select.replaceChildren();
      matches.forEach((tr, i) => {
        const option = document.createElement('option');
        option.value = String(i);
        option.textContent = studentRowName(tr);
        select.appendChild(option);
      });
      $('#studentChoice').hidden = false;
      autoState = 'choosing';
      say(
        `Nome parcial "${row.aluno}" encontrou ${matches.length} alunos parecidos.\n` +
          'Escolha o aluno correto no painel. Depois a extensão continuará preenchendo sozinho.',
        'warn'
      );
      refresh();
    }

    async function openChosenStudent() {
      if (!pendingStudentChoice) return;
      const choice = pendingStudentChoice;
      const index = Number($('#studentChoiceSelect').value);
      const tr = choice.matches[index];
      if (!tr) return;

      pendingStudentChoice = null;
      $('#studentChoice').hidden = true;
      await openSelectedStudent(choice.row, choice.runId, tr);
    }

    async function openSelectedStudent(row, runId, tr) {
      if (runId !== autoRunId || autoState !== 'opening') return;
      autoAdvanceBusy = true;
      try {
        const checks = [...document.querySelectorAll('table tbody input[type="checkbox"]')];
        checks.forEach((check) => { if (check.checked) check.click(); });
        const check = tr.querySelector('input[type="checkbox"]');
        if (!check) throw new Error('caixa de seleção do aluno não encontrada');
        if (!check.checked) check.click();

        const addButton = [...document.querySelectorAll('button, a, input[type="button"], input[type="submit"]')].find((el) =>
          norm(el.textContent || el.value || '').includes('adicionar licoes')
        );
        if (!addButton) throw new Error('botão Adicionar Lições não encontrado');
        addButton.click();

        let modal = null;
        for (let i = 0; i < 30 && !modal; i++) {
          await sleep(200);
          if (runId !== autoRunId || autoState !== 'opening') return;
          modal = openModal();
        }
        if (!modal) throw new Error('o formulário Lançar Lições não abriu');

        autoState = 'reviewing';
        curId = row._id;
        refresh();
        await fillAutomatically(modal, row);
      } catch (e) {
        autoState = 'idle';
        await store.setAutoRun(false);
        say(`ERRO — sequência pausada: ${e.message}`, 'err');
      } finally {
        autoAdvanceBusy = false;
        refresh();
      }
    }

    async function openStudentAutomatically(row) {
      if (autoAdvanceBusy) return;
      const runId = ++autoRunId;
      autoAdvanceBusy = true;
      autoState = 'opening';
      try {
        const search = await ensureStudentList();
        if (runId !== autoRunId || autoState !== 'opening') return;

        const checks = [...document.querySelectorAll('table tbody input[type="checkbox"]')];
        checks.forEach((check) => { if (check.checked) check.click(); });
        setNative(search, row.aluno);
        await sleep(500);
        if (runId !== autoRunId || autoState !== 'opening') return;

        let matches = exactStudentRows(row.aluno);
        if (matches.length === 0) matches = partialStudentRows(row.aluno);
        if (matches.length === 0) {
          throw new Error('aluno não encontrado na lista. Confira se o nome informado é parcial o bastante');
        }
        if (matches.length > 1) {
          showStudentChoice(row, runId, matches);
          return;
        }
        await openSelectedStudent(row, runId, matches[0]);
      } catch (e) {
        autoState = 'idle';
        store.setAutoRun(false);
        say(`ERRO — sequência pausada: ${e.message}`, 'err');
      } finally {
        autoAdvanceBusy = false;
        refresh();
      }
    }

    async function advanceAfterManualSave() {
      if (autoAdvanceBusy) return;
      autoAdvanceBusy = true;
      const completed = rowById(curId);
      if (completed) completed._status = 'concluida';
      await save();
      await store.setSavePending(null);
      const next = live()[0];
      if (!next) {
        autoState = 'idle';
        autoSaveAt = 0;
        autoAdvanceBusy = false;
        await store.setAutoRun(false);
        refresh();
        say('Todos os cadastros foram salvos e concluídos ✔', 'okmsg');
        return;
      }
      curId = next._id;
      autoState = 'opening';
      autoSaveAt = 0;
      autoAdvanceBusy = false;
      refresh();
      openStudentAutomatically(next);
    }

    async function skipCurrentWithoutSaving() {
      if (autoAdvanceBusy) return;
      const skipped = rowById(curId);
      const modal = openModal();
      if (!skipped || !modal) return say('Abra a ficha do aluno que deseja pular.', 'warn');

      autoAdvanceBusy = true;
      autoState = 'skipping';
      autoRunId++;
      skipped._status = 'pulado';
      try {
        await save();
        await store.setSavePending(null);
        refresh();

        const close = modal.querySelector('[data-dismiss="modal"], [data-bs-dismiss="modal"], .modal-header .close') ||
          [...modal.querySelectorAll('button, a')].find((el) => norm(el.textContent).includes('fechar'));
        if (!close) throw new Error('não encontrei o botão para fechar a ficha sem salvar');
        close.click();

        for (let i = 0; i < 30 && openModal() === modal; i++) await sleep(100);
        if (openModal() === modal) throw new Error('a ficha não fechou; feche-a manualmente para continuar');

        const next = live()[0];
        autoAdvanceBusy = false;
        if (!next) {
          autoState = 'idle';
          curId = null;
          await store.setAutoRun(false);
          refresh();
          say('Cadastro pulado sem salvar. Não há mais cadastros pendentes.', 'okmsg');
          return;
        }

        await store.setAutoRun(true);
        curId = next._id;
        autoState = 'opening';
        refresh();
        await openStudentAutomatically(next);
      } catch (e) {
        autoAdvanceBusy = false;
        autoState = 'idle';
        await store.setAutoRun(false);
        refresh();
        say(`Cadastro marcado como pulado. ${e.message}`, 'warn');
      }
    }

    function watchAutomaticSequence() {
      if (autoState === 'saving') {
        if (!openModal()) {
          autoState = 'advancing';
          advanceAfterManualSave();
        } else if (Date.now() - autoSaveAt > 15000) {
          autoState = 'reviewing';
          autoSaveAt = 0;
          store.setSavePending(null);
          say('O formulário continua aberto. Confira os campos obrigatórios e tente Salvar novamente.', 'err');
        }
      } else if (autoState === 'reviewing' && !openModal()) {
        autoState = 'idle';
        store.setAutoRun(false);
        say('Sequência pausada: o formulário foi fechado sem confirmar Salvar.', 'warn');
      }
    }

    async function startAutomaticSequence() {
      const first = live()[0];
      if (!first) {
        await store.setAutoRun(false);
        return say('ERRO — não há cadastros pendentes na planilha.', 'err');
      }
      const modal = openModal();
      if (modal) {
        if (!nameMatch(studentName(modal), first.aluno)) {
          return say('Feche o formulário aberto para a extensão localizar o aluno da primeira linha.', 'warn');
        }
      }
      await store.setAutoRun(true);
      autoRunId++;
      curId = first._id;
      autoState = modal ? 'reviewing' : 'opening';
      showTab(false);
      refresh();
      if (modal) await fillAutomatically(modal, first);
      else await openStudentAutomatically(first);
    }

    function refresh() {
      const total = rows.length;
      const done = rows.filter((r) => r._status === 'concluida').length;
      const skipped = rows.filter((r) => r._status === 'pulado').length;
      $('#count').textContent = total
        ? `${done} salvos de ${total} · ${skipped} pulados sem salvar`
        : 'Nenhuma fila. Carregue um CSV ou cole texto na aba Planilha.';
      $('#barIn').style.width = total ? (100 * (done + skipped)) / total + '%' : '0%';

      const modal = openModal();
      const list = navList(modal);
      if (!list.some((r) => r._id === curId)) curId = list.length ? list[0]._id : null;
      const r = rowById(curId);
      const idx = r ? list.findIndex((x) => x._id === curId) : -1;

      let ctx = '';
      if (!total) ctx = '';
      else if (!r) ctx = modal ? 'Nenhum cadastro pendente para este aluno ✔' : 'Tudo concluído ✔';
      else {
        ctx =
          `${r.aluno}\n${r.tipo} · ${r.data}${STATUS[r._status] || ''}\n` +
          `Item ${idx + 1} de ${list.length} ${modal ? 'deste aluno' : 'na fila'}` +
          (modal ? '' : '\nAbra "Adicionar Lições" deste aluno.') +
          (modal && !nameMatch(studentName(modal), r.aluno)
            ? '\n⚠ Nome parcial na planilha: confira se o aluno aberto é o mesmo.'
            : '');
      }
      $('#ctx').textContent = ctx;
      $('#fill').disabled = !(modal && r) || autoInProgress || autoState !== 'idle';
      $('#done').disabled = !r || autoState !== 'idle';
      $('#skip').disabled = !(modal && r) || autoAdvanceBusy || ['saving', 'advancing', 'skipping'].includes(autoState);
      $('#prev').disabled = idx <= 0 || autoState !== 'idle';
      $('#next').disabled = idx < 0 || idx >= list.length - 1 || autoState !== 'idle';
      $('#autoStart').hidden = autoState !== 'idle';
      $('#autoStop').hidden = autoState === 'idle';
      if (autoState === 'reviewing' && modal && r && r._status === 'pendente' && nameMatch(studentName(modal), r.aluno)) {
        fillAutomatically(modal, r);
      }
      watchAutomaticSequence();
    }

    function step(d) {
      const list = navList(openModal());
      const i = list.findIndex((x) => x._id === curId);
      const n = list[i + d];
      if (n) { curId = n._id; refresh(); }
    }
    $('#prev').onclick = () => step(-1);
    $('#next').onclick = () => step(1);

    $('#autoStart').onclick = startAutomaticSequence;
    $('#autoStop').onclick = () => {
      autoRunId++;
      autoState = 'idle';
      autoSaveAt = 0;
      pendingStudentChoice = null;
      $('#studentChoice').hidden = true;
      store.setAutoRun(false);
      refresh();
      say('Sequência pausada. O formulário atual continua aberto para sua revisão.', 'info');
    };
    $('#studentChoiceConfirm').onclick = async () => {
      if (!pendingStudentChoice) return;
      autoState = 'opening';
      await store.setAutoRun(true);
      await openChosenStudent();
    };

    document.addEventListener('click', (e) => {
      if (autoState !== 'reviewing') return;
      const modal = openModal();
      const button = e.target.closest && e.target.closest('button, input[type="button"], input[type="submit"]');
      if (!modal || !button || !modal.contains(button)) return;
      if (norm(button.textContent || button.value || '').includes('salvar')) {
        autoState = 'saving';
        autoSaveAt = Date.now();
        store.setSavePending(curId);
        say('Aguardando a confirmação do sistema após seu clique em Salvar…', 'info');
      }
    }, true);

    $('#fill').onclick = async () => {
      const modal = openModal();
      const r = rowById(curId);
      if (!modal || !r) return;
      say('Preenchendo…');
      const res = await fillModal(modal, r);
      if (!res.ok) return say('ERRO — ' + res.msg, 'err');
      if (r._status === 'pendente') r._status = 'preenchida';
      await save();
      refresh();
      if (res.problems.length) {
        say(
          `ERRO — ${res.problems.length} problema(s) neste cadastro:\n• ${res.problems.join('\n• ')}\n\n` +
            'Corrija os campos em amarelo antes de salvar.',
          'err'
        );
      } else {
        say(
          `${res.done.length} campo(s) preenchido(s) ✔\nConfira tudo e clique em Salvar você mesmo. Depois use o botão 2.` +
            (norm(r.tipo) === 'hinario' ? '\nNo Hinário, o botão + foi acionado; confira o hino na lista antes de salvar.' : ''),
          'okmsg'
        );
      }
    };

    $('#done').onclick = async () => {
      const r = rowById(curId);
      if (!r) return;
      r._status = 'concluida';
      await save();
      const same = live().find((x) => norm(x.aluno) === norm(r.aluno));
      const next = same || live()[0];
      curId = next ? next._id : null;
      refresh();
      if (!next) say('Todos os cadastros foram concluídos ✔', 'okmsg');
      else if (same) say(`Concluído ✔\nPróximo cadastro de ${next.aluno}:\n${next.tipo} · ${next.data}`, 'okmsg');
      else say(`Aluno concluído ✔\nPróximo aluno: ${next.aluno}\n${next.tipo} · ${next.data}\nAbra "Adicionar Lições" dele.`, 'okmsg');
    };
    $('#skip').onclick = skipCurrentWithoutSaving;

    /* ---- abas ---- */
    const showTab = (sheet) => {
      $('#pFill').hidden = sheet;
      $('#pSheet').hidden = !sheet;
      $('#tFill').classList.toggle('on', !sheet);
      $('#tSheet').classList.toggle('on', sheet);
    };
    $('#tFill').onclick = () => showTab(false);
    $('#tSheet').onclick = () => showTab(true);
    $('#min').onclick = () => $('#box').classList.toggle('min');

    /* ---- Aba Planilha: CSV e texto colado ---- */
    $('#pick').onclick = () => {
      const fileInput = $('#file');
      setLoadStatus('Selecione o arquivo CSV na janela aberta.', 'info');
      try {
        if (typeof fileInput.showPicker === 'function') fileInput.showPicker();
        else fileInput.click();
      } catch (err) {
        fileInput.click();
      }
    };
    $('#file').onchange = async (e) => {
      const fileInput = e.target;
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      setLoadStatus(`Arquivo selecionado: ${f.name}. Lendo CSV…`, 'info');
      try {
        const parsed = parseCSV(decodeBuffer(await f.arrayBuffer()));
        if (!parsed.length || !('aluno' in parsed[0])) {
          setLoadStatus('CSV não carregado. Confira se há dados e se a primeira linha contém o cabeçalho "aluno".', 'err');
          return say(
            'ERRO — não consegui ler o CSV. A primeira linha precisa ser o cabeçalho com a coluna "aluno".',
            'err'
          );
        }
        parsed.forEach((p) => {
          if (!String(p.tipo || '').trim()) p.tipo = inferTipo(p);
        });
        const bad = parsed.map((p, i) => [i + 2, validateRow(p)]).filter((x) => x[1].length);
        if (bad.length) {
          setLoadStatus(`CSV não carregado: ${bad.length} linha(s) com erro. Corrija os dados e selecione o arquivo novamente.`, 'err');
          say(
            `CSV não carregado: ${bad.length} linha(s) precisa(m) de correção:\n` +
              bad.slice(0, 6).map(([n, p]) => `• Linha ${n}: ${p.join('; ')}`).join('\n') +
              (bad.length > 6 ? '\n• …' : ''),
            'err'
          );
          return;
        }
        parsed.forEach((p, i) => { p._id = i + 1; p._status = 'pendente'; });
        rows = parsed;
        curId = null;
        await save();
        refresh();
        setLoadStatus(`CSV carregado com sucesso: ${parsed.length} cadastro(s). Iniciando o preenchimento automático.`, 'okmsg');
        say(`Planilha carregada: ${parsed.length} linhas ✔`, 'okmsg');
        await startAutomaticSequence();
      } catch (err) {
        const detail = err && err.message ? err.message : String(err);
        setLoadStatus(`Falha ao processar o CSV: ${detail}`, 'err');
        say(`ERRO — falha ao processar o CSV: ${detail}`, 'err');
      } finally {
        fileInput.value = '';
      }
    };

    /* ---- Texto colado: aguarda revisão e confirmação ---- */
    let textProcessing = false;
    function refreshPasteButtons() {
      const paste = $('#paste');
      const clear = $('#clearPaste');
      const proceed = $('#processPaste');
      if (!paste || !clear || !proceed) return;
      const hasText = Boolean(paste.value.trim());
      clear.disabled = textProcessing || !hasText;
      proceed.disabled = textProcessing || !hasText;
      proceed.textContent = textProcessing ? 'Processando…' : 'Prosseguir';
    }

    async function processPastedText() {
      if (textProcessing) return;
      textProcessing = true;
      refreshPasteButtons();
      try {
        const paste = $('#paste');
        if (!paste) return say('ERRO — caixa de texto não encontrada. Atualize a página do sistema.', 'err');
        const blocks = parseBlocks(paste.value);
        if (!blocks.length) {
          return say('ERRO — não encontrei cadastros. Cada bloco deve começar com "Nome ...".', 'err');
        }
        const errors = [];
        const novos = [];
        blocks.forEach((b, i) => {
          const r = rowFromBlock(b, {});
          const all = validateRow(r);
          if (all.length) errors.push(`Cadastro ${i + 1} (${r.aluno || 'sem nome'}): ${all.join('; ')}`);
          else novos.push(r);
        });
        if (blocks.ignored.length) errors.push(`Linhas não reconhecidas: ${blocks.ignored.join(' | ')}`);
        if (errors.length) return say(`ERRO — nada foi processado. Corrija o texto e cole-o novamente:\n• ${errors.join('\n• ')}`, 'err');
        novos.forEach((r, i) => { r._id = i + 1; r._status = 'pendente'; });
        rows = novos;
        await save();
        if (paste.isConnected) paste.value = '';
        refreshPasteButtons();
        curId = null;
        refresh();
        say(`${novos.length} cadastro(s) processado(s) ✔`, 'okmsg');
        await startAutomaticSequence();
      } catch (err) {
        say(`ERRO — não consegui processar o texto: ${err && err.message ? err.message : err}`, 'err');
      } finally {
        textProcessing = false;
        refreshPasteButtons();
      }
    }

    $('#paste').addEventListener('input', refreshPasteButtons);
    $('#clearPaste').onclick = () => {
      $('#paste').value = '';
      refreshPasteButtons();
      say('Texto apagado. Cole os cadastros novamente quando quiser.', 'info');
    };
    $('#processPaste').onclick = processPastedText;
    refreshPasteButtons();

    (async () => {
      try {
        const r = await store.get();
        rows = Array.isArray(r) ? r : [];
        const pendingSave = await store.getSavePending();
        if (pendingSave != null) {
          const savedRow = rowById(pendingSave);
          if (savedRow) {
            savedRow._status = 'concluida';
            await save();
          }
          await store.setSavePending(null);
        }
        refresh();
        const resume = await store.getAutoRun();
        if (resume && live().length && (studentSearchInput() || openModal())) {
          await startAutomaticSequence();
        } else if (resume) {
          await store.setAutoRun(false);
        }
      } catch (e) {
        autoState = 'idle';
        await store.setAutoRun(false);
        say(`ERRO — não consegui iniciar a fila: ${e.message}`, 'err');
      }
    })();
    setInterval(refresh, 700);
  }

  window.__preenchedorLicoes = { parseCSV, validateRow, fillModal, norm, fullName, parseRange, parseBlocks, rowFromBlock, nameMatch };
  if (document.body) buildPanel();
  else document.addEventListener('DOMContentLoaded', buildPanel);
})();


