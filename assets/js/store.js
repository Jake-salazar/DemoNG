/* Golden Hero — submission store.
   Talks to the Node back end (server/server.js) when it is running and falls
   back to this browser's localStorage on static hosting such as GitHub Pages. */
(function () {
  "use strict";

  var KEY = "gh.submissions.v1";
  var ROOT = document.documentElement.getAttribute("data-root") || "./";
  var modePromise = null;

  function detect() {
    if (!modePromise) {
      modePromise = fetch(ROOT + "api/health", { cache: "no-store" })
        .then(function (r) {
          var json = (r.headers.get("content-type") || "").indexOf("json") > -1;
          return r.ok && json ? r.json() : null;
        })
        .then(function (j) { return j && j.ok ? "server" : "local"; })
        .catch(function () { return "local"; });
    }
    return modePromise;
  }

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  }
  function writeLocal(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
  }

  function makeRef(type) {
    var letter = { enquiry: "E", assessment: "A", application: "C" }[type] || "X";
    var n = Math.floor(1000 + Math.random() * 9000);
    return "GH-" + letter + String(new Date().getFullYear()).slice(2) + "-" + n;
  }
  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function fileToPayload(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve({ name: file.name, size: file.size, type: file.type, base64: String(reader.result).split(",")[1] || "" });
      };
      reader.onerror = function () { reject(new Error("Could not read the file.")); };
      reader.readAsDataURL(file);
    });
  }

  function api(method, path, body, key) {
    var headers = { "content-type": "application/json" };
    if (key) headers["x-admin-key"] = key;
    return fetch(ROOT + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var e = new Error(j.error || "Request failed (" + r.status + ")"); e.status = r.status; throw e; }
          return j;
        });
      });
  }

  /* Save one submission. `type` is enquiry | assessment | application. */
  function save(type, data, file) {
    return detect().then(function (mode) {
      if (mode === "server") {
        var filePromise = file ? fileToPayload(file) : Promise.resolve(null);
        return filePromise.then(function (f) {
          return api("POST", "api/submissions", { type: type, data: data, file: f });
        }).then(function (j) { return j.record; });
      }
      var record = {
        id: makeId(), ref: makeRef(type), type: type, status: "new", note: "",
        createdAt: new Date().toISOString(), data: data,
        file: file ? { name: file.name, size: file.size, stored: false } : null
      };
      var list = readLocal();
      list.push(record);
      writeLocal(list);
      return record;
    });
  }

  function list(key) {
    return detect().then(function (mode) {
      if (mode === "server") return api("GET", "api/submissions", null, key).then(function (j) { return j.records; });
      return readLocal();
    });
  }

  function update(id, patch, key) {
    return detect().then(function (mode) {
      if (mode === "server") return api("PATCH", "api/submissions/" + encodeURIComponent(id), patch, key).then(function (j) { return j.record; });
      var all = readLocal(), found = null;
      all.forEach(function (r) {
        if (r.id === id) {
          if (typeof patch.status === "string") r.status = patch.status;
          if (typeof patch.note === "string") r.note = patch.note;
          found = r;
        }
      });
      writeLocal(all);
      return found;
    });
  }

  function remove(id, key) {
    return detect().then(function (mode) {
      if (mode === "server") return api("DELETE", "api/submissions/" + encodeURIComponent(id), null, key);
      writeLocal(readLocal().filter(function (r) { return r.id !== id; }));
      return { ok: true };
    });
  }

  function login(key) {
    return detect().then(function (mode) {
      if (mode === "server") return api("POST", "api/login", { key: key }).then(function () { return true; });
      /* Static demo: there is no server to check against, so this gate is cosmetic. */
      if (key === "goldenhero") return true;
      throw new Error("That passcode is not right.");
    });
  }

  function downloadFile(record, key) {
    return fetch(ROOT + "api/uploads/" + encodeURIComponent(record.file.stored), { headers: { "x-admin-key": key } })
      .then(function (r) { if (!r.ok) throw new Error("File not found."); return r.blob(); })
      .then(function (blob) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = record.file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      });
  }

  window.GHStore = { mode: detect, save: save, list: list, update: update, remove: remove, login: login, downloadFile: downloadFile, root: ROOT };
})();
