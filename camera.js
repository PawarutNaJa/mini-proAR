/**
 * camera.js
 * จัดการกล้องหน้าแบบ Real-time, การขออนุญาต, การสลับกล้อง และความปลอดภัยของข้อมูลภาพ
 * หมายเหตุ: ไม่มีการบันทึกหรือส่งภาพไปยังเซิร์ฟเวอร์ ประมวลผลภายในอุปกรณ์เท่านั้น
 */

export class CameraManager {
  constructor(videoElement) {
    this.video = videoElement;
    this.stream = null;
    this.facingMode = 'user'; // กล้องหน้าเป็นค่าเริ่มต้น
    this.devices = [];
    this.currentDeviceIndex = 0;
    this.isActive = false;
  }

  /**
   * ตรวจสอบสิทธิ์และความพร้อมของกล้องก่อนเริ่มใช้งาน
   */
  async startCamera(preferredFacing = this.facingMode, specificDeviceId = null) {
    if (!window.isSecureContext) {
      throw this._createCameraError(
        'INSECURE_CONTEXT',
        'เบราว์เซอร์ไม่อนุญาตให้เปิดกล้องบน HTTP ทั่วไป กรุณาเปิดผ่าน HTTPS หรือ localhost'
      );
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw this._createCameraError(
        'UNSUPPORTED',
        'เบราว์เซอร์นี้ไม่รองรับการเข้าถึงกล้อง กรุณาใช้ Chrome, Edge หรือ Safari เวอร์ชันล่าสุด'
      );
    }

    this.stopCamera();
    this.facingMode = preferredFacing;

    const videoConstraint = specificDeviceId
      ? { deviceId: { exact: specificDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
      : { facingMode: { ideal: preferredFacing }, width: { ideal: 1280 }, height: { ideal: 720 } };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: false,
      });

      this.video.srcObject = this.stream;
      this.video.setAttribute('playsinline', '');
      this.video.muted = true;

      await new Promise((resolve, reject) => {
        const onLoaded = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error('ไม่สามารถเล่นสตรีมวิดีโอจากกล้องได้'));
        };
        const cleanup = () => {
          this.video.removeEventListener('loadedmetadata', onLoaded);
          this.video.removeEventListener('error', onError);
        };
        if (this.video.readyState >= 1) {
          resolve();
        } else {
          this.video.addEventListener('loadedmetadata', onLoaded);
          this.video.addEventListener('error', onError);
        }
      });

      await this.video.play();
      this.isActive = true;

      // สะท้อนภาพกล้องหน้าเหมือนกระจกเพื่อให้ควบคุมเป็นธรรมชาติ
      this._updateMirrorClass();
      await this.refreshVideoDevices();

      return {
        facingMode: this.facingMode,
        mirrored: this.isMirrored(),
        deviceCount: this.devices.length,
      };
    } catch (err) {
      this.stopCamera();
      throw this._mapGetUserMediaError(err);
    }
  }

  /**
   * อัปเดตรายชื่อกล้องที่มีบนอุปกรณ์
   */
  async refreshVideoDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      this.devices = all.filter((d) => d.kind === 'videoinput');
      const activeTrack = this.stream?.getVideoTracks()?.[0];
      const activeId = activeTrack?.getSettings()?.deviceId;
      if (activeId) {
        const idx = this.devices.findIndex((d) => d.deviceId === activeId);
        if (idx !== -1) this.currentDeviceIndex = idx;
      }
      return this.devices;
    } catch {
      return [];
    }
  }

  /**
   * สลับกล้องหน้า / กล้องหลัง หรือวนตามอุปกรณ์กล้องที่ตรวจพบ
   */
  async switchCamera() {
    await this.refreshVideoDevices();

    if (this.devices.length > 1) {
      this.currentDeviceIndex = (this.currentDeviceIndex + 1) % this.devices.length;
      const nextDevice = this.devices[this.currentDeviceIndex];
      const label = (nextDevice.label || '').toLowerCase();
      const nextFacing =
        label.includes('back') || label.includes('rear') || label.includes('environment')
          ? 'environment'
          : this.facingMode === 'user'
          ? 'environment'
          : 'user';

      return this.startCamera(nextFacing, nextDevice.deviceId);
    }

    // กรณีอุปกรณ์รายงาน device เดียวแต่รองรับ facingMode (เช่น มือถือบางรุ่น)
    const targetFacing = this.facingMode === 'user' ? 'environment' : 'user';
    try {
      const result = await this.startCamera(targetFacing);
      return result;
    } catch (err) {
      // กู้คืนกล้องเดิมหากสลับไม่ได้
      await this.startCamera('user');
      throw this._createCameraError(
        'SINGLE_CAMERA',
        'อุปกรณ์นี้มีกล้องที่ใช้งานได้เพียงตัวเดียว'
      );
    }
  }

  /**
   * หยุดกล้องและคืนทรัพยากรอย่างปลอดภัย
   */
  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
    this.isActive = false;
  }

  isMirrored() {
    return this.facingMode === 'user';
  }

  hasMultipleCameras() {
    return this.devices.length > 1;
  }

  _updateMirrorClass() {
    if (!this.video) return;
    this.video.classList.toggle('mirrored', this.isMirrored());
  }

  _createCameraError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  _mapGetUserMediaError(err) {
    if (err?.code) return err;
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return this._createCameraError(
        'PERMISSION_DENIED',
        'คุณยังไม่ได้อนุญาตให้เว็บไซต์เข้าถึงกล้อง กรุณากดไอคอนรูปกล้อง/แม่กุญแจบนแถบ URL แล้วเลือก "อนุญาต (Allow)" จากนั้นกดลองใหม่'
      );
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return this._createCameraError(
        'NO_CAMERA',
        'ไม่พบกล้องบนอุปกรณ์นี้ กรุณาเชื่อมต่อกล้องเว็บแคมแล้วลองใหม่อีกครั้ง'
      );
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return this._createCameraError(
        'CAMERA_BUSY',
        'กล้องกำลังถูกใช้งานโดยแอปอื่นอยู่ กรุณาปิดโปรแกรมอื่นที่ใช้กล้องแล้วลองใหม่'
      );
    }
    if (name === 'OverconstrainedError') {
      return this._createCameraError(
        'OVERCONSTRAINED',
        'ไม่พบความละเอียดหรือโหมดกล้องที่รองรับ'
      );
    }
    return this._createCameraError(
      'CAMERA_ERROR',
      err?.message || 'เกิดข้อผิดพลาดในการเปิดกล้อง'
    );
  }
}
