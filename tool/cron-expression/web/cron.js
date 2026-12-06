(() => {
  'use strict';

  const fields = [
    {label: '秒', min: 0, max: 59}, {label: '分钟', min: 0, max: 59},
    {label: '小时', min: 0, max: 23}, {label: '日', min: 1, max: 31},
    {label: '月', min: 1, max: 12, names: 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')},
    {label: '星期', min: 1, max: 7, names: 'SUN MON TUE WED THU FRI SAT'.split(' ')},
    {label: '年', min: 1970, max: 2099},
  ];
  const modes = {
    all: '每个值', range: '范围', step: '按间隔', list: '指定值',
    none: '不指定', omit: '省略年份', nearest: '最近的工作日', last: '本月最后一天',
    lastWeek: '本月最后一个星期几', nth: '本月第几个星期几', custom: '自定义',
  };
  const extraModes = {3: ['none', 'nearest', 'last'], 5: ['none', 'lastWeek', 'nth'], 6: ['omit']};
  const tabs = document.getElementById('cron-tabs');
  const editor = document.getElementById('field-editor');
  const form = document.getElementById('cron-form');
  const expression = document.getElementById('cron');
  const output = document.getElementById('cron-output');
  const status = document.getElementById('tool-status');
  let tokens = ['*', '*', '*', '*', '*', '?', ''];
  let active = 0;

  function inRange(field, value) {
    return /^\d+$/.test(value) && Number(value) >= field.min && Number(value) <= field.max;
  }

  function validField(token, index) {
    const field = fields[index];
    if (token === '?') return index === 3 || index === 5;
    if (!token) return index === 6;
    if (token === '*') return true;

    if (/\/[^,]*[A-Z]/.test(token)) return false;
    const numeric = field.names ? token.replace(/[A-Z]{3}/g, name => {
      const value = field.names.indexOf(name);
      return value < 0 ? name : String(value + 1);
    }) : token;
    if (index === 3) {
      if (/^L(?:W|-(?:[1-9]|[12]\d|30)W?)?$/.test(numeric)) return true;
      const near = numeric.match(/^(\d+)W$/);
      if (near) return inRange(field, near[1]);
    }
    if (index === 5) {
      if (numeric === 'L') return true;
      const weekdays = numeric.match(/^(\d+)(?:L|#[1-5])$/);
      if (weekdays) return inRange(field, weekdays[1]);
    }
    return numeric.split(',').every(part => {
      const entry = part.match(/^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/);
      if (!entry) return false;
      const [, start, end, step] = entry;
      return (start === '*' ? !end : inRange(field, start)) &&
        (!end || inRange(field, end)) && (!step || Number(step) >= 1 && Number(step) <= field.max);
    });
  }

  function readToken(value, index) {
    const simple = {'*': 'all', '?': 'none', '': 'omit', L: 'last'};
    if (Object.hasOwn(simple, value) && (value !== 'L' || index === 3)) {
      return [simple[value], []];
    }
    const patterns = [
      ['range', /^(\d+)-(\d+)$/], ['step', /^(\d+)\/(\d+)$/],
      ['nearest', /^(\d+)W$/], ['lastWeek', /^(\d+)L$/], ['nth', /^(\d+)#([1-5])$/],
    ];
    for (const [mode, pattern] of patterns) {
      const match = value.match(pattern);
      if (match) return [mode, match.slice(1)];
    }
    if (index !== 6 && /^\d+(?:,\d+)*$/.test(value)) return ['list', value.split(',')];
    return ['custom', [value]];
  }

  function announce(message = '', error = false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }

  function renderOutput() {
    expression.value = tokens.filter(Boolean).join(' ');
    output.replaceChildren(...fields.map((field, index) => {
      const cell = document.createElement('div');
      const name = document.createElement('dt');
      const value = document.createElement('dd');
      name.textContent = field.label;
      value.textContent = tokens[index] || '—';
      cell.append(name, value);
      return cell;
    }));
  }

  function renderEditor(modeOverride) {
    const field = fields[active];
    const [currentMode, currentValues] = readToken(tokens[active], active);
    const mode = modeOverride || currentMode;
    const values = modeOverride === 'custom' ? [tokens[active]] : currentValues;
    const allowed = ['all', 'range', 'step', ...(active === 6 ? [] : ['list']), ...(extraModes[active] || []), 'custom'];
    editor.innerHTML = `<div class="editor-heading"><h3>${field.label}</h3><span>${field.min}–${field.max}</span></div>
      <label class="field-label" for="field-mode">规则</label><select id="field-mode"></select><div class="mode-params"></div>`;
    const modeSelect = editor.querySelector('select');
    modeSelect.append(...allowed.map(key => new Option(modes[key], key)));
    modeSelect.value = mode;
    const params = editor.querySelector('.mode-params');

    const labels = {
      range: ['起始值', '结束值'], step: ['起始值', '间隔'],
      nearest: ['日期'], lastWeek: ['星期（1 为星期日）'], nth: ['星期（1 为星期日）', '第几次'],
    };
    if (mode === 'list') {
      const selected = new Set(values.map(Number));
      const choices = document.createElement('div');
      choices.className = 'value-choices';
      for (let number = field.min; number <= field.max; number++) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = number;
        input.checked = selected.has(number);
        label.append(input, field.names?.[number - 1] || String(number).padStart(2, '0'));
        choices.append(label);
      }
      params.append(choices);
    } else if (mode === 'custom' || labels[mode]) {
      const names = mode === 'custom' ? ['字段表达式'] : labels[mode];
      names.forEach((name, index) => {
        const label = document.createElement('label');
        const caption = document.createElement('span');
        const input = document.createElement('input');
        caption.className = 'field-label';
        caption.textContent = name;
        input.type = mode === 'custom' ? 'text' : 'number';
        input.value = values[index] ?? '';
        if (input.type === 'number') {
          input.min = index === 1 && (mode === 'step' || mode === 'nth') ? 1 : field.min;
          input.max = index === 1 && mode === 'nth' ? 5 : field.max;
        } else {
          input.spellcheck = false;
          input.autocomplete = 'off';
        }
        label.append(caption, input);
        params.append(label);
      });
    }
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(Number(tab.dataset.field) === active));
  }

  function updateField(token) {
    if (!validField(token, active)) {
      announce('请填写有效的字段值。', true);
      return false;
    }
    tokens[active] = token;
    if (token && token !== '*' && token !== '?') {
      for (let index = 0; index < Math.min(active, 3); index++) {
        if (tokens[index] === '*') tokens[index] = '0';
      }
    }
    if (active === 3 || active === 5) {
      const counterpart = active === 3 ? 5 : 3;
      if (token !== '?') tokens[counterpart] = '?';
      else if (tokens[counterpart] === '?') tokens[counterpart] = '*';
    }
    announce();
    renderOutput();
    return true;
  }

  fields.forEach((field, index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.dataset.field = index;
    tab.textContent = field.label;
    tab.addEventListener('click', () => {
      active = index;
      announce();
      renderEditor();
    });
    tabs.append(tab);
  });

  editor.addEventListener('change', event => {
    const field = fields[active];
    const mode = editor.querySelector('select').value;
    if (event.target.matches('select')) {
      if (mode === 'custom') {
        renderEditor('custom');
        editor.querySelector('input').focus();
        return;
      }
      const starting = {
        all: '*', range: `${field.min}-${field.min + 1}`, step: `${field.min}/1`,
        list: String(field.min), none: '?', omit: '', nearest: '1W', last: 'L', lastWeek: '1L', nth: '1#1',
      };
      updateField(starting[mode]);
      renderEditor();
      editor.querySelector('select').focus();
      return;
    }
    const inputs = [...editor.querySelectorAll('input')];
    const [first, second] = inputs.map(input => input.value.trim());
    const nextValue = {
      range: `${first}-${second}`, step: `${first}/${second}`,
      nearest: `${first}W`, lastWeek: `${first}L`, nth: `${first}#${second}`,
      list: inputs.filter(input => input.checked).map(input => input.value).join(','), custom: first.toUpperCase(),
    };
    if (mode === 'list' && !nextValue.list) {
      event.target.checked = true;
      announce('请至少指定一个值。', true);
      return;
    }
    updateField(nextValue[mode]);
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = expression.value.trim().toUpperCase().split(/\s+/);
    if (values.length < 6 || values.length > 7) {
      announce('Quartz 表达式需要 6 个字段，年份可作为第 7 个字段。', true);
      return;
    }
    const unsupported = values.findIndex((value, index) => !validField(value, index));
    if (unsupported !== -1) {
      announce(`请检查「${fields[unsupported].label}」字段的表达式。`, true);
      return;
    }
    if ((values[3] === '?') === (values[5] === '?')) {
      announce('日和星期字段需要恰好一个设为 ?。', true);
      return;
    }
    tokens = [...values.slice(0, 6), values[6] || ''];
    renderEditor();
    renderOutput();
    announce('已解析表达式。');
  });

  renderEditor();
  renderOutput();
})();
