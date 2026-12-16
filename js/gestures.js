// Self-hosted MediaPipe HandLandmarker gesture engine.
// Lazy-loads WASM + float16 model strictly from ./vendor/mediapipe/ (zero overseas CDN!).
// Classifies 4 smooth, debounced gestures:
//   - OPEN (5 fingers open)   -> "galaxy" (explode into 3D starry cosmos + hand orbit!)
//   - HEART (pinch / 比心)    -> "heart"  (3D beating rose-gold & crimson heart!)
//   - FIST (握拳)              -> "tree"   (reform lush emerald & gold Christmas tree!)
//   - VICTORY (✌️ 剪刀手)      -> "text"   (3D golden particle Merry Christmas / custom name!)

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function classifyHand(lm) {
  const wrist = lm[0];
  const palmSize = Math.max(0.05, dist2(wrist, lm[9]));

  // Finger extension ratios relative to wrist
  const extIndex = dist2(lm[8], wrist) > dist2(lm[6], wrist) * 1.14;
  const extMiddle = dist2(lm[12], wrist) > dist2(lm[10], wrist) * 1.14;
  const extRing = dist2(lm[16], wrist) > dist2(lm[14], wrist) * 1.12;
  const extPinky = dist2(lm[20], wrist) > dist2(lm[18], wrist) * 1.12;
  const extThumb = dist2(lm[4], lm[17]) > palmSize * 0.92;

  const pinchDist = dist2(lm[4], lm[8]) / palmSize;
  const extendedCount = [extIndex, extMiddle, extRing, extPinky, extThumb].filter(Boolean).length;

  // 1) Korean finger heart / pinch (thumb + index close together, middle/ring/pinky mostly curled)
  if (pinchDist < 0.42 && !extRing && !extPinky && (!extMiddle || dist2(lm[12], wrist) < dist2(lm[9], wrist) * 1.35)) {
    return { mode: "heart", label: "比心 · 3D 璀璨爱心" };
  }

  // 2) Victory sign (index + middle open, ring + pinky curled) -> Starlight custom text!
  if (extIndex && extMiddle && !extRing && !extPinky) {
    return { mode: "text", label: "剪刀手 · 星空告白" };
  }

  // 3) Open palm (4 or 5 fingers open) -> Explode into galaxy!
  if (extendedCount >= 4 && extIndex && extMiddle && extRing) {
    return { mode: "galaxy", label: "张开五指 · 漫天星河" };
  }

  // 4) Closed fist -> Reform Christmas tree!
  if (!extIndex && !extMiddle && !extRing && !extPinky) {
    return { mode: "tree", label: "握拳 · 圣诞树聚合" };
  }

  return null;
}

export class GestureController {
  constructor({ videoEl, canvasEl, onMode, onHandMove, onStatus }) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl.getContext("2d");
    this.onMode = onMode;
    this.onHandMove = onHandMove;
    this.onStatus = onStatus;

    this.landmarker = null;
    this.stream = null;
    this.active = false;
    this.rafId = null;
    this.lastVideoTime = -1;

    this.candidateMode = null;
    this.candidateStreak = 0;
    this.confirmedMode = null;
  }

  async start() {
    if (this.active) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus?.("error", "当前浏览器未开放摄像头，已保留丝滑触控模式");
      return false;
    }

    try {
      this.onStatus?.("loading", "正在启动车机 / 设备摄像头…");
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 360 },
        },
        audio: false,
      });
      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();
    } catch (err) {
      const msg =
        err?.name === "NotAllowedError"
          ? "摄像头权限被拒绝，请在浏览器地址栏允许或直接使用触控"
          : "当前车机/设备未检测到可用摄像头，已自动保持触控模式";
      this.onStatus?.("error", msg);
      return false;
    }

    try {
      if (!this.landmarker) {
        this.onStatus?.("loading", "正在加载本地手势识别模型…");
        const mod = await import("../vendor/mediapipe/vision_bundle.mjs");
        const { FilesetResolver, HandLandmarker } = mod;
        const fileset = await FilesetResolver.forVisionTasks("./vendor/mediapipe/wasm");
        this.landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "./vendor/mediapipe/hand_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      }
    } catch (err) {
      // Retry CPU delegate gracefully if WebGL/GPU delegate unavailable on car browser
      try {
        const mod = await import("../vendor/mediapipe/vision_bundle.mjs");
        const { FilesetResolver, HandLandmarker } = mod;
        const fileset = await FilesetResolver.forVisionTasks("./vendor/mediapipe/wasm");
        this.landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "./vendor/mediapipe/hand_landmarker.task",
            delegate: "CPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
        });
      } catch (e2) {
        this.stop();
        this.onStatus?.("error", "手势引擎初始化失败，已切换至触控模式");
        return false;
      }
    }

    this.active = true;
    this.onStatus?.("active", "手势已就绪：张手散开 · 比心 · 握拳 · 剪刀手");
    this._loop();
    return true;
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.videoEl.srcObject = null;
    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    this.onHandMove?.(null);
    this.onStatus?.("idle", "");
  }

  _drawSkeleton(lm) {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    if (!lm) return;

    ctx.save();
    // Mirror horizontally so preview matches natural mirror intuition
    ctx.translate(w, 0);
    ctx.scale(-1, 1);

    ctx.strokeStyle = "rgba(116, 226, 255, 0.78)";
    ctx.lineWidth = 2;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
      ctx.stroke();
    }
    for (let i = 0; i < lm.length; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = isTip ? "#ffd875" : "#74e2ff";
      ctx.beginPath();
      ctx.arc(lm[i].x * w, lm[i].y * h, isTip ? 3.5 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _loop() {
    if (!this.active) return;
    const v = this.videoEl;
    if (v.readyState >= 2 && v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      const res = this.landmarker.detectForVideo(v, performance.now());
      const lm = res?.landmarks?.[0] || null;
      this._drawSkeleton(lm);

      if (lm) {
        // Mirrored palm center (-1..1) for smooth galaxy camera steering
        const cx = (0.5 - lm[9].x) * 2.0;
        const cy = (0.5 - lm[9].y) * 2.0;
        this.onHandMove?.({ x: cx, y: cy });

        const g = classifyHand(lm);
        if (g) {
          if (g.mode === this.candidateMode) {
            this.candidateStreak++;
          } else {
            this.candidateMode = g.mode;
            this.candidateStreak = 1;
          }
          // 5 consecutive frames (~160ms) prevents flicker while feeling instant
          if (this.candidateStreak === 5 && g.mode !== this.confirmedMode) {
            this.confirmedMode = g.mode;
            this.onMode?.(g.mode, g.label);
          }
        }
      } else {
        this.candidateStreak = 0;
        this.onHandMove?.(null);
      }
    }
    this.rafId = requestAnimationFrame(() => this._loop());
  }
}
