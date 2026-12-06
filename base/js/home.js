(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const storage = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(`site-package:${key}`)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(`site-package:${key}`, JSON.stringify(value)); } catch {} }
  };
  const cards = [...document.querySelectorAll('.tool-card')];
  const validIds = new Set(cards.map(card => card.dataset.id));
  const saved = storage.get('favorites', []);
  const favorites = new Set(Array.isArray(saved) ? saved.filter(id => validIds.has(id)) : []);
  const names = {all:'全部工具',dev:'开发格式化',text:'文本处理',convert:'转换计算',deploy:'部署方案',intel:'数据情报',creative:'创意娱乐',favorites:'我的收藏'};
  const descriptions = {
    all:'好用的工具与项目，按需取用。',dev:'格式化、调试与代码处理，让开发过程更顺手。',
    text:'比较、排版与编码转换，认真处理每一段文本。',convert:'时间、单位与数值转换，把计算交给工具。',
    deploy:'可自行部署的服务与项目，前往仓库查看使用说明。',intel:'聚合公开信息，关注安全动态与游戏折扣。',
    creative:'换一种方式探索网页，或给自己一点休息时间。',favorites:'你收藏的工具，保存在当前浏览器中。'
  };
  let category = 'all';
  const search = $('#tool-search');
  const kind = $('#kind-filter');
  const sort = $('#sort-order');
  function updateFavorites() {
    document.querySelectorAll('[data-favorite]').forEach(button => {
      const active = favorites.has(button.dataset.favorite);
      button.setAttribute('aria-pressed', String(active));
      const name = button.closest('.tool-card').dataset.name;
      button.setAttribute('aria-label', `${active ? '取消收藏' : '收藏'} ${name}`);
    });
    $('#favorite-count').textContent = String(favorites.size);
  }
  function render() {
    const terms = search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    cards.forEach(card => {
      const inCategory = category === 'all' || (category === 'favorites' ? favorites.has(card.dataset.id) : category === card.dataset.category);
      card.hidden = !inCategory || (kind.value !== 'all' && kind.value !== card.dataset.kind)
        || !terms.every(term => card.dataset.search.toLocaleLowerCase().includes(term));
      if (!card.hidden) count++;
    });
    const ordered = [...cards].sort(sort.value === 'name'
      ? (a,b) => a.dataset.name.localeCompare(b.dataset.name, 'zh-CN', {numeric:true})
      : (a,b) => Number(a.dataset.order) - Number(b.dataset.order));
    ordered.forEach(card => $('#tool-grid').append(card));
    $('#catalog-title').textContent = names[category];
    $('#breadcrumb-current').textContent = names[category];
    $('#category-description').textContent = descriptions[category];
    $('#result-count').textContent = String(count);
    $('#result-status').textContent = `显示 ${count} / ${cards.length} 个资源`;
    $('#empty-state').hidden = count !== 0;
    $('#tool-grid').hidden = count === 0;
    $('#empty-state h3').textContent = category === 'favorites' && favorites.size === 0 ? '还没有收藏工具' : '没有找到匹配的工具';
    $('#empty-state p').textContent = category === 'favorites' && favorites.size === 0 ? '点击工具卡片右上角的星标，就能在这里快速找到它。' : '试试其他关键词，或切换资源类型。';
    document.querySelectorAll('.category-button').forEach(button => {
      const active = button.dataset.category === category;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
    });
  }
  function closeMenu() {
    document.body.classList.remove('menu-open');
    $('#sidebar-overlay').hidden = true;
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
    if (matchMedia('(max-width:760px)').matches) $('#sidebar').inert = true;
  }
  document.querySelectorAll('.category-button').forEach(button => button.addEventListener('click', () => {
    category = button.dataset.category;
    render();
    closeMenu();
    $('#catalog').scrollIntoView({block:'start'});
  }));
  document.querySelectorAll('[data-favorite]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.favorite;
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    storage.set('favorites', [...favorites]);
    updateFavorites();
    render();
  }));
  search.addEventListener('input', render);
  kind.addEventListener('change', render);
  sort.addEventListener('change', render);
  $('.search-form').addEventListener('submit', event => event.preventDefault());
  document.querySelectorAll('[data-query]').forEach(button => button.addEventListener('click', () => {
    category = 'all'; kind.value = 'all'; search.value = button.dataset.query; render(); search.focus();
  }));
  $('#reset-filters').addEventListener('click', () => {category='all';search.value='';kind.value='all';sort.value='default';render();});
  function updateThemeLabel() {
    const dark = document.documentElement.dataset.theme === 'dark';
    $('#theme-toggle').setAttribute('aria-label', dark ? '切换为浅色模式' : '切换为深色模式');
    $('meta[name="theme-color"]').content = dark ? '#101419' : '#edf1f4';
  }
  $('#theme-toggle').addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('site-package:theme', theme); } catch {}
    updateThemeLabel();
  });
  $('#menu-toggle').addEventListener('click', () => {
    if (document.body.classList.contains('menu-open')) {closeMenu();return;}
    document.body.classList.add('menu-open'); $('#sidebar-overlay').hidden=false;
    $('#sidebar').inert=false; $('#menu-toggle').setAttribute('aria-expanded','true');
    $('.category-button.is-active').focus();
  });
  $('#sidebar-overlay').addEventListener('click', () => {closeMenu();$('#menu-toggle').focus();});
  const mobile = matchMedia('(max-width:760px)');
  function syncMenu() {closeMenu();$('#sidebar').inert=mobile.matches;}
  mobile.addEventListener('change', syncMenu);syncMenu();
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {closeMenu();$('#menu-toggle').focus();return;}
    const editing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((!editing && event.key === '/') || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
      event.preventDefault();search.focus();search.select();
    }
    if (event.key === 'Tab' && document.body.classList.contains('menu-open')) {
      const links = [...$('#sidebar').querySelectorAll('a,button')];
      if (event.shiftKey && document.activeElement === links[0]) {event.preventDefault();links.at(-1).focus();}
      else if (!event.shiftKey && document.activeElement === links.at(-1)) {event.preventDefault();links[0].focus();}
    }
  });
  updateFavorites();updateThemeLabel();render();
})();
