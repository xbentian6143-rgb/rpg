/* Isolated battles against the live NPC presets, using a copy of the current party. */
(() => {
  'use strict';
  if (!window.GiftaleIOS) return;

  const { C } = window.GiftaleTerritoryRules;
  const levels = [...new Set([C.npcLevel, 45, 50])];
  const seed = 20270101;
  let dialog, frame, previousBridge, timer;

  function stopBattle() {
    clearTimeout(timer);
    if (!frame) return;
    frame.remove();
    frame = null;
    window.GiftaleTerritoryBattle = previousBridge;
    previousBridge = undefined;
    window.GiftaleSparring.fxSound(null, 1);
  }

  function choose(result = '') {
    stopBattle();
    dialog.classList.remove('tw-battle', 'tw-review-battle');
    dialog.innerHTML = '<div class="tw-title"><strong>NPC守備隊との練習戦</strong><button type="button" data-practice-close>閉じる</button></div>' +
      '<div class="tw-content"><section class="tw-story"><p>今の旅団で、同じ編成の守備隊に挑みます。スタミナや戦績には反映されません。</p>' +
      (result ? '<p role="status">' + result + '</p>' : '') +
      '<div class="tw-review-group"><div>' + levels.map(level => '<button type="button" class="tw-secondary" data-practice-level="' + level + '">Lv.' + level + ' の守備隊' + (level === C.npcLevel ? '（現行設定）' : '') + '</button>').join('') +
      '</div></div></section></div>';
  }

  function close() {
    stopBattle();
    dialog.close();
    dialog.remove();
    dialog = null;
  }

  function start(level) {
    if (frame || !levels.includes(level)) return;
    const ownSnapshot = window.GiftaleChapter6Story.party();
    if (!ownSnapshot) {
      choose('主人公と仲間2人に魔法を装備すると挑戦できます。');
      return;
    }
    const own = structuredClone(ownSnapshot);
    const opponent = window.GiftaleTerritoryNPC.create({
      seed,
      fort: 'npc-practice',
      name: '練習用NPC守備隊',
      level,
      portrait: avatarSeed => {
        const avatar = avatarData(avatarSeed);
        Object.assign(avatar, {outfit:0,hat:0,cape:0,held:0,aura:0,earring:0,accessory:0,footwear:'#344c78'});
        return 'data:image/svg+xml,' + encodeURIComponent(avatarSVG(avatar, true));
      }
    });
    const id = 'npc-practice-' + level;
    const deadline = Date.now() + C.lockMs;
    const parentPresentation = window.GiftaleSparring;
    const bridge = {
      online: false,
      ownParty: () => own,
      getOpponent: () => opponent,
      getRecord: () => ({ xp: 0, gp: 0, visits: {}, history: [], uses: {}, coreUses: {}, daily: { day: '', opponents: [], count: 0 } }),
      begin: () => ({ id, party: own }),
      encounter: () => ({ fort: 'NPC練習戦', durability: 100, deadline, tutorial: false }),
      carry: () => [],
      seed: () => seed,
      savedCheckpoint: () => null,
      checkpoint: () => {},
      setView: () => {},
      action: async () => true,
      settleTerritory: (battleId, battle) => {
        if (window.GiftaleTerritoryBattle !== bridge || battleId !== id) return;
        const outcome = battle.result === 'win' ? '勝利' : battle.result === 'surrender' ? '降参' : '敗北';
        choose('Lv.' + level + ' の守備隊との結果　' + outcome);
      },
      close: () => choose(),
      visitorPortrait: (_, i) => opponent.chars[i].portrait,
      visitorIdentity: () => null,
      roomBackground: parentPresentation.roomBackground
    };
    for (const key of ['cardFace','battleGround','fxCell','fxOverlay','fxUnit','fxDuration','fxSound','playSound']) {
      bridge[key] = (...args) => parentPresentation[key](...args);
    }
    dialog.innerHTML = '<div class="tw-review-battle-bar"><strong>NPC練習戦　Lv.' + level + '</strong><button type="button" data-practice-back>レベル選択に戻る</button></div>';
    dialog.classList.add('tw-battle', 'tw-review-battle');
    previousBridge = window.GiftaleTerritoryBattle;
    window.GiftaleTerritoryBattle = bridge;
    frame = document.createElement('iframe');
    frame.title = 'NPC守備隊との練習戦';
    frame.src = 'chapter6-battle/index.html?territory=1&mode=attack&opponent=1&ui=npc-practice&autostart=1';
    dialog.append(frame);
    timer = setTimeout(() => {
      if (window.GiftaleTerritoryBattle === bridge) choose('Lv.' + level + ' の守備隊との結果　時間切れ');
    }, C.lockMs);
  }

  function open() {
    if (dialog || document.querySelector('dialog[open]')) return;
    dialog = document.createElement('dialog');
    dialog.className = 'tw-dialog';
    dialog.setAttribute('aria-label', 'NPC守備隊との練習戦');
    dialog.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-practice-close')) close();
      else if (button.hasAttribute('data-practice-back')) choose();
      else if (button.hasAttribute('data-practice-level')) start(Number(button.dataset.practiceLevel));
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (frame) choose();
      else close();
    });
    document.body.append(dialog);
    choose();
    dialog.showModal();
  }

  window.GiftaleTerritoryNpcPractice = Object.freeze({
    open,
    entry: () => '<button type="button" onclick="window.GiftaleTerritoryNpcPractice.open()">NPCレベルを試す（開発用）</button>'
  });
})();
