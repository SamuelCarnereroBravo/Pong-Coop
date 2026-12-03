import { COLOR_PALETTE, LURK_BOSS_COLOR, ROGER_BOSS_COLOR, ROGY_COMPANION_COLOR } from '../../../shared/game/constants.js';
import { canProfileUseColor, getDefaultAvailableColor, isRestrictedBossColor } from '../profiles/profileRules.js';
import { GOAL_SOUND_OPTIONS, VICTORY_SOUND_OPTIONS, previewGoalSound, previewVictorySound } from '../audio.js';

export function createSettingsScreen(dependencies) {
  const { settings, serverSyncAvailable, arenaContainer, saveSettings, saveStatsDB, saveServerData, ensurePlayerProfile, enforceLurkOwnership, hasPlayerDefeatedLurk, hasPlayerDefeatedRoger, showToast, updateMenuUI, refreshPaddlePreviewCanvases, normalizeArenaBorderColor, ensureUniqueFriendCodes, requestFriendCode, settingsTabHeadings, arenaOptions, arenaBorderOptions, friendCodePattern, elements } = dependencies;
  let statsDB = dependencies.statsDB;
  const { nameP1Input, swatchesP1, settingsTabs, settingsPlayerButtons, settingsPanes, settingsSectionEyebrow, settingsSectionTitle, settingsPlayerChip, profileAgeInput, profileFriendCodeInput, btnCopyFriendCode, profileDescriptionInput, profileAvatarInput, profileAvatarPreview, btnRemoveAvatar, profileGoalSound, profileVictorySound, btnPreviewGoalSound, btnPreviewVictorySound, settingsSoundPlayerName, paddleChoices, arenaChoices, arenaBorderChoices, ballChoices, settingsMatchPreview, settingsPreviewPaddle, settingsPreviewCaption, settingsAvatarP1, settingsAvatarP2, settingsOverlay, btnOpenSettings, btnCloseSettings, btnCancelSettings } = elements;
  let draftSettings = null;
  let selectedSettingsPlayer = 1;
      function getSettingsProfileKey(playerNum = selectedSettingsPlayer) {
        return `p${playerNum}Profile`;
      }

      function getSettingsNameKey(playerNum = selectedSettingsPlayer) {
        return `p${playerNum}Name`;
      }

      function getProfileDetails(playerName) {
        const key = (playerName || '').trim().toUpperCase();
        const profile = key ? statsDB[key] : null;
        const goalSound = GOAL_SOUND_OPTIONS.some((option) => option.id === profile?.goalSound) ? profile.goalSound : 'default';
        const victorySound = VICTORY_SOUND_OPTIONS.some((option) => option.id === profile?.victorySound) ? profile.victorySound : 'default';
        return {
          age: profile && typeof profile.age === 'number' && profile.age >= 3 && profile.age <= 120 ? profile.age : null,
          description: profile && typeof profile.description === 'string' ? profile.description : '',
          friendCode: profile && profile.friendCodeIssued && friendCodePattern.test(profile.friendCode || '') ? profile.friendCode : '',
          friendCodeIssued: Boolean(profile && profile.friendCodeIssued && friendCodePattern.test(profile.friendCode || '')),
          avatar: profile && typeof profile.avatar === 'string' ? profile.avatar : '',
          goalSound,
          victorySound
        };
      }

      function populateSoundPicker(select, options, selectedId) {
        select.replaceChildren();
        options.forEach((option) => {
          const element = document.createElement('option');
          element.value = option.id;
          element.textContent = option.label;
          select.append(element);
        });
        select.value = options.some((option) => option.id === selectedId) ? selectedId : options[0].id;
      }

      function updateAvatarElement(element, avatar, playerName, fallbackLabel) {
        element.replaceChildren();
        if (avatar) {
          const image = document.createElement('img');
          image.src = avatar;
          image.alt = `Foto de perfil de ${playerName || fallbackLabel}`;
          element.append(image);
          return;
        }
        element.textContent = (playerName || fallbackLabel).trim().slice(0, 2).toUpperCase();
      }

      function captureActiveProfileFields() {
        if (!draftSettings) return;
        const profile = draftSettings[getSettingsProfileKey()];
        const age = profileAgeInput.value.trim();
        const parsedAge = age ? Number(age) : null;
        profile.age = parsedAge;
        profile.friendCode = profileFriendCodeInput.value.trim();
        profile.description = profileDescriptionInput.value.trim();
        profile.goalSound = profileGoalSound.value;
        profile.victorySound = profileVictorySound.value;
      }

      function setActiveSettingsPlayer(playerNum, capture = true) {
        if (!draftSettings) return;
        if (capture) captureActiveProfileFields();
        selectedSettingsPlayer = playerNum;
        settingsPlayerButtons.forEach((button) => {
          const active = Number(button.dataset.settingsPlayer) === playerNum;
          button.classList.toggle('active', active);
          button.setAttribute('aria-pressed', String(active));
        });
        const name = draftSettings[getSettingsNameKey()];
        nameP1Input.value = name;
        settingsPlayerChip.textContent = name || `JUGADOR ${playerNum}`;
        const profile = draftSettings[getSettingsProfileKey()];
        settingsSoundPlayerName.textContent = name || `JUGADOR ${playerNum}`;
        profileAgeInput.value = profile.age ?? '';
        profileFriendCodeInput.value = profile.friendCode;
        profileDescriptionInput.value = profile.description;
        populateSoundPicker(profileGoalSound, GOAL_SOUND_OPTIONS, profile.goalSound);
        populateSoundPicker(profileVictorySound, VICTORY_SOUND_OPTIONS, profile.victorySound);
        updateAvatarElement(profileAvatarPreview, profile.avatar, name, `J${playerNum}`);
        renderSettingsDraft();
      }

      function setSettingsTab(tabName) {
        settingsTabs.forEach((button) => {
          const active = button.dataset.settingsTab === tabName;
          button.classList.toggle('active', active);
          button.setAttribute('aria-selected', String(active));
        });
        settingsPanes.forEach((pane) => {
          pane.classList.toggle('active', pane.dataset.settingsPane === tabName);
        });
        const [eyebrow, title] = settingsTabHeadings[tabName];
        settingsSectionEyebrow.textContent = eyebrow;
        settingsSectionTitle.textContent = title;
      }

      function openSettingsModal() {
        enforceLurkOwnership();
        draftSettings = {
          p1Name: settings.p1Name,
          p2Name: settings.p2Name,
          p1Color: settings.p1Color,
          p2Color: settings.p2Color,
          p1LurkSkin: settings.p1LurkSkin,
          p2LurkSkin: settings.p2LurkSkin,
          p1RogerSkin: settings.p1RogerSkin,
          p2RogerSkin: settings.p2RogerSkin,
          arenaTheme: settings.arenaTheme || 'neon',
          arenaBorderColor: normalizeArenaBorderColor(settings.arenaBorderColor),
          ballStyle: 'simple',
          p1Profile: getProfileDetails(settings.p1Name),
          p2Profile: getProfileDetails(settings.p2Name)
        };
        selectedSettingsPlayer = 1;
        setSettingsTab('profile');
        updateAvatarElement(settingsAvatarP1, draftSettings.p1Profile.avatar, draftSettings.p1Name, 'J1');
        updateAvatarElement(settingsAvatarP2, draftSettings.p2Profile.avatar, draftSettings.p2Name, 'J2');
        setActiveSettingsPlayer(1, false);
        renderSettingsDraft();
        settingsOverlay.classList.remove('hidden');
      }

      function handleDraftNameChange(playerNum, rawValue) {
        if (!draftSettings) return;
        const clean = (rawValue || '').trim().toUpperCase();
        const existingProfile = clean ? statsDB[clean] : null;
        const canLurk = Boolean(existingProfile && existingProfile.lurkUnlocked);
        const canRoger = Boolean(existingProfile && existingProfile.rogerUnlocked);
        const profileKey = getSettingsProfileKey(playerNum);
        const nameKey = getSettingsNameKey(playerNum);
        draftSettings[nameKey] = rawValue;
        if (existingProfile) {
          draftSettings[profileKey] = getProfileDetails(clean);
          draftSettings[`p${playerNum}Color`] = getDefaultAvailableColor(existingProfile.color);
          if (canProfileUseColor(existingProfile, existingProfile.color)) {
            draftSettings[`p${playerNum}Color`] = existingProfile.color;
          }
          draftSettings[`p${playerNum}LurkSkin`] = canLurk && Boolean(existingProfile.lurkSkin);
          draftSettings[`p${playerNum}RogerSkin`] = canRoger && Boolean(existingProfile.rogerSkin);
        } else {
          draftSettings[profileKey] = { age: null, description: '', friendCode: '', friendCodeIssued: false, avatar: '', goalSound: 'default', victorySound: 'default' };
          draftSettings[`p${playerNum}LurkSkin`] = false;
          draftSettings[`p${playerNum}RogerSkin`] = false;
        }
        if (playerNum === selectedSettingsPlayer) {
          const profile = draftSettings[profileKey];
          profileAgeInput.value = profile.age ?? '';
          profileFriendCodeInput.value = profile.friendCode;
          profileDescriptionInput.value = profile.description;
          settingsSoundPlayerName.textContent = rawValue || `JUGADOR ${playerNum}`;
          populateSoundPicker(profileGoalSound, GOAL_SOUND_OPTIONS, profile.goalSound);
          populateSoundPicker(profileVictorySound, VICTORY_SOUND_OPTIONS, profile.victorySound);
          updateAvatarElement(profileAvatarPreview, profile.avatar, rawValue, `J${playerNum}`);
        }

        const color = draftSettings[`p${playerNum}Color`];
        if (!existingProfile && isRestrictedBossColor(color)) {
          draftSettings[`p${playerNum}Color`] = getDefaultAvailableColor(
            playerNum === 1 ? '#00f3ff' : '#39ff14'
          );
        }
        settingsPlayerChip.textContent = rawValue || `JUGADOR ${playerNum}`;
        renderSettingsDraft();
      }

      function buildSwatchesForPlayer() {
        const playerNum = selectedSettingsPlayer;
        const selectedColor = draftSettings[`p${playerNum}Color`];
        const currentDraftName = draftSettings[getSettingsNameKey(playerNum)];
        const lurkUnlocked = hasPlayerDefeatedLurk(currentDraftName);
        const rogerUnlocked = hasPlayerDefeatedRoger(currentDraftName);
        const colorOptions = COLOR_PALETTE.map((c) => {
          const isSelected = selectedColor.toLowerCase() === c.hex.toLowerCase();
          return `
            <button
              type="button" class="settings-color-choice ${isSelected ? 'selected' : ''}"
              data-player="${playerNum}" data-hex="${c.hex}" title="${c.name}">
              <span class="settings-color-sample" style="--choice-color:${c.hex}"></span><span>${c.name}</span>
            </button>
          `;
        }).join('');
        const exclusiveColors = [
          { hex: ROGER_BOSS_COLOR, name: 'Púrpura ROGER', unlocked: rogerUnlocked },
          { hex: ROGY_COMPANION_COLOR, name: 'Rosa ROGY', unlocked: rogerUnlocked },
          { hex: LURK_BOSS_COLOR, name: 'Carmesí LURK', unlocked: lurkUnlocked }
        ];
        const exclusiveHTML = exclusiveColors.map((color) => {
          const selected = selectedColor.toLowerCase() === color.hex.toLowerCase();
          const disabled = !color.unlocked;
          return `<button type="button" class="settings-color-choice ${selected ? 'selected' : ''} ${disabled ? 'locked' : ''}" data-player="${playerNum}" data-hex="${color.hex}" title="${color.unlocked ? color.name : `🔒 ${color.name}: derrota al jefe correspondiente para desbloquearlo`}" ${disabled ? 'disabled' : ''}><span class="settings-color-sample" style="--choice-color:${color.hex}"></span><span>${color.name}</span>${disabled ? '<b aria-hidden="true">🔒</b>' : ''}</button>`;
        }).join('');
        swatchesP1.innerHTML = colorOptions + exclusiveHTML;
      }

      function renderPaddleChoices() {
        const playerNum = selectedSettingsPlayer;
        const name = draftSettings[getSettingsNameKey()];
        const color = draftSettings[`p${playerNum}Color`];
        const lurkUnlocked = hasPlayerDefeatedLurk(name);
        const rogerUnlocked = hasPlayerDefeatedRoger(name);
        const selected = draftSettings[`p${playerNum}LurkSkin`] ? 'lurk'
          : draftSettings[`p${playerNum}RogerSkin`] ? 'roger' : 'classic';
        const options = [
          { id: 'classic', name: 'Clásica', unlocked: true },
          { id: 'roger', name: 'ROGER', unlocked: rogerUnlocked },
          { id: 'lurk', name: 'LURK', unlocked: lurkUnlocked }
        ];
        paddleChoices.innerHTML = options.map((option) => {
          const locked = !option.unlocked;
          const preview = `<canvas id="paddleChoicePreview-${option.id}" class="paddle-choice-preview battle-paddle-preview" data-battle-paddle-preview data-skin="${option.id}" data-color="${color}" data-team="left" data-preview-height="34" aria-hidden="true"></canvas>`;
          const label = option.id === 'roger' ? 'ROGER / ROGY' : option.name;
          return `<button type="button" class="settings-choice-card ${selected === option.id ? 'selected' : ''} ${locked ? 'locked' : ''}" data-paddle="${option.id}" ${locked ? 'disabled title="Derrota a ${option.id.toUpperCase()} sin Debug para desbloquear esta pala"' : ''}>${preview}<span>${label}</span>${locked ? '<b aria-hidden="true">🔒</b>' : ''}</button>`;
        }).join('');
        refreshPaddlePreviewCanvases();
      }

      function renderArenaChoices() {
        arenaChoices.innerHTML = arenaOptions.map((option) => `
          <button type="button" class="settings-choice-card arena-choice ${draftSettings.arenaTheme === option.id ? 'selected' : ''}" data-arena="${option.id}">
            <span class="arena-choice-preview" style="--arena-bg:${option.background};--arena-accent:${option.accent}"><i></i><b></b></span>
            <span>${option.name}</span>
            <small>${option.description}</small>
          </button>
        `).join('');
      }

      function renderArenaBorderChoices() {
        const selectedColor = normalizeArenaBorderColor(draftSettings.arenaBorderColor);
        arenaBorderChoices.innerHTML = arenaBorderOptions.map((option) => {
          const locked = !option.unlocked;
          return `<button type="button" class="settings-choice-card arena-border-choice ${selectedColor === option.color ? 'selected' : ''} ${locked ? 'locked' : ''}" data-arena-border="${option.color}" ${locked ? 'disabled title="Este color se desbloqueará más adelante"' : ''}><span class="arena-border-swatch" style="--border-choice-color:${option.color}"></span><span>${option.name}</span>${locked ? '<b aria-hidden="true">🔒</b>' : ''}</button>`;
        }).join('');
      }

      function renderSettingsPreview() {
        const playerNum = selectedSettingsPlayer;
        const name = draftSettings[getSettingsNameKey()];
        const color = draftSettings[`p${playerNum}Color`];
        const paddle = draftSettings[`p${playerNum}LurkSkin`] ? 'lurk'
          : draftSettings[`p${playerNum}RogerSkin`] ? 'roger' : 'classic';
        const arena = arenaOptions.find((option) => option.id === draftSettings.arenaTheme) || arenaOptions[0];
        settingsMatchPreview.dataset.arena = arena.id;
        draftSettings.arenaBorderColor = normalizeArenaBorderColor(draftSettings.arenaBorderColor);
        settingsMatchPreview.style.setProperty('--preview-border-color', draftSettings.arenaBorderColor);
        settingsMatchPreview.style.setProperty('--preview-ball-color', '#ffffff');
        settingsMatchPreview.style.setProperty('--preview-trail-color', '#00f3ff');
        settingsMatchPreview.dataset.paddle = paddle;
        settingsPreviewPaddle.dataset.skin = paddle;
        settingsPreviewPaddle.dataset.color = color;
        settingsMatchPreview.querySelector('.preview-name-left').textContent = name || `JUGADOR ${playerNum}`;
        settingsPreviewCaption.textContent = `Pala ${paddle === 'classic' ? 'clásica' : paddle.toUpperCase()} · Arena ${arena.name}`;
        updateAvatarElement(settingsAvatarP1, draftSettings.p1Profile.avatar, draftSettings.p1Name, 'J1');
        updateAvatarElement(settingsAvatarP2, draftSettings.p2Profile.avatar, draftSettings.p2Name, 'J2');
        settingsPlayerButtons.forEach((button) => {
          const number = Number(button.dataset.settingsPlayer);
          const playerName = draftSettings[`p${number}Name`] || `JUGADOR ${number}`;
          button.querySelector('span:last-child').textContent = playerName;
        });
        refreshPaddlePreviewCanvases();
      }

      function renderSettingsDraft() {
        if (!draftSettings) return;
        buildSwatchesForPlayer();
        renderPaddleChoices();
        renderArenaChoices();
        renderArenaBorderChoices();
        draftSettings.ballStyle = 'simple';
        renderSettingsPreview();
      }

      async function saveSettingsAndClose() {
        if (!draftSettings) return;
        captureActiveProfileFields();
        const invalidAge = [draftSettings.p1Profile.age, draftSettings.p2Profile.age].some((age) =>
          age !== null && age !== undefined && (!Number.isInteger(age) || age < 3 || age > 120)
        );
        if (invalidAge) {
          showToast('Edad inválida. Debe estar entre 3 y 120 años.');
          profileAgeInput.focus();
          return;
        }
        draftSettings[getSettingsNameKey()] = nameP1Input.value;
        let finalP1 = (draftSettings.p1Name || '').trim().toUpperCase() || 'JUGADOR 1';
        let finalP2 = (draftSettings.p2Name || '').trim().toUpperCase() || 'JUGADOR 2';
        if (finalP2 === finalP1) {
          finalP2 = `${finalP2} 2`;
        }

        const p1CanLurk = hasPlayerDefeatedLurk(finalP1);
        const p2CanLurk = hasPlayerDefeatedLurk(finalP2);
        const p1CanRoger = hasPlayerDefeatedRoger(finalP1);
        const p2CanRoger = hasPlayerDefeatedRoger(finalP2);

        let finalP1Color = draftSettings.p1Color;
        let finalP2Color = draftSettings.p2Color;
        const finalP1LurkSkin = p1CanLurk ? Boolean(draftSettings.p1LurkSkin) : false;
        const finalP2LurkSkin = p2CanLurk ? Boolean(draftSettings.p2LurkSkin) : false;
        const finalP1RogerSkin = p1CanRoger && !finalP1LurkSkin ? Boolean(draftSettings.p1RogerSkin) : false;
        const finalP2RogerSkin = p2CanRoger && !finalP2LurkSkin ? Boolean(draftSettings.p2RogerSkin) : false;

        if (!p1CanLurk && finalP1Color.toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
          finalP1Color = getDefaultAvailableColor('#00f3ff');
        }
        if (!p1CanRoger && (finalP1Color.toLowerCase() === ROGER_BOSS_COLOR.toLowerCase() || finalP1Color.toLowerCase() === ROGY_COMPANION_COLOR.toLowerCase())) {
          finalP1Color = getDefaultAvailableColor('#00f3ff');
        }

        if (!p2CanLurk && finalP2Color.toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
          finalP2Color = getDefaultAvailableColor('#39ff14');
        }
        if (!p2CanRoger && (finalP2Color.toLowerCase() === ROGER_BOSS_COLOR.toLowerCase() || finalP2Color.toLowerCase() === ROGY_COMPANION_COLOR.toLowerCase())) {
          finalP2Color = getDefaultAvailableColor('#39ff14');
        }

        settings.p1Name = finalP1;
        settings.p2Name = finalP2;
        settings.p1Color = finalP1Color;
        settings.p2Color = finalP2Color;
        settings.p1LurkSkin = finalP1LurkSkin;
        settings.p2LurkSkin = finalP2LurkSkin;
        settings.p1RogerSkin = finalP1RogerSkin;
        settings.p2RogerSkin = finalP2RogerSkin;
        settings.arenaTheme = 'neon';
        settings.arenaBorderColor = normalizeArenaBorderColor(draftSettings.arenaBorderColor);
        settings.ballStyle = 'simple';
        settings.ballColor = '#ffffff';
        settings.trailColor = '#00f3ff';

        const p1Prof = ensurePlayerProfile(settings.p1Name, settings.p1Color);
        p1Prof.lurkSkin = finalP1LurkSkin;
        p1Prof.rogerSkin = finalP1RogerSkin;
        Object.assign(p1Prof, draftSettings.p1Profile);
        const p2Prof = ensurePlayerProfile(settings.p2Name, settings.p2Color);
        p2Prof.lurkSkin = finalP2LurkSkin;
        p2Prof.rogerSkin = finalP2RogerSkin;
        Object.assign(p2Prof, draftSettings.p2Profile);

        if (!serverSyncAvailable) ensureUniqueFriendCodes(statsDB);
        saveSettings(false);
        saveStatsDB(false);
        arenaContainer.style.setProperty('--arena-border-color', settings.arenaBorderColor);
        if (serverSyncAvailable) {
          try {
            await saveServerData({ settings, statsDB });
            p1Prof.friendCode = await requestFriendCode(p1Prof.name);
            p1Prof.friendCodeIssued = true;
            if (p2Prof !== p1Prof) {
              p2Prof.friendCode = await requestFriendCode(p2Prof.name);
              p2Prof.friendCodeIssued = true;
            }
          } catch (error) {
            console.error('No se pudieron asignar los códigos de amigo.', error);
            showToast('No se pudo asignar el código de amigo. Inténtalo de nuevo.');
            return;
          }
        }
        saveSettings();
        saveStatsDB();
        profileFriendCodeInput.value = draftSettings[getSettingsProfileKey()].friendCode;

        draftSettings = null;
        settingsOverlay.classList.add('hidden');
        updateMenuUI();
        showToast('Configuración guardada');
      }

      function cancelSettingsAndClose() {
        draftSettings = null;
        settingsOverlay.classList.add('hidden');
      }
  function bindEvents() {
        // Configuración
        btnOpenSettings.addEventListener('click', openSettingsModal);
        btnCloseSettings.addEventListener('click', saveSettingsAndClose);
        btnCancelSettings.addEventListener('click', cancelSettingsAndClose);

        settingsTabs.forEach((button) => {
          button.addEventListener('click', () => setSettingsTab(button.dataset.settingsTab));
        });
        settingsPlayerButtons.forEach((button) => {
          button.addEventListener('click', () => setActiveSettingsPlayer(Number(button.dataset.settingsPlayer)));
        });

        nameP1Input.addEventListener('input', () => {
          handleDraftNameChange(selectedSettingsPlayer, nameP1Input.value);
        });

        [profileAgeInput, profileFriendCodeInput, profileDescriptionInput].forEach((input) => {
          input.addEventListener('input', captureActiveProfileFields);
        });
        [profileGoalSound, profileVictorySound].forEach((select) => {
          select.addEventListener('change', captureActiveProfileFields);
        });
        btnPreviewGoalSound.addEventListener('click', () => {
          if (!draftSettings) return;
          captureActiveProfileFields();
          previewGoalSound(profileGoalSound.value);
        });
        btnPreviewVictorySound.addEventListener('click', () => {
          if (!draftSettings) return;
          captureActiveProfileFields();
          previewVictorySound(profileVictorySound.value);
        });

        profileAvatarInput.addEventListener('change', () => {
          const file = profileAvatarInput.files && profileAvatarInput.files[0];
          if (!file) return;
          if (!file.type.startsWith('image/')) {
            showToast('Selecciona un archivo de imagen');
            profileAvatarInput.value = '';
            return;
          }
          const reader = new FileReader();
          reader.onerror = () => {
            showToast('No se pudo leer la imagen seleccionada');
            profileAvatarInput.value = '';
          };
          reader.onload = () => {
            const image = new Image();
            image.onerror = () => {
              showToast('No se pudo procesar la imagen seleccionada');
              profileAvatarInput.value = '';
            };
            image.onload = () => {
              const canvas = document.createElement('canvas');
              const scale = Math.min(1, 160 / Math.max(image.naturalWidth, image.naturalHeight));
              canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
              canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
              const avatarContext = canvas.getContext('2d');
              if (!avatarContext) {
                showToast('No se pudo preparar la foto de perfil');
                profileAvatarInput.value = '';
                return;
              }
              avatarContext.drawImage(image, 0, 0, canvas.width, canvas.height);
              let avatar = canvas.toDataURL('image/webp', 0.8);
              if (avatar.length > 220000) avatar = canvas.toDataURL('image/jpeg', 0.68);
              if (avatar.length > 260000) {
                showToast('La imagen ocupa demasiado; prueba con otra foto');
                profileAvatarInput.value = '';
                return;
              }
              draftSettings[getSettingsProfileKey()].avatar = avatar;
              updateAvatarElement(profileAvatarPreview, avatar, draftSettings[getSettingsNameKey()], `J${selectedSettingsPlayer}`);
              renderSettingsPreview();
              profileAvatarInput.value = '';
            };
            image.src = String(reader.result);
          };
          reader.readAsDataURL(file);
        });
        btnRemoveAvatar.addEventListener('click', () => {
          if (!draftSettings) return;
          draftSettings[getSettingsProfileKey()].avatar = '';
          updateAvatarElement(profileAvatarPreview, '', draftSettings[getSettingsNameKey()], `J${selectedSettingsPlayer}`);
          renderSettingsPreview();
        });

        swatchesP1.addEventListener('click', (event) => {
          const choice = event.target.closest('.settings-color-choice');
          if (!choice || choice.disabled || !draftSettings) return;
          draftSettings[`p${selectedSettingsPlayer}Color`] = choice.dataset.hex;
          renderSettingsDraft();
        });

        paddleChoices.addEventListener('click', (event) => {
          const choice = event.target.closest('[data-paddle]');
          if (!choice || choice.disabled || !draftSettings) return;
          const playerNum = selectedSettingsPlayer;
          draftSettings[`p${playerNum}LurkSkin`] = choice.dataset.paddle === 'lurk';
          draftSettings[`p${playerNum}RogerSkin`] = choice.dataset.paddle === 'roger';
          renderSettingsDraft();
        });

        arenaChoices.addEventListener('click', (event) => {
          const choice = event.target.closest('[data-arena]');
          if (!choice || !draftSettings) return;
          draftSettings.arenaTheme = choice.dataset.arena;
          renderSettingsDraft();
        });

        arenaBorderChoices.addEventListener('click', (event) => {
          const choice = event.target.closest('[data-arena-border]');
          if (!choice || choice.disabled || !draftSettings) return;
          draftSettings.arenaBorderColor = choice.dataset.arenaBorder;
          renderSettingsDraft();
        });
        btnCopyFriendCode.addEventListener('click', async () => {
          const friendCode = profileFriendCodeInput.value;
          if (!friendCode) {
            showToast('El código de amigo se asignará al guardar el perfil');
            return;
          }
          try {
            await navigator.clipboard.writeText(friendCode);
            showToast('Código de amigo copiado');
          } catch (error) {
            console.error('No se pudo copiar el código de amigo.', error);
            showToast('No se pudo copiar el código de amigo');
          }
        });
        ballChoices.addEventListener('click', (event) => {
          const choice = event.target.closest('[data-ball-style="simple"]');
          if (!choice) return;
          draftSettings.ballStyle = 'simple';
          choice.classList.add('selected');
          choice.setAttribute('aria-pressed', 'true');
          renderSettingsPreview();
        });
  }

  return {
    bindEvents,
    openSettingsModal,
    saveSettingsAndClose,
    cancelSettingsAndClose,
    setStatsDB(nextStatsDB) {
      statsDB = nextStatsDB;
    }
  };
}
