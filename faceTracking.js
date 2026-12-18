import {
  FilesetResolver,
  FaceLandmarker,
} from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';

const SENSITIVITY_MAP = {
  low: 0.9,
  medium: 1.3,
  high: 1.75,
};

/**
 * faceTracking.js
 * ตรวจจับใบหน้าและท่าทางใบหน้า (Face Blendshapes) ด้วย MediaPipe Face Landmarker
 * - การหันหน้าซ้าย/ขวา/ตรง = ควบคุมทิศทางรถหลัก
 * - ท่าทางพิเศษ (ยิ้ม / อ้าปาก / กะพริบตาเร็ว) = คำสั่งโบนัสและพลังพิเศษ (ปิดเปิดได้)
 */
export class FaceTracker {
  constructor(overlayCanvas) {
    this.canvas = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');
    this.faceLandmarker = null;
    this.isReady = false;
    this.isLoading = false;

    this.lastVideoTime = -1;
    this.lastTimestampMs = 0;

    this.smoothedSteer = 0;
    this.targetSteer = 0;
    this.sensitivity = 'medium';
    this.deadzone = 0.055;
    this.smoothSpeed = 11.5;

    // ระบบตรวจจับท่าทางใบหน้า (Face Gestures)
    this.gestureEnabled = true;
    this._gestureTimers = {
      smileHold: 0,
      mouthHold: 0,
      eyesClosedDur: 0,
      eyesWereClosed: false,
      smileCooldown: 0,
      mouthCooldown: 0,
      blinkCooldown: 0,
    };

    this.state = {
      detected: false,
      faceCount: 0,
      steer: 0,
      direction: 'NONE',
      centerX: 0.5,
      centerY: 0.4,
      box: null,
      noseScreen: null,
      yaw: 0,
      triggeredGestures: [], // ['smile' | 'mouthOpen' | 'blink']
    };
  }

  async init(onStatus) {
    if (this.isReady || this.isLoading) return;
    this.isLoading = true;

    try {
      onStatus?.('กำลังโหลดระบบตรวจจับใบหน้า AI...');
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);

      const options = {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        outputFaceBlendshapes: true,
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      };

      try {
        this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, options);
      } catch (gpuErr) {
        console.warn('GPU delegate failed, falling back to CPU:', gpuErr);
        options.baseOptions.delegate = 'CPU';
        this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, options);
      }

      this.isReady = true;
      onStatus?.('ระบบ AI Face Tracking พร้อมใช้งาน');
    } finally {
      this.isLoading = false;
    }
  }

  setSensitivity(level) {
    if (SENSITIVITY_MAP[level]) {
      this.sensitivity = level;
    }
  }

  setGestureEnabled(enabled) {
    this.gestureEnabled = Boolean(enabled);
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  update(video, dt, options = {}) {
    const { mirrored = true, showFrame = true, mode = 'start' } = options;

    this.resize();
    const screenW = window.innerWidth;
    const screenH = window.innerHeight;
    this.ctx.clearRect(0, 0, screenW, screenH);
    this.state.triggeredGestures = [];

    // ลดเวลา Cooldown ของ Gesture
    const gt = this._gestureTimers;
    gt.smileCooldown = Math.max(0, gt.smileCooldown - dt);
    gt.mouthCooldown = Math.max(0, gt.mouthCooldown - dt);
    gt.blinkCooldown = Math.max(0, gt.blinkCooldown - dt);

    if (!this.isReady || !video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      this._decayToNeutral(dt);
      return this.state;
    }

    if (video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      let nowMs = Math.round(performance.now());
      if (nowMs <= this.lastTimestampMs) {
        nowMs = this.lastTimestampMs + 1;
      }
      this.lastTimestampMs = nowMs;

      const results = this.faceLandmarker.detectForVideo(video, nowMs);
      const faces = results?.faceLandmarks || [];
      const blendshapes = results?.faceBlendshapes?.[0]?.categories || [];

      if (faces.length > 0) {
        this._processLandmarks(
          faces[0],
          faces.length,
          video.videoWidth,
          video.videoHeight,
          screenW,
          screenH,
          mirrored
        );
        if (this.gestureEnabled && blendshapes.length > 0 && mode === 'game') {
          this._processBlendshapes(blendshapes, dt);
        }
      } else {
        this.state.detected = false;
        this.state.faceCount = 0;
        this.state.box = null;
        this.state.noseScreen = null;
        this.state.direction = 'NONE';
        this.targetSteer = 0;
        gt.smileHold = 0;
        gt.mouthHold = 0;
        gt.eyesWereClosed = false;
        gt.eyesClosedDur = 0;
      }
    }

    const alpha = 1 - Math.exp(-this.smoothSpeed * Math.min(dt, 0.1));
    this.smoothedSteer += (this.targetSteer - this.smoothedSteer) * alpha;
    if (Math.abs(this.smoothedSteer) < 0.004 && this.targetSteer === 0) {
      this.smoothedSteer = 0;
    }
    this.state.steer = this.smoothedSteer;

    if (showFrame) {
      this._drawAROverlay(screenW, screenH, mode);
    }

    return this.state;
  }

  _processBlendshapes(categories, dt) {
    const scores = {};
    for (let i = 0; i < categories.length; i++) {
      scores[categories[i].categoryName] = categories[i].score;
    }

    const gt = this._gestureTimers;

    // 1. ยิ้ม (Smile Bonus)
    const smileAvg = ((scores.mouthSmileLeft || 0) + (scores.mouthSmileRight || 0)) * 0.5;
    if (smileAvg > 0.52 && gt.smileCooldown <= 0) {
      gt.smileHold += dt;
      if (gt.smileHold >= 0.12) {
        gt.smileHold = 0;
        gt.smileCooldown = 6.5;
        this.state.triggeredGestures.push('smile');
      }
    } else {
      gt.smileHold = 0;
    }

    // 2. อ้าปาก (เปิดใช้ Nitro Surge เมื่อพลังงานเพียงพอ)
    const jawOpen = scores.jawOpen || 0;
    if (jawOpen > 0.54 && gt.mouthCooldown <= 0) {
      gt.mouthHold += dt;
      if (gt.mouthHold >= 0.11) {
        gt.mouthHold = 0;
        gt.mouthCooldown = 2.5;
        this.state.triggeredGestures.push('mouthOpen');
      }
    } else {
      gt.mouthHold = 0;
    }

    // 3. กะพริบตาเร็ว (ไม่ใช้การหลับตาค้างเป็นคำสั่ง)
    const blinkAvg = ((scores.eyeBlinkLeft || 0) + (scores.eyeBlinkRight || 0)) * 0.5;
    if (blinkAvg > 0.58) {
      gt.eyesWereClosed = true;
      gt.eyesClosedDur += dt;
    } else if (gt.eyesWereClosed) {
      const dur = gt.eyesClosedDur;
      gt.eyesWereClosed = false;
      gt.eyesClosedDur = 0;
      // นับเฉพาะการกะพริบตาสั้นๆ (40ms - 420ms) ไม่นับการหลับตาค้าง
      if (dur >= 0.04 && dur <= 0.42 && gt.blinkCooldown <= 0) {
        gt.blinkCooldown = 5.5;
        this.state.triggeredGestures.push('blink');
      }
    }
  }

  _processLandmarks(landmarks, faceCount, videoW, videoH, screenW, screenH, mirrored) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < landmarks.length; i++) {
      const p = landmarks[i];
      const mx = mirrored ? 1 - p.x : p.x;
      if (mx < minX) minX = mx;
      if (mx > maxX) maxX = mx;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const topLeft = this._coverToScreen(minX, minY, videoW, videoH, screenW, screenH);
    const bottomRight = this._coverToScreen(maxX, maxY, videoW, videoH, screenW, screenH);

    const box = {
      x: topLeft.x,
      y: topLeft.y,
      width: Math.max(40, bottomRight.x - topLeft.x),
      height: Math.max(40, bottomRight.y - topLeft.y),
    };

    const nose = landmarks[1] || landmarks[4];
    const cheekA = landmarks[234];
    const cheekB = landmarks[454];

    const noseMx = mirrored ? 1 - nose.x : nose.x;
    const noseScreen = this._coverToScreen(noseMx, nose.y, videoW, videoH, screenW, screenH);

    const faceCenterScreenX = (box.x + box.width * 0.5) / screenW;
    const faceCenterScreenY = (box.y + box.height * 0.5) / screenH;
    const positionOffset = faceCenterScreenX - 0.5;

    let yawOffset = 0;
    if (cheekA && cheekB) {
      const ax = mirrored ? 1 - cheekA.x : cheekA.x;
      const bx = mirrored ? 1 - cheekB.x : cheekB.x;
      const faceSpan = Math.max(0.06, Math.abs(bx - ax));
      const midCheek = (ax + bx) * 0.5;
      yawOffset = (noseMx - midCheek) / faceSpan;
    }

    const gain = SENSITIVITY_MAP[this.sensitivity] || 1.3;
    const combinedRaw = (positionOffset * 2.15 + yawOffset * 1.15) * gain;

    let steered = 0;
    if (Math.abs(combinedRaw) > this.deadzone) {
      const sign = Math.sign(combinedRaw);
      const mag = (Math.abs(combinedRaw) - this.deadzone) / (1 - this.deadzone);
      steered = sign * Math.min(1, mag);
    }

    this.targetSteer = Math.max(-1, Math.min(1, steered));
    this.state.detected = true;
    this.state.faceCount = faceCount;
    this.state.centerX = faceCenterScreenX;
    this.state.centerY = faceCenterScreenY;
    this.state.box = box;
    this.state.noseScreen = noseScreen;
    this.state.yaw = yawOffset;

    if (this.targetSteer < -0.14) {
      this.state.direction = 'LEFT';
    } else if (this.targetSteer > 0.14) {
      this.state.direction = 'RIGHT';
    } else {
      this.state.direction = 'STRAIGHT';
    }
  }

  _coverToScreen(nx, ny, videoW, videoH, screenW, screenH) {
    const scale = Math.max(screenW / videoW, screenH / videoH);
    const renderedW = videoW * scale;
    const renderedH = videoH * scale;
    const offsetX = (screenW - renderedW) * 0.5;
    const offsetY = (screenH - renderedH) * 0.5;
    return {
      x: offsetX + nx * renderedW,
      y: offsetY + ny * renderedH,
    };
  }

  _decayToNeutral(dt) {
    this.state.detected = false;
    this.state.faceCount = 0;
    this.state.box = null;
    this.state.noseScreen = null;
    this.state.direction = 'NONE';
    this.targetSteer = 0;
    const alpha = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    this.smoothedSteer += (0 - this.smoothedSteer) * alpha;
    this.state.steer = this.smoothedSteer;
  }

  _drawAROverlay(screenW, screenH, mode) {
    const ctx = this.ctx;

    if (mode === 'start') {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 180, 255, 0.25)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(screenW * 0.5, screenH * 0.16);
      ctx.lineTo(screenW * 0.5, screenH * 0.72);
      ctx.stroke();
      ctx.restore();
    }

    if (!this.state.detected || !this.state.box) {
      if (mode === 'start') {
        const fw = Math.min(screenW * 0.56, 250);
        const fh = fw * 1.22;
        const fx = (screenW - fw) * 0.5;
        const fy = screenH * 0.42 - fh * 0.5;
        this._drawCornerBrackets(ctx, fx, fy, fw, fh, 'rgba(255, 208, 0, 0.75)', 24, 3);
      }
      return;
    }

    const { x, y, width, height } = this.state.box;
    const padX = width * 0.12;
    const padY = height * 0.14;
    const bx = x - padX;
    const by = y - padY;
    const bw = width + padX * 2;
    const bh = height + padY * 2;

    const isTurning = this.state.direction !== 'STRAIGHT';
    const frameColor = isTurning ? '#ffd000' : '#00b4ff';

    ctx.save();
    ctx.globalAlpha = mode === 'game' ? 0.5 : 0.92;
    this._drawCornerBrackets(ctx, bx, by, bw, bh, frameColor, Math.min(28, bw * 0.2), mode === 'game' ? 2.5 : 3.5);

    if (this.state.noseScreen) {
      ctx.fillStyle = frameColor;
      ctx.shadowColor = frameColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(this.state.noseScreen.x, this.state.noseScreen.y, mode === 'game' ? 4 : 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (mode === 'start') {
      const label =
        this.state.direction === 'LEFT'
          ? '⬅ เลี้ยวซ้าย'
          : this.state.direction === 'RIGHT'
          ? 'เลี้ยวขวา ➡'
          : '⬆ ตรงกลาง';
      ctx.font = '700 14px "Chakra Petch", "Prompt", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(7, 11, 20, 0.78)';
      const pillW = 128;
      const pillH = 28;
      const px = bx + bw * 0.5 - pillW * 0.5;
      const py = Math.max(12, by - 36);
      this._roundRect(ctx, px, py, pillW, pillH, 14);
      ctx.fill();
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, bx + bw * 0.5, py + 19);
    }
    ctx.restore();
  }

  _drawCornerBrackets(ctx, x, y, w, h, color, len, lineWidth) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;

    ctx.beginPath();
    ctx.moveTo(x, y + len);
    ctx.lineTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.moveTo(x + w - len, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + len);
    ctx.moveTo(x + w, y + h - len);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w - len, y + h);
    ctx.moveTo(x + len, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + h - len);
    ctx.stroke();
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
