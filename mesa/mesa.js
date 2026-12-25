/* Endereço fixo do QR impresso na mesa (26/12/2026). O servidor muda de endereço quando reinicia; esta página acha o atual na "semente" e leva
   o cliente até lá. Só aceita endereço assinado pelo MONAD. A chave da mesa vem depois do "#": não é enviada a este site nem ao ntfy. */
"use strict";
const CHAVE = "dc3a1982bbcc654413ed2fbb58852f395311861384894d9c02468cb4f9cb6618";
const SEMENTE = "https://ntfy.sh/monad-semente-d2b1a57d39c75809/json?poll=1&since=24h";
const T = {
  pt: ["Abrindo o cardápio…", "Não consegui abrir agora. Confira a internet ou chame a equipe.", "Tentar de novo", "Aponte a câmera para o QR da mesa."],
  en: ["Opening the menu…", "Could not open it now. Check your connection or ask the staff.", "Try again", "Point your camera at the table's QR code."],
  es: ["Abriendo la carta…", "No se pudo abrir ahora. Revisa tu conexión o pregunta al personal.", "Intentar de nuevo", "Apunta la cámara al QR de la mesa."],
  fr: ["Ouverture du menu…", "Impossible d'ouvrir maintenant. Vérifiez la connexion ou demandez au personnel.", "Réessayer", "Visez le QR code de la table avec l'appareil photo."],
  ja: ["メニューを開いています…", "今は開けませんでした。通信状況を確認するか、スタッフにお声がけください。", "もう一度試す", "テーブルのQRコードをカメラで読み取ってください。"],
};
const lg = (navigator.language || "en").slice(0, 2), t = T[lg] || T.en;
if (T[lg]) document.documentElement.lang = lg;
const hex = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/* Conferência Ed25519 própria (RFC 8032), só para navegador que ainda não a tem. Só confere, não usa segredo nenhum. */
const P = 2n ** 255n - 19n, L = 2n ** 252n + 27742317777372353535851937790883648493n;
const mod = (a, m = P) => ((a % m) + m) % m;
function pot(b, e, m = P) { let r = 1n; for (b = mod(b, m); e; e >>= 1n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; } return r; }
const D = mod(-121665n * pot(121666n, P - 2n)), I = pot(2n, (P - 1n) / 4n);
const numero = (b) => b.reduceRight((a, x) => (a << 8n) | BigInt(x), 0n);
function ponto(b) {
  let y = numero(b); const sinal = y >> 255n; y &= (1n << 255n) - 1n;
  if (y >= P) return null;
  const x2 = mod((y * y - 1n) * pot(D * y * y + 1n, P - 2n));
  let x = pot(x2, (P + 3n) / 8n);
  if (mod(x * x - x2)) x = mod(x * I);
  if (mod(x * x - x2) || (!x && sinal)) return null;
  if ((x & 1n) !== sinal) x = mod(-x);
  return [x, y, 1n, mod(x * y)];
}
function soma(p, q) {
  const a = mod((p[1] - p[0]) * (q[1] - q[0])), b = mod((p[1] + p[0]) * (q[1] + q[0])), c = mod(2n * p[3] * q[3] * D), d = mod(2n * p[2] * q[2]);
  const e = b - a, f = d - c, g = d + c, h = b + a;
  return [mod(e * f), mod(g * h), mod(f * g), mod(e * h)];
}
function vezes(n, p) { let r = [0n, 1n, 1n, 0n]; for (; n; n >>= 1n) { if (n & 1n) r = soma(r, p); p = soma(p, p); } return r; }
async function conferePropria(chave, ass, msg) {
  if (ass.length !== 64) return false;
  const A = ponto(chave), R = ponto(ass.slice(0, 32)), s = numero(ass.slice(32));
  if (!A || !R || s >= L) return false;
  const k = mod(numero(new Uint8Array(await crypto.subtle.digest("SHA-512", new Uint8Array([...ass.slice(0, 32), ...chave, ...msg])))), L);
  const G = ponto(hex("5866666666666666666666666666666666666666666666666666666666666666"));
  const e = vezes(s, G), d = soma(R, vezes(k, A));
  return !mod(e[0] * d[2] - d[0] * e[2]) && !mod(e[1] * d[2] - d[1] * e[2]);
}
async function confere(chave, ass, msg) {
  let k;
  try { k = await crypto.subtle.importKey("raw", chave, { name: "Ed25519" }, false, ["verify"]); } catch (e) { return conferePropria(chave, ass, msg); }
  return crypto.subtle.verify({ name: "Ed25519" }, k, ass, msg);
}
async function servidor() {
  const c = new AbortController(), tempo = setTimeout(() => c.abort(), 12000);
  let linhas;
  try { linhas = (await (await fetch(SEMENTE, { cache: "no-store", credentials: "omit", signal: c.signal })).text()).trim().split("\n").reverse(); } finally { clearTimeout(tempo); }
  for (const l of linhas.slice(0, 30)) {
    try {
      const e = JSON.parse(JSON.parse(l).message);
      if (!(await confere(hex(CHAVE), b64(e.s), new TextEncoder().encode(e.p)))) continue;
      const u = JSON.parse(e.p).url || "";
      if (/^https:\/\/[a-z0-9.-]+$/i.test(u)) return u;
    } catch (x) { /* mensagem que não é nossa */ }
  }
  return null;
}
async function abrir() {
  const chave = location.hash.slice(1), msg = document.getElementById("t"), b = document.getElementById("b");
  b.hidden = true;
  if (!/^[a-z0-9]{12}\.[A-Za-z0-9_-]{20,40}$/.test(chave)) { msg.textContent = t[3]; return; }
  msg.textContent = t[0];
  let u = null;
  try { u = await servidor(); } catch (e) { /* sem conexão */ }
  if (u) { location.replace(u + (location.search === "?equipe" ? "/equipe#" : "/mesa#") + chave); return; }
  msg.textContent = t[1]; b.textContent = t[2]; b.hidden = false; b.onclick = abrir;
}
if (typeof document !== "undefined" && document.getElementById("t")) abrir();
