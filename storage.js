/**
 * storage.js
 * ระบบจัดการข้อมูลผู้เล่น กระเป๋าเหรียญ ร้านค้ารถจักรยานยนต์
 * ภารกิจรายวัน (Daily Challenge) ประวัติการเล่น และตารางอันดับผ่าน LocalStorage
 */

const STORE_KEY = 'mavankan_store_v1';
const LEGACY_HIGH_SCORE_KEY = 'mavankan_high_score';
const MAX_HISTORY_ITEMS = 50;

export const VEHICLES_CATALOG = [
  {
    vehicleId: 'starter',
    vehicleName: 'STARTER BIKE',
    price: 0,
    speed: 100,
    acceleration: 50,
    handling: 60,
    image: './assets/images/bike-starter.svg',
    description: 'รถเริ่มต้น คล่องตัว ควบคุมง่าย เหมาะสำหรับมือใหม่',
    defaultStatus: 'รถเริ่มต้น',
  },
  {
    vehicleId: 'street',
    vehicleName: 'STREET BIKE',
    price: 500,
    speed: 130,
    acceleration: 70,
    handling: 70,
    image: './assets/images/bike-street.svg',
    description: 'สตรีทไบค์พลังนีออน เร่งแซงไวขึ้นบนท้องถนน',
    defaultStatus: 'ปลดล็อกด้วย 500 เหรียญ',
  },
  {
    vehicleId: 'sport',
    vehicleName: 'SPORT BIKE',
    price: 1000,
    speed: 160,
    acceleration: 85,
    handling: 80,
    image: './assets/images/bike-sport.svg',
    description: 'รถสปอร์ตแอโรไดนามิก ความเร็วสูง เข้าโค้งเฉียบคม',
    defaultStatus: 'ปลดล็อกด้วย 1,000 เหรียญ',
  },
  {
    vehicleId: 'super',
    vehicleName: 'SUPER BIKE',
    price: 2500,
    speed: 200,
    acceleration: 100,
    handling: 90,
    image: './assets/images/bike-super.svg',
    description: 'ซูเปอร์ไบค์คาร์บอน อัตราเร่งเต็มพิกัด ทรงตัวนิ่งสุดขีด',
    defaultStatus: 'ปลดล็อกด้วย 2,500 เหรียญ',
  },
  {
    vehicleId: 'legend',
    vehicleName: 'LEGEND BIKE',
    price: 5000,
    speed: 250,
    acceleration: 100,
    handling: 100,
    image: './assets/images/bike-legend.svg',
    description: 'รถระดับตำนาน สีทองแชมเปี้ยน ไร้เทียมทานทุกสนาม',
    defaultStatus: 'ปลดล็อกด้วย 5,000 เหรียญ',
  },
];

export const DAILY_CHALLENGES_CATALOG = [
  {
    id: 'daily_games',
    title: 'เล่นเกมครบ 3 รอบ',
    field: 'gamesPlayed',
    target: 3,
    rewardCoins: 50,
  },
  {
    id: 'daily_coins',
    title: 'เก็บเหรียญให้ได้ 50 เหรียญ',
    field: 'coinsCollected',
    target: 50,
    rewardCoins: 60,
  },
  {
    id: 'daily_score',
    title: 'ทำคะแนนถึง 5,000 คะแนน',
    field: 'highScoreToday',
    target: 5000,
    rewardCoins: 100,
  },
  {
    id: 'daily_items',
    title: 'เก็บไอเทมพิเศษ 5 ชิ้น',
    field: 'itemsCollected',
    target: 5,
    rewardCoins: 75,
  },
];

const VALID_VEHICLE_IDS = new Set(VEHICLES_CATALOG.map((v) => v.vehicleId));
const NAME_REGEX = /^[A-Za-z0-9\u0E00-\u0E7F _-]+$/;

export function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function validatePlayerName(rawName) {
  const trimmed = String(rawName ?? '').trim().replace(/\s+/g, ' ');
  if (trimmed.length < 3 || trimmed.length > 16) {
    return {
      valid: false,
      name: trimmed,
      error: 'ชื่อผู้เล่นต้องมีความยาว 3–16 ตัวอักษร',
    };
  }
  if (!NAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      name: trimmed,
      error: 'ใช้ได้เฉพาะภาษาไทย ภาษาอังกฤษ ตัวเลข ช่องว่าง - หรือ _',
    };
  }
  return { valid: true, name: trimmed, error: null };
}

export function getVehicleById(vehicleId) {
  return VEHICLES_CATALOG.find((v) => v.vehicleId === vehicleId) || VEHICLES_CATALOG[0];
}

export class StorageManager {
  constructor() {
    this._purchaseLock = false;
    this.store = this._loadAndSanitize();
  }

  _defaultStore() {
    return {
      version: 2,
      activePlayerId: null,
      gestureEnabled: true,
      players: {},
    };
  }

  _defaultDaily(dateKey = getTodayDateKey()) {
    return {
      dateKey,
      gamesPlayed: 0,
      coinsCollected: 0,
      highScoreToday: 0,
      itemsCollected: 0,
      claimedIds: [],
    };
  }

  _createPlayer(playerName, playerId = null) {
    const id = playerId || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    return {
      playerId: id,
      playerName,
      totalCoins: 0,
      totalCoinsEarned: 0,
      highScore: 0,
      totalScore: 0,
      totalGames: 0,
      totalPlayTime: 0,
      maxCombo: 1,
      totalItemsCollected: 0,
      totalMissionsCompleted: 0,
      unlockedVehicles: ['starter'],
      selectedVehicle: 'starter',
      gameHistory: [],
      dailyChallenge: this._defaultDaily(),
      lastPlayed: null,
    };
  }

  _sanitizeDaily(rawDaily) {
    const today = getTodayDateKey();
    if (!rawDaily || typeof rawDaily !== 'object' || rawDaily.dateKey !== today) {
      return this._defaultDaily(today);
    }
    return {
      dateKey: today,
      gamesPlayed: Math.max(0, Math.floor(Number(rawDaily.gamesPlayed) || 0)),
      coinsCollected: Math.max(0, Math.floor(Number(rawDaily.coinsCollected) || 0)),
      highScoreToday: Math.max(0, Math.floor(Number(rawDaily.highScoreToday) || 0)),
      itemsCollected: Math.max(0, Math.floor(Number(rawDaily.itemsCollected) || 0)),
      claimedIds: Array.isArray(rawDaily.claimedIds)
        ? rawDaily.claimedIds.filter((id) => typeof id === 'string')
        : [],
    };
  }

  _sanitizePlayer(raw, fallbackId) {
    if (!raw || typeof raw !== 'object') return null;
    const nameCheck = validatePlayerName(raw.playerName);
    if (!nameCheck.valid) return null;

    const unlockedSet = new Set(['starter']);
    if (Array.isArray(raw.unlockedVehicles)) {
      raw.unlockedVehicles.forEach((id) => {
        if (VALID_VEHICLE_IDS.has(id)) unlockedSet.add(id);
      });
    }

    const selectedVehicle = unlockedSet.has(raw.selectedVehicle) ? raw.selectedVehicle : 'starter';

    const history = Array.isArray(raw.gameHistory)
      ? raw.gameHistory
          .filter((item) => item && typeof item === 'object')
          .map((item, idx) => ({
            gameId: String(item.gameId || `g_${idx}`),
            date: typeof item.date === 'string' ? item.date : new Date().toISOString(),
            score: Math.max(0, Math.floor(Number(item.score) || 0)),
            coinsEarned: Math.max(0, Math.floor(Number(item.coinsEarned) || 0)),
            vehicleUsed: VALID_VEHICLE_IDS.has(item.vehicleUsed) ? item.vehicleUsed : 'starter',
            duration: Math.max(0, Number(item.duration) || 0),
            itemsCollected: Math.max(0, Math.floor(Number(item.itemsCollected) || 0)),
            missionsCompleted: Math.max(0, Math.floor(Number(item.missionsCompleted) || 0)),
            maxCombo: Math.max(1, Math.floor(Number(item.maxCombo) || 1)),
          }))
          .slice(0, MAX_HISTORY_ITEMS)
      : [];

    const totalCoins = Math.max(0, Math.floor(Number(raw.totalCoins) || 0));
    const totalCoinsEarned = Math.max(totalCoins, Math.floor(Number(raw.totalCoinsEarned) || 0));
    const highScore = Math.max(0, Math.floor(Number(raw.highScore) || 0));
    const totalGames = Math.max(history.length, Math.floor(Number(raw.totalGames) || 0));
    const totalScore = Math.max(highScore, Math.floor(Number(raw.totalScore) || 0));
    const totalPlayTime = Math.max(0, Number(raw.totalPlayTime) || 0);

    return {
      playerId: String(raw.playerId || fallbackId),
      playerName: nameCheck.name,
      totalCoins,
      totalCoinsEarned,
      highScore,
      totalScore,
      totalGames,
      totalPlayTime,
      maxCombo: Math.max(1, Math.floor(Number(raw.maxCombo) || 1)),
      totalItemsCollected: Math.max(0, Math.floor(Number(raw.totalItemsCollected) || 0)),
      totalMissionsCompleted: Math.max(0, Math.floor(Number(raw.totalMissionsCompleted) || 0)),
      unlockedVehicles: Array.from(unlockedSet),
      selectedVehicle,
      gameHistory: history,
      dailyChallenge: this._sanitizeDaily(raw.dailyChallenge),
      lastPlayed: typeof raw.lastPlayed === 'string' ? raw.lastPlayed : null,
    };
  }

  _loadAndSanitize() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return this._defaultStore();

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.players !== 'object') {
        return this._defaultStore();
      }

      const cleanPlayers = {};
      Object.entries(parsed.players).forEach(([id, p]) => {
        const clean = this._sanitizePlayer(p, id);
        if (clean) {
          cleanPlayers[clean.playerId] = clean;
        }
      });

      const activeId =
        parsed.activePlayerId && cleanPlayers[parsed.activePlayerId]
          ? parsed.activePlayerId
          : null;

      return {
        version: 2,
        activePlayerId: activeId,
        gestureEnabled: parsed.gestureEnabled !== false,
        players: cleanPlayers,
      };
    } catch {
      return this._defaultStore();
    }
  }

  _persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.store));
      const active = this.getActivePlayer();
      if (active) {
        localStorage.setItem(LEGACY_HIGH_SCORE_KEY, String(active.highScore));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  isGestureEnabled() {
    return this.store.gestureEnabled !== false;
  }

  setGestureEnabled(enabled) {
    this.store.gestureEnabled = Boolean(enabled);
    this._persist();
  }

  getActivePlayer() {
    const id = this.store.activePlayerId;
    if (!id || !this.store.players[id]) return null;
    const player = this.store.players[id];
    // รีเซ็ตภารกิจรายวันอัตโนมัติเมื่อขึ้นวันใหม่
    const today = getTodayDateKey();
    if (!player.dailyChallenge || player.dailyChallenge.dateKey !== today) {
      player.dailyChallenge = this._defaultDaily(today);
      this._persist();
    }
    return player;
  }

  listPlayers() {
    return Object.values(this.store.players);
  }

  findPlayerByName(name) {
    const target = String(name || '').trim().toLowerCase();
    return Object.values(this.store.players).find(
      (p) => p.playerName.toLowerCase() === target
    );
  }

  loginOrCreatePlayer(rawName) {
    const check = validatePlayerName(rawName);
    if (!check.valid) throw new Error(check.error);

    const existing = this.findPlayerByName(check.name);
    if (existing) {
      this.store.activePlayerId = existing.playerId;
      this._persist();
      return { player: this.getActivePlayer(), isNew: false };
    }

    const created = this._createPlayer(check.name);
    this.store.players[created.playerId] = created;
    this.store.activePlayerId = created.playerId;
    this._persist();
    return { player: created, isNew: true };
  }

  renameActivePlayer(rawName) {
    const active = this.getActivePlayer();
    if (!active) return this.loginOrCreatePlayer(rawName).player;

    const check = validatePlayerName(rawName);
    if (!check.valid) throw new Error(check.error);

    const conflict = this.findPlayerByName(check.name);
    if (conflict && conflict.playerId !== active.playerId) {
      throw new Error('มีชื่อนักบิดนี้อยู่แล้ว กรุณาใช้ปุ่มสลับผู้เล่นหรือตั้งชื่ออื่น');
    }

    active.playerName = check.name;
    this._persist();
    return active;
  }

  switchPlayer(playerId) {
    if (!this.store.players[playerId]) throw new Error('ไม่พบข้อมูลผู้เล่น');
    this.store.activePlayerId = playerId;
    this._persist();
    return this.getActivePlayer();
  }

  getVehiclesForActivePlayer() {
    const player = this.getActivePlayer();
    const unlocked = new Set(player ? player.unlockedVehicles : ['starter']);
    const selected = player ? player.selectedVehicle : 'starter';

    return VEHICLES_CATALOG.map((v) => ({
      ...v,
      isUnlocked: unlocked.has(v.vehicleId),
      isSelected: v.vehicleId === selected,
    }));
  }

  getSelectedVehicle() {
    const player = this.getActivePlayer();
    return getVehicleById(player?.selectedVehicle || 'starter');
  }

  purchaseVehicle(vehicleId) {
    if (this._purchaseLock) {
      return { ok: false, reason: 'LOCKED', message: 'กำลังดำเนินการสั่งซื้อ...' };
    }
    this._purchaseLock = true;
    try {
      const player = this.getActivePlayer();
      if (!player) {
        return { ok: false, reason: 'NO_PLAYER', message: 'กรุณาเข้าสู่ระบบผู้เล่นก่อน' };
      }

      const vehicle = VEHICLES_CATALOG.find((v) => v.vehicleId === vehicleId);
      if (!vehicle) {
        return { ok: false, reason: 'INVALID_VEHICLE', message: 'ไม่พบรถที่เลือกในร้านค้า' };
      }

      if (player.unlockedVehicles.includes(vehicleId)) {
        return { ok: false, reason: 'ALREADY_OWNED', message: 'คุณเป็นเจ้าของรถคันนี้แล้ว' };
      }

      if (player.totalCoins < vehicle.price) {
        return {
          ok: false,
          reason: 'INSUFFICIENT_COINS',
          message: 'เหรียญของคุณไม่เพียงพอ กรุณาเล่นเกมเพื่อสะสมเหรียญ',
        };
      }

      const remaining = player.totalCoins - vehicle.price;
      if (remaining < 0) {
        return { ok: false, reason: 'NEGATIVE_BALANCE', message: 'ยอดเหรียญไม่เพียงพอ' };
      }

      player.totalCoins = remaining;
      player.unlockedVehicles.push(vehicleId);
      this._persist();

      return {
        ok: true,
        vehicle,
        remainingCoins: player.totalCoins,
        message: 'BUY SUCCESSFUL',
      };
    } finally {
      this._purchaseLock = false;
    }
  }

  selectVehicle(vehicleId) {
    const player = this.getActivePlayer();
    if (!player) throw new Error('กรุณาเข้าสู่ระบบผู้เล่นก่อน');
    if (!player.unlockedVehicles.includes(vehicleId)) {
      throw new Error('กรุณาซื้อรถคันนี้ก่อนเลือกใช้งาน');
    }
    player.selectedVehicle = vehicleId;
    this._persist();
    return getVehicleById(vehicleId);
  }

  getDailyChallengesStatus() {
    const player = this.getActivePlayer();
    const daily = player ? player.dailyChallenge : this._defaultDaily();
    return DAILY_CHALLENGES_CATALOG.map((ch) => {
      const progress = Math.min(ch.target, Number(daily[ch.field]) || 0);
      const completed = daily.claimedIds.includes(ch.id) || progress >= ch.target;
      return {
        ...ch,
        progress,
        completed,
      };
    });
  }

  recordGameResult({
    score,
    coinsCollected,
    timeBonusCoins = 0,
    scoreBonusCoins = 0,
    missionBonusCoins = 0,
    duration,
    vehicleId,
    itemsCollected = 0,
    missionsCompleted = 0,
    maxCombo = 1,
  }) {
    const player = this.getActivePlayer();
    if (!player) return null;

    const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
    const runCoinsOnly = Math.max(0, Math.floor(Number(coinsCollected) || 0));
    const baseCoinsGained = Math.max(
      0,
      Math.floor(
        runCoinsOnly +
          (Number(timeBonusCoins) || 0) +
          (Number(scoreBonusCoins) || 0) +
          (Number(missionBonusCoins) || 0)
      )
    );
    const cleanDuration = Math.max(0, Number(duration) || 0);
    const cleanItems = Math.max(0, Math.floor(Number(itemsCollected) || 0));
    const cleanMissions = Math.max(0, Math.floor(Number(missionsCompleted) || 0));
    const cleanMaxCombo = Math.max(1, Math.floor(Number(maxCombo) || 1));

    const vehicle = getVehicleById(vehicleId || player.selectedVehicle);
    const nowIso = new Date().toISOString();

    const previousHigh = player.highScore;
    const isNewRecord = cleanScore > previousHigh;
    if (isNewRecord) player.highScore = cleanScore;

    // อัปเดตภารกิจรายวันและแจกรางวัลเหรียญอัตโนมัติเมื่อสำเร็จ
    const daily = this._sanitizeDaily(player.dailyChallenge);
    daily.gamesPlayed += 1;
    daily.coinsCollected += runCoinsOnly;
    daily.highScoreToday = Math.max(daily.highScoreToday, cleanScore);
    daily.itemsCollected += cleanItems;

    let dailyRewardCoins = 0;
    const newlyCompletedDaily = [];
    DAILY_CHALLENGES_CATALOG.forEach((ch) => {
      if (!daily.claimedIds.includes(ch.id) && daily[ch.field] >= ch.target) {
        daily.claimedIds.push(ch.id);
        dailyRewardCoins += ch.rewardCoins;
        newlyCompletedDaily.push(ch);
      }
    });
    player.dailyChallenge = daily;

    const totalCoinsGained = baseCoinsGained + dailyRewardCoins;

    player.totalCoins = Math.max(0, player.totalCoins + totalCoinsGained);
    player.totalCoinsEarned = Math.max(0, player.totalCoinsEarned + totalCoinsGained);
    player.totalGames += 1;
    player.totalScore += cleanScore;
    player.totalPlayTime += cleanDuration;
    player.maxCombo = Math.max(player.maxCombo, cleanMaxCombo);
    player.totalItemsCollected += cleanItems;
    player.totalMissionsCompleted += cleanMissions;
    player.lastPlayed = nowIso;

    const historyEntry = {
      gameId: `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      date: nowIso,
      score: cleanScore,
      coinsEarned: totalCoinsGained,
      vehicleUsed: vehicle.vehicleId,
      duration: cleanDuration,
      itemsCollected: cleanItems,
      missionsCompleted: cleanMissions,
      maxCombo: cleanMaxCombo,
    };

    player.gameHistory.unshift(historyEntry);
    if (player.gameHistory.length > MAX_HISTORY_ITEMS) {
      player.gameHistory = player.gameHistory.slice(0, MAX_HISTORY_ITEMS);
    }

    this._persist();

    return {
      player,
      isNewRecord,
      previousHigh,
      dailyRewardCoins,
      newlyCompletedDaily,
      totalCoinsGained,
      historyEntry,
    };
  }

  getPlayerStats() {
    const player = this.getActivePlayer();
    if (!player) return null;
    const avgScore =
      player.totalGames > 0 ? Math.round(player.totalScore / player.totalGames) : 0;
    const selected = getVehicleById(player.selectedVehicle);

    return {
      playerName: player.playerName,
      totalGames: player.totalGames,
      highScore: player.highScore,
      averageScore: avgScore,
      totalCoinsEarned: player.totalCoinsEarned,
      totalCoins: player.totalCoins,
      unlockedCount: player.unlockedVehicles.length,
      totalVehicles: VEHICLES_CATALOG.length,
      selectedVehicleName: selected.vehicleName,
      totalPlayTime: player.totalPlayTime,
      maxCombo: player.maxCombo,
      totalItemsCollected: player.totalItemsCollected,
      totalMissionsCompleted: player.totalMissionsCompleted,
      lastPlayed: player.lastPlayed,
      gameHistory: player.gameHistory,
      dailyChallenges: this.getDailyChallengesStatus(),
    };
  }

  getLeaderboard() {
    return Object.values(this.store.players)
      .map((p) => ({
        playerId: p.playerId,
        playerName: p.playerName,
        highScore: p.highScore,
        totalCoinsEarned: p.totalCoinsEarned,
        totalGames: p.totalGames,
        selectedVehicle: getVehicleById(p.selectedVehicle).vehicleName,
      }))
      .sort((a, b) => {
        if (b.highScore !== a.highScore) return b.highScore - a.highScore;
        return b.totalCoinsEarned - a.totalCoinsEarned;
      });
  }

  resetActivePlayerData() {
    const active = this.getActivePlayer();
    if (!active) return null;
    const fresh = this._createPlayer(active.playerName, active.playerId);
    this.store.players[active.playerId] = fresh;
    this._persist();
    return fresh;
  }

  resetAllData() {
    this.store = this._defaultStore();
    try {
      localStorage.removeItem(STORE_KEY);
      localStorage.removeItem(LEGACY_HIGH_SCORE_KEY);
    } catch {}
  }
}
