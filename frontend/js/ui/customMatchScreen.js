export function createCustomMatchScreen(dependencies) {
  const { settings, canUseLurkInCustom, canUseRogerInCustom, isDifficultyUnlocked, saveSettings, updateMenuUI, elements } = dependencies;
  const { btnToggleSpectator, customLeftSlotsList, customRightSlotsList, customMatchOverlay, btnCloseCustomMatch, btnOpenCustomMatch } = elements;
      function sanitizeCustomMatchConfig() {
        const cm = settings.customMatch;
        const lurkAvailable = canUseLurkInCustom();
        const rogerAvailable = canUseRogerInCustom();
        const normalOk = isDifficultyUnlocked('normal', 'custom');
        const hardOk = isDifficultyUnlocked('hard', 'custom');

        let hasP1 = false;
        let hasP2 = false;

        ['leftTeam', 'rightTeam'].forEach((teamKey) => {
          cm[teamKey] = cm[teamKey].slice(0, 3).map((slot) => {
            const clean = { type: slot.type || 'ai', diff: slot.diff || 'easy' };
            if (clean.diff === 'hard' && !hardOk) clean.diff = normalOk ? 'normal' : 'easy';
            if (clean.diff === 'normal' && !normalOk) clean.diff = 'easy';

            if (clean.type === 'lurk' && !lurkAvailable) {
              clean.type = 'ai';
            }
            if (clean.type === 'roger' && !rogerAvailable) {
              clean.type = 'ai';
            }
            if (cm.spectator && (clean.type === 'p1' || clean.type === 'p2')) {
              clean.type = 'ai';
            }
            if (clean.type === 'p1') {
              if (hasP1) clean.type = 'ai';
              else hasP1 = true;
            }
            if (clean.type === 'p2') {
              if (hasP2) clean.type = 'ai';
              else hasP2 = true;
            }
            return clean;
          });
        });
      }

      function openCustomMatchModal() {
        sanitizeCustomMatchConfig();
        renderCustomMatchModal(true);
        customMatchOverlay.classList.remove('hidden');
      }

      function buildCustomTeamSlotsDOM(container, teamKey) {
        const teamArr = settings.customMatch[teamKey];
        const posLabels = ['Delantero', 'Medio', 'Portero'];
        const lurkAvailable = canUseLurkInCustom();
        const rogerAvailable = canUseRogerInCustom();
        const normalOk = isDifficultyUnlocked('normal', 'custom');
        const hardOk = isDifficultyUnlocked('hard', 'custom');

        container.innerHTML = '';
        teamArr.forEach((slot, idx) => {
          const card = document.createElement('div');
          card.className = 'custom-slot-card';
          card.dataset.slotIndex = String(idx);

          const top = document.createElement('div');
          top.className = 'custom-slot-top';

          const posSpan = document.createElement('span');
          posSpan.className = 'custom-slot-pos';
          posSpan.textContent = posLabels[idx] || `Puesto ${idx + 1}`;

          const select = document.createElement('select');
          select.className = 'custom-slot-select';
          select.dataset.team = teamKey;
          select.dataset.index = String(idx);

          const options = [
            { val: 'p1', label: `🎮 ${settings.p1Name}`, disabled: settings.customMatch.spectator },
            { val: 'p2', label: `🎮 ${settings.p2Name}`, disabled: settings.customMatch.spectator },
            { val: 'ai', label: '🤖 IA Bot', disabled: false }
          ];
          if (rogerAvailable) {
  options.push({ val: 'roger', label: '👾 ROGER (Boss)', disabled: false });
}
if (lurkAvailable) {
  options.push({ val: 'lurk', label: '👑 LURK (Boss)', disabled: false });
}

          options.forEach((opt) => {
            const o = document.createElement('option');
            o.value = opt.val;
            o.textContent = opt.label;
            o.disabled = opt.disabled;
            if (slot.type === opt.val) o.selected = true;
            select.appendChild(o);
          });

          select.addEventListener('change', (e) => {
            const newVal = e.target.value;
            if (newVal === 'p1' || newVal === 'p2') {
              ['leftTeam', 'rightTeam'].forEach((tKey) => {
                settings.customMatch[tKey].forEach((s, sIdx) => {
                  if (!(tKey === teamKey && sIdx === idx) && s.type === newVal) {
                    s.type = 'ai';
                  }
                });
              });
            }
            settings.customMatch[teamKey][idx].type = newVal;
            saveSettings();
            renderCustomMatchModal(false);
          });

          top.appendChild(posSpan);
          top.appendChild(select);
          card.appendChild(top);

          // Fila de botones de dificultad individual para IA Bot
          const diffRow = document.createElement('div');
          diffRow.className = 'slot-diff-row';
          diffRow.style.display = slot.type === 'ai' ? 'grid' : 'none';

          const diffs = [
            { key: 'easy', label: 'Fácil', unlocked: true },
            { key: 'normal', label: normalOk ? 'Normal' : '🔒 Normal', unlocked: normalOk },
            { key: 'hard', label: hardOk ? 'Difícil' : '🔒 Difícil', unlocked: hardOk }
          ];

          diffs.forEach((d) => {
            const dBtn = document.createElement('button');
            dBtn.type = 'button';
            dBtn.className = `slot-diff-btn ${slot.diff === d.key ? 'active' : ''} ${!d.unlocked ? 'locked' : ''}`;
            dBtn.dataset.slotDiff = d.key;
            dBtn.disabled = !d.unlocked;
            dBtn.textContent = d.label;

            dBtn.addEventListener('click', () => {
              if (!d.unlocked) return;
              settings.customMatch[teamKey][idx].diff = d.key;
              saveSettings();
              renderCustomMatchModal(false);
            });

            diffRow.appendChild(dBtn);
          });

          card.appendChild(diffRow);
          container.appendChild(card);
        });
      }

      function updateCustomTeamSlotsInPlace(container, teamKey) {
        const teamArr = settings.customMatch[teamKey];
        const cards = container.querySelectorAll('.custom-slot-card');
        if (cards.length !== teamArr.length) {
          buildCustomTeamSlotsDOM(container, teamKey);
          return;
        }
        teamArr.forEach((slot, idx) => {
          const card = cards[idx];
          const select = card.querySelector('.custom-slot-select');
          if (select) {
            select.value = slot.type;
            Array.from(select.options).forEach((opt) => {
              if (opt.value === 'p1' || opt.value === 'p2') {
                opt.disabled = settings.customMatch.spectator;
              }
            });
          }
          const diffRow = card.querySelector('.slot-diff-row');
          if (diffRow) {
            diffRow.style.display = slot.type === 'ai' ? 'grid' : 'none';
            diffRow.querySelectorAll('.slot-diff-btn').forEach((btn) => {
              btn.classList.toggle('active', btn.dataset.slotDiff === slot.diff);
            });
          }
        });
      }

      function renderCustomMatchModal(rebuildDOM = false) {
        const cm = settings.customMatch;
        btnToggleSpectator.textContent = cm.spectator
          ? '👁️ Modo Espectador (Solo IAs): ON'
          : '👁️ Modo Espectador (Solo IAs): OFF';
        btnToggleSpectator.classList.toggle('active', Boolean(cm.spectator));

        document.querySelectorAll('[data-lcount]').forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.lcount) === cm.leftTeam.length);
        });
        document.querySelectorAll('[data-rcount]').forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.rcount) === cm.rightTeam.length);
        });

        if (rebuildDOM) {
          buildCustomTeamSlotsDOM(customLeftSlotsList, 'leftTeam');
          buildCustomTeamSlotsDOM(customRightSlotsList, 'rightTeam');
        } else {
          updateCustomTeamSlotsInPlace(customLeftSlotsList, 'leftTeam');
          updateCustomTeamSlotsInPlace(customRightSlotsList, 'rightTeam');
        }
      }
  function bindEvents() {
        // Modo Personalizado
        btnOpenCustomMatch.addEventListener('click', openCustomMatchModal);
        btnCloseCustomMatch.addEventListener('click', () => {
          customMatchOverlay.classList.add('hidden');
          updateMenuUI();
        });

        btnToggleSpectator.addEventListener('click', () => {
          settings.customMatch.spectator = !settings.customMatch.spectator;
          sanitizeCustomMatchConfig();
          saveSettings();
          renderCustomMatchModal(true);
        });

        document.querySelectorAll('[data-lcount]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const targetLen = Number(btn.dataset.lcount);
            const arr = settings.customMatch.leftTeam;
            while (arr.length < targetLen) arr.push({ type: 'ai', diff: 'easy' });
            while (arr.length > targetLen) arr.pop();
            saveSettings();
            renderCustomMatchModal(true);
          });
        });

        document.querySelectorAll('[data-rcount]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const targetLen = Number(btn.dataset.rcount);
            const arr = settings.customMatch.rightTeam;
            while (arr.length < targetLen) arr.push({ type: 'ai', diff: 'easy' });
            while (arr.length > targetLen) arr.pop();
            saveSettings();
            renderCustomMatchModal(true);
          });
        });
  }

  return { sanitizeCustomMatchConfig, openCustomMatchModal, renderCustomMatchModal, bindEvents };
}
