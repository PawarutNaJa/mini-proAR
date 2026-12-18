import * as THREE from 'three';
import { createMotorcycleModel } from './assets/models/motorcycleModel.js';
import { EntityPool } from './assets/models/obstacleModels.js';
import { getVehicleById } from './storage.js';

const ROAD_WIDTH = 7.8;
const ROAD_LENGTH = 90;
const BIKE_Z = 2.4;
const MAX_LIVES = 3;
const MAX_ACTIVE_ENTITIES = 34;
const LANE_POSITIONS = [-2.4, 0, 2.4];

const ENVIRONMENTS = [
  { name: 'ถนนในเมือง', roadColor: 0x0b1222, dashColor: 0xffd000, edgeColor: 0x00b4ff, weather: 'dust' },
  { name: 'ถนนชนบท', roadColor: 0x1c1917, dashColor: 0xfef08a, edgeColor: 0x22c55e, weather: 'dust' },
  { name: 'ถนนกลางคืน', roadColor: 0x050814, dashColor: 0x38bdf8, edgeColor: 0x6366f1, weather: 'rain' },
  { name: 'ถนนนีออน', roadColor: 0x0f0728, dashColor: 0x00f5d4, edgeColor: 0xff1e42, weather: 'spark' },
  { name: 'ถนนช่วงพระอาทิตย์ตก', roadColor: 0x27121b, dashColor: 0xffb703, edgeColor: 0xfb7185, weather: 'dust' },
];

const MISSION_TEMPLATES = [
  { id: 'coins_10', label: 'เก็บเหรียญให้ครบ 10 เหรียญ', metric: 'coins', target: 10 },
  { id: 'dodge_5', label: 'หลบสิ่งกีดขวาง 5 ครั้ง', metric: 'dodges', target: 5 },
  { id: 'survive_60', label: 'เล่นให้อยู่รอด 60 วินาที', metric: 'elapsed', target: 60 },
  { id: 'items_3', label: 'เก็บไอเทมพิเศษ 3 ชิ้น', metric: 'items', target: 3 },
  { id: 'score_2000', label: 'ทำคะแนนให้ได้ 2,000 คะแนน', metric: 'score', target: 2000 },
];

const RANDOM_EVENTS = [
  { id: 'COIN_RAIN', label: '🪙 COIN RAIN! ฝนเหรียญทองตกลงมา', duration: 9 },
  { id: 'SPEED_CHALLENGE', label: '⚡ SPEED CHALLENGE! ซิ่งความเร็วสูง x1.5 คะแนน', duration: 9 },
  { id: 'BONUS_ROUND', label: '🌟 BONUS ROUND! ถนนโล่ง เก็บเหรียญไม่อั้น', duration: 8 },
  { id: 'TRAFFIC_JAM', label: '🚛 TRAFFIC JAM! การจราจรหนาแน่น ระวังตัว!', duration: 9 },
  { id: 'GOLDEN_COIN', label: '💰 GOLDEN COIN! เหรียญทองยักษ์ปรากฏตัว', duration: 8 },
  { id: 'SURPRISE_BOX', label: '🎁 SURPRISE BOX! กล่องปริศนาสุ่มรางวัล', duration: 8 },
];

/**
 * SoundManager: โหลดและเล่นไฟล์เสียง .wav จาก assets/sounds/ พร้อมระบบ Mute
 */
export class SoundManager {
  constructor() {
    this.muted = false;
    this.sounds = {};
    this.files = {
      coin: './assets/sounds/coin.wav',
      crash: './assets/sounds/crash.wav',
      dodge: './assets/sounds/dodge.wav',
      start: './assets/sounds/start.wav',
      gameover: './assets/sounds/gameover.wav',
      click: './assets/sounds/click.wav',
      powerup: './assets/sounds/powerup.wav',
      levelup: './assets/sounds/levelup.wav',
      mission: './assets/sounds/mission.wav',
      nitro: './assets/sounds/nitro.wav',
    };
    this._preload();
  }

  _preload() {
    Object.entries(this.files).forEach(([key, url]) => {
      const audio = new Audio(url);
      audio.preload = 'auto';
      this.sounds[key] = audio;
    });
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  play(name, volume = 0.7) {
    if (this.muted) return;
    const base = this.sounds[name];
    if (!base) return;
    try {
      const instance = base.cloneNode(true);
      instance.volume = volume;
      instance.play().catch(() => {});
    } catch {
      // Ignore autoplay errors prior to user interaction
    }
  }
}

/**
 * GameEngine: ระบบเกม WebAR 3D พร้อม Power-Ups, Random Obstacles, Driving Bonuses,
 * Missions, Random Events, Combo/Level และ Object Pooling
 */
export class GameEngine {
  constructor({ webglCanvas, effectsCanvas, soundManager, onHudUpdate, onGameOver }) {
    this.webglCanvas = webglCanvas;
    this.effectsCanvas = effectsCanvas;
    this.fxCtx = effectsCanvas.getContext('2d');
    this.sound = soundManager;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;

    this.state = 'IDLE'; // 'IDLE' | 'PLAYING' | 'PAUSED' | 'FACE_LOST' | 'GAMEOVER'
    this.score = 0;
    this.coins = 0;
    this.dodged = 0;
    this.lives = MAX_LIVES;
    this.elapsedTime = 0;
    this.highScore = 0;

    // Power-up & Gauge states
    this.nitroTimer = 0;
    this.nitroGauge = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.doubleCoinTimer = 0;
    this.slowdownTimer = 0;
    this.itemsCollected = 0;

    // Combo & Level
    this.comboStreak = 0;
    this.comboMultiplier = 1;
    this.maxCombo = 1;
    this.level = 1;

    // Bonuses & Timers
    this.noDamageTimer = 0;
    this.speedBonusTimer = 0;
    this.coinStreak = 0;
    this.missionsCompleted = 0;
    this.missionBonusCoins = 0;
    this.activeMission = null;
    this.missionStartValues = {};
    this.missionQueue = [];

    // Random Events & Environment
    this.activeEvent = null;
    this.eventTimer = 0;
    this.nextEventCooldown = 14;
    this.envIndex = 0;
    this.bannerOverlay = null; // { text, color, timer }

    this.activeVehicle = getVehicleById('starter');
    this.baseSpeed = 18.2;
    this.maxSpeedBonus = 14;
    this.accelRate = 0.49;
    this.steerAgility = 10.4;
    this.currentSpeed = this.baseSpeed;

    this.bikeX = 0;
    this.bikeTargetX = 0;
    this.invulnerableTimer = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;

    this.spawnTimer = 0;
    this.coinTimer = 0;
    this.powerUpTimer = 6;
    this.entities = [];
    this.particles = [];
    this.floatingTexts = [];
    this.weatherParticles = [];
    this.celebrating = false;
    this.fireworkTimer = 0;

    this._initThree();
    this.pool = new EntityPool(this.scene);
    this.setActiveVehicle('starter');
    this.resize();
  }

  setHighScore(value) {
    this.highScore = Math.max(0, Math.floor(Number(value) || 0));
  }

  getHighScore() {
    return this.highScore;
  }

  setActiveVehicle(vehicleId) {
    const spec = getVehicleById(vehicleId);
    this.activeVehicle = spec;

    this.baseSpeed = 13 + (spec.speed / 100) * 5.2;
    this.maxSpeedBonus = 14 + Math.max(0, spec.speed - 100) * 0.08;
    this.accelRate = 0.28 + (spec.acceleration / 100) * 0.42;
    this.steerAgility = 6.5 + (spec.handling / 100) * 6.5;

    if (this.bike?.group) {
      this.scene.remove(this.bike.group);
    }
    this.bike = createMotorcycleModel(spec.vehicleId);
    this.bike.group.position.set(this.bikeX, 0, BIKE_Z);
    this.bike.group.visible =
      this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'FACE_LOST';
    this.scene.add(this.bike.group);
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.webglCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 140);
    this.baseCamPos = new THREE.Vector3(0, 2.75, 6.4);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(0, 3.85, -14);

    const ambient = new THREE.AmbientLight(0xffffff, 1.05);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(4, 12, 8);
    this.scene.add(dirLight);

    const neonRim = new THREE.PointLight(0x00b4ff, 2.2, 24);
    neonRim.position.set(0, 3, 2);
    this.scene.add(neonRim);

    this._buildRoad();
  }

  _buildRoad() {
    this.roadGroup = new THREE.Group();

    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      transparent: true,
      opacity: 0.78,
      roughness: 0.75,
      metalness: 0.15,
    });
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH), this.roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -ROAD_LENGTH * 0.5 + 10);
    this.roadGroup.add(roadMesh);

    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0x00b4ff });
    [-ROAD_WIDTH * 0.5, ROAD_WIDTH * 0.5].forEach((x) => {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, ROAD_LENGTH), this.edgeMat);
      edge.position.set(x, 0.04, -ROAD_LENGTH * 0.5 + 10);
      this.roadGroup.add(edge);
    });

    this.curbSegments = [];
    const curbRed = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
    const curbWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const segLen = 3;
    const count = Math.ceil(ROAD_LENGTH / segLen);
    for (let i = 0; i < count; i++) {
      const mat = i % 2 === 0 ? curbRed : curbWhite;
      const z = 8 - i * segLen;
      [-ROAD_WIDTH * 0.5 - 0.25, ROAD_WIDTH * 0.5 + 0.25].forEach((x) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, segLen), mat);
        curb.position.set(x, 0.05, z);
        this.roadGroup.add(curb);
        this.curbSegments.push(curb);
      });
    }

    this.laneDashes = [];
    this.dashMat = new THREE.MeshBasicMaterial({ color: 0xffd000 });
    const dashSpacing = 5.5;
    const dashCount = Math.ceil(ROAD_LENGTH / dashSpacing);
    [-1.25, 1.25].forEach((laneDividerX) => {
      for (let i = 0; i < dashCount; i++) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 2.3), this.dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(laneDividerX, 0.02, 8 - i * dashSpacing);
        this.roadGroup.add(dash);
        this.laneDashes.push(dash);
      }
    });

    this.roadGroup.visible = false;
    this.scene.add(this.roadGroup);
  }

  _applyEnvironment(index) {
    const env = ENVIRONMENTS[index % ENVIRONMENTS.length];
    this.envIndex = index % ENVIRONMENTS.length;
    this.roadMat.color.setHex(env.roadColor);
    this.dashMat.color.setHex(env.dashColor);
    this.edgeMat.color.setHex(env.edgeColor);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.effectsCanvas.width = Math.floor(w * dpr);
    this.effectsCanvas.height = Math.floor(h * dpr);
    this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  startNewGame(vehicleId = this.activeVehicle.vehicleId) {
    this._clearEntities();
    this.particles = [];
    this.floatingTexts = [];
    this.weatherParticles = [];
    this.celebrating = false;

    this.setActiveVehicle(vehicleId);
    this._applyEnvironment(Math.floor(Math.random() * ENVIRONMENTS.length));

    this.score = 0;
    this.coins = 0;
    this.dodged = 0;
    this.lives = MAX_LIVES;
    this.elapsedTime = 0;

    this.nitroTimer = 0;
    this.nitroGauge = 25;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.doubleCoinTimer = 0;
    this.slowdownTimer = 0;
    this.itemsCollected = 0;

    this.comboStreak = 0;
    this.comboMultiplier = 1;
    this.maxCombo = 1;
    this.level = 1;

    this.noDamageTimer = 0;
    this.speedBonusTimer = 0;
    this.coinStreak = 0;
    this.missionsCompleted = 0;
    this.missionBonusCoins = 0;
    this._initMissions();

    this.activeEvent = null;
    this.eventTimer = 0;
    this.nextEventCooldown = 14;
    this.bannerOverlay = null;

    this.currentSpeed = this.baseSpeed;
    this.bikeX = 0;
    this.bikeTargetX = 0;
    this.invulnerableTimer = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;
    this.spawnTimer = 0.75;
    this.coinTimer = 0.35;
    this.powerUpTimer = 5.5;

    this.bike.group.visible = true;
    this.bike.group.position.set(0, 0, BIKE_Z);
    this.bike.leanPivot.rotation.set(0, 0, 0);
    this.bike.shieldBubble.visible = false;
    this.bike.magnetRing.visible = false;
    this.roadGroup.visible = true;

    this.state = 'PLAYING';
    this.sound.play('start', 0.65);
    this._emitHud();
  }

  _initMissions() {
    this.missionQueue = [...MISSION_TEMPLATES].sort(() => Math.random() - 0.5);
    this._assignNextMission();
  }

  _assignNextMission() {
    if (this.missionQueue.length === 0) {
      this.missionQueue = [...MISSION_TEMPLATES].sort(() => Math.random() - 0.5);
    }
    const template = this.missionQueue.shift();
    this.activeMission = { ...template };
    this.missionStartValues = {
      coins: this.coins,
      dodges: this.dodged,
      elapsed: this.elapsedTime,
      items: this.itemsCollected,
      score: Math.floor(this.score),
    };
  }

  _getMissionProgress() {
    if (!this.activeMission) return { label: '-', current: 0, target: 1, pct: 0 };
    const m = this.activeMission;
    let totalNow = 0;
    if (m.metric === 'coins') totalNow = this.coins;
    else if (m.metric === 'dodges') totalNow = this.dodged;
    else if (m.metric === 'elapsed') totalNow = this.elapsedTime;
    else if (m.metric === 'items') totalNow = this.itemsCollected;
    else if (m.metric === 'score') totalNow = Math.floor(this.score);

    const delta = Math.max(0, Math.floor(totalNow - (this.missionStartValues[m.metric] || 0)));
    const clamped = Math.min(m.target, delta);
    return {
      label: m.label,
      current: clamped,
      target: m.target,
      pct: Math.min(100, Math.round((clamped / m.target) * 100)),
    };
  }

  stopToHome() {
    this._clearEntities();
    this.particles = [];
    this.floatingTexts = [];
    this.weatherParticles = [];
    this.celebrating = false;
    if (this.bike?.group) this.bike.group.visible = false;
    this.roadGroup.visible = false;
    this.state = 'IDLE';
    this.fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    this.renderer.render(this.scene, this.camera);
  }

  pauseGame() {
    if (this.state === 'PLAYING' || this.state === 'FACE_LOST') {
      this.state = 'PAUSED';
    }
  }

  resumeGame() {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
    }
  }

  setFaceLost(lost) {
    if (this.state === 'PLAYING' && lost) {
      this.state = 'FACE_LOST';
    } else if (this.state === 'FACE_LOST' && !lost) {
      this.state = 'PLAYING';
    }
  }

  /**
   * ประมวลผลท่าทางใบหน้าพิเศษจาก MediaPipe (ยิ้ม / อ้าปาก / กะพริบตาเร็ว)
   */
  handleFaceGestures(gestures) {
    if (this.state !== 'PLAYING' || !gestures || gestures.length === 0) return;

    gestures.forEach((g) => {
      if (g === 'smile') {
        this.score += 150 * this.comboMultiplier;
        this.coins += 5;
        this.nitroGauge = Math.min(100, this.nitroGauge + 18);
        this.sound.play('powerup', 0.55);
        this._addFloatingText('😊 SMILE BONUS! +150', window.innerWidth * 0.5, window.innerHeight * 0.42, '#ffd000');
      } else if (g === 'mouthOpen') {
        this.activateNitroFromGauge();
      } else if (g === 'blink') {
        this.score += 100 * this.comboMultiplier;
        this.coins += 3;
        this.sound.play('dodge', 0.5);
        this._addFloatingText('😉 BLINK BONUS! +100', window.innerWidth * 0.5, window.innerHeight * 0.36, '#00b4ff');
      }
    });
  }

  activateNitroFromGauge() {
    if (this.state !== 'PLAYING') return false;
    if (this.nitroGauge < 50) {
      this._addFloatingText('⚡ เกจ Nitro ยังไม่ถึง 50%', window.innerWidth * 0.5, window.innerHeight * 0.45, '#94a3b8');
      return false;
    }
    this.nitroGauge = Math.max(0, this.nitroGauge - 50);
    this.nitroTimer = Math.max(this.nitroTimer, 4.5);
    this.sound.play('nitro', 0.75);
    this._showBanner('🔥 NITRO SURGE ACTIVATED!', '#00e5ff', 2.0);
    this._spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.78, ['#00e5ff', '#ffd000', '#ffffff'], 22, 260);
    return true;
  }

  update(dt, faceSteer = 0) {
    const safeDt = Math.min(dt, 0.05);

    if (this.state === 'PLAYING') {
      this.elapsedTime += safeDt;
      this._updateLevelAndEnvironment();
      this._updatePowerUpTimers(safeDt);
      this._updateRandomEvents(safeDt);
      this._updateDrivingBonuses(safeDt);

      // คำนวณความเร็วรวม (สมรรถนะรถ + ระดับความยาก + Nitro + ชะลอหลังชน)
      const levelSpeedAdd = (this.level - 1) * 2.2;
      const elapsedBonus = Math.min(this.maxSpeedBonus, this.elapsedTime * this.accelRate * 0.75);
      let targetSpeed = this.baseSpeed + elapsedBonus + levelSpeedAdd;
      if (this.nitroTimer > 0) targetSpeed *= 1.42;
      if (this.activeEvent?.id === 'SPEED_CHALLENGE') targetSpeed *= 1.25;
      if (this.slowdownTimer > 0) targetSpeed *= 0.65;

      this.currentSpeed += (targetSpeed - this.currentSpeed) * Math.min(1, safeDt * 5);

      // คะแนนอยู่รอดต่อเนื่อง (คูณ Combo + Nitro + Speed Challenge)
      const speedFactor = this.activeVehicle.speed / 100;
      const eventMult = this.activeEvent?.id === 'SPEED_CHALLENGE' ? 1.5 : 1;
      const nitroMult = this.nitroTimer > 0 ? 1.4 : 1;
      this.score += safeDt * (12 * speedFactor + elapsedBonus * 0.7) * eventMult * nitroMult;

      // สะสม Nitro Gauge อัตโนมัติ
      this.nitroGauge = Math.min(100, this.nitroGauge + safeDt * 4.5);

      // ควบคุมตำแหน่งรถจักรยานยนต์
      const maxX = ROAD_WIDTH * 0.5 - 0.85;
      this.bikeTargetX = Math.max(-maxX, Math.min(maxX, faceSteer * maxX));
      const prevX = this.bikeX;
      const steerFollow = 1 - Math.exp(-this.steerAgility * safeDt);
      this.bikeX += (this.bikeTargetX - this.bikeX) * steerFollow;

      const lateralVel = (this.bikeX - prevX) / Math.max(safeDt, 0.001);
      const targetLean = Math.max(-0.44, Math.min(0.44, -lateralVel * 0.052));
      this.bike.leanPivot.rotation.z += (targetLean - this.bike.leanPivot.rotation.z) * 0.22;
      this.bike.leanPivot.rotation.y = targetLean * 0.28;
      this.bike.group.position.x = this.bikeX;

      const wheelSpin = this.currentSpeed * safeDt * 1.9;
      this.bike.frontWheel.rotation.x -= wheelSpin;
      this.bike.rearWheel.rotation.x -= wheelSpin;

      const nitroBoostScale = this.nitroTimer > 0 ? 1.85 : 1;
      const flameScale =
        (0.85 + Math.sin(performance.now() * 0.04) * 0.25 + elapsedBonus * 0.015) * nitroBoostScale;
      this.bike.exhaustFlames.forEach((f) => f.scale.set(nitroBoostScale > 1 ? 1.35 : 1, flameScale, 1));

      this.bike.shieldBubble.visible = this.shieldActive;
      if (this.shieldActive) {
        this.bike.shieldBubble.rotation.y += safeDt * 1.8;
      }
      this.bike.magnetRing.visible = this.magnetTimer > 0;
      if (this.magnetTimer > 0) {
        this.bike.magnetRing.rotation.z += safeDt * 4.5;
      }

      if (this.invulnerableTimer > 0) {
        this.invulnerableTimer = Math.max(0, this.invulnerableTimer - safeDt);
        this.bike.group.visible = Math.floor(this.invulnerableTimer * 16) % 2 === 0;
      } else {
        this.bike.group.visible = true;
      }

      this._scrollRoad(safeDt);
      this._handleSpawning(safeDt);
      this._updateEntities(safeDt);
      this._checkMissionCompletion();

      if (this.score > this.highScore) {
        this.highScore = Math.floor(this.score);
      }
      this._emitHud();
    }

    if (this.bannerOverlay) {
      this.bannerOverlay.timer -= safeDt;
      if (this.bannerOverlay.timer <= 0) this.bannerOverlay = null;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      const intensity = this.shakeTimer * 0.45;
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * intensity,
        this.baseCamPos.y + (Math.random() - 0.5) * intensity,
        this.baseCamPos.z
      );
    } else {
      this.camera.position.copy(this.baseCamPos);
    }

    this.renderer.render(this.scene, this.camera);
    this._updateAndDrawEffects(safeDt);
  }

  _updateLevelAndEnvironment() {
    let targetLevel = 1;
    if (this.elapsedTime >= 105) targetLevel = 5;
    else if (this.elapsedTime >= 70) targetLevel = 4;
    else if (this.elapsedTime >= 40) targetLevel = 3;
    else if (this.elapsedTime >= 18) targetLevel = 2;

    if (targetLevel > this.level) {
      this.level = targetLevel;
      this._applyEnvironment(this.envIndex + 1);
      this.sound.play('levelup', 0.75);
      const label =
        this.level === 5 ? '🔥 LEVEL 5: HARD MODE!' : `⬆️ LEVEL UP! LEVEL ${this.level}`;
      this._showBanner(label, '#ffd000', 2.6);
      this._spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, ['#ffd000', '#00b4ff', '#ffffff'], 26, 260);
    }
  }

  _updatePowerUpTimers(dt) {
    this.nitroTimer = Math.max(0, this.nitroTimer - dt);
    this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    this.doubleCoinTimer = Math.max(0, this.doubleCoinTimer - dt);
    this.slowdownTimer = Math.max(0, this.slowdownTimer - dt);
  }

  _updateRandomEvents(dt) {
    if (this.activeEvent) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.activeEvent = null;
        this.nextEventCooldown = Math.max(12, 22 - this.level * 1.5);
      }
      return;
    }

    this.nextEventCooldown -= dt;
    if (this.nextEventCooldown <= 0) {
      const picked = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
      this.activeEvent = picked;
      this.eventTimer = picked.duration;
      this.sound.play('powerup', 0.65);
      this._showBanner(picked.label, '#00e5ff', 2.6);
    }
  }

  _updateDrivingBonuses(dt) {
    this.noDamageTimer += dt;
    if (this.noDamageTimer >= 15) {
      this.noDamageTimer = 0;
      const pts = 120 * this.comboMultiplier;
      this.score += pts;
      this._addFloatingText(`🛡️ NO DAMAGE +${pts}`, window.innerWidth * 0.5, window.innerHeight * 0.52, '#22c55e');
    }

    if (this.currentSpeed >= this.baseSpeed + 5 || this.nitroTimer > 0) {
      this.speedBonusTimer += dt;
      if (this.speedBonusTimer >= 8) {
        this.speedBonusTimer = 0;
        const pts = 80 * this.comboMultiplier;
        this.score += pts;
        this._addFloatingText(`⚡ SPEED BONUS +${pts}`, window.innerWidth * 0.5, window.innerHeight * 0.58, '#00b4ff');
      }
    }
  }

  _checkMissionCompletion() {
    const progress = this._getMissionProgress();
    if (progress.current >= progress.target && this.activeMission) {
      this.missionsCompleted += 1;
      this.missionBonusCoins += 30;
      this.coins += 30;
      this.score += 350;
      this.sound.play('mission', 0.8);
      this._showBanner('🎯 MISSION COMPLETE! +30 🪙 +350 คะแนน', '#22c55e', 2.8);
      this._spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.3, ['#22c55e', '#ffd000', '#ffffff'], 28, 280);
      this._assignNextMission();
    }
  }

  _scrollRoad(dt) {
    const moveZ = this.currentSpeed * dt;
    for (const dash of this.laneDashes) {
      dash.position.z += moveZ;
      if (dash.position.z > 10) dash.position.z -= ROAD_LENGTH;
    }
    for (const curb of this.curbSegments) {
      curb.position.z += moveZ;
      if (curb.position.z > 11) curb.position.z -= ROAD_LENGTH;
    }
  }

  _handleSpawning(dt) {
    if (this.entities.length >= MAX_ACTIVE_ENTITIES) return;

    // Obstacle Spawning (งดสร้างสิ่งกีดขวางใน BONUS ROUND)
    if (this.activeEvent?.id !== 'BONUS_ROUND') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnObstacle();
        const isTraffic = this.activeEvent?.id === 'TRAFFIC_JAM';
        const baseInterval = Math.max(0.46, 1.32 - this.level * 0.14 - this.elapsedTime * 0.004);
        this.spawnTimer = (isTraffic ? baseInterval * 0.68 : baseInterval) + Math.random() * 0.45;
      }
    }

    // Coin & Event Spawning
    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      if (this.activeEvent?.id === 'GOLDEN_COIN' && Math.random() < 0.65) {
        this._spawnSpecialCollectible('golden_coin');
        this.coinTimer = 1.4;
      } else if (this.activeEvent?.id === 'SURPRISE_BOX' && Math.random() < 0.65) {
        this._spawnSpecialCollectible('surprise_box');
        this.coinTimer = 1.5;
      } else {
        this._spawnCoinRow();
        const fastCoins =
          this.activeEvent?.id === 'COIN_RAIN' || this.activeEvent?.id === 'BONUS_ROUND';
        this.coinTimer = fastCoins ? 0.36 + Math.random() * 0.25 : 0.85 + Math.random() * 0.55;
      }
    }

    // Power-Up Spawning
    this.powerUpTimer -= dt;
    if (this.powerUpTimer <= 0) {
      this._spawnRandomPowerUp();
      this.powerUpTimer = 7.5 + Math.random() * 5.5;
    }
  }

  _hasSafeOpenLaneAtZ(zTarget, newLaneX) {
    // ป้องกันสิ่งกีดขวางปิดครบทั้ง 3 เลนในระยะ Z ใกล้เคียงกัน
    const blockedLanes = new Set([newLaneX]);
    for (const e of this.entities) {
      if (e.kind === 'obstacle' && Math.abs(e.mesh.position.z - zTarget) < 5.2) {
        blockedLanes.add(e.laneX);
      }
    }
    return blockedLanes.size < LANE_POSITIONS.length;
  }

  _spawnObstacle() {
    if (this.entities.length >= MAX_ACTIVE_ENTITIES) return;

    let type = 'cone';
    const roll = Math.random();
    if (this.activeEvent?.id === 'TRAFFIC_JAM') {
      type = roll < 0.55 ? 'car' : 'truck';
    } else if (roll < 0.24) {
      type = 'cone';
    } else if (roll < 0.44) {
      type = 'barrier';
    } else if (roll < 0.64) {
      type = 'car';
    } else if (roll < 0.78) {
      type = 'pothole';
    } else if (roll < 0.9) {
      type = 'truck';
    } else {
      type = 'falling';
    }

    const specs = {
      cone: { halfW: 0.38, halfZ: 0.38, speedFactor: 1.0 },
      barrier: { halfW: 0.74, halfZ: 0.32, speedFactor: 1.0 },
      car: { halfW: 0.72, halfZ: 1.24, speedFactor: 0.78 },
      truck: { halfW: 0.84, halfZ: 1.78, speedFactor: 0.7 },
      pothole: { halfW: 0.62, halfZ: 0.62, speedFactor: 1.0 },
      falling: { halfW: 0.45, halfZ: 0.45, speedFactor: 1.05 },
    }[type];

    const laneX = LANE_POSITIONS[Math.floor(Math.random() * LANE_POSITIONS.length)];
    const zSpawn = -68;

    const tooClose = this.entities.some(
      (e) => Math.abs(e.mesh.position.z - zSpawn) < 6.5 && e.laneX === laneX
    );
    if (tooClose || !this._hasSafeOpenLaneAtZ(zSpawn, laneX)) return;

    const mesh = this.pool.acquire(type);
    mesh.position.set(laneX, type === 'falling' ? 6.2 : 0, zSpawn);

    this.entities.push({
      kind: 'obstacle',
      poolKey: type,
      type,
      laneX,
      mesh,
      halfW: specs.halfW,
      halfZ: specs.halfZ,
      passed: false,
      speedFactor: specs.speedFactor,
    });
  }

  _spawnCoinRow() {
    const laneX = LANE_POSITIONS[Math.floor(Math.random() * LANE_POSITIONS.length)];
    const count = this.activeEvent?.id === 'COIN_RAIN' ? 4 : Math.random() < 0.5 ? 3 : 1;

    for (let i = 0; i < count; i++) {
      if (this.entities.length >= MAX_ACTIVE_ENTITIES) break;
      const zPos = -66 - i * 2.7;
      const blocked = this.entities.some(
        (e) => e.kind === 'obstacle' && e.laneX === laneX && Math.abs(e.mesh.position.z - zPos) < 2.8
      );
      if (blocked) continue;

      const mesh = this.pool.acquire('coin');
      mesh.position.set(laneX, 0.65, zPos);
      this.entities.push({
        kind: 'coin',
        poolKey: 'coin',
        laneX,
        mesh,
        halfW: 0.55,
        halfZ: 0.55,
        speedFactor: 1.0,
      });
    }
  }

  _spawnSpecialCollectible(poolKey) {
    if (this.entities.length >= MAX_ACTIVE_ENTITIES) return;
    const laneX = LANE_POSITIONS[Math.floor(Math.random() * LANE_POSITIONS.length)];
    const mesh = this.pool.acquire(poolKey);
    mesh.position.set(laneX, 0.85, -66);
    this.entities.push({
      kind: poolKey,
      poolKey,
      laneX,
      mesh,
      halfW: 0.65,
      halfZ: 0.65,
      speedFactor: 1.0,
    });
  }

  _spawnRandomPowerUp() {
    if (this.entities.length >= MAX_ACTIVE_ENTITIES) return;
    const types = ['nitro', 'shield', 'magnet', 'double_coin'];
    if (this.lives < MAX_LIVES) types.push('heart');

    const type = types[Math.floor(Math.random() * types.length)];
    const laneX = LANE_POSITIONS[Math.floor(Math.random() * LANE_POSITIONS.length)];
    const blocked = this.entities.some(
      (e) => e.kind === 'obstacle' && e.laneX === laneX && e.mesh.position.z < -56
    );
    if (blocked) return;

    const mesh = this.pool.acquire(type);
    mesh.position.set(laneX, 0.85, -66);
    this.entities.push({
      kind: 'powerup',
      poolKey: type,
      powerType: type,
      laneX,
      mesh,
      halfW: 0.62,
      halfZ: 0.62,
      speedFactor: 1.0,
    });
  }

  _updateEntities(dt) {
    const bikeHalfW = 0.36;
    const bikeHalfZ = 0.75;

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const item = this.entities[i];
      item.mesh.position.z += this.currentSpeed * item.speedFactor * dt;

      if (item.type === 'falling' && item.mesh.position.z > -38) {
        item.mesh.position.y = Math.max(0, item.mesh.position.y - dt * 11.5);
      }

      if (item.kind === 'coin' || item.kind === 'golden_coin' || item.kind === 'surprise_box' || item.kind === 'powerup') {
        item.mesh.rotation.y += dt * 4.0;
        const baseY = item.kind === 'coin' ? 0.65 : 0.85;
        item.mesh.position.y = baseY + Math.sin(performance.now() * 0.005 + i) * 0.12;
      }

      // ไอเทม MAGNET ดูดเหรียญเข้าหารถอัตโนมัติ
      if (this.magnetTimer > 0 && (item.kind === 'coin' || item.kind === 'golden_coin')) {
        const dzMag = BIKE_Z - item.mesh.position.z;
        if (dzMag > -1.5 && dzMag < 13) {
          item.mesh.position.x += (this.bikeX - item.mesh.position.x) * Math.min(1, dt * 11);
          item.mesh.position.z += (BIKE_Z - item.mesh.position.z) * Math.min(1, dt * 4.5);
        }
      }

      const dx = Math.abs(item.mesh.position.x - this.bikeX);
      const dz = Math.abs(item.mesh.position.z - BIKE_Z);
      const collided = dx < item.halfW + bikeHalfW && dz < item.halfZ + bikeHalfZ;

      if (collided) {
        if (item.kind === 'coin') {
          this._collectCoin(item);
          this._removeEntityAt(i);
          continue;
        }
        if (item.kind === 'golden_coin') {
          this._collectGoldenCoin(item);
          this._removeEntityAt(i);
          continue;
        }
        if (item.kind === 'surprise_box') {
          this._collectSurpriseBox(item);
          this._removeEntityAt(i);
          continue;
        }
        if (item.kind === 'powerup') {
          if (item.powerType === 'heart' && this.lives >= MAX_LIVES) {
            // ไม่สามารถเก็บ HEART ได้หากพลังชีวิตเต็ม
            continue;
          }
          this._collectPowerUp(item);
          this._removeEntityAt(i);
          continue;
        }
        if (item.kind === 'obstacle' && this.invulnerableTimer <= 0) {
          this._hitObstacle(item);
          this._removeEntityAt(i);
          if (this.lives <= 0) return;
          continue;
        }
      }

      // ตรวจจับการหลบสิ่งกีดขวาง (NEAR MISS vs PERFECT DODGE)
      if (item.kind === 'obstacle' && !item.passed && item.mesh.position.z > BIKE_Z + 1.2) {
        item.passed = true;
        this.dodged += 1;
        this._incrementCombo();
        this.nitroGauge = Math.min(100, this.nitroGauge + 8);
        this.sound.play('dodge', 0.25);

        const screenPos = this._projectToScreen(item.mesh.position.x, 1.1, BIKE_Z);
        if (dx < item.halfW + 1.05) {
          const pts = 100 * this.comboMultiplier;
          this.score += pts;
          this._addFloatingText(`🔥 NEAR MISS +${pts}`, screenPos.x, screenPos.y - 22, '#ffd000');
        } else {
          const pts = 150 * this.comboMultiplier;
          this.score += pts;
          this._addFloatingText(`✨ PERFECT DODGE +${pts}`, screenPos.x, screenPos.y - 22, '#00b4ff');
        }
      }

      if (item.mesh.position.z > 10) {
        this._removeEntityAt(i);
      }
    }
  }

  _incrementCombo() {
    this.comboStreak += 1;
    if (this.comboStreak >= 15) this.comboMultiplier = 5;
    else if (this.comboStreak >= 8) this.comboMultiplier = 3;
    else if (this.comboStreak >= 3) this.comboMultiplier = 2;
    else this.comboMultiplier = 1;
    this.maxCombo = Math.max(this.maxCombo, this.comboMultiplier);
  }

  _collectCoin(item) {
    const mult = this.doubleCoinTimer > 0 ? 2 : 1;
    const coinGain = 1 * mult;
    this.coins += coinGain;
    this.coinStreak += 1;
    this._incrementCombo();
    this.nitroGauge = Math.min(100, this.nitroGauge + 5);

    let pts = 100 * this.comboMultiplier;
    if (this.coinStreak % 5 === 0) {
      pts += 75;
    }
    this.score += pts;
    this.sound.play('coin', 0.65);

    const screenPos = this._projectToScreen(item.mesh.position.x, 0.8, BIKE_Z);
    this._spawnBurst(screenPos.x, screenPos.y, ['#ffd000', '#fff59d', '#ffffff'], 14, 210);
    const label = this.coinStreak % 5 === 0 ? `COIN COMBO +${pts}!` : `+${pts} | +${coinGain}🪙`;
    this._addFloatingText(label, screenPos.x, screenPos.y - 16, '#ffd000');
  }

  _collectGoldenCoin(item) {
    const mult = this.doubleCoinTimer > 0 ? 2 : 1;
    const coinGain = 20 * mult;
    this.coins += coinGain;
    this.itemsCollected += 1;
    this._incrementCombo();
    const pts = 300 * this.comboMultiplier;
    this.score += pts;
    this.sound.play('powerup', 0.75);

    const screenPos = this._projectToScreen(item.mesh.position.x, 0.9, BIKE_Z);
    this._spawnBurst(screenPos.x, screenPos.y, ['#ffd000', '#ffffff', '#ffea00'], 28, 280);
    this._addFloatingText(`💰 GOLDEN +${coinGain}🪙!`, screenPos.x, screenPos.y - 24, '#ffd000');
  }

  _collectSurpriseBox(item) {
    this.itemsCollected += 1;
    this.sound.play('powerup', 0.75);
    const screenPos = this._projectToScreen(item.mesh.position.x, 0.9, BIKE_Z);
    this._spawnBurst(screenPos.x, screenPos.y, ['#c084fc', '#ffd000', '#00e5ff'], 24, 260);

    const roll = Math.random();
    if (roll < 0.38) {
      this.coins += 25;
      this._addFloatingText('🎁 SURPRISE +25 🪙!', screenPos.x, screenPos.y - 22, '#ffd000');
    } else if (roll < 0.7) {
      this.shieldActive = true;
      this._addFloatingText('🎁 SURPRISE SHIELD!', screenPos.x, screenPos.y - 22, '#00e5ff');
    } else {
      this.nitroTimer = 5;
      this.sound.play('nitro', 0.7);
      this._addFloatingText('🎁 SURPRISE NITRO!', screenPos.x, screenPos.y - 22, '#ffea00');
    }
  }

  _collectPowerUp(item) {
    this.itemsCollected += 1;
    const screenPos = this._projectToScreen(item.mesh.position.x, 0.9, BIKE_Z);
    const type = item.powerType;

    if (type === 'nitro') {
      this.nitroTimer = 5;
      this.nitroGauge = 100;
      this.score += 150 * this.comboMultiplier;
      this.sound.play('nitro', 0.75);
      this._spawnBurst(screenPos.x, screenPos.y, ['#00e5ff', '#ffd000', '#ffffff'], 22, 260);
      this._addFloatingText('⚡ NITRO BOOST 5s!', screenPos.x, screenPos.y - 22, '#00e5ff');
    } else if (type === 'shield') {
      this.shieldActive = true;
      this.sound.play('powerup', 0.7);
      this._spawnBurst(screenPos.x, screenPos.y, ['#00e5ff', '#ffffff'], 20, 220);
      this._addFloatingText('🛡️ SHIELD ACTIVE!', screenPos.x, screenPos.y - 22, '#00e5ff');
    } else if (type === 'magnet') {
      this.magnetTimer = 7;
      this.sound.play('powerup', 0.7);
      this._spawnBurst(screenPos.x, screenPos.y, ['#ff1e42', '#3b82f6'], 20, 220);
      this._addFloatingText('🧲 MAGNET 7s!', screenPos.x, screenPos.y - 22, '#60a5fa');
    } else if (type === 'double_coin') {
      this.doubleCoinTimer = 10;
      this.sound.play('powerup', 0.7);
      this._spawnBurst(screenPos.x, screenPos.y, ['#c084fc', '#ffd000'], 20, 220);
      this._addFloatingText('✨ DOUBLE COIN x2 (10s)!', screenPos.x, screenPos.y - 22, '#e879f9');
    } else if (type === 'heart') {
      this.lives = Math.min(MAX_LIVES, this.lives + 1);
      this.sound.play('powerup', 0.7);
      this._spawnBurst(screenPos.x, screenPos.y, ['#ff1e42', '#fecdd3'], 20, 220);
      this._addFloatingText('❤️ +1 HEART!', screenPos.x, screenPos.y - 22, '#ff1e42');
    }
  }

  _hitObstacle() {
    const screenPos = this._projectToScreen(this.bikeX, 0.8, BIKE_Z);

    // ถ้ามี SHIELD ป้องกันความเสียหายได้ 1 ครั้ง
    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnerableTimer = 1.1;
      this.shakeTimer = 0.25;
      this.sound.play('crash', 0.55);
      this._spawnBurst(screenPos.x, screenPos.y, ['#00e5ff', '#ffffff'], 28, 300);
      this._addFloatingText('🛡️ SHIELD BREAK!', screenPos.x, screenPos.y - 28, '#00e5ff');
      this._emitHud();
      return;
    }

    this.lives = Math.max(0, this.lives - 1);
    this.invulnerableTimer = 1.4;
    this.slowdownTimer = 1.4;
    this.shakeTimer = 0.42;
    this.flashAlpha = 0.55;
    this.noDamageTimer = 0;
    this.coinStreak = 0;

    // รีเซ็ต Combo เมื่อชนสิ่งกีดขวาง
    this.comboStreak = 0;
    this.comboMultiplier = 1;

    this.sound.play('crash', 0.82);
    this._spawnBurst(screenPos.x, screenPos.y, ['#ff1e42', '#ffd000', '#ffffff'], 28, 340);
    this._addFloatingText('💥 CRASH! -1 ❤', screenPos.x, screenPos.y - 28, '#ff1e42');

    this._emitHud();

    if (this.lives <= 0) {
      this._triggerGameOver();
    }
  }

  _triggerGameOver() {
    this.state = 'GAMEOVER';
    this.bike.group.visible = true;
    const finalScore = Math.floor(this.score);

    const timeBonusCoins = Math.floor(this.elapsedTime / 20) * 10;
    const scoreBonusCoins =
      finalScore >= 3000 ? 50 : finalScore >= 1500 ? 25 : finalScore >= 500 ? 10 : 0;
    const totalCoinsGained = this.coins + timeBonusCoins + scoreBonusCoins;

    this.sound.play('gameover', 0.7);
    this.celebrating = true;
    this.fireworkTimer = 0;
    this._spawnConfettiWave();

    this.onGameOver?.({
      finalScore,
      coinsCollected: this.coins,
      timeBonusCoins,
      scoreBonusCoins,
      missionBonusCoins: this.missionBonusCoins,
      totalCoinsGained,
      dodged: this.dodged,
      elapsedTime: this.elapsedTime,
      itemsCollected: this.itemsCollected,
      missionsCompleted: this.missionsCompleted,
      maxCombo: this.maxCombo,
      vehicleId: this.activeVehicle.vehicleId,
      vehicleName: this.activeVehicle.vehicleName,
      isWin: finalScore >= 3000,
    });
  }

  _removeEntityAt(index) {
    const item = this.entities[index];
    this.pool.release(item.poolKey, item.mesh);
    this.entities.splice(index, 1);
  }

  _clearEntities() {
    for (const item of this.entities) {
      this.pool.release(item.poolKey, item.mesh);
    }
    this.entities = [];
  }

  _projectToScreen(x, y, z) {
    const vec = new THREE.Vector3(x, y, z);
    vec.project(this.camera);
    return {
      x: (vec.x * 0.5 + 0.5) * window.innerWidth,
      y: (-vec.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  _addFloatingText(text, x, y, color) {
    this.floatingTexts.push({
      text,
      x,
      y,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  _showBanner(text, color, duration = 2.4) {
    this.bannerOverlay = { text, color, timer: duration };
  }

  _spawnBurst(x, y, colors, count, maxVel) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * maxVel;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 3 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        gravity: 420,
        shape: 'circle',
      });
    }
  }

  _spawnConfettiWave() {
    const w = window.innerWidth;
    const colors = ['#ffd000', '#00b4ff', '#ff1e42', '#ffffff', '#22c55e'];
    for (let i = 0; i < 65; i++) {
      this.particles.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 140,
        vy: 120 + Math.random() * 180,
        size: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 3.2 + Math.random() * 1.4,
        maxLife: 4.5,
        gravity: 65,
        shape: 'confetti',
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 8,
      });
    }
  }

  _updateAndDrawEffects(dt) {
    const ctx = this.fxCtx;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    if (this.celebrating) {
      this.fireworkTimer -= dt;
      if (this.fireworkTimer <= 0) {
        this.fireworkTimer = 0.85;
        const fx = w * (0.18 + Math.random() * 0.64);
        const fy = h * (0.18 + Math.random() * 0.32);
        this._spawnBurst(fx, fy, ['#ffd000', '#00b4ff', '#ff1e42', '#ffffff'], 28, 250);
      }
    }

    // เอฟเฟกต์ AR สภาพแวดล้อม (ฝน, ฝุ่น, ประกายไฟ) และเส้นความเร็ว Nitro
    if (this.state === 'PLAYING') {
      const env = ENVIRONMENTS[this.envIndex];
      if (env.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 14; i++) {
          const rx = Math.random() * w;
          const ry = Math.random() * h;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 20);
          ctx.stroke();
        }
        ctx.restore();
      } else if (env.weather === 'spark') {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 245, 212, 0.32)';
        for (let i = 0; i < 8; i++) {
          ctx.beginPath();
          ctx.arc(Math.random() * w, h * 0.4 + Math.random() * (h * 0.55), 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (this.nitroTimer > 0 || this.currentSpeed > 22) {
        const isNitro = this.nitroTimer > 0;
        const lineCount = isNitro ? 14 : 6;
        ctx.save();
        ctx.strokeStyle = isNitro ? 'rgba(255, 208, 0, 0.42)' : 'rgba(0, 180, 255, 0.2)';
        ctx.lineWidth = isNitro ? 2.8 : 2;
        for (let i = 0; i < lineCount; i++) {
          const sideX = i % 2 === 0 ? 10 + Math.random() * 65 : w - 10 - Math.random() * 65;
          const sy = h * 0.35 + Math.random() * (h * 0.6);
          ctx.beginPath();
          ctx.moveTo(sideX, sy);
          ctx.lineTo(sideX, sy + (isNitro ? 65 : 32));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 30, 66, ${this.flashAlpha})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'confetti') {
        p.rot += p.vRot * dt;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 55 * dt;
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 19px "Chakra Petch", "Prompt", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 11, 20, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  _emitHud() {
    const speedRatio = this.currentSpeed / 18.2;
    const kmh = Math.round(speedRatio * (this.activeVehicle.speed * 0.72));
    this.onHudUpdate?.({
      score: Math.floor(this.score),
      coins: this.coins,
      lives: this.lives,
      speedKmh: kmh,
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      elapsedTime: this.elapsedTime,
      vehicleName: this.activeVehicle.vehicleName,
      level: this.level,
      envName: ENVIRONMENTS[this.envIndex].name,
      comboMultiplier: this.comboMultiplier,
      comboStreak: this.comboStreak,
      nitroGauge: Math.round(this.nitroGauge),
      nitroActive: this.nitroTimer > 0,
      shieldActive: this.shieldActive,
      magnetTimer: this.magnetTimer,
      doubleCoinTimer: this.doubleCoinTimer,
      mission: this._getMissionProgress(),
      activeEvent: this.activeEvent
        ? { label: this.activeEvent.label, remaining: Math.ceil(this.eventTimer) }
        : null,
      bannerOverlay: this.bannerOverlay,
    });
  }
}
