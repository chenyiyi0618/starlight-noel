// Salted zero-server cryptographic activation code system for Starlight Noel.
// Supports:
//   1) Short touchscreen-friendly codes: SN26-XXXX-XXXX (Base32 without 0/O/1/I)
//   2) Personalized name codes:          LOVE-<base64url(utf8Name)>-<4-char-sig>
// Never expose admin.html publicly; keep the salt synchronized between license.js and admin.html.

const SECRET_SALT = "SN26#StarlightNoel!TeslaXmas@9471";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 unambiguous chars
const STORAGE_KEY = "starlight_noel_license_v1";

function fnvMix(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const full = `${SECRET_SALT}|${str}|${str.length}`;
  for (let i = 0; i < full.length; i++) {
    const c = full.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + ((i * 131) & 0xff));
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
  }
  return (h1 ^ h2 ^ (h1 >>> 16)) >>> 0;
}

export function signPayload(payload) {
  let h = fnvMix(payload);
  let sig = "";
  for (let i = 0; i < 4; i++) {
    sig += ALPHABET[h & 31];
    h = fnvMix(`${payload}:${i}:${h}`);
  }
  return sig;
}

function fromBase64Url(b64u) {
  let s = b64u.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8").decode(bytes);
}

export function verifyCode(rawInput) {
  if (!rawInput || typeof rawInput !== "string") {
    return { valid: false, reason: "请输入激活码" };
  }
  const cleaned = rawInput.trim().replace(/\s+/g, "");
  if (!cleaned) return { valid: false, reason: "请输入激活码" };

  // Mode A: Personalized Name Code => LOVE-<b64url>-<SIG4> (case-sensitive payload!)
  if (/^LOVE-/i.test(cleaned)) {
    const parts = cleaned.split("-");
    if (parts.length !== 3) {
      return { valid: false, reason: "专属激活码格式有误，请检查是否完整复制" };
    }
    const payload = parts[1];
    const sig = parts[2].toUpperCase();
    if (!payload || sig.length !== 4) {
      return { valid: false, reason: "专属激活码格式有误" };
    }
    const expected = signPayload(`LOVE:${payload}`);
    if (sig !== expected) {
      return { valid: false, reason: "激活码无效，请核对或私信获取" };
    }
    try {
      const customName = fromBase64Url(payload).trim().slice(0, 24);
      if (!customName) return { valid: false, reason: "专属签名内容为空" };
      return {
        valid: true,
        type: "custom",
        code: `LOVE-${payload}-${sig}`,
        name: customName,
      };
    } catch {
      return { valid: false, reason: "专属激活码解析失败" };
    }
  }

  // Mode B: Short Car-Screen Code => SN26-XXXX-XXXX (accepts with or without hyphens, case-insensitive)
  const upper = cleaned.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (upper.startsWith("SN26") && upper.length === 12) {
    const body = upper.slice(4, 8);
    const sig = upper.slice(8, 12);
    const expected = signPayload(`SN26:${body}`);
    if (sig === expected) {
      return {
        valid: true,
        type: "standard",
        code: `SN26-${body}-${sig}`,
        name: "",
      };
    }
  }

  return { valid: false, reason: "激活码无效，请核对或私信获取专属码" };
}

export function loadSavedLicense() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const res = verifyCode(raw);
    return res.valid ? res : null;
  } catch {
    return null;
  }
}

export function saveLicense(code) {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function clearLicense() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function readCodeFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("code") || params.get("k") || "";
  } catch {
    return "";
  }
}
