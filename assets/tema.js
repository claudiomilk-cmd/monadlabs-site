// Datas comemorativas (25/12/2026, pedido nº 179): a corujinha veste a roupa do dia. Só olha a data do aparelho de quem
// visita: nada é enviado nem guardado. As mesmas datas estão no app (widgets/coruja.dart) e em iris_mascote.py.
(function () {
  var d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate(), t = "";
  if (md >= 1201 && md <= 1226) t = "natal";
  else if (md >= 1227 || md <= 105) t = "anonovo";
  else if (md >= 1024 && md <= 1031) t = "halloween";
  else if (md >= 210 && md <= 214) t = "amor";
  if (t) document.documentElement.setAttribute("data-tema", t);
})();
