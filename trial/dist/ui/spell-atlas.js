// Standalone reference view. No character, storage, or random draw is needed.
(() => {
  'use strict';
  const byCore = new Map([...learningAttributes, ...learningArts.filter(learningAvailableArt)].map(a => [a.id, a]));
  const groups = {
    elements: [['基本属性', 'basic'], ['上位属性', 'advanced'], ['希少属性', 'rare']].map(([title,tier]) =>
      [title, learningAttributes.filter(a => a.tier === tier).map(a => a.id)]),
    arts: [
      ['回復', ['heal','cure','regen','mana','supply','manaregen']],
      ['防御と回避', ['guard','shield','wall','reflect','nullify','evade']],
      ['位置操作', ['push','pull','dash']],
      ['強化と弱体化', ['boost','weak','break','blind']],
      ['行動制限と浄化', ['root','seal','clean','block']]
    ].map(([title,ids]) => [title, ids.map(id => '@' + id).filter(id => byCore.has(id))])
  };
  const selection = { elements: 'crystal', arts: '@heal' };
  const cards = document.getElementById('cards');
  const detail = document.getElementById('detail');
  const tabs = document.querySelectorAll('nav button');
  let current;

  function choose(button) {
    const id = button.dataset.core;
    const entry = byCore.get(id);
    selection[current] = id;
    cards.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    const text = id === 'space' ? '予備の属性です。現在は第2属性の抽選に含まれません。' : giftaleMagicDescription(entry);
    detail.style.setProperty('--accent',giftaleIcons.color(id));
    detail.innerHTML = giftaleIcons.icon(id) + '<div><h3></h3><p></p></div>';
    const name = detail.querySelector('h3');
    name.textContent = giftaleIcons.name(id);
    const category = document.createElement('small');
    category.textContent = button.closest('section').querySelector('h2').textContent;
    name.append(category);
    detail.querySelector('p').textContent = text;
  }

  function show(kind) {
    current = kind;
    tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    cards.replaceChildren();
    let selected;
    for (const [title, ids] of groups[kind]) {
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = title;
      const grid = document.createElement('div');
      grid.className = 'grid ' + kind;
      section.append(heading,grid);
      cards.append(section);
      for (const id of ids) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.setAttribute('aria-pressed','false');
        tile.dataset.core = id;
        tile.style.setProperty('--accent', giftaleIcons.color(id));
        tile.innerHTML = giftaleIcons.icon(id) + giftaleIcons.chip(id);
        if (kind === 'arts') {
          const label = document.createElement('b');
          label.textContent = giftaleIcons.name(id);
          tile.append(label);
        }
        if (id === 'space') tile.insertAdjacentHTML('beforeend','<small class="reserve">抽選外</small>');
        if (id === selection[kind]) selected = tile;
        grid.append(tile);
      }
    }
    choose(selected || cards.querySelector('button'));
  }

  for (const tab of tabs) {
    const kind = tab.dataset.kind;
    const count = document.createElement('small');
    count.textContent = groups[kind].reduce((n, [,ids]) => n + ids.length,0) + '種';
    tab.append(count);
    tab.addEventListener('click', () => {
      if (kind !== current) show(kind);
      window.scrollTo(0,0);
    });
  }
  cards.addEventListener('click', event => {
    const tile = event.target.closest('button');
    if (!tile) return;
    choose(tile);
    if (getComputedStyle(detail.parentElement).position !== 'sticky') detail.scrollIntoView({block:'nearest'});
  });
  show('elements');
})();
