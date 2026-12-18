import { CameraManager } from './camera.js';
import { FaceTracker } from './faceTracking.js';
import { GameEngine, SoundManager } from './game.js';
import { StorageManager } from './storage.js';
import { UIManager } from './ui.js';

/**
 * script.js
 * จุดเชื่อมต่อหลักของเกม มาแว้นกัน (MAVAN KAN)
 * ประสานงาน StorageManager, CameraManager, FaceTracker, GameEngine และ UIManager
 */

const videoEl = document.getElementById('camera-video');
const faceCanvasEl = document.getElementById('face-overlay-canvas');
const webglCanvasEl = document.getElementById('game-webgl-canvas');
const effectsCanvasEl = document.getElementById('ar-effects-canvas');

const storage = new StorageManager();
const soundManager = new SoundManager();
const cameraManager = new CameraManager(videoEl);
const faceTracker = new FaceTracker(faceCanvasEl);

let currentScreen = 'start'; // 'start' | 'game' | 'result'
let cameraReady = false;
let aiReady = false;
let faceLostAccum = 0;
let lastFrameTime = performance.now();

function syncActivePlayerToApp() {
  const player = storage.getActivePlayer();
  ui.syncPlayerInfo(player);
  if (player) {
    gameEngine.setHighScore(player.highScore);
    gameEngine.setActiveVehicle(player.selectedVehicle);
  } else {
    gameEngine.setHighScore(0);
    gameEngine.setActiveVehicle('starter');
  }
}

const ui = new UIManager({
  onUiClick: () => soundManager.play('click', 0.45),

  onOpenPlayerModal: (allowCancel) => {
    soundManager.play('click', 0.45);
    const active = storage.getActivePlayer();
    ui.showPlayerModal(true, {
      allowCancel: Boolean(allowCancel && active),
      currentName: active?.playerName || '',
      savedPlayers: storage.listPlayers(),
    });
  },

  onSubmitPlayerName: (rawName) => {
    soundManager.play('click', 0.55);
    try {
      const { player, isNew } = storage.loginOrCreatePlayer(rawName);
      ui.showPlayerModal(false);
      syncActivePlayerToApp();
      ui.showToast(
        isNew
          ? `ยินดีต้อนรับนักบิดใหม่ ${player.playerName}!`
          : `โหลดข้อมูลนักบิด ${player.playerName} เรียบร้อย`
      );
    } catch (err) {
      ui.showPlayerNameError(err.message);
    }
  },

  onRenameCurrentPlayer: (rawName) => {
    soundManager.play('click', 0.55);
    try {
      const updated = storage.renameActivePlayer(rawName);
      ui.showPlayerModal(false);
      syncActivePlayerToApp();
      ui.showToast(`เปลี่ยนชื่อนักบิดเป็น ${updated.playerName} แล้ว`);
    } catch (err) {
      ui.showPlayerNameError(err.message);
    }
  },

  onSelectExistingPlayer: (playerId) => {
    soundManager.play('click', 0.5);
    try {
      const player = storage.switchPlayer(playerId);
      ui.showPlayerModal(false);
      syncActivePlayerToApp();
      ui.showToast(`สลับเป็นนักบิด ${player.playerName}`);
    } catch (err) {
      ui.showPlayerNameError(err.message);
    }
  },

  onPlay: () => {
    const player = storage.getActivePlayer();
    if (!player) {
      ui.showPlayerModal(true, { allowCancel: false, savedPlayers: storage.listPlayers() });
      return;
    }
    if (!cameraReady || !aiReady || !faceTracker.state.detected) {
      ui.showToast('กรุณาเปิดกล้องและให้ระบบตรวจพบใบหน้าก่อนเริ่มเกม');
      return;
    }
    soundManager.play('click', 0.6);
    currentScreen = 'game';
    faceLostAccum = 0;
    ui.showScreen('game');
    gameEngine.setHighScore(player.highScore);
    gameEngine.startNewGame(player.selectedVehicle);
  },

  onOpenShop: () => {
    const player = storage.getActivePlayer();
    if (!player) {
      ui.showPlayerModal(true, { allowCancel: false, savedPlayers: storage.listPlayers() });
      return;
    }
    ui.renderShop(storage.getVehiclesForActivePlayer(), player.totalCoins);
    ui.showModal('shop', true);
  },

  onRequestPurchase: (vehicle) => {
    soundManager.play('click', 0.5);
    const player = storage.getActivePlayer();
    if (!player) return;

    if (player.totalCoins < vehicle.price) {
      const msg = 'เหรียญของคุณไม่เพียงพอ กรุณาเล่นเกมเพื่อสะสมเหรียญ';
      ui.renderShop(storage.getVehiclesForActivePlayer(), player.totalCoins, {
        text: msg,
        type: 'error',
      });
      ui.showToast(msg);
      return;
    }

    ui.openBuyConfirmation(vehicle);
  },

  onConfirmPurchase: (vehicleId) => {
    const res = storage.purchaseVehicle(vehicleId);
    const player = storage.getActivePlayer();

    if (!res.ok) {
      ui.renderShop(storage.getVehiclesForActivePlayer(), player?.totalCoins || 0, {
        text: res.message,
        type: 'error',
      });
      ui.showToast(res.message);
      return;
    }

    soundManager.play('coin', 0.75);
    syncActivePlayerToApp();
    ui.renderShop(storage.getVehiclesForActivePlayer(), player.totalCoins, {
      text: `BUY SUCCESSFUL! ปลดล็อก ${res.vehicle.vehicleName} แล้ว กด SELECT เพื่อใช้งานได้เลย`,
      type: 'success',
    });
    ui.showToast('BUY SUCCESSFUL');
  },

  onSelectVehicle: (vehicleId) => {
    soundManager.play('click', 0.55);
    try {
      const selected = storage.selectVehicle(vehicleId);
      syncActivePlayerToApp();
      const player = storage.getActivePlayer();
      ui.renderShop(storage.getVehiclesForActivePlayer(), player.totalCoins, {
        text: `เลือกรถ ${selected.vehicleName} สำหรับการแข่งขันแล้ว!`,
        type: 'success',
      });
      ui.showToast(`กำลังใช้งาน ${selected.vehicleName}`);
    } catch (err) {
      ui.showToast(err.message);
    }
  },

  onOpenProfile: () => {
    const stats = storage.getPlayerStats();
    if (!stats) {
      ui.showPlayerModal(true, { allowCancel: false, savedPlayers: storage.listPlayers() });
      return;
    }
    ui.renderProfile(stats);
    ui.showModal('profile', true);
  },

  onOpenLeaderboard: () => {
    const active = storage.getActivePlayer();
    ui.renderLeaderboard(storage.getLeaderboard(), active?.playerId);
    ui.showModal('leaderboard', true);
  },

  onToggleSound: () => {
    const nextMuted = !soundManager.isMuted();
    soundManager.setMuted(nextMuted);
    ui.updateSoundState(nextMuted);
    if (!nextMuted) soundManager.play('click', 0.5);
  },

  onToggleGesture: () => {
    const nextEnabled = !storage.isGestureEnabled();
    storage.setGestureEnabled(nextEnabled);
    faceTracker.setGestureEnabled(nextEnabled);
    ui.updateGestureState(nextEnabled);
    soundManager.play('click', 0.45);
    ui.showToast(nextEnabled ? 'เปิดใช้งานท่าทางใบหน้าพิเศษแล้ว' : 'ปิดท่าทางใบหน้าพิเศษแล้ว');
  },

  onTriggerNitro: () => {
    gameEngine.activateNitroFromGauge();
  },

  onSwitchCamera: async () => {
    soundManager.play('click', 0.5);
    try {
      await cameraManager.switchCamera();
      ui.showToast(
        cameraManager.isMirrored() ? 'สลับเป็นกล้องหน้าแล้ว' : 'สลับเป็นกล้องหลังแล้ว'
      );
    } catch (err) {
      ui.showToast(err.message || 'ไม่สามารถสลับกล้องได้');
    }
  },

  onRetryCamera: () => {
    soundManager.play('click', 0.5);
    initCameraAndAI();
  },

  onPause: () => {
    soundManager.play('click', 0.5);
    gameEngine.pauseGame();
    ui.showPauseModal(true);
  },

  onResume: () => {
    soundManager.play('click', 0.5);
    ui.showPauseModal(false);
    gameEngine.resumeGame();
  },

  onSensitivityChange: (level) => {
    soundManager.play('click', 0.45);
    faceTracker.setSensitivity(level);
  },

  onReplay: () => {
    const player = storage.getActivePlayer();
    if (!player) return;
    soundManager.play('click', 0.6);
    currentScreen = 'game';
    faceLostAccum = 0;
    ui.showPauseModal(false);
    ui.showScreen('game');
    gameEngine.setHighScore(player.highScore);
    gameEngine.startNewGame(player.selectedVehicle);
  },

  onHome: () => {
    soundManager.play('click', 0.5);
    currentScreen = 'start';
    faceLostAccum = 0;
    gameEngine.stopToHome();
    ui.showScreen('start');
    syncActivePlayerToApp();
  },

  onResetPlayer: () => {
    soundManager.play('click', 0.5);
    storage.resetActivePlayerData();
    syncActivePlayerToApp();
    ui.showToast('รีเซ็ตข้อมูลโปรไฟล์ปัจจุบันเรียบร้อย');
  },

  onResetAll: () => {
    soundManager.play('click', 0.5);
    storage.resetAllData();
    syncActivePlayerToApp();
    ui.showToast('ล้างข้อมูลทั้งหมดเรียบร้อย');
    ui.showPlayerModal(true, { allowCancel: false, savedPlayers: [] });
  },
});

const gameEngine = new GameEngine({
  webglCanvas: webglCanvasEl,
  effectsCanvas: effectsCanvasEl,
  soundManager,
  onHudUpdate: (hudData) => {
    ui.updateHud(hudData);
  },
  onGameOver: (result) => {
    currentScreen = 'result';
    ui.showFaceLostBanner(false);

    const saved = storage.recordGameResult({
      score: result.finalScore,
      coinsCollected: result.coinsCollected,
      timeBonusCoins: result.timeBonusCoins,
      scoreBonusCoins: result.scoreBonusCoins,
      missionBonusCoins: result.missionBonusCoins,
      duration: result.elapsedTime,
      vehicleId: result.vehicleId,
      itemsCollected: result.itemsCollected,
      missionsCompleted: result.missionsCompleted,
      maxCombo: result.maxCombo,
    });

    const activePlayer = saved?.player || storage.getActivePlayer();
    syncActivePlayerToApp();

    ui.showResult({
      ...result,
      playerName: activePlayer?.playerName || '-',
      highScore: activePlayer?.highScore ?? result.finalScore,
      isNewRecord: Boolean(saved?.isNewRecord),
      dailyRewardCoins: saved?.dailyRewardCoins || 0,
      newlyCompletedDaily: saved?.newlyCompletedDaily || [],
      totalCoinsGained: saved?.totalCoinsGained ?? result.totalCoinsGained,
    });
  },
});

async function initCameraAndAI() {
  cameraReady = false;
  ui.showCameraError(null);
  ui.updateStartReadiness({
    cameraReady: false,
    aiReady,
    faceDetected: false,
    hasPlayer: Boolean(storage.getActivePlayer()),
    statusText: '📷 กำลังขออนุญาตเปิดกล้องหน้า...',
  });

  try {
    await cameraManager.startCamera('user');
    cameraReady = true;
    ui.showCameraError(null);
  } catch (err) {
    cameraReady = false;
    ui.showCameraError(err.message);
    ui.updateStartReadiness({
      cameraReady: false,
      aiReady,
      faceDetected: false,
      hasPlayer: Boolean(storage.getActivePlayer()),
      statusText: '⚠️ ไม่สามารถเปิดกล้องได้',
    });
    return;
  }

  if (!aiReady) {
    ui.updateStartReadiness({
      cameraReady,
      aiReady: false,
      faceDetected: false,
      hasPlayer: Boolean(storage.getActivePlayer()),
      statusText: '🤖 กำลังโหลดระบบ AI ตรวจจับใบหน้า...',
    });
    try {
      await faceTracker.init((statusText) => {
        ui.updateStartReadiness({
          cameraReady,
          aiReady,
          faceDetected: false,
          hasPlayer: Boolean(storage.getActivePlayer()),
          statusText,
        });
      });
      aiReady = true;
    } catch (err) {
      console.error('FaceTracker init error:', err);
      ui.showCameraError(
        'ไม่สามารถโหลดโมเดลตรวจจับใบหน้า AI ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่'
      );
      return;
    }
  }

  ui.updateStartReadiness({
    cameraReady,
    aiReady,
    faceDetected: faceTracker.state.detected,
    hasPlayer: Boolean(storage.getActivePlayer()),
  });
}

function mainLoop(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  const showFaceFrame = currentScreen === 'start' || currentScreen === 'game';
  const tracking = faceTracker.update(videoEl, dt, {
    mirrored: cameraManager.isMirrored(),
    showFrame: showFaceFrame,
    mode: currentScreen === 'game' ? 'game' : 'start',
  });

  if (currentScreen === 'start') {
    ui.updateStartReadiness({
      cameraReady,
      aiReady,
      faceDetected: tracking.detected,
      hasPlayer: Boolean(storage.getActivePlayer()),
    });
  } else if (currentScreen === 'game') {
    ui.updateDirectionBadge(tracking.direction);

    if (gameEngine.state === 'PLAYING' && tracking.triggeredGestures?.length) {
      gameEngine.handleFaceGestures(tracking.triggeredGestures);
    }

    if (gameEngine.state === 'PLAYING' || gameEngine.state === 'FACE_LOST') {
      if (!tracking.detected) {
        faceLostAccum += dt;
        if (faceLostAccum > 0.35) {
          gameEngine.setFaceLost(true);
          ui.showFaceLostBanner(true);
        }
      } else {
        faceLostAccum = 0;
        gameEngine.setFaceLost(false);
        ui.showFaceLostBanner(false);
      }
    }
  }

  gameEngine.update(dt, tracking.steer);
  requestAnimationFrame(mainLoop);
}

window.addEventListener('resize', () => {
  faceTracker.resize();
  gameEngine.resize();
});

window.addEventListener('pagehide', () => {
  cameraManager.stopCamera();
});

// เริ่มต้นระบบทั้งหมด
const initialGestureEnabled = storage.isGestureEnabled();
faceTracker.setGestureEnabled(initialGestureEnabled);
ui.updateSoundState(soundManager.isMuted());
ui.updateGestureState(initialGestureEnabled);
ui.setActiveSensitivity('medium');
ui.showScreen('start');
syncActivePlayerToApp();

if (!storage.getActivePlayer()) {
  ui.showPlayerModal(true, {
    allowCancel: false,
    savedPlayers: storage.listPlayers(),
  });
}

initCameraAndAI();
requestAnimationFrame(mainLoop);
