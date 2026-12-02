import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { startIsolatedServer } from '../testSupport/isolatedServer.js';

const browserExecutable = await findBrowserExecutable();

async function findBrowserExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    chromium.executablePath()
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {}
  }
  return null;
}

function createStatsBucket() {
  return { played: 0, wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, bestRally: 0 };
}

function createProfile(name, color, unlocked = false) {
  return {
    name,
    color,
    gold: 0,
    lurkStatus: unlocked ? 'legit' : 'none',
    lurkUnlocked: unlocked,
    lurkSkin: false,
    rogerStatus: unlocked ? 'legit' : 'none',
    rogerUnlocked: unlocked,
    rogerSkin: false,
    unlockedNormal: unlocked,
    unlockedHard: unlocked,
    modes: {
      '1p': {
        easy: createStatsBucket(),
        normal: createStatsBucket(),
        hard: createStatsBucket(),
        impossible: createStatsBucket(),
        roger: createStatsBucket()
      },
      '2p_coop': createStatsBucket(),
      '2p': createStatsBucket(),
      custom: createStatsBucket()
    }
  };
}

function createGameData(playerName = 'ROOKIE', { invalidExclusiveSettings = false } = {}) {
  return {
    settings: {
      mode: '1p',
      difficulty: invalidExclusiveSettings ? 'impossible' : 'easy',
      p1Name: playerName,
      p2Name: 'PARTNER',
      p1Color: invalidExclusiveSettings ? '#dc143c' : '#00f3ff',
      p2Color: '#39ff14',
      p1LurkSkin: invalidExclusiveSettings,
      p2LurkSkin: false,
      p1RogerSkin: false,
      p2RogerSkin: false,
      muted: true,
      volume: 0,
      customMatch: {
        spectator: false,
        leftTeam: [{ type: 'p1', diff: 'easy' }, { type: 'ai', diff: 'easy' }],
        rightTeam: [{ type: 'ai', diff: 'easy' }, { type: 'ai', diff: 'easy' }]
      }
    },
    statsDB: {
      ROOKIE: createProfile('ROOKIE', '#00f3ff'),
      VETERAN: createProfile('VETERAN', '#ffe600', true)
    }
  };
}

async function withApp(browser, initialData, callback) {
  const server = await startIsolatedServer(initialData);
  let context;
  const pageErrors = [];

  try {
    context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      window.__testPaddleRects = [];
      window.__testHudTexts = [];
      const contextPrototype = CanvasRenderingContext2D.prototype;
      const originalRoundRect = contextPrototype.roundRect;
      const originalFillText = contextPrototype.fillText;

      contextPrototype.roundRect = function (x, y, width, height, ...rest) {
        const color = String(this.fillStyle).toLowerCase();
        window.__testPaddleRects.push({ x, y, width, height, color });
        if (window.__testPaddleRects.length > 12000) {
          window.__testPaddleRects.splice(0, 4000);
        }
        return originalRoundRect.call(this, x, y, width, height, ...rest);
      };

      contextPrototype.fillText = function (text, ...rest) {
        if (typeof text === 'string' && (text.includes('❤️') || text.includes('🖤'))) {
          window.__testHudTexts.push(text);
        }
        return originalFillText.call(this, text, ...rest);
      };
    });
    await page.goto(server.baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      (name) => window.PongGameApi?.getProfiles().settings.p1Name === name &&
        !document.querySelector('#menuOverlay').classList.contains('hidden') &&
        document.querySelector('#modeBadge').textContent.includes('1 vs IA'),
      initialData.settings.p1Name
    );
    await callback(page, server);
    assert.deepEqual(pageErrors, [], 'la página no debe producir excepciones JavaScript');
  } finally {
    if (context) await context.close();
    await server.stop();
  }
}

async function waitForPaddle(page, { color, x, width, height }) {
  await page.waitForFunction(
    (expected) => (window.__testPaddleRects || []).some((paddle) =>
      paddle.color === expected.color &&
      Math.abs(paddle.x - expected.x) < 0.01 &&
      paddle.width === expected.width &&
      paddle.height === expected.height
    ),
    { color: color.toLowerCase(), x, width, height },
    { timeout: 5000 }
  );
}

async function getPaddle(page, { color, x, width, height }) {
  return page.evaluate((expected) => {
    const paddles = window.__testPaddleRects || [];
    for (let index = paddles.length - 1; index >= 0; index -= 1) {
      const paddle = paddles[index];
      if (
        paddle.color === expected.color &&
        Math.abs(paddle.x - expected.x) < 0.01 &&
        paddle.width === expected.width &&
        paddle.height === expected.height
      ) return paddle;
    }
    return null;
  }, { color: color.toLowerCase(), x, width, height });
}

test('single-player browser workflows', {
  skip: browserExecutable ? false : 'Instala Chromium o define CHROME_PATH para ejecutar las pruebas de navegador.'
}, async (t) => {
  const browser = await chromium.launch({ executablePath: browserExecutable, headless: true });

  try {
    await t.test('menú, modos, teclado, ratón, pausa y vuelta al menú', async () => {
      await withApp(browser, createGameData(), async (page) => {
        const arenaSize = await page.locator('#arenaContainer').evaluate((arena) => {
          const { width, height } = arena.getBoundingClientRect();
          return { width, height };
        });
        assert.ok(arenaSize.width >= 1200, 'la mesa debe aprovechar mejor el espacio disponible');
        assert.ok(Math.abs(arenaSize.width / arenaSize.height - 1000 / 560) < 0.01,
          'la mesa debe conservar su proporción');

        assert.equal(await page.locator('#btnDiffNormal').isDisabled(), true);
        assert.equal(await page.locator('#btnDiffHard').isDisabled(), true);
        assert.equal(await page.locator('#btnDiffImpossible').isVisible(), false);

        await page.locator('[data-mode="2p"]').click();
        assert.equal(await page.locator('#mainDifficultySection').evaluate((element) =>
          element.classList.contains('is-collapsed')), true);
        assert.equal(await page.locator('#btnDiffRoger').isDisabled(), true);

        await page.locator('[data-mode="1p"]').click();
        assert.equal(await page.locator('#btnDiffRoger').isDisabled(), false);
        await page.locator('#btnStartGame').click();
        assert.equal(await page.locator('#btnPause').isDisabled(), false);
        await waitForPaddle(page, { color: '#00f3ff', x: 34, width: 14, height: 132 });

        const p1Paddle = { color: '#00f3ff', x: 34, width: 14, height: 132 };
        const beforeKeyMove = await getPaddle(page, p1Paddle);
        await page.keyboard.down('s');
        await page.waitForTimeout(250);
        await page.keyboard.up('s');
        await page.waitForFunction((startY) => {
          const paddles = window.__testPaddleRects || [];
          const current = [...paddles].reverse().find((paddle) =>
            paddle.color === '#00f3ff' && paddle.x === 34 &&
            paddle.width === 14 && paddle.height === 132
          );
          return current && current.y > startY + 3;
        }, beforeKeyMove.y);

        const canvasRect = await page.locator('#gameCanvas').evaluate((canvas) => {
          const { x, y, width, height } = canvas.getBoundingClientRect();
          return { x, y, width, height };
        });
        await page.mouse.move(canvasRect.x + canvasRect.width / 2, canvasRect.y + canvasRect.height * 0.92);
        await page.waitForFunction(() => {
          const paddles = window.__testPaddleRects || [];
          const current = [...paddles].reverse().find((paddle) =>
            paddle.color === '#00f3ff' && paddle.x === 34 &&
            paddle.width === 14 && paddle.height === 132
          );
          return current && current.y > 300;
        });

        await page.locator('#btnPause').click();
        await page.locator('#pauseOverlay').waitFor({ state: 'visible' });
        await page.locator('#btnResume').click();
        await page.locator('#pauseOverlay').waitFor({ state: 'hidden' });
        assert.equal(await page.locator('#pauseOverlay').isVisible(), false);
        await page.locator('#btnMenu').click();
        await page.locator('#menuOverlay').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#menuOverlay').isVisible(), true);
        assert.equal(await page.locator('#btnPause').isDisabled(), true);
      });
    });

    await t.test('resumen de perfiles arriba del menú refleja participantes y pala equipada', async () => {
      const initialData = createGameData();
      initialData.settings.p1LurkSkin = true;
      initialData.statsDB.ROOKIE.lurkStatus = 'legit';
      initialData.statsDB.ROOKIE.lurkUnlocked = true;
      initialData.statsDB.ROOKIE.lurkSkin = true;
      initialData.statsDB.ROOKIE.rogerStatus = 'legit';
      initialData.statsDB.ROOKIE.rogerUnlocked = true;

      await withApp(browser, initialData, async (page) => {
        const cards = page.locator('.player-profile-card');
        assert.equal(await cards.count(), 1);
        assert.match(await cards.first().innerText(), /ROOKIE/);
        assert.match(await cards.first().innerText(), /Celeste/);
        assert.doesNotMatch(await cards.first().innerText(), /#00F3FF/);
        assert.match(await cards.first().innerText(), /Pala LURK/);
        assert.match(await cards.first().locator('.profile-gold').innerText(), /0/);
        assert.equal(await cards.first().locator('.profile-paddle-icon.is-lurk').count(), 1);
        assert.equal(await cards.first().locator('.profile-achievements svg').count(), 2);
        assert.equal(
          await cards.first().locator('.profile-achievements [title*="LURK derrotado legítimamente"] svg')
            .getAttribute('stroke'),
          '#dc143c'
        );
        assert.equal(
          await cards.first().locator('.profile-achievements [title*="ROGER derrotado legítimamente"] svg')
            .getAttribute('stroke'),
          '#e879f9'
        );
        const profileStyle = await cards.first().evaluate((card) => ({
          goldFontSize: Number.parseFloat(getComputedStyle(card.querySelector('.profile-gold-value')).fontSize),
          colorFontSize: Number.parseFloat(getComputedStyle(card.querySelector('.profile-color-value')).fontSize),
          paddleFontSize: Number.parseFloat(getComputedStyle(card.querySelector('.profile-paddle-name')).fontSize),
          starSize: Number.parseFloat(getComputedStyle(card.querySelector('.profile-achievements svg')).width),
          starsBesideName: card.querySelector('.profile-name-row .profile-achievements') !== null,
          detailJustification: getComputedStyle(card.querySelector('.profile-card-details')).justifyContent,
          detailColumnGap: Number.parseFloat(getComputedStyle(card.querySelector('.profile-card-details')).columnGap)
        }));
        assert.ok(profileStyle.goldFontSize >= 19);
        assert.ok(profileStyle.colorFontSize >= 13);
        assert.ok(profileStyle.paddleFontSize >= 14);
        assert.ok(profileStyle.starSize >= 22);
        assert.equal(profileStyle.starsBesideName, true);
        assert.notEqual(profileStyle.detailJustification, 'space-between');
        assert.ok(profileStyle.detailColumnGap <= 12);

        const layout = await page.evaluate(() => ({
          profileBottom: document.querySelector('#menuProfileHeader').getBoundingClientRect().bottom,
          menuTop: document.querySelector('#menuOverlay > .menu-card').getBoundingClientRect().top
        }));
        assert.ok(layout.profileBottom <= layout.menuTop);

        await page.locator('[data-mode="2p_coop"]').click();
        await page.waitForFunction(() => document.querySelectorAll('.player-profile-card').length === 2);
        assert.match(await cards.nth(1).innerText(), /PARTNER/);

        await page.setViewportSize({ width: 390, height: 844 });
        const mobileLayout = await page.evaluate(() => ({
          headerRight: document.querySelector('#menuProfileHeader').getBoundingClientRect().right,
          viewportWidth: window.innerWidth,
          profileColumns: getComputedStyle(document.querySelector('#playersPreviewBar'))
            .gridTemplateColumns.split(' ').length
        }));
        assert.ok(mobileLayout.headerRight <= mobileLayout.viewportWidth);
        assert.equal(mobileLayout.profileColumns, 1);

        await page.locator('[data-mode="custom"]').click();
        await page.waitForFunction(() => document.querySelectorAll('.player-profile-card').length === 1);
      });
    });

    await t.test('perfil bloqueado no equipa exclusivas; guardar y cancelar ajustes', async () => {
      await withApp(browser, createGameData(), async (page, server) => {
        await page.locator('#btnOpenSettings').click();
        const previewBounds = await page.locator('#settingsMatchPreview').boundingBox();
        assert.ok(previewBounds.width >= 300);
        assert.ok(previewBounds.height >= 180);
        assert.equal(await page.locator('#profileAge').getAttribute('min'), '3');
        assert.equal(await page.locator('#profileAge').getAttribute('max'), '120');
        assert.notEqual(await page.locator('#profileFriendCode').getAttribute('readonly'), null);
        await page.locator('#profileAge').fill('2');
        await page.locator('#btnCloseSettings').click();
        assert.match(await page.locator('#toastMsg').innerText(), /Edad inválida/);
        assert.equal(await page.locator('#settingsOverlay').isVisible(), true);
        await page.locator('#profileAge').fill('');
        await page.locator('[data-settings-tab="color"]').click();
        assert.equal(await page.locator('#swatchesP1 [data-hex="#dc143c"]').isDisabled(), true);
        assert.equal(await page.locator('#swatchesP1 [data-hex="#a855f7"]').isDisabled(), true);
        await page.locator('[data-settings-tab="paddle"]').click();
        assert.equal(await page.locator('[data-paddle="lurk"]').isDisabled(), true);

        await page.locator('[data-settings-tab="profile"]').click();
        await page.locator('#nameP1').fill('veteran');
        await page.locator('[data-settings-tab="color"]').click();
        assert.equal(await page.locator('#swatchesP1 [data-hex="#dc143c"]').isDisabled(), false);
        assert.equal(await page.locator('#swatchesP1 [data-hex="#a855f7"]').isDisabled(), false);
        await page.locator('#swatchesP1 [data-hex="#ffe600"]').click();
        await page.locator('[data-settings-player="2"]').click();
        assert.equal(await page.locator('#swatchesP1 [data-hex="#ffe600"]').isDisabled(), false);
        await page.locator('#swatchesP1 [data-hex="#ffe600"]').click();
        assert.equal(await page.locator('#swatchesP1 [data-hex="#ffe600"]').getAttribute('class').then((className) => className.includes('selected')), true);
        await page.locator('#btnCancelSettings').click();
        assert.equal(await page.evaluate(() => window.PongGameApi.getProfiles().settings.p1Name), 'ROOKIE');

        await page.locator('#btnOpenSettings').click();
        await page.locator('#nameP1').fill(' veteran ');
        await page.locator('[data-settings-tab="paddle"]').click();
        await page.locator('[data-paddle="roger"]').click();
        await page.locator('[data-paddle="lurk"]').click();
        assert.deepEqual(await page.locator('#paddleChoices [data-paddle]').evaluateAll((buttons) =>
          buttons.map((button) => button.dataset.paddle)), ['classic', 'roger', 'lurk']);
        await page.locator('[data-settings-tab="profile"]').click();
        await page.locator('#profileAge').fill('24');
        assert.match(await page.locator('#profileFriendCode').inputValue(), /^PONG-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
        await page.locator('#profileDescription').fill('Juego en equipo');
        await page.locator('[data-settings-tab="color"]').click();
        await page.locator('#swatchesP1 [data-hex="#dc143c"]').click();
        await page.locator('[data-settings-player="2"]').click();
        await page.locator('[data-settings-tab="profile"]').click();
        await page.locator('#nameP1').fill('veteran');
        await page.locator('[data-settings-tab="color"]').click();
        assert.equal(await page.locator('#swatchesP1 [data-hex="#dc143c"]').isDisabled(), false);
        await page.locator('[data-settings-tab="arena"]').click();
        assert.equal(await page.locator('#arenaChoices [data-arena]').count(), 1);
        await page.locator('#arenaChoices [data-arena="neon"]').click();
        await page.locator('#arenaBorderInput').evaluate((input) => {
          input.value = '#123abc';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await page.locator('[data-settings-tab="ball"]').click();
        assert.equal(await page.locator('[data-ball-style]').count(), 1);
        assert.equal(await page.locator('#ballChoices [data-ball-style="simple"]').getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#ballChoices input[type="color"]').count(), 0);
        await page.locator('#btnCloseSettings').click();
        await page.waitForFunction(async () => {
          const response = await fetch('/api/datos');
          const data = await response.json();
          return data.settings.p1Name === 'VETERAN' &&
            data.settings.p2Name === 'VETERAN 2' &&
            data.settings.p1Color === '#dc143c' &&
            data.settings.p1LurkSkin === true &&
            data.settings.p1RogerSkin === false &&
            data.settings.arenaTheme === 'neon' &&
            data.settings.arenaBorderColor === '#123abc' &&
            data.settings.ballStyle === 'simple';
        });

        const stored = await (await fetch(`${server.baseUrl}/api/datos`)).json();
        assert.equal(stored.settings.p1Name, 'VETERAN');
        assert.equal(stored.settings.p2Name, 'VETERAN 2');
        assert.equal(stored.settings.arenaTheme, 'neon');
        assert.equal(stored.settings.arenaBorderColor, '#123abc');
        assert.equal(stored.settings.ballStyle, 'simple');
        assert.equal(stored.statsDB.VETERAN.lurkSkin, true);
        assert.equal(stored.statsDB.VETERAN.rogerSkin, false);
        assert.equal(stored.statsDB.VETERAN.age, 24);
        assert.match(stored.statsDB.VETERAN.friendCode, /^PONG-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
        assert.match(stored.statsDB['VETERAN 2'].friendCode, /^PONG-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
        assert.notEqual(stored.statsDB.VETERAN.friendCode, stored.statsDB['VETERAN 2'].friendCode);
        assert.equal(stored.statsDB.VETERAN.description, 'Juego en equipo');

        await page.locator('#btnOpenSettings').click();
        await page.locator('[data-settings-tab="color"]').click();
        await page.locator('#swatchesP1 [data-hex="#39ff14"]').click();
        await page.locator('[data-settings-player="2"]').click();
        assert.equal(await page.locator('#swatchesP1 [data-hex="#39ff14"]').isDisabled(), false);
        await page.locator('#swatchesP1 [data-hex="#39ff14"]').click();
        await page.locator('#btnCloseSettings').click();
        await page.waitForFunction(() => {
          const settings = window.PongGameApi.getProfiles().settings;
          return settings.p1Color === '#39ff14' && settings.p2Color === '#39ff14';
        });
      });
    });

    await t.test('guardado antiguo no conserva una skin ni color de jefe sin desbloqueo', async () => {
      await withApp(browser, createGameData('ROOKIE', { invalidExclusiveSettings: true }), async (page) => {
        const settings = await page.evaluate(() => window.PongGameApi.getProfiles().settings);
        assert.equal(settings.difficulty, 'easy');
        assert.equal(settings.p1LurkSkin, false);
        assert.notEqual(settings.p1Color.toLowerCase(), '#dc143c');
        assert.equal(await page.locator('#btnDiffImpossible').isVisible(), false);
      });
    });

    await t.test('dificultad difícil usa la pala individual y la altura de IA esperadas', async () => {
      await withApp(browser, createGameData('VETERAN'), async (page) => {
        assert.equal(await page.locator('#btnDiffNormal').isDisabled(), false);
        assert.equal(await page.locator('#btnDiffHard').isDisabled(), false);
        await page.locator('[data-diff="hard"]').click();
        await page.locator('#btnStartGame').click();

        await waitForPaddle(page, { color: '#00f3ff', x: 34, width: 14, height: 96 });
        await waitForPaddle(page, { color: '#ff007f', x: 952, width: 14, height: 118 });
        assert.match(await page.locator('#modeBadge').innerText(), /DIFÍCIL/);
      });
    });

    await t.test('jefes ROGER y LURK muestran sus reglas, tamaños y escuadrón de ocho ROGY', async () => {
      await withApp(browser, createGameData('VETERAN'), async (page) => {
        await page.locator('[data-diff="roger"]').click();
        assert.equal(await page.locator('#bossScoreRuleBox').isVisible(), true);
        assert.match(await page.locator('#bossScoreRuleText').innerText(), /1 punto a ROGER.*3 vidas/);
        await page.locator('#btnStartGame').click();
        await waitForPaddle(page, { color: '#a855f7', x: 944, width: 24, height: 121 });
        assert.match(await page.locator('#footerHint').innerText(), /ocho compañeros ROGY/);
        await page.waitForFunction(() => {
          const paddles = window.__testPaddleRects || [];
          const rogyX = new Set(paddles
            .filter((paddle) => paddle.color === '#f9a8d4' && paddle.width === 14 && paddle.height === 81)
            .map((paddle) => Math.round(paddle.x * 100) / 100));
          return rogyX.size >= 8;
        });
        assert.equal(await page.evaluate(() =>
          (window.__testHudTexts || []).some((text) => text === '❤️❤️❤️')), true);

        await page.locator('#btnMenu').click();
        await page.locator('[data-diff="impossible"]').click();
        assert.equal(await page.locator('#bossScoreRuleBox').isVisible(), true);
        assert.match(await page.locator('#bossScoreRuleText').innerText(), /1 punto a LURK.*3 vidas/);
        await page.locator('#btnStartGame').click();
        await waitForPaddle(page, { color: '#dc143c', x: 948, width: 18, height: 208 });
        assert.match(await page.locator('#footerHint').innerText(), /disparos \+42%/);
        assert.equal(await page.evaluate(() =>
          (window.__testHudTexts || []).some((text) => text === '❤️❤️❤️')), true);
      });
    });

    await t.test('configuración personalizada 3v3 aplica jugadores únicos, IA y bosses', async () => {
      await withApp(browser, createGameData('VETERAN'), async (page) => {
        await page.locator('[data-mode="custom"]').click();
        assert.equal(await page.locator('#customModePreviewBox').evaluate((element) =>
          element.classList.contains('is-collapsed')), false);
        await page.locator('#btnOpenCustomMatch').click();
        await page.locator('[data-lcount="3"]').click();
        await page.locator('[data-rcount="3"]').click();

        const leftSlots = page.locator('#customLeftSlotsList .custom-slot-select');
        const rightSlots = page.locator('#customRightSlotsList .custom-slot-select');
        assert.equal(await leftSlots.count(), 3);
        assert.equal(await rightSlots.count(), 3);

        await leftSlots.nth(1).selectOption('roger');
        await leftSlots.nth(2).selectOption('p1');
        assert.equal(await leftSlots.nth(0).inputValue(), 'ai');
        await page.locator('#customLeftSlotsList .custom-slot-card')
          .nth(0).locator('[data-slot-diff="hard"]').click();
        assert.equal(await page.locator('#customLeftSlotsList .custom-slot-card')
          .nth(0).locator('[data-slot-diff="hard"]').evaluate((button) =>
            button.classList.contains('active')), true);

        await rightSlots.nth(0).selectOption('lurk');
        await rightSlots.nth(1).selectOption('roger');
        await rightSlots.nth(2).selectOption('p2');
        await page.locator('#btnCloseCustomMatch').click();
        assert.match(await page.locator('#customBannerTitle').innerText(), /3 vs 3/);
        assert.match(await page.locator('#customBannerDetails').innerText(), /ROGER/);
        assert.match(await page.locator('#customBannerDetails').innerText(), /LURK/);

        await page.locator('#btnStartGame').click();
        assert.equal(await page.locator('#modeBadge').innerText(), 'PERSONALIZADO 3v3');
        await waitForPaddle(page, { color: '#dc143c', x: 863, width: 18, height: 208 });
        await waitForPaddle(page, { color: '#a855f7', x: 72, width: 24, height: 121 });
        await waitForPaddle(page, { color: '#a855f7', x: 907, width: 24, height: 121 });
        await page.waitForFunction(() => {
          const paddles = window.__testPaddleRects || [];
          const rogyX = new Set(paddles
            .filter((paddle) => paddle.color === '#f9a8d4' && paddle.width === 14 && paddle.height === 81)
            .map((paddle) => Math.round(paddle.x * 100) / 100));
          return rogyX.size >= 16;
        });
      });
    });

    await t.test('espectador personalizable impide asignar jugadores y permite hasta 3v3 de IA', async () => {
      await withApp(browser, createGameData(), async (page) => {
        await page.locator('[data-mode="custom"]').click();
        await page.locator('#btnOpenCustomMatch').click();
        await page.locator('[data-lcount="3"]').click();
        await page.locator('[data-rcount="3"]').click();
        await page.locator('#btnToggleSpectator').click();

        assert.match(await page.locator('#btnToggleSpectator').innerText(), /ON/);
        for (const team of ['customLeftSlotsList', 'customRightSlotsList']) {
          const selects = page.locator(`#${team} .custom-slot-select`);
          assert.equal(await selects.count(), 3);
          for (let index = 0; index < 3; index += 1) {
            for (const playerType of ['p1', 'p2']) {
              assert.equal(await selects.nth(index).locator(`option[value="${playerType}"]`).isDisabled(), true);
            }
          }
        }
        await page.locator('#btnCloseCustomMatch').click();
        assert.match(await page.locator('#customBannerTitle').innerText(), /3 vs 3.*ESPECTADOR/);
        await page.waitForFunction(() => document.querySelectorAll('.player-profile-card').length === 0);
        assert.match(await page.locator('.profile-empty-state').innerText(), /Sin perfiles humanos activos/);
        await page.locator('#btnStartGame').click();

        const savedSettings = await page.evaluate(() => window.PongGameApi.getProfiles().settings);
        assert.equal(savedSettings.customMatch.spectator, true);
        assert.equal(savedSettings.customMatch.leftTeam.some((slot) => slot.type === 'p1' || slot.type === 'p2'), false);
        assert.equal(savedSettings.customMatch.rightTeam.some((slot) => slot.type === 'p1' || slot.type === 'p2'), false);
        assert.equal(await page.locator('#btnPause').isDisabled(), false);
      });
    });

    await t.test('estadísticas muestran perfiles y submodos individuales; menú debug desbloquea opciones', async () => {
      await withApp(browser, createGameData(), async (page) => {
        await page.locator('#btnOpenStats').click();
        await page.locator('#statsOverlay').waitFor({ state: 'visible' });
        assert.match(await page.locator('#statsMasterDetailContainer').innerText(), /ROOKIE/);
        assert.equal(await page.locator('[data-stats-sub="roger"]').count(), 1);
        await page.locator('[data-stats-sub="roger"]').click();
        assert.equal(await page.locator('[data-stats-sub="roger"]').evaluate((button) =>
          button.classList.contains('active')), true);
        await page.locator('#btnCloseStats').click();
        await page.locator('#statsOverlay').waitFor({ state: 'hidden' });

        await page.keyboard.press('Shift+M');
        assert.equal(await page.locator('#menuDebugBox').isVisible(), true);
        await page.locator('#btnMenuDebugUnlockDiffs').click();
        assert.equal(await page.locator('#btnDiffNormal').isDisabled(), false);
        assert.equal(await page.locator('#btnDiffHard').isDisabled(), false);
        await page.locator('[data-dbg-roger-star="legit"]').click();
        assert.equal(await page.locator('#btnDiffImpossible').isVisible(), true);
      });
    });

    await t.test('volumen y silencio se mantienen dentro de 0-150 por ciento', async () => {
      await withApp(browser, createGameData(), async (page) => {
        await page.locator('#btnAudio').click();
        assert.equal(await page.evaluate(() => window.PongGameApi.getProfiles().settings.muted), false);
        await page.locator('#volSlider').evaluate((slider) => {
          slider.value = '0';
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        });
        assert.equal(await page.evaluate(() => window.PongGameApi.getProfiles().settings.volume), 0);
        await page.locator('#volSlider').evaluate((slider) => {
          slider.value = '150';
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        });
        assert.equal(await page.evaluate(() => window.PongGameApi.getProfiles().settings.volume), 150);
        assert.equal(await page.locator('#volPctLabel').innerText(), '150%');
      });
    });
  } finally {
    await browser.close();
  }
});
