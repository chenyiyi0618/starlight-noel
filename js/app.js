import { ChristmasUniverse } from "./scene.js";
import { FestiveAudio } from "./audio.js";
import { GestureController } from "./gestures.js";
import { verifyCode, loadSavedLicense, saveLicense, clearLicense, readCodeFromUrl } from "./license.js";

const stageEl = document.getElementById("stage");
const gateEl = document.getElementById("gate");
const unlockForm = document.getElementById("unlockForm");
const codeInput = document.getElementById("codeInput");
const gateError = document.getElementById("gateError");
const hudEl = document.getElementById("hud");
const toastEl = document.getElementById("toast");
const handPipEl = document.getElementById("handPip");
const camVideo = document.getElementById("camVideo");
const handCanvas = document.getElementById("handCanvas");
const gestureReadout = document.getElementById("gestureReadout");
const dedicationEl = document.getElementById("dedication");
const dedicationNameEl = document.getElementById("dedicationName");

const segBtns = [...document.querySelectorAll(".seg-item")];
const btnGesture = document.getElementById("btnGesture");
const btnAudio = document.getElementById("btnAudio");
const btnFullscreen = document.getElementById("btnFullscreen");
const btnSwitchCode = document.getElementById("btnSwitchCode");

// Boot live 3D universe immediately so visitors see the glowing rotating tree behind the unlock glass!
const universe = new ChristmasUniverse(stageEl);
const audio = new FestiveAudio();

let toastTimer = null;
let idleTimer = null;
let activeLicense = null;

function showToast(msg, isError = false, ms = 3200) {
  if (!msg) return;
  toastEl.textContent = msg;
  toastEl.classList.toggle("error", isError);
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
}

function wakeHud() {
  hudEl.classList.remove("idle");
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!document.body.classList.contains("locked")) {
      hudEl.classList.add("idle");
    }
  }, 4800);
}

function updateDedicationVisibility(mode) {
  if (!activeLicense?.name) {
    dedicationEl.hidden = true;
    dedicationEl.classList.remove("visible");
    return;
  }
  dedicationNameEl.textContent = activeLicense.name;
  dedicationEl.hidden = false;
  // Show glowing floating dedication cleanly in the dark clearing beneath the 3D Heart
  const show = mode === "heart";
  dedicationEl.classList.toggle("visible", show);
}

function setActiveMode(mode, label = null) {
  universe.setMode(mode, false);
  audio.playTransitionChime(mode);
  segBtns.forEach((b) => {
    const on = b.dataset.mode === mode;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  updateDedicationVisibility(mode);
  if (label) {
    gestureReadout.textContent = label;
    showToast(label, false, 2000);
  }
}

universe.onExternalMode = (mode) => {
  setActiveMode(mode);
};

// Webcam gesture controller (lazy-loaded strictly from local ./vendor/mediapipe/)
const gestures = new GestureController({
  videoEl: camVideo,
  canvasEl: handCanvas,
  onMode: (mode, label) => {
    setActiveMode(mode, label);
  },
  onHandMove: (pt) => {
    universe.setHandSteer(pt);
  },
  onStatus: (state, msg) => {
    if (state === "active") {
      handPipEl.hidden = false;
      btnGesture.setAttribute("aria-pressed", "true");
      showToast(msg, false, 3600);
    } else if (state === "loading") {
      showToast(msg, false, 5000);
    } else if (state === "error") {
      handPipEl.hidden = true;
      btnGesture.setAttribute("aria-pressed", "false");
      showToast(msg, true, 4600);
    } else {
      handPipEl.hidden = true;
      btnGesture.setAttribute("aria-pressed", "false");
    }
  },
});

function applyUnlocked(license, silent = false) {
  activeLicense = license;
  saveLicense(license.code);
  document.body.classList.remove("locked");
  gateEl.classList.add("hidden");
  hudEl.hidden = false;
  gateError.textContent = "";

  if (license.name) {
    universe.setCustomName(license.name);
  } else {
    universe.setCustomName("");
  }

  // Celebratory radial burst -> reform entrance when unlocking interactively
  if (!silent) {
    setActiveMode("galaxy");
    setTimeout(() => setActiveMode("tree"), 1150);
    const greet = license.name
      ? `已点亮专属圣诞树 · ${license.name}`
      : "已点亮星穹圣诞 · 可点右下角「手势」或长按屏幕散开星河";
    showToast(greet, false, 4200);
  } else {
    setActiveMode("tree");
  }
  wakeHud();
}

function lockGate() {
  gestures.stop();
  document.body.classList.add("locked");
  gateEl.classList.remove("hidden");
  hudEl.hidden = true;
  dedicationEl.classList.remove("visible");
  codeInput.value = "";
  codeInput.focus();
}

// Form submission
unlockForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const res = verifyCode(codeInput.value);
  if (!res.valid) {
    gateError.textContent = res.reason;
    const card = gateEl.querySelector(".gate-card");
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
    return;
  }
  // Auto-start warm festive soundscape on direct user gesture (works reliably in Chromium/Safari!)
  audio.start();
  btnAudio.setAttribute("aria-pressed", "true");
  applyUnlocked(res, false);
});

// Mode switcher tabs
segBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    wakeHud();
    setActiveMode(btn.dataset.mode);
  });
});

// Utility controls
btnGesture.addEventListener("click", async () => {
  wakeHud();
  if (gestures.active) {
    gestures.stop();
    showToast("已关闭摄像头手势，保留触控交互", false, 2200);
  } else {
    await gestures.start();
  }
});

btnAudio.addEventListener("click", () => {
  wakeHud();
  const on = audio.toggle();
  btnAudio.setAttribute("aria-pressed", on ? "true" : "false");
  showToast(on ? "圣诞八音盒配乐已开启" : "已静音", false, 1800);
});

btnFullscreen.addEventListener("click", async () => {
  wakeHud();
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      btnFullscreen.setAttribute("aria-pressed", "true");
    } else {
      await document.exitFullscreen();
      btnFullscreen.setAttribute("aria-pressed", "false");
    }
  } catch {
    showToast("当前浏览器请在顶部栏点击全屏图标", false, 2600);
  }
});

btnSwitchCode.addEventListener("click", () => {
  clearLicense();
  lockGate();
});

// Keyboard shortcuts for desktop filming (1=Tree, 2=Galaxy, 3=Heart, 4=Text, G=Gesture, M=Music)
window.addEventListener("keydown", (e) => {
  if (document.body.classList.contains("locked")) return;
  if (e.key === "1") setActiveMode("tree");
  else if (e.key === "2") setActiveMode("galaxy");
  else if (e.key === "3") setActiveMode("heart");
  else if (e.key === "4") setActiveMode("text");
  else if (e.key.toLowerCase() === "m") btnAudio.click();
  else if (e.key.toLowerCase() === "g") btnGesture.click();
});

["pointerdown", "pointermove", "touchstart"].forEach((ev) => {
  window.addEventListener(ev, () => {
    if (!document.body.classList.contains("locked")) wakeHud();
  }, { passive: true });
});

// Initial check: URL ?code= takes priority (allows DM direct links like ?code=LOVE-... or ?code=SN26-...),
// otherwise check previously saved localStorage license.
const urlCode = readCodeFromUrl();
if (urlCode) {
  const res = verifyCode(urlCode);
  if (res.valid) {
    applyUnlocked(res, false);
  } else {
    codeInput.value = urlCode;
    gateError.textContent = "链接里的激活码无效，请核对或私信重新获取";
  }
} else {
  const saved = loadSavedLicense();
  if (saved) {
    applyUnlocked(saved, true);
  }
}
