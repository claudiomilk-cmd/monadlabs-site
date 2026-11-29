/* MONAD — contador de acessos SEM rastreio (29/11/2026).
   Só soma +1 por página e idioma (e +1 quando alguém clica em baixar). Não usa cookie, não guarda nada no
   navegador, não manda identificador nenhum. O endereço do servidor vem da "semente" assinada (a mesma que o
   app usa) e só é aceito se a assinatura Ed25519 bater com a chave pública do MONAD — endereço falso é ignorado.
   Se algo falhar (navegador antigo, rede bloqueada), simplesmente não conta. */
(function () {
  "use strict";
  var CHAVE = "dc3a1982bbcc654413ed2fbb58852f395311861384894d9c02468cb4f9cb6618";
  var SEMENTE = "https://ntfy.sh/monad-semente-d2b1a57d39c75809/json?poll=1&since=24h";
  if (!window.crypto || !crypto.subtle || !window.fetch || !window.TextEncoder) return;
  var lang = (document.documentElement.lang || "pt").toLowerCase().slice(0, 3).replace(/[^a-z]/g, "");
  var pag = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "").toLowerCase()
    .replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "index";
  var ref = "";
  try { ref = (new URLSearchParams(location.search).get("r") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24); } catch (e) {}
  function hex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function b64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  var servidor = null;
  function acharServidor() {
    if (servidor) return servidor;
    servidor = Promise.all([
      fetch(SEMENTE, { cache: "no-store", credentials: "omit" }).then(function (r) { return r.text(); }),
      crypto.subtle.importKey("raw", hex(CHAVE), { name: "Ed25519" }, false, ["verify"])
    ]).then(function (x) {
      var linhas = x[0].trim().split("\n").reverse(), chave = x[1];
      function tenta(i) {
        if (i >= linhas.length) return null;
        var env;
        try { env = JSON.parse(JSON.parse(linhas[i]).message); } catch (e) { return tenta(i + 1); }
        if (!env || !env.p || !env.s) return tenta(i + 1);
        return crypto.subtle.verify({ name: "Ed25519" }, chave, b64(env.s), new TextEncoder().encode(env.p))
          .then(function (ok) {
            if (!ok) return tenta(i + 1);
            var u = JSON.parse(env.p).url || "";
            return /^https:\/\/[a-z0-9.-]+$/i.test(u) ? u : tenta(i + 1);
          }, function () { return tenta(i + 1); });
      }
      return tenta(0);
    }).catch(function () { return null; });
    return servidor;
  }
  function contar(evento) {
    acharServidor().then(function (u) {
      if (!u) return;
      fetch(u + "/api/estat/v", {
        method: "POST", mode: "no-cors", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ p: pag, l: lang, r: ref, e: evento })
      }).catch(function () {});
    });
  }
  contar("visita");
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest("a") : null;
    if (a && /\.apk|\.deb|\.AppImage|\/ipfs\/|releases\/download/i.test(a.href || "")) contar("download");
  }, true);
})();
