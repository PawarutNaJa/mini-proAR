/**
 * ui.js
 * จัดการหน้าจอและ Modal ทั้งหมดของเกม:
 * Start, Player Login/Switch, Shop, Profile, Leaderboard, How-to-Play, Settings, Pause, Gameplay HUD และ Result
 */

import { getVehicleById } from './storage.js';

export class UIManager {
  constructor(handlers) {
    this.handlers = handlers;
    this.toastTimer = null;
    this.pendingBuyVehicleId = null;

    this.els = {
      globalPlayerBar: document.getElementById('global-player-bar'),
      barPlayerName: document.getElementById('bar-player-name'),
      barWalletCoins: document.getElementById('bar-wallet-coins'),
      btnChangePlayer: document.getElementById('btn-change-player'),

      startScreen: document.getElementById('start-screen'),
      gameHud: document.getElementById('game-hud'),
      resultScreen: document.getElementById('result-screen'),

      welcomePlayerName: document.getElementById('welcome-player-name'),
      startHighScore: document.getElementById('start-high-score'),
      startSelectedBike: document.getElementById('start-selected-bike'),
      statusPill: document.getElementById('start-status-pill'),
      cameraErrorBox: document.getElementById('camera-error-box'),
      cameraErrorMsg: document.getElementById('camera-error-msg'),

      btnPlay: document.getElementById('btn-play'),
      btnShop: document.getElementById('btn-shop'),
      btnProfile: document.getElementById('btn-profile'),
      btnLeaderboard: document.getElementById('btn-leaderboard'),
      btnHowto: document.getElementById('btn-howto'),
      btnSettings: document.getElementById('btn-settings'),
      btnRetryCam: document.getElementById('btn-retry-cam'),

      // Player modal
      playerModal: document.getElementById('player-modal'),
      playerModalTitle: document.getElementById('player-modal-title'),
      playerForm: document.getElementById('player-form'),
      playerNameInput: document.getElementById('player-name-input'),
      playerNameError: document.getElementById('player-name-error'),
      btnStartGameProfile: document.getElementById('btn-start-game-profile'),
      btnRenameCurrent: document.getElementById('btn-rename-current'),
      savedPlayersWrap: document.getElementById('saved-players-wrap'),
      savedPlayersList: document.getElementById('saved-players-list'),
      btnClosePlayerModal: document.getElementById('btn-close-player-modal'),

      // Shop modal & confirm
      shopModal: document.getElementById('shop-modal'),
      btnCloseShop: document.getElementById('btn-close-shop'),
      shopBannerMsg: document.getElementById('shop-banner-msg'),
      shopGrid: document.getElementById('shop-grid'),
      buyConfirmModal: document.getElementById('buy-confirm-modal'),
      buyConfirmImg: document.getElementById('buy-confirm-img'),
      buyConfirmText: document.getElementById('buy-confirm-text'),
      btnConfirmBuy: document.getElementById('btn-confirm-buy'),
      btnCancelBuy: document.getElementById('btn-cancel-buy'),

      // Profile modal
      profileModal: document.getElementById('profile-modal'),
      btnCloseProfile: document.getElementById('btn-close-profile'),
      profileStatsGrid: document.getElementById('profile-stats-grid'),
      dailyChallengesGrid: document.getElementById('daily-challenges-grid'),
      profileHistoryBody: document.getElementById('profile-history-body'),

      // Leaderboard modal
      leaderboardModal: document.getElementById('leaderboard-modal'),
      btnCloseLeaderboard: document.getElementById('btn-close-leaderboard'),
      leaderboardBody: document.getElementById('leaderboard-body'),

      // Howto & Settings & Reset modals
      howtoModal: document.getElementById('howto-modal'),
      btnCloseHowto: document.getElementById('btn-close-howto'),
      settingsModal: document.getElementById('settings-modal'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      btnSoundSettings: document.getElementById('btn-sound-settings'),
      btnGestureSettings: document.getElementById('btn-gesture-settings'),
      btnSwitchCam: document.getElementById('btn-switch-cam'),
      btnChangePlayerSettings: document.getElementById('btn-change-player-settings'),
      btnOpenReset: document.getElementById('btn-open-reset'),

      resetConfirmModal: document.getElementById('reset-confirm-modal'),
      btnResetCurrent: document.getElementById('btn-reset-current'),
      btnResetAll: document.getElementById('btn-reset-all'),
      btnCancelReset: document.getElementById('btn-cancel-reset'),

      // Gameplay HUD
      hudPlayerName: document.getElementById('hud-player-name'),
      hudHearts: document.getElementById('hud-hearts'),
      hudScore: document.getElementById('hud-score'),
      hudHighScore: document.getElementById('hud-high-score'),
      hudLevel: document.getElementById('hud-level'),
      hudTime: document.getElementById('hud-time'),
      hudCoins: document.getElementById('hud-coins'),
      hudSpeed: document.getElementById('hud-speed'),
      hudBikeName: document.getElementById('hud-bike-name'),
      hudDirection: document.getElementById('hud-direction'),
      hudMissionCount: document.getElementById('hud-mission-count'),
      hudMissionLabel: document.getElementById('hud-mission-label'),
      hudMissionBar: document.getElementById('hud-mission-bar'),
      hudNitroPct: document.getElementById('hud-nitro-pct'),
      hudNitroBar: document.getElementById('hud-nitro-bar'),
      btnNitroHud: document.getElementById('btn-nitro-hud'),
      hudComboBadge: document.getElementById('hud-combo-badge'),
      hudComboMult: document.getElementById('hud-combo-mult'),
      hudShieldBadge: document.getElementById('hud-shield-badge'),
      hudMagnetBadge: document.getElementById('hud-magnet-badge'),
      hudMagnetSec: document.getElementById('hud-magnet-sec'),
      hudDoubleBadge: document.getElementById('hud-double-badge'),
      hudDoubleSec: document.getElementById('hud-double-sec'),
      hudEnvBadge: document.getElementById('hud-env-badge'),
      hudEventBanner: document.getElementById('hud-event-banner'),
      hudAnnounceBanner: document.getElementById('hud-announce-banner'),
      faceLostBanner: document.getElementById('face-lost-banner'),
      btnPause: document.getElementById('btn-pause'),
      btnSoundHud: document.getElementById('btn-sound-hud'),

      // Pause modal
      pauseModal: document.getElementById('pause-modal'),
      btnResume: document.getElementById('btn-resume'),
      btnRestartPause: document.getElementById('btn-restart-pause'),
      btnHomePause: document.getElementById('btn-home-pause'),
      sensitivityButtons: document.querySelectorAll('[data-sensitivity]'),

      // Result screen
      resultNewRecord: document.getElementById('result-new-record'),
      resultTitle: document.getElementById('result-title'),
      resultPlayerName: document.getElementById('result-player-name'),
      resultBikeName: document.getElementById('result-bike-name'),
      resultScore: document.getElementById('result-score'),
      resultCoins: document.getElementById('result-coins'),
      resultTime: document.getElementById('result-time'),
      resultHighScore: document.getElementById('result-high-score'),
      resultItemsMissions: document.getElementById('result-items-missions'),
      resultMaxCombo: document.getElementById('result-max-combo'),
      resultCoinBreakdown: document.getElementById('result-coin-breakdown'),
      resultDailyBonus: document.getElementById('result-daily-bonus'),
      btnReplay: document.getElementById('btn-replay'),
      btnShopResult: document.getElementById('btn-shop-result'),
      btnHomeResult: document.getElementById('btn-home-result'),

      toast: document.getElementById('toast-banner'),
    };

    this._bindEvents();
  }

  _bindEvents() {
    // Main Menu
    this.els.btnPlay.addEventListener('click', () => this.handlers.onPlay?.());
    this.els.btnShop.addEventListener('click', () => this.handlers.onOpenShop?.());
    this.els.btnShopResult.addEventListener('click', () => this.handlers.onOpenShop?.());
    this.els.btnProfile.addEventListener('click', () => this.handlers.onOpenProfile?.());
    this.els.btnLeaderboard.addEventListener('click', () => this.handlers.onOpenLeaderboard?.());
    this.els.btnHowto.addEventListener('click', () => this.showModal('howto', true));
    this.els.btnSettings.addEventListener('click', () => this.showModal('settings', true));
    this.els.btnRetryCam.addEventListener('click', () => this.handlers.onRetryCamera?.());

    // Player Bar & Login/Switch Modal
    this.els.btnChangePlayer.addEventListener('click', () => this.handlers.onOpenPlayerModal?.(true));
    this.els.btnChangePlayerSettings.addEventListener('click', () => {
      this.showModal('settings', false);
      this.handlers.onOpenPlayerModal?.(true);
    });

    this.els.playerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handlers.onSubmitPlayerName?.(this.els.playerNameInput.value);
    });
    this.els.btnRenameCurrent.addEventListener('click', () => {
      this.handlers.onRenameCurrentPlayer?.(this.els.playerNameInput.value);
    });
    this.els.btnClosePlayerModal.addEventListener('click', () => this.showPlayerModal(false));

    // Close modal buttons
    this.els.btnCloseShop.addEventListener('click', () => this.showModal('shop', false));
    this.els.btnCloseProfile.addEventListener('click', () => this.showModal('profile', false));
    this.els.btnCloseLeaderboard.addEventListener('click', () => this.showModal('leaderboard', false));
    this.els.btnCloseHowto.addEventListener('click', () => this.showModal('howto', false));
    this.els.btnCloseSettings.addEventListener('click', () => this.showModal('settings', false));

    [
      ['shop', this.els.shopModal],
      ['profile', this.els.profileModal],
      ['leaderboard', this.els.leaderboardModal],
      ['howto', this.els.howtoModal],
      ['settings', this.els.settingsModal],
    ].forEach(([key, backdrop]) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) this.showModal(key, false);
      });
    });

    // Buy confirmation modal
    this.els.btnConfirmBuy.addEventListener('click', () => {
      if (!this.pendingBuyVehicleId) return;
      this.els.btnConfirmBuy.disabled = true;
      const targetId = this.pendingBuyVehicleId;
      this.pendingBuyVehicleId = null;
      this.els.buyConfirmModal.classList.add('hidden');
      this.handlers.onConfirmPurchase?.(targetId);
      this.els.btnConfirmBuy.disabled = false;
    });
    this.els.btnCancelBuy.addEventListener('click', () => {
      this.pendingBuyVehicleId = null;
      this.els.buyConfirmModal.classList.add('hidden');
    });

    // Sound / Gesture / Camera / Sensitivity / Reset
    this.els.btnSoundSettings.addEventListener('click', () => this.handlers.onToggleSound?.());
    this.els.btnSoundHud.addEventListener('click', () => this.handlers.onToggleSound?.());
    this.els.btnGestureSettings.addEventListener('click', () => this.handlers.onToggleGesture?.());
    this.els.btnNitroHud.addEventListener('click', () => this.handlers.onTriggerNitro?.());
    this.els.btnSwitchCam.addEventListener('click', () => this.handlers.onSwitchCamera?.());

    this.els.sensitivityButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const level = btn.getAttribute('data-sensitivity');
        this.setActiveSensitivity(level);
        this.handlers.onSensitivityChange?.(level);
      });
    });

    this.els.btnOpenReset.addEventListener('click', () => {
      this.els.resetConfirmModal.classList.remove('hidden');
    });
    this.els.btnCancelReset.addEventListener('click', () => {
      this.els.resetConfirmModal.classList.add('hidden');
    });
    this.els.btnResetCurrent.addEventListener('click', () => {
      this.els.resetConfirmModal.classList.add('hidden');
      this.showModal('settings', false);
      this.handlers.onResetPlayer?.();
    });
    this.els.btnResetAll.addEventListener('click', () => {
      this.els.resetConfirmModal.classList.add('hidden');
      this.showModal('settings', false);
      this.handlers.onResetAll?.();
    });

    // Pause & Result
    this.els.btnPause.addEventListener('click', () => this.handlers.onPause?.());
    this.els.btnResume.addEventListener('click', () => this.handlers.onResume?.());
    this.els.btnRestartPause.addEventListener('click', () => this.handlers.onReplay?.());
    this.els.btnHomePause.addEventListener('click', () => this.handlers.onHome?.());
    this.els.btnReplay.addEventListener('click', () => this.handlers.onReplay?.());
    this.els.btnHomeResult.addEventListener('click', () => this.handlers.onHome?.());
  }

  showScreen(screenName) {
    this.els.startScreen.classList.toggle('hidden', screenName !== 'start');
    this.els.gameHud.classList.toggle('hidden', screenName !== 'game');
    this.els.resultScreen.classList.toggle('hidden', screenName !== 'result');

    // แสดงแถบชื่อผู้เล่นและเหรียญด้านบนทุกหน้าจอ (ในหน้าเล่นเกมซ่อน bar กลางเพื่อไม่ให้ชน Score HUD และแสดงใน HUD แทน)
    this.els.globalPlayerBar.classList.toggle('hidden', screenName === 'game');

    if (screenName !== 'game') {
      this.showPauseModal(false);
      this.showFaceLostBanner(false);
    }
  }

  showModal(key, visible) {
    this.handlers.onUiClick?.();
    const map = {
      shop: this.els.shopModal,
      profile: this.els.profileModal,
      leaderboard: this.els.leaderboardModal,
      howto: this.els.howtoModal,
      settings: this.els.settingsModal,
    };
    if (map[key]) {
      map[key].classList.toggle('hidden', !visible);
      if (key === 'shop' && !visible) {
        this.els.shopBannerMsg.classList.add('hidden');
      }
    }
  }

  showPlayerModal(visible, options = {}) {
    const { allowCancel = false, currentName = '', savedPlayers = [] } = options;
    this.els.playerModal.classList.toggle('hidden', !visible);
    if (!visible) return;

    this.els.playerNameError.classList.add('hidden');
    this.els.playerNameInput.value = currentName || '';
    this.els.btnClosePlayerModal.classList.toggle('hidden', !allowCancel);
    this.els.btnRenameCurrent.classList.toggle('hidden', !allowCancel);
    this.els.playerModalTitle.textContent = allowCancel
      ? '👤 เปลี่ยนชื่อ / สลับนักบิด'
      : '🏍️ ลงทะเบียนนักบิด';

    if (savedPlayers.length > 0) {
      this.els.savedPlayersWrap.classList.remove('hidden');
      this.els.savedPlayersList.innerHTML = '';
      savedPlayers.forEach((p) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'saved-player-chip';
        chip.textContent = `${p.playerName} (🪙 ${p.totalCoins.toLocaleString('en-US')})`;
        chip.addEventListener('click', () => {
          this.handlers.onSelectExistingPlayer?.(p.playerId);
        });
        this.els.savedPlayersList.appendChild(chip);
      });
    } else {
      this.els.savedPlayersWrap.classList.add('hidden');
    }

    setTimeout(() => this.els.playerNameInput.focus(), 50);
  }

  showPlayerNameError(message) {
    if (!message) {
      this.els.playerNameError.classList.add('hidden');
      return;
    }
    this.els.playerNameError.textContent = message;
    this.els.playerNameError.classList.remove('hidden');
  }

  syncPlayerInfo(player) {
    if (!player) {
      this.els.globalPlayerBar.classList.add('hidden');
      return;
    }
    const vehicle = getVehicleById(player.selectedVehicle);
    this.els.barPlayerName.textContent = player.playerName;
    this.els.barWalletCoins.textContent = Number(player.totalCoins).toLocaleString('en-US');
    this.els.welcomePlayerName.textContent = player.playerName;
    this.els.startHighScore.textContent = Number(player.highScore).toLocaleString('en-US');
    this.els.startSelectedBike.textContent = vehicle.vehicleName;
    this.els.hudPlayerName.textContent = player.playerName;
    this.els.hudHighScore.textContent = Number(player.highScore).toLocaleString('en-US');
    this.els.hudBikeName.textContent = vehicle.vehicleName;
  }

  renderShop(vehicles, walletCoins, banner = null) {
    if (banner?.text) {
      this.els.shopBannerMsg.textContent = banner.text;
      this.els.shopBannerMsg.className = `shop-banner-msg ${banner.type || 'info'}`;
      this.els.shopBannerMsg.classList.remove('hidden');
    } else {
      this.els.shopBannerMsg.classList.add('hidden');
    }

    this.els.shopGrid.innerHTML = '';
    vehicles.forEach((v) => {
      const card = document.createElement('article');
      card.className = `shop-card ${v.isSelected ? 'is-selected' : ''} ${
        v.isUnlocked ? 'is-unlocked' : ''
      }`;

      const statusText = v.isSelected
        ? 'SELECTED • กำลังใช้งาน'
        : v.isUnlocked
        ? 'ปลดล็อกแล้ว'
        : v.defaultStatus;

      const priceText = v.price === 0 ? 'ฟรี' : `${v.price.toLocaleString('en-US')} เหรียญ`;
      const canAfford = walletCoins >= v.price;

      card.innerHTML = `
        <div class="shop-card-top">
          <span class="shop-status-tag ${v.isSelected ? 'tag-selected' : v.isUnlocked ? 'tag-owned' : 'tag-locked'}">${statusText}</span>
          <span class="shop-price">${v.price === 0 ? 'FREE' : `🪙 ${priceText}`}</span>
        </div>
        <img src="${v.image}" alt="${v.vehicleName}" class="shop-bike-img" />
        <h3 class="shop-bike-name">${v.vehicleName}</h3>
        <p class="shop-bike-desc">${v.description}</p>
        <div class="shop-stats">
          <div class="stat-bar-row">
            <span>ความเร็วสูงสุด</span>
            <b>${v.speed}</b>
          </div>
          <div class="bar-track"><div class="bar-fill speed" style="width:${Math.min(100, (v.speed / 250) * 100)}%"></div></div>
          <div class="stat-bar-row">
            <span>อัตราเร่ง</span>
            <b>${v.acceleration}</b>
          </div>
          <div class="bar-track"><div class="bar-fill accel" style="width:${v.acceleration}%"></div></div>
          <div class="stat-bar-row">
            <span>การควบคุม</span>
            <b>${v.handling}</b>
          </div>
          <div class="bar-track"><div class="bar-fill handle" style="width:${v.handling}%"></div></div>
        </div>
        <div class="shop-card-action"></div>
      `;

      const actionWrap = card.querySelector('.shop-card-action');
      const btn = document.createElement('button');
      btn.type = 'button';

      if (v.isSelected) {
        btn.className = 'btn btn-selected-badge';
        btn.textContent = '✓ SELECTED';
        btn.disabled = true;
      } else if (v.isUnlocked) {
        btn.className = 'btn btn-secondary';
        btn.textContent = 'SELECT';
        btn.addEventListener('click', () => this.handlers.onSelectVehicle?.(v.vehicleId));
      } else {
        btn.className = `btn ${canAfford ? 'btn-yellow' : 'btn-locked-buy'}`;
        btn.textContent = `BUY • ${v.price.toLocaleString('en-US')} 🪙`;
        btn.addEventListener('click', () => this.handlers.onRequestPurchase?.(v));
      }

      actionWrap.appendChild(btn);
      this.els.shopGrid.appendChild(card);
    });
  }

  openBuyConfirmation(vehicle) {
    this.pendingBuyVehicleId = vehicle.vehicleId;
    this.els.buyConfirmImg.src = vehicle.image;
    this.els.buyConfirmText.innerHTML = `ต้องการซื้อ <strong>${vehicle.vehicleName}</strong> ในราคา <strong>${vehicle.price.toLocaleString('en-US')} เหรียญ</strong> ใช่หรือไม่?`;
    this.els.buyConfirmModal.classList.remove('hidden');
  }

  renderProfile(stats) {
    if (!stats) return;
    const lastPlayedStr = stats.lastPlayed ? this._formatDateTime(stats.lastPlayed) : 'ยังไม่เคยเล่น';

    const items = [
      ['ชื่อผู้เล่น', stats.playerName],
      ['จำนวนครั้งที่เล่นทั้งหมด', `${stats.totalGames.toLocaleString('en-US')} ครั้ง`],
      ['คะแนนสูงสุด (High Score)', stats.highScore.toLocaleString('en-US')],
      ['คะแนนเฉลี่ยต่อเกม', stats.averageScore.toLocaleString('en-US')],
      ['เหรียญที่สะสมทั้งหมด', `🪙 ${stats.totalCoinsEarned.toLocaleString('en-US')}`],
      ['เหรียญคงเหลือ', `🪙 ${stats.totalCoins.toLocaleString('en-US')}`],
      ['จำนวนรถที่ปลดล็อก', `${stats.unlockedCount} / ${stats.totalVehicles} คัน`],
      ['รถที่กำลังใช้งาน', stats.selectedVehicleName],
      ['ไอเทมพิเศษที่เก็บได้', `${stats.totalItemsCollected.toLocaleString('en-US')} ชิ้น`],
      ['ภารกิจที่สำเร็จทั้งหมด', `${stats.totalMissionsCompleted.toLocaleString('en-US')} ครั้ง`],
      ['สถิติ Combo สูงสุด', `x${stats.maxCombo}`],
      ['เวลาที่เล่นทั้งหมด', this._formatTime(stats.totalPlayTime)],
      ['วันที่เล่นล่าสุด', lastPlayedStr],
    ];

    this.els.profileStatsGrid.innerHTML = items
      .map(
        ([label, val]) => `
        <div class="profile-stat-item">
          <span class="p-stat-label">${label}</span>
          <strong class="p-stat-val">${this._escapeHtml(val)}</strong>
        </div>`
      )
      .join('');

    this.els.dailyChallengesGrid.innerHTML = (stats.dailyChallenges || [])
      .map((ch) => {
        const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
        return `
          <div class="daily-card ${ch.completed ? 'is-done' : ''}">
            <div class="daily-head">
              <span class="daily-title">${this._escapeHtml(ch.title)}</span>
              <span class="daily-reward">${ch.completed ? '✅ รับแล้ว' : `+${ch.rewardCoins} 🪙`}</span>
            </div>
            <div class="bar-track"><div class="bar-fill ${ch.completed ? 'handle' : 'speed'}" style="width:${pct}%"></div></div>
            <span class="daily-prog">${ch.progress.toLocaleString('en-US')} / ${ch.target.toLocaleString('en-US')}</span>
          </div>
        `;
      })
      .join('');

    const recent20 = stats.gameHistory.slice(0, 20);
    if (recent20.length === 0) {
      this.els.profileHistoryBody.innerHTML = `
        <tr><td colspan="6" class="empty-cell">ยังไม่มีประวัติการเล่น ลองกด PLAY เพื่อเริ่มรอบแรกเลย!</td></tr>
      `;
      return;
    }

    this.els.profileHistoryBody.innerHTML = recent20
      .map((item, idx) => {
        const bikeName = getVehicleById(item.vehicleUsed).vehicleName;
        return `
          <tr>
            <td>${idx + 1}</td>
            <td>${this._formatDateTime(item.date)}</td>
            <td><strong>${item.score.toLocaleString('en-US')}</strong></td>
            <td>🪙 ${item.coinsEarned.toLocaleString('en-US')}</td>
            <td>${this._escapeHtml(bikeName)}</td>
            <td>${this._formatTime(item.duration)}</td>
          </tr>
        `;
      })
      .join('');
  }

  renderLeaderboard(entries, activePlayerId) {
    if (!entries || entries.length === 0) {
      this.els.leaderboardBody.innerHTML = `
        <tr><td colspan="4" class="empty-cell">ยังไม่มีข้อมูลอันดับผู้เล่น</td></tr>
      `;
      return;
    }

    this.els.leaderboardBody.innerHTML = entries
      .map((entry, idx) => {
        const rank = idx + 1;
        const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
        const isMe = entry.playerId === activePlayerId;
        return `
          <tr class="${isMe ? 'is-me-row' : ''}">
            <td><strong>${medal}</strong></td>
            <td>${this._escapeHtml(entry.playerName)} ${isMe ? '<span class="me-tag">คุณ</span>' : ''}</td>
            <td><strong>${entry.highScore.toLocaleString('en-US')}</strong></td>
            <td>🪙 ${entry.totalCoinsEarned.toLocaleString('en-US')}</td>
          </tr>
        `;
      })
      .join('');
  }

  showPauseModal(visible) {
    this.els.pauseModal.classList.toggle('hidden', !visible);
  }

  showFaceLostBanner(visible) {
    this.els.faceLostBanner.classList.toggle('hidden', !visible);
  }

  showCameraError(message) {
    if (!message) {
      this.els.cameraErrorBox.classList.add('hidden');
      return;
    }
    this.els.cameraErrorMsg.textContent = message;
    this.els.cameraErrorBox.classList.remove('hidden');
  }

  updateStartReadiness({ cameraReady, aiReady, faceDetected, hasPlayer, statusText }) {
    const canPlay = Boolean(cameraReady && aiReady && faceDetected && hasPlayer);
    this.els.btnPlay.disabled = !canPlay;
    this.els.btnPlay.classList.toggle('ready', canPlay);

    if (statusText) {
      this.els.statusPill.textContent = statusText;
    } else if (!hasPlayer) {
      this.els.statusPill.textContent = '👤 กรุณากรอกชื่อผู้เล่นก่อนเริ่มซิ่ง';
    } else if (!cameraReady) {
      this.els.statusPill.textContent = '📷 กำลังรอการอนุญาตเปิดกล้องหน้า...';
    } else if (!aiReady) {
      this.els.statusPill.textContent = '🤖 กำลังโหลดโมเดลตรวจจับใบหน้า AI...';
    } else if (!faceDetected) {
      this.els.statusPill.textContent = '👤 กรุณามองกล้องและจัดใบหน้าให้อยู่ในกรอบ';
    } else {
      this.els.statusPill.textContent = '✅ ตรวจพบใบหน้าแล้ว! กด PLAY เพื่อซิ่งได้เลย';
    }

    this.els.statusPill.classList.toggle('is-ready', canPlay);
  }

  updateSoundState(muted) {
    const icon = muted ? '🔇' : '🔊';
    const label = muted ? 'เสียง: ปิด' : 'เสียง: เปิด';
    this.els.btnSoundSettings.textContent = `${icon} ${label}`;
    this.els.btnSoundHud.textContent = icon;
    this.els.btnSoundSettings.setAttribute('aria-pressed', String(!muted));
    this.els.btnSoundHud.setAttribute('aria-pressed', String(!muted));
  }

  updateGestureState(enabled) {
    this.els.btnGestureSettings.textContent = enabled ? '😊 Gesture: เปิด' : '🚫 Gesture: ปิด';
    this.els.btnGestureSettings.setAttribute('aria-pressed', String(enabled));
  }

  setActiveSensitivity(level) {
    this.els.sensitivityButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-sensitivity') === level);
    });
  }

  updateHud({
    score,
    coins,
    lives,
    speedKmh,
    highScore,
    elapsedTime,
    vehicleName,
    level,
    envName,
    comboMultiplier,
    nitroGauge,
    nitroActive,
    shieldActive,
    magnetTimer,
    doubleCoinTimer,
    mission,
    activeEvent,
    bannerOverlay,
  }) {
    this.els.hudScore.textContent = Number(score).toLocaleString('en-US');
    this.els.hudCoins.textContent = Number(coins).toLocaleString('en-US');
    this.els.hudSpeed.textContent = `${speedKmh} KM/H`;
    this.els.hudHighScore.textContent = Number(highScore).toLocaleString('en-US');
    this.els.hudLevel.textContent = level === 5 ? 'LV.5 HARD' : `LV.${level}`;
    this.els.hudTime.textContent = this._formatTime(elapsedTime);
    if (vehicleName) this.els.hudBikeName.textContent = vehicleName;
    if (envName) this.els.hudEnvBadge.textContent = envName;

    const heartSpans = this.els.hudHearts.querySelectorAll('.heart');
    heartSpans.forEach((el, idx) => {
      el.classList.toggle('lost', idx >= lives);
    });

    // Mission widget
    if (mission) {
      this.els.hudMissionCount.textContent = `${mission.current}/${mission.target}`;
      this.els.hudMissionLabel.textContent = mission.label;
      this.els.hudMissionBar.style.width = `${mission.pct}%`;
    }

    // Nitro gauge & active power-ups
    this.els.hudNitroPct.textContent = nitroActive ? 'BOOST!' : `${nitroGauge}%`;
    this.els.hudNitroBar.style.width = `${nitroGauge}%`;
    this.els.btnNitroHud.classList.toggle('hidden', nitroGauge < 50 || nitroActive);

    const showCombo = comboMultiplier > 1;
    this.els.hudComboBadge.classList.toggle('hidden', !showCombo);
    this.els.hudComboMult.textContent = `x${comboMultiplier}`;

    this.els.hudShieldBadge.classList.toggle('hidden', !shieldActive);

    this.els.hudMagnetBadge.classList.toggle('hidden', !(magnetTimer > 0));
    if (magnetTimer > 0) this.els.hudMagnetSec.textContent = `${Math.ceil(magnetTimer)}s`;

    this.els.hudDoubleBadge.classList.toggle('hidden', !(doubleCoinTimer > 0));
    if (doubleCoinTimer > 0) this.els.hudDoubleSec.textContent = `${Math.ceil(doubleCoinTimer)}s`;

    if (activeEvent) {
      this.els.hudEventBanner.textContent = `${activeEvent.label} (${activeEvent.remaining}s)`;
      this.els.hudEventBanner.classList.remove('hidden');
    } else {
      this.els.hudEventBanner.classList.add('hidden');
    }

    if (bannerOverlay) {
      this.els.hudAnnounceBanner.textContent = bannerOverlay.text;
      this.els.hudAnnounceBanner.style.borderColor = bannerOverlay.color || '#ffd000';
      this.els.hudAnnounceBanner.classList.remove('hidden');
    } else {
      this.els.hudAnnounceBanner.classList.add('hidden');
    }
  }

  updateDirectionBadge(direction) {
    let text = '⬆ ตรง';
    let cls = 'straight';
    if (direction === 'LEFT') {
      text = '⬅ เลี้ยวซ้าย';
      cls = 'left';
    } else if (direction === 'RIGHT') {
      text = 'เลี้ยวขวา ➡';
      cls = 'right';
    } else if (direction === 'NONE') {
      text = '⚠ ไม่พบใบหน้า';
      cls = 'none';
    }
    this.els.hudDirection.textContent = text;
    this.els.hudDirection.className = `hud-chip direction-chip ${cls}`;
  }

  showResult({
    playerName,
    vehicleName,
    finalScore,
    coinsCollected,
    timeBonusCoins,
    scoreBonusCoins,
    missionBonusCoins = 0,
    dailyRewardCoins = 0,
    newlyCompletedDaily = [],
    totalCoinsGained,
    elapsedTime,
    itemsCollected = 0,
    missionsCompleted = 0,
    maxCombo = 1,
    highScore,
    isNewRecord,
    isWin,
  }) {
    this.els.resultNewRecord.classList.toggle('hidden', !isNewRecord);
    this.els.resultTitle.textContent = isWin ? 'YOU WIN!' : 'GAME OVER';
    this.els.resultTitle.classList.toggle('is-win', isWin);
    this.els.resultPlayerName.textContent = playerName || '-';
    this.els.resultBikeName.textContent = vehicleName || 'STARTER BIKE';

    this.els.resultScore.textContent = Number(finalScore).toLocaleString('en-US');
    this.els.resultCoins.textContent = `+${Number(totalCoinsGained).toLocaleString('en-US')}`;
    this.els.resultTime.textContent = this._formatTime(elapsedTime);
    this.els.resultHighScore.textContent = Number(highScore).toLocaleString('en-US');
    this.els.resultItemsMissions.textContent = `${itemsCollected} / ${missionsCompleted}`;
    this.els.resultMaxCombo.textContent = `x${maxCombo}`;
    this.els.resultCoinBreakdown.textContent = `เก็บในสนาม ${coinsCollected} + โบนัสเวลา ${timeBonusCoins} + โบนัสคะแนน ${scoreBonusCoins} + ภารกิจรายวัน ${dailyRewardCoins} เหรียญ`;

    if (newlyCompletedDaily && newlyCompletedDaily.length > 0) {
      this.els.resultDailyBonus.textContent = `📅 ภารกิจรายวันสำเร็จ: ${newlyCompletedDaily
        .map((c) => c.title)
        .join(', ')} (+${dailyRewardCoins} 🪙)`;
      this.els.resultDailyBonus.classList.remove('hidden');
    } else {
      this.els.resultDailyBonus.classList.add('hidden');
    }

    this.showScreen('result');
  }

  showToast(message, durationMs = 2600) {
    if (!this.els.toast) return;
    this.els.toast.textContent = message;
    this.els.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toast.classList.add('hidden');
    }, durationMs);
  }

  _formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const mins = String(Math.floor(total / 60)).padStart(2, '0');
    const secs = String(total % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  _formatDateTime(isoString) {
    try {
      const d = new Date(isoString);
      return d.toLocaleString('th-TH', {
        year: '2-digit',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '-';
    }
  }

  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
