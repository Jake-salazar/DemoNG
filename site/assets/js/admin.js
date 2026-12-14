/* Golden Hero — back office. */
(function () {
  "use strict";
  var doc = document, S = window.GHStore;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  var KEY_SESSION = "gh.admin.key";
  var key = sessionStorage.getItem(KEY_SESSION) || "";
  var records = [], filter = { type: "", status: "", q: "" }, current = null, mode = "local";

  var TYPE = { enquiry: "Enquiry", assessment: "Assessment", application: "Application" };
  var STATUS = { "new": "New", "in-review": "In review", replied: "Replied", archived: "Archived" };
  var LABELS = { name: "Name", surname: "Surname", company: "Company", email: "Email", phone: "Phone", message: "Message", role: "Role", areas: "Areas", size: "Company size", timeline: "Start", challenge: "Challenge", date: "Preferred date", slot: "Preferred time (HKT)", consent: "Agreed to policy", page: "Sent from" };
  var ORDER = ["name", "surname", "company", "email", "phone", "role", "areas", "size", "timeline", "date", "slot", "challenge", "message", "consent", "page"];

  function toast(msg, isError) {
    var el = doc.createElement("div");
    el.className = "toast" + (isError ? " is-error" : "");
    el.textContent = msg;
    $("[data-toasts]").appendChild(el);
    setTimeout(function () { el.remove(); }, 4800);
  }
  function when(iso) {
    var d = new Date(iso), now = new Date(), diff = (now - d) / 1000;
    if (diff < 60) return "Just now";
    if (diff < 3600) return Math.floor(diff / 60) + " min ago";
    if (diff < 86400) return Math.floor(diff / 3600) + " h ago";
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" }).format(d);
  }
  function fullWhen(iso) {
    return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Hong_Kong" }).format(new Date(iso)) + " HKT";
  }
  function who(r) { return [r.data.name, r.data.surname].filter(Boolean).join(" ") || r.data.email || "Unknown"; }
  function what(r) {
    if (r.type === "application") return r.data.role || "Application";
    if (r.type === "assessment") return (r.data.areas || []).join(", ") || "Assessment";
    return r.data.message || "";
  }

  /* ---------- sign in ---------- */
  function showApp() {
    $("[data-gate]").hidden = true; $("[data-app]").hidden = false;
    load();
  }
  $("[data-login]").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = $("#pass"), err = $("#pass-err");
    if (!input.value) { err.textContent = "Enter the passcode."; input.setAttribute("aria-invalid", "true"); input.focus(); return; }
    S.login(input.value).then(function () {
      key = input.value; sessionStorage.setItem(KEY_SESSION, key);
      err.textContent = ""; input.removeAttribute("aria-invalid"); input.value = "";
      showApp();
    }).catch(function (ex) {
      err.textContent = ex.message + " Check it and try again."; input.setAttribute("aria-invalid", "true"); input.select();
    });
  });
  $("[data-signout]").addEventListener("click", function () {
    sessionStorage.removeItem(KEY_SESSION); key = "";
    $("[data-app]").hidden = true; $("[data-gate]").hidden = false; $("#pass").focus();
  });

  /* ---------- data ---------- */
  function load(quiet) {
    return S.list(key).then(function (list) {
      records = list.slice().sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
      render();
      if (quiet === false) toast("Inbox is up to date.");
    }).catch(function (ex) {
      if (ex.status === 401) { $("[data-signout]").click(); return; }
      toast("Could not load the inbox. " + ex.message, true);
    });
  }

  function visible() {
    var q = filter.q.toLowerCase();
    return records.filter(function (r) {
      if (filter.type && r.type !== filter.type) return false;
      if (filter.status && r.status !== filter.status) return false;
      if (!q) return true;
      return (r.ref + " " + JSON.stringify(r.data)).toLowerCase().indexOf(q) > -1;
    });
  }

  function render() {
    var counts = { all: records.length, enquiry: 0, assessment: 0, application: 0, "new": 0, "in-review": 0, replied: 0, archived: 0 }, week = 0;
    var cutoff = Date.now() - 7 * 86400000;
    records.forEach(function (r) {
      counts[r.type] = (counts[r.type] || 0) + 1; counts[r.status] = (counts[r.status] || 0) + 1;
      if (new Date(r.createdAt).getTime() >= cutoff) week++;
    });
    $$("[data-count]").forEach(function (b) { b.textContent = counts[b.getAttribute("data-count")] || 0; });
    $('[data-tile="new"]').textContent = counts["new"];
    $('[data-tile="in-review"]').textContent = counts["in-review"];
    $('[data-tile="week"]').textContent = week;
    $('[data-tile="all"]').textContent = counts.all;

    var rows = visible(), list = $("[data-list]");
    $("[data-showing]").textContent = records.length ? rows.length + " of " + records.length + " shown" : "";
    $("[data-empty]").hidden = records.length > 0;
    $(".main__foot").hidden = records.length === 0;
    if (!records.length) { list.innerHTML = ""; return; }
    if (!rows.length) { list.innerHTML = '<p style="padding:2rem 0;color:var(--on-light-muted)">No entries match these filters. Clear the search or pick another filter.</p>'; return; }
    list.innerHTML = '<div class="list__head" aria-hidden="true"><span>Reference</span><span>Type</span><span>From</span><span>About</span><span>Status</span></div>' +
      rows.map(function (r) {
        return '<button type="button" role="listitem" class="row' + (r.status === "new" ? " is-new" : "") + '" data-id="' + esc(r.id) + '">' +
          '<span class="row__ref">' + esc(r.ref) + '</span>' +
          '<span class="row__type">' + esc(TYPE[r.type] || r.type) + '</span>' +
          '<span class="row__who">' + esc(who(r)) + (r.data.sample ? '<span class="sample">Sample</span>' : "") + '<small>' + esc(r.data.company || r.data.email || "") + '</small></span>' +
          '<span class="row__what">' + esc(what(r)) + '</span>' +
          '<span class="row__meta"><span class="pill"><i class="dot dot--' + esc(r.status) + '"></i>' + esc(STATUS[r.status] || r.status) + '</span><span>' + esc(when(r.createdAt)) + '</span></span>' +
          '</button>';
      }).join("");
  }

  /* ---------- filters ---------- */
  function press(group, btn) { $$("button", group).forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); }); }
  $("[data-type-filters]").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    filter.type = b.getAttribute("data-type"); press(this, b); render();
  });
  $("[data-status-filters]").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    filter.status = b.getAttribute("data-status"); press(this, b); render();
  });
  $("#q").addEventListener("input", function () { filter.q = this.value.trim(); render(); });
  $("[data-refresh]").addEventListener("click", function () { load(false); });

  /* ---------- detail ---------- */
  var dlg = $("#dlg-detail"), lastRow = null;
  $("[data-list]").addEventListener("click", function (e) {
    var row = e.target.closest(".row"); if (!row) return;
    var r = records.filter(function (x) { return x.id === row.getAttribute("data-id"); })[0]; if (!r) return;
    current = r; lastRow = row.getAttribute("data-id");
    $("[data-d-ref]").textContent = r.ref + " · " + (TYPE[r.type] || r.type) + (r.data.sample ? " · Sample" : "");
    $("[data-d-title]").textContent = who(r);
    var html = "<dt>Received</dt><dd>" + esc(fullWhen(r.createdAt)) + "</dd>";
    ORDER.concat(Object.keys(r.data).filter(function (k) { return ORDER.indexOf(k) < 0 && k !== "sample"; })).forEach(function (k) {
      var v = r.data[k]; if (v === undefined || v === "" || v === null) return;
      var out = Array.isArray(v) ? esc(v.join(", ")) : v === true ? "Yes" : v === false ? "No" : esc(v);
      if (k === "email") out = '<a href="mailto:' + esc(v) + '">' + esc(v) + "</a>";
      html += "<dt>" + esc(LABELS[k] || k) + "</dt><dd>" + out + "</dd>";
    });
    if (r.file) {
      html += "<dt>CV</dt><dd>" + esc(r.file.name) + " (" + Math.max(1, Math.round(r.file.size / 1024)) + " KB) " +
        (r.file.stored ? '<button type="button" class="linkish" data-d-file>Download</button>' : '<br><small style="color:var(--on-light-muted)">Demo storage keeps the file name only. Run the server to keep the file itself.</small>') + "</dd>";
    }
    $("[data-d-fields]").innerHTML = html;
    $("#d-status").value = r.status; $("#d-note").value = r.note || "";
    $("[data-d-reply]").innerHTML = r.data.email ? '<span class="label" style="color:var(--on-light-muted)">Reply</span><a class="btn btn--line btn--sm" style="width:fit-content;margin-top:.35rem" href="mailto:' + esc(r.data.email) + "?subject=" + encodeURIComponent("Re: your message to Golden Hero (" + r.ref + ")") + '">Write an email</a>' : "";
    dlg.showModal();
  });
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
    if (e.target.closest("[data-d-file]")) S.downloadFile(current, key).catch(function (ex) { toast(ex.message, true); });
  });
  dlg.addEventListener("close", function () {
    var row = lastRow && $('.row[data-id="' + lastRow + '"]'); if (row) row.focus();
  });
  $("[data-d-save]").addEventListener("click", function () {
    S.update(current.id, { status: $("#d-status").value, note: $("#d-note").value }, key).then(function () {
      dlg.close(); toast("Saved changes to " + current.ref + "."); return load();
    }).catch(function (ex) { toast("Could not save. " + ex.message, true); });
  });
  var delBtn = $("[data-d-delete]"), delArmed = null;
  delBtn.addEventListener("click", function () {
    if (!delArmed) {
      delBtn.textContent = "Click again to delete";
      delArmed = setTimeout(function () { delArmed = null; delBtn.textContent = "Delete entry"; }, 3500);
      return;
    }
    clearTimeout(delArmed); delArmed = null; delBtn.textContent = "Delete entry";
    S.remove(current.id, key).then(function () { dlg.close(); toast("Deleted " + current.ref + "."); return load(); })
      .catch(function (ex) { toast("Could not delete. " + ex.message, true); });
  });

  /* ---------- export ---------- */
  $("[data-export]").addEventListener("click", function () {
    var rows = visible();
    if (!rows.length) { toast("There is nothing to export with these filters.", true); return; }
    var cols = ["ref", "type", "status", "createdAt"].concat(ORDER), q = function (v) { return '"' + String(v == null ? "" : Array.isArray(v) ? v.join("; ") : v).replace(/"/g, '""') + '"'; };
    var csv = cols.concat(["note", "file"]).map(q).join(",") + "\n" + rows.map(function (r) {
      return cols.map(function (c) { return q(c in r ? r[c] : r.data[c]); }).concat([q(r.note), q(r.file ? r.file.name : "")]).join(",");
    }).join("\n");
    var a = doc.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
    a.download = "golden-hero-inbox-" + new Date().toISOString().slice(0, 10) + ".csv";
    doc.body.appendChild(a); a.click(); a.remove();
    toast("Exported " + rows.length + (rows.length === 1 ? " entry." : " entries."));
  });

  /* ---------- samples ---------- */
  var SAMPLES = [
    ["enquiry", { name: "Sample: Alex Wong", company: "Harbour Lane Trading (sample)", email: "alex.wong@example.com", phone: "+852 5550 0101", message: "We are launching a new product line in Q2 and need help with positioning and lead generation.", consent: true }],
    ["assessment", { name: "Sample: Priya Nair", company: "Kowloon Freight Partners (sample)", email: "priya.nair@example.com", areas: ["Sales Strategy", "Sales Process"], size: "51 to 250 people", timeline: "This quarter", challenge: "Pipeline forecasts are off by a wide margin every month.", date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10), slot: "14:00 to 14:30", consent: true }],
    ["application", { name: "Sample: Daniel", surname: "Cheung", email: "daniel.cheung@example.com", phone: "+852 5550 0102", role: "Market Research Analyst", message: "Six years in consumer research across Hong Kong and Singapore.", consent: true }],
    ["enquiry", { name: "Sample: Mei Lin Tan", company: "Lantern Foods (sample)", email: "meilin@example.com", message: "Could you review how our sales and marketing teams hand leads over?", consent: true }],
    ["application", { name: "Sample: Sofia", surname: "Marques", email: "sofia.marques@example.com", phone: "+852 5550 0103", role: "Consultant / Sr. Consultant", message: "", consent: true }]
  ];
  doc.addEventListener("click", function (e) {
    if (!e.target.closest("[data-samples]")) return;
    var chain = Promise.resolve();
    SAMPLES.forEach(function (s) { chain = chain.then(function () { var d = JSON.parse(JSON.stringify(s[1])); d.sample = true; return S.save(s[0], d, null); }); });
    chain.then(function () { toast("Added 5 sample entries."); return load(); }).catch(function (ex) { toast("Could not add samples. " + ex.message, true); });
  });

  /* ---------- boot ---------- */
  $("[data-today]").textContent = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Hong_Kong" }).format(new Date()) + " · Hong Kong";
  S.mode().then(function (m) {
    mode = m;
    $("[data-mode]").textContent = m === "server" ? "Server storage" : "Demo storage";
    $("[data-mode-note]").textContent = m === "server"
      ? "Entries are saved by the server in submissions.txt, one per line."
      : "No server is connected, so entries are kept in this browser only. Run the Node server to save them to submissions.txt.";
    if (m === "server") $("#pass-hint").innerHTML = "Use the passcode set for the server. The default is <code>goldenhero</code>.";
    if (key) S.login(key).then(showApp).catch(function () { sessionStorage.removeItem(KEY_SESSION); });
  });
  addEventListener("storage", function (e) { if (e.key === "gh.submissions.v1" && !$("[data-app]").hidden) load(); });
})();
