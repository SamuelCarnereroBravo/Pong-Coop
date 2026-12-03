export function createStatsScreen(dependencies) {
  const { settings, createEmptyStatsBucket, ensurePlayerProfile, renderStarSVG, saveStatsDB, showToast, updateMenuUI, elements } = dependencies;
  let statsDB = dependencies.statsDB;
  let selectedStatsProfile = null;
  let selectedStatsModeTab = '1p';
  let selectedStatsSubTab = 'easy';
  let pendingDeleteAction = null;
  const { statsOverlay, statsMasterDetailContainer, btnCloseStats, confirmDeleteBackdrop, confirmDeleteText, btnConfirmDeleteNo, btnConfirmDeleteYes, btnOpenStats, btnStatsFromVictory, victoryOverlay } = elements;
      function openStatsModal() {
        ensurePlayerProfile(settings.p1Name, settings.p1Color);
        ensurePlayerProfile(settings.p2Name, settings.p2Color);
        const names = Object.keys(statsDB);
        if (!selectedStatsProfile || !names.includes(selectedStatsProfile)) {
          selectedStatsProfile = names[0] || settings.p1Name;
        }
        renderStatsMasterDetail();
        statsOverlay.classList.remove('hidden');
      }

      function openConfirmDeleteModal(message, onConfirmFn) {
        confirmDeleteText.textContent = message;
        pendingDeleteAction = onConfirmFn;
        confirmDeleteBackdrop.classList.remove('hidden');
      }

      function closeConfirmDeleteModal() {
        pendingDeleteAction = null;
        confirmDeleteBackdrop.classList.add('hidden');
      }

      function renderStatsMasterDetail() {
        const names = Object.keys(statsDB);
        if (names.length === 0) {
          statsMasterDetailContainer.innerHTML = `<div class="empty-stats-msg">No hay perfiles registrados todavía.</div>`;
          return;
        }
        if (!selectedStatsProfile || !statsDB[selectedStatsProfile]) {
          selectedStatsProfile = names[0];
        }

        const profile = ensurePlayerProfile(selectedStatsProfile);
        let bucket = createEmptyStatsBucket();
        if (selectedStatsModeTab === '1p') {
          bucket = profile.modes['1p'][selectedStatsSubTab] || createEmptyStatsBucket();
        } else {
          bucket = profile.modes[selectedStatsModeTab] || createEmptyStatsBucket();
        }

        const winRate = bucket.played > 0 ? Math.round((bucket.wins / bucket.played) * 100) : 0;

        const sidebarItemsHTML = names.map((n) => {
          const p = ensurePlayerProfile(n);
          const isActive = n === selectedStatsProfile;
          return `
            <button type="button" class="profile-list-item ${isActive ? 'active' : ''}" data-select-profile="${n}">
              <span class="profile-item-left">
                <span class="player-chip-dot" style="background:${p.color}; box-shadow:0 0 6px ${p.color};"></span>
                <span class="profile-item-name">${p.name}</span>
              </span>
              <span style="display:inline-flex; align-items:center;">
                ${renderStarSVG(p.lurkStatus, 'LURK')}
                ${renderStarSVG(p.rogerStatus, 'ROGER')}
              </span>
            </button>
          `;
        }).join('');

        const subTabsHTML = selectedStatsModeTab === '1p' ? `
          <div class="detail-submode-tabs" style="grid-template-columns: repeat(5, 1fr);">
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'easy' ? 'active' : ''}" data-stats-sub="easy">Fácil</button>
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'normal' ? 'active' : ''}" data-stats-sub="normal">Normal</button>
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'hard' ? 'active' : ''}" data-stats-sub="hard">Difícil</button>
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'roger' ? 'active' : ''}" data-stats-sub="roger">👾 ROGER</button>
	    <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'impossible' ? 'active' : ''}" data-stats-sub="impossible">👑 LURK</button>
          </div>
        ` : '';

        statsMasterDetailContainer.innerHTML = `
          <div class="stats-master-detail">
            <div class="stats-profiles-sidebar">
              <span class="sidebar-section-tag">Perfiles (${names.length})</span>
              ${sidebarItemsHTML}
            </div>

            <div class="stats-detail-center">
              <div>
                <div class="detail-header-row">
                  <div class="detail-player-title" style="color:${profile.color};">
                    <span>${profile.name}</span>
                    ${renderStarSVG(profile.lurkStatus, 'LURK')}
                    ${renderStarSVG(profile.rogerStatus, 'ROGER')}
                    <span class="gold-badge" style="font-size: 0.8rem; padding: 0.2rem 0.6rem;">🪙 ${profile.gold || 0}</span>
                  </div>
                  <button type="button" id="btnDeleteSelectedProfile" class="btn-delete-stat" title="Eliminar perfil">
                    🗑️ Borrar Perfil
                  </button>
                </div>

                <div style="margin-top:0.65rem; display:flex; flex-direction:column; gap:0.45rem;">
                  <div class="detail-mode-tabs">
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === '1p' ? 'active' : ''}" data-stats-mode="1p">1 vs IA</button>
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === '2p_coop' ? 'active' : ''}" data-stats-mode="2p_coop">2v1 Coop</button>
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === '2p' ? 'active' : ''}" data-stats-mode="2p">2 Jugadores</button>
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === 'custom' ? 'active' : ''}" data-stats-mode="custom">Personalizado</button>
                  </div>
                  ${subTabsHTML}
                </div>
              </div>

              <div class="detail-big-metrics">
                <div class="big-metric-card">
                  <span class="big-metric-val">${bucket.played}</span>
                  <span class="big-metric-lbl">Partidas</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:var(--lime-neon);">${bucket.wins}</span>
                  <span class="big-metric-lbl">Victorias</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:#fda4af;">${bucket.losses}</span>
                  <span class="big-metric-lbl">Derrotas</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:var(--cyan-neon);">${winRate}%</span>
                  <span class="big-metric-lbl">% Victoria</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val">${bucket.goalsFor} / ${bucket.goalsAgainst}</span>
                  <span class="big-metric-lbl">Goles F / C</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:var(--gold-neon);">${bucket.bestRally}</span>
                  <span class="big-metric-lbl">Mejor Peloteo</span>
                </div>
              </div>
            </div>
          </div>
        `;

        statsMasterDetailContainer.querySelectorAll('[data-select-profile]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedStatsProfile = btn.dataset.selectProfile;
            renderStatsMasterDetail();
          });
        });

        statsMasterDetailContainer.querySelectorAll('[data-stats-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedStatsModeTab = btn.dataset.statsMode;
            renderStatsMasterDetail();
          });
        });

        statsMasterDetailContainer.querySelectorAll('[data-stats-sub]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedStatsSubTab = btn.dataset.statsSub;
            renderStatsMasterDetail();
          });
        });

        const delBtn = document.getElementById('btnDeleteSelectedProfile');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            openConfirmDeleteModal(
              `¿Seguro que deseas eliminar todas las estadísticas del perfil "${profile.name}"?`,
              () => {
                delete statsDB[profile.name];
                saveStatsDB();
                selectedStatsProfile = null;
                renderStatsMasterDetail();
                updateMenuUI();
                showToast(`Perfil ${profile.name} eliminado`);
              }
            );
          });
        }
      }

      /* ------------------------------------------------------------------------
         10. INICIO DE PARTIDA Y CONTROL DE JUGADORES
         ------------------------------------------------------------------------ */
  function bindEvents() {
        // Estadísticas
        btnOpenStats.addEventListener('click', openStatsModal);
        btnStatsFromVictory.addEventListener('click', () => {
          victoryOverlay.classList.add('hidden');
          openStatsModal();
        });
        btnCloseStats.addEventListener('click', () => {
          statsOverlay.classList.add('hidden');
        });
        btnConfirmDeleteNo.addEventListener('click', closeConfirmDeleteModal);
        btnConfirmDeleteYes.addEventListener('click', () => {
          if (typeof pendingDeleteAction === 'function') {
            pendingDeleteAction();
          }
          closeConfirmDeleteModal();
        });
  }

  return { bindEvents, openStatsModal, setStatsDB(nextStatsDB) { statsDB = nextStatsDB; } };
}
