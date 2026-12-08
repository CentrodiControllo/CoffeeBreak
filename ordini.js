// CoffeeBreak - archivio degli ordini ricevuti (resta nella memoria del telefono).
// Lo usano sia il service worker (quando arriva la notifica) sia la pagina (per mostrarli).
var Ordini = (function () {
  var NOME_DB = "coffeebreak";
  var NOME_STORE = "ordini";
  var MASSIMO = 30;

  function apri() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open(NOME_DB, 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore(NOME_STORE, { keyPath: "id", autoIncrement: true });
      };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
    });
  }

  function tutti(db) {
    return new Promise(function (ok, no) {
      var q = db.transaction(NOME_STORE, "readonly").objectStore(NOME_STORE).getAll();
      q.onsuccess = function () { ok(q.result || []); };
      q.onerror = function () { no(q.error); };
    });
  }

  // Salva un ordine nuovo (se quell'orario non c'e' gia') e tiene solo gli ultimi MASSIMO
  function aggiungi(testo, titolo, quando) {
    quando = quando || Date.now();
    return apri().then(function (db) {
      return tutti(db).then(function (lista) {
        if (lista.some(function (o) { return o.quando === quando; })) return; // gia' salvato
        return new Promise(function (ok, no) {
          var tx = db.transaction(NOME_STORE, "readwrite");
          tx.objectStore(NOME_STORE).add({ testo: testo, titolo: titolo || "CoffeeBreak", quando: quando });
          tx.oncomplete = function () { ok(); };
          tx.onerror = function () { no(tx.error); };
        }).then(function () { return tutti(db); }).then(function (nuova) {
          if (nuova.length <= MASSIMO) return;
          nuova.sort(function (a, b) { return a.id - b.id; });
          var daTogliere = nuova.slice(0, nuova.length - MASSIMO);
          var tx2 = db.transaction(NOME_STORE, "readwrite");
          daTogliere.forEach(function (o) { tx2.objectStore(NOME_STORE).delete(o.id); });
        });
      });
    });
  }

  // Gli ultimi n ordini, dal piu' recente
  function leggi(n) {
    return apri().then(tutti).then(function (lista) {
      lista.sort(function (a, b) { return b.quando - a.quando; });
      return lista.slice(0, n);
    });
  }

  return { aggiungi: aggiungi, leggi: leggi };
})();
