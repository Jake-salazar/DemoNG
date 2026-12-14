/* Golden Hero — front-end behaviour. No dependencies. */
(function () {
  "use strict";

  var doc = document, root = doc.documentElement;
  var ROOT = root.getAttribute("data-root") || "./";
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  /* ---------- toasts ---------- */
  function toast(msg, isError) {
    var box = $("[data-toasts]"); if (!box) return;
    var el = doc.createElement("div");
    el.className = "toast" + (isError ? " is-error" : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 5200);
  }

  /* ---------- Hong Kong clock ---------- */
  function tick() {
    var now = new Date();
    var time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hong_Kong", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
    var day = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hong_Kong", weekday: "long", day: "numeric", month: "long" }).format(now);
    $$("[data-hk-clock]").forEach(function (t) { t.textContent = time; });
    $$("[data-hk-day]").forEach(function (t) { t.textContent = day; });
  }
  tick(); setInterval(tick, 20000);
  /* small analogue dial beside the Hong Kong time (UTC+8, no daylight saving) */
  var dial = $("[data-hk-dial]");
  if (dial) {
    var t0 = Math.floor(Date.now() / 1000), hands = { h: $(".h", dial), m: $(".m", dial), s: $(".s", dial) };
    var setHands = function () {
      var sec = Math.floor(Date.now() / 1000), hk = sec + 8 * 3600;
      hands.h.style.transform = "rotate(" + ((hk % 43200) / 120).toFixed(2) + "deg)";
      hands.m.style.transform = "rotate(" + ((hk % 3600) / 10).toFixed(2) + "deg)";
      hands.s.style.transform = "rotate(" + ((t0 % 60) + (sec - t0)) * 6 + "deg)";
    };
    setHands(); setInterval(setHands, reduced ? 20000 : 1000);
  }
  $$("[data-year]").forEach(function (y) { y.textContent = new Date().getFullYear(); });

  /* ---------- job application form (used in the dialog and on its own page) ---------- */
  var ROLES = ["Market Research Analyst", "Consultant / Sr. Consultant", "Client / Business Development Manager", "Open application"];
  function applyFormHTML(p) {
    return '' +
      '<form class="form" data-form="application" novalidate>' +
      '<div class="field"><label for="' + p + '-name">Name</label><input class="input" id="' + p + '-name" name="name" type="text" autocomplete="given-name" required data-label="name"></div>' +
      '<div class="field"><label for="' + p + '-surname">Surname</label><input class="input" id="' + p + '-surname" name="surname" type="text" autocomplete="family-name" required data-label="surname"></div>' +
      '<div class="field"><label for="' + p + '-email">Email</label><input class="input" id="' + p + '-email" name="email" type="email" autocomplete="email" required data-label="email address"></div>' +
      '<div class="field"><label for="' + p + '-phone">Phone</label><input class="input" id="' + p + '-phone" name="phone" type="tel" autocomplete="tel" required data-label="phone number"></div>' +
      '<div class="field field--full"><label for="' + p + '-role">Role</label><select class="input" id="' + p + '-role" name="role" required data-label="role">' +
      '<option value="">Choose a role</option>' + ROLES.map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + '</select></div>' +
      '<div class="field field--full"><label for="' + p + '-message">Message <span class="opt">(optional)</span></label><textarea class="input" id="' + p + '-message" name="message" rows="4" maxlength="3000"></textarea></div>' +
      '<div class="field field--full"><span class="label" id="' + p + '-cv-l" style="color:var(--on-light-muted)">Upload your CV</span>' +
      '<div class="file"><input type="file" id="' + p + '-cv" name="cv" accept=".pdf,.doc,.docx,.rtf,.txt" required data-label="CV" data-max-mb="5" aria-labelledby="' + p + '-cv-l ' + p + '-cv-btn" aria-describedby="' + p + '-cv-hint">' +
      '<label class="btn btn--line btn--sm" id="' + p + '-cv-btn" for="' + p + '-cv">Choose file</label><span id="' + p + '-cv-hint" data-file-name>PDF or Word, up to 5 MB</span></div></div>' +
      '<div class="check"><input type="checkbox" name="consent" id="' + p + '-consent" required data-label="consent"><label for="' + p + '-consent">I have read and agree with Golden Hero Ltd\'s <a href="' + ROOT + 'privacy-policy/" target="_blank" rel="noopener">privacy policy</a> and <a href="' + ROOT + 'terms-of-use/" target="_blank" rel="noopener">terms of use</a>.</label></div>' +
      '<div class="hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="form__foot"><small>Your CV is used only to evaluate your application.</small>' +
      '<button class="btn btn--ink" type="submit">Send your application <svg aria-hidden="true"><use href="#i-arrow"/></svg></button></div>' +
      '</form>';
  }
  $$("[data-apply-form]").forEach(function (slot) { slot.innerHTML = applyFormHTML(slot.getAttribute("data-apply-form")); });
  function setRole(scope, role) {
    var sel = $('select[name="role"]', scope);
    if (sel && role && ROLES.indexOf(role) > -1) sel.value = role;
  }
  var qsRole = new URLSearchParams(location.search).get("role");
  if (qsRole) setRole($("main"), qsRole);

  /* ---------- dialogs ---------- */
  var lastTrigger = null;
  function openDialog(name, trigger) {
    var dlg = doc.getElementById("dlg-" + name);
    if (!dlg || typeof dlg.showModal !== "function") return false;
    $$("dialog[open]").forEach(function (d) { d.close(); });
    lastTrigger = trigger || null;
    if (name === "assessment") {
      var area = trigger && trigger.getAttribute("data-area");
      if (area) $$('input[name="areas"]', dlg).forEach(function (c) { if (c.value === area) c.checked = true; });
    }
    if (name === "apply") setRole(dlg, trigger && trigger.getAttribute("data-role"));
    if (name === "cookie-prefs") {
      var c = readConsent() || {};
      $$("[data-cookie-form] input[name]", dlg).forEach(function (i) { i.checked = !!c[i.name]; });
    }
    dlg.showModal();
    root.style.overflow = "hidden";
    return true;
  }
  doc.addEventListener("click", function (e) {
    var opener = e.target.closest("[data-open]");
    if (opener) {
      if (openDialog(opener.getAttribute("data-open"), opener)) e.preventDefault();
      return;
    }
    var closer = e.target.closest("[data-close]");
    if (closer) {
      var d = closer.closest("dialog"), hash = closer.tagName === "A" && closer.hash;
      if (hash) lastTrigger = null; /* a menu link: focus goes to the section, not back to the menu button */
      if (d) d.close();
      if (hash) {
        var target = doc.getElementById(hash.slice(1));
        if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
      }
      return;
    }
    if (e.target.tagName === "DIALOG" && e.target.classList.contains("dialog")) e.target.close(); /* backdrop click */
  });
  $$("dialog").forEach(function (d) {
    d.addEventListener("close", function () {
      if (!$("dialog[open]")) root.style.overflow = "";
      if (lastTrigger && doc.contains(lastTrigger) && !$("dialog[open]")) { try { lastTrigger.focus({ preventScroll: true }); } catch (e) {} }
    });
  });

  /* ---------- cookie consent ---------- */
  var CK = "gh.consent.v1";
  function readConsent() { try { return JSON.parse(localStorage.getItem(CK)); } catch (e) { return null; } }
  function saveConsent(c) {
    c.savedAt = new Date().toISOString();
    try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) {}
    var b = $("[data-cookie-banner]"), wasOpen = b && !b.hidden;
    if (wasOpen && lastTrigger && b.contains(lastTrigger)) lastTrigger = null;
    var d = doc.getElementById("dlg-cookie-prefs"); if (d && d.open) d.close();
    if (b) b.hidden = true;
    reserveForBanner();
    if (wasOpen && (doc.activeElement === doc.body || b.contains(doc.activeElement))) {
      var m = doc.getElementById("main"); if (m) { m.tabIndex = -1; m.focus({ preventScroll: true }); }
    }
    toast("Cookie choice saved. You can change it from the footer.");
  }
  var banner = $("[data-cookie-banner]");
  /* keep the fixed banner from covering whatever has keyboard focus */
  function reserveForBanner() {
    if (banner && !banner.hidden) root.style.setProperty("--cookie-h", (banner.offsetHeight + 16) + "px");
    else root.style.removeProperty("--cookie-h");
  }
  if (banner && !readConsent()) setTimeout(function () { banner.hidden = false; reserveForBanner(); }, 900);
  addEventListener("resize", reserveForBanner);
  doc.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cookie]"); if (!b) return;
    var all = b.getAttribute("data-cookie") === "all";
    saveConsent({ necessary: true, analytics: all, marketing: all });
  });
  var cform = $("[data-cookie-form]");
  if (cform) cform.addEventListener("submit", function (e) {
    e.preventDefault();
    saveConsent({ necessary: true, analytics: cform.analytics.checked, marketing: cform.marketing.checked });
  });

  /* ---------- form validation + submit ---------- */
  function errEl(input) {
    var id = input.id + "-err", el = doc.getElementById(id);
    if (!el) {
      el = doc.createElement("p"); el.className = "err"; el.id = id;
      var host = input.closest(".field, .check") || input.parentNode;
      host.appendChild(el);
      input.setAttribute("aria-describedby", ((input.getAttribute("aria-describedby") || "") + " " + id).trim());
    }
    return el;
  }
  function check(input) {
    var label = input.getAttribute("data-label") || "this field", msg = "";
    var v = input.type === "checkbox" ? input.checked : input.type === "file" ? input.files.length : input.value.trim();
    if (input.required && !v) {
      msg = input.type === "checkbox" ? "Please tick the box to continue." :
            input.type === "file" ? "Attach your CV." :
            input.tagName === "SELECT" ? "Choose your " + label + "." : "Enter your " + label + ".";
    } else if (input.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      msg = "That email address does not look right. Check for a missing @ or domain.";
    } else if (input.type === "tel" && v && !/^[+()\d][\d\s().-]{5,}$/.test(v)) {
      msg = "Use digits only, with an optional + country code.";
    } else if (input.type === "file" && v) {
      var max = parseFloat(input.getAttribute("data-max-mb") || "5");
      if (input.files[0].size > max * 1048576) msg = "That file is larger than " + max + " MB. Attach a smaller one.";
    } else if (input.type === "date" && v && input.min && v < input.min) {
      msg = "Pick a date from today onwards.";
    }
    var el = errEl(input);
    el.textContent = msg;
    if (msg) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    return !msg;
  }
  function validate(scope) {
    var ok = true, first = null;
    $$("input, select, textarea", scope).forEach(function (i) {
      if (i.disabled || i.name === "website" || i.name === "areas") return;
      if (!check(i)) { ok = false; first = first || i; }
    });
    $$("[data-require-one]", scope).forEach(function (g) {
      var any = $$("input:checked", g).length > 0;
      var e = g.parentNode.querySelector("[data-group-err]");
      if (e) e.textContent = any ? "" : g.getAttribute("data-require-one");
      if (!any) { ok = false; first = first || $("input", g); }
    });
    if (first) first.focus();
    return ok;
  }
  function collect(form) {
    var data = {};
    $$("input, select, textarea", form).forEach(function (i) {
      if (!i.name || i.name === "website" || i.type === "file") return;
      if (i.type === "checkbox") {
        if (i.name === "areas") { if (i.checked) (data.areas = data.areas || []).push(i.value); }
        else data[i.name] = i.checked;
      } else data[i.name] = i.value.trim();
    });
    return data;
  }

  var COPY = {
    enquiry: { title: "Thank you. Your request is with us.", body: "One of our colleagues will get back to you as soon as possible." },
    assessment: { title: "Your assessment request is in.", body: "We will confirm the call by email." },
    application: { title: "Application received.", body: "Thank you for your interest in joining Golden Hero. We will be in touch if your profile matches the role." }
  };

  function bindForm(form) {
    var type = form.getAttribute("data-form");
    $$("[data-min-today]", form).forEach(function (d) {
      d.min = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(new Date());
    });
    form.addEventListener("focusout", function (e) {
      var t = e.target;
      /* wait a beat: showing or clearing a message shifts the layout, which would otherwise swallow the click that caused the blur */
      if (t.matches && t.matches("input, select, textarea") && t.type !== "checkbox" && t.type !== "file" && t.name !== "website" && (t.value || t.hasAttribute("aria-invalid"))) setTimeout(function () { check(t); }, 250);
    });
    form.addEventListener("change", function (e) {
      var t = e.target;
      if (t.type === "file") {
        var n = $("[data-file-name]", form);
        if (n) n.textContent = t.files.length ? t.files[0].name + " (" + Math.max(1, Math.round(t.files[0].size / 1024)) + " KB)" : "PDF or Word, up to 5 MB";
        check(t);
      }
      if (t.type === "checkbox" && t.name !== "areas" && t.required) check(t);
      if (t.name === "areas") { var ge = $("[data-group-err]", form); if (ge) ge.textContent = ""; }
    });

    /* multi-step */
    var panels = $$("[data-panel]", form), step = 0;
    function show(n, focus) {
      step = n;
      panels.forEach(function (p, i) { p.hidden = i !== n; });
      $$(".steps li", form).forEach(function (li, i) { li.classList.toggle("is-done", i <= n); });
      var sl = $("[data-step-label]", form); if (sl) sl.textContent = "Step " + (n + 1) + " of " + panels.length;
      if (focus) { var f = $("input, select, textarea", panels[n]); if (f) f.focus(); }
    }
    if (panels.length) {
      show(0);
      form.addEventListener("click", function (e) {
        if (e.target.closest("[data-next]")) { if (validate(panels[step])) show(step + 1, true); }
        if (e.target.closest("[data-back]")) show(step - 1, true);
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validate(panels.length ? panels[step] : form)) return;
      if (form.website && form.website.value) { /* honeypot */
        toast("We could not send that. Email info@golden-hero.com instead.", true); return;
      }
      var btn = $('button[type="submit"]', form), old = btn.innerHTML;
      btn.disabled = true; btn.textContent = "Sending…";
      var fileInput = $('input[type="file"]', form);
      var file = fileInput && fileInput.files[0] ? fileInput.files[0] : null;
      var data = collect(form);
      data.page = location.pathname;
      window.GHStore.save(type, data, file).then(function (rec) {
        var c = COPY[type];
        var done = doc.createElement("div");
        done.className = "sent"; done.tabIndex = -1;
        done.innerHTML = '<span class="ref">Ref ' + esc(rec.ref) + '</span><h3>' + c.title + '</h3><p>' + c.body + '</p>' +
          '<p style="font-size:.875rem;opacity:.8">Concept preview: this was saved to the demo inbox and nothing was sent to Golden Hero.</p>' +
          '<div class="actions"><button type="button" class="btn ' + (form.closest(".on-light") ? "btn--ink" : "") + ' btn--sm" data-again>Send another</button>' +
          '<a class="btn ' + (form.closest(".on-light") ? "btn--line" : "btn--ghost") + ' btn--sm" href="' + ROOT + 'admin/">See it in the back office</a></div>';
        form.hidden = true;
        form.parentNode.insertBefore(done, form.nextSibling);
        done.focus();
        toast("Saved. Reference " + rec.ref + ".");
        $("[data-again]", done).addEventListener("click", function () {
          done.remove(); form.reset(); form.hidden = false;
          var n = $("[data-file-name]", form); if (n) n.textContent = "PDF or Word, up to 5 MB";
          if (panels.length) show(0, true); else { var f = $("input", form); if (f) f.focus(); }
        });
      }).catch(function (err) {
        toast("We could not save that. " + (err && err.message ? err.message : "Try again in a moment."), true);
      }).then(function () { btn.disabled = false; btn.innerHTML = old; });
    });
  }
  $$("form[data-form]").forEach(bindForm);

  /* ---------- motion: spinning ring, drifting strip, method rail ---------- */
  var ringSpin = $("[data-ring-spin]"), strip = $("[data-ticker]"), method = $("[data-method]"), motionBtns = $$("[data-motion]");
  var MK = "gh.motion", motionOn = true;
  try { motionOn = localStorage.getItem(MK) !== "off"; } catch (e) {}

  /* the strip: content is doubled so it can loop; base drift plus a push from scrolling */
  var stripX = 0, period = 0, stripSeen = false, lastY = window.scrollY, lastT = 0;
  if (strip && !reduced) {
    strip.innerHTML += strip.innerHTML;
    var measure = function () { period = (strip.scrollWidth + parseFloat(getComputedStyle(strip).columnGap || 0)) / 2; };
    measure(); addEventListener("resize", measure);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(measure);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { stripSeen = en[0].isIntersecting; }).observe(strip.parentNode); else stripSeen = true;
    var frame = function (t) {
      var dt = Math.min(64, t - (lastT || t)), dy = window.scrollY - lastY;
      lastT = t; lastY = window.scrollY;
      if (motionOn && stripSeen && period) {
        stripX = (((stripX + dt * 0.04 + dy * 0.7) % period) + period) % period;
        strip.style.transform = "translate3d(" + (-stripX).toFixed(1) + "px,0,0)";
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  function setMotion(on) {
    motionOn = on;
    root.classList.toggle("motion-off", !on);
    motionBtns.forEach(function (b) { b.setAttribute("aria-pressed", on ? "false" : "true"); b.textContent = on ? "Pause motion" : "Play motion"; });
    try { localStorage.setItem(MK, on ? "on" : "off"); } catch (e) {}
    if (window.GHReady) onScroll();
  }
  if (motionBtns.length && !reduced) {
    setMotion(motionOn);
    motionBtns.forEach(function (b) { b.hidden = false; b.addEventListener("click", function () { setMotion(!motionOn); }); });
  } else if (!motionOn && !reduced) root.classList.add("motion-off");

  /* the hero mark leans a few pixels away from the pointer */
  var hero = $(".hero"), heroRing = $(".hero__ring");
  if (hero && heroRing && !reduced && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    hero.addEventListener("pointermove", function (e) {
      if (!motionOn) return;
      var r = hero.getBoundingClientRect();
      heroRing.style.setProperty("--px", (((e.clientX - r.left) / r.width - 0.5) * -26).toFixed(1) + "px");
      heroRing.style.setProperty("--py", (((e.clientY - r.top) / r.height - 0.5) * -18).toFixed(1) + "px");
    });
    hero.addEventListener("pointerleave", function () { heroRing.style.setProperty("--px", "0px"); heroRing.style.setProperty("--py", "0px"); });
  }

  /* the pull quote arrives a word at a time */
  $$("blockquote[data-reveal]").forEach(function (q) {
    if (reduced || q.children.length) return;
    var words = q.textContent.trim().split(/\s+/);
    q.textContent = "";
    words.forEach(function (w, i) {
      var sp = doc.createElement("span"); sp.className = "w"; sp.style.setProperty("--i", i); sp.textContent = w;
      q.appendChild(sp); if (i < words.length - 1) q.appendChild(doc.createTextNode(" "));
    });
    q.classList.add("words");
  });

  var figs = $$(".service__fig");
  /* value cards: lit on hover where there is a pointer, otherwise the one nearest the middle of the screen */
  var values = $$("[data-value]"), canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (canHover) values.forEach(function (v) {
    v.addEventListener("pointerenter", function () { v.classList.add("is-lit"); });
    v.addEventListener("pointerleave", function () { v.classList.remove("is-lit"); });
  });
  var ticking = false, progress = $("[data-progress]"), brandRing = $(".header .brand__ring");
  function onScroll() {
    ticking = false;
    if (reduced) return;
    var y = window.scrollY;
    if (progress) progress.style.transform = "scaleX(" + Math.min(1, y / Math.max(1, doc.documentElement.scrollHeight - innerHeight)).toFixed(4) + ")";
    if (brandRing && motionOn) brandRing.style.setProperty("--sr", (y * 0.12).toFixed(1) + "deg");
    if (values.length && !canHover) {
      var best = null, bd = 1e9;
      if (motionOn) values.forEach(function (v) {
        var r = v.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - innerHeight * 0.48);
        if (d < bd) { bd = d; best = v; }
      });
      values.forEach(function (v) { v.classList.toggle("is-lit", v === best && bd < innerHeight * 0.32); });
    }
    /* service icons: --p draws the icon as it comes up the screen, --q keeps counting so the gears keep turning */
    figs.forEach(function (f) {
      if (!motionOn) { f.style.setProperty("--p", "1"); return; }
      var r = f.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      var q = (innerHeight - r.top) / innerHeight;
      f.style.setProperty("--q", q.toFixed(3));
      f.style.setProperty("--p", Math.max(0, Math.min(1, (q - 0.12) / (f.classList.contains("value__fig") ? 0.3 : 0.45))).toFixed(3));
    });
    if (ringSpin && motionOn && y < innerHeight * 1.8) ringSpin.style.transform = "rotate(" + (y * 0.12).toFixed(2) + "deg)";
    if (method) {
      var r = method.getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (innerHeight * 0.8 - r.top) / (r.height + innerHeight * 0.25)));
      method.style.setProperty("--p", p.toFixed(3));
      var steps = $$(".step", method);
      steps.forEach(function (s, i) { s.classList.toggle("is-on", p >= (i / steps.length) + 0.02); });
    }
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);
  if (reduced) $$(".step").forEach(function (s) { s.classList.add("is-on"); });

  /* ---------- reveals, services index, nav state ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$("[data-reveal], [data-stagger], .service").forEach(function (el) { io.observe(el); });

    var num = $("[data-service-num]"), toc = $$(".services__toc a");
    if (num) {
      var so = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var n = en.target.getAttribute("data-service");
          if (num.textContent !== n) {
            num.innerHTML = "<b>" + n + "</b>";
            if (!reduced && num.firstChild.animate) num.firstChild.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.7,.1,1)" });
          }
          toc.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id); });
        });
      }, { rootMargin: "-40% 0px -55% 0px" });
      $$("[data-service]").forEach(function (s) { so.observe(s); });
    }

    var navLinks = $$(".nav a");
    var no = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) {
          if (a.getAttribute("href").split("#")[1] === en.target.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach(function (s) { no.observe(s); });
  } else {
    $$("[data-reveal], [data-stagger], .service").forEach(function (el) { el.classList.add("is-in"); });
  }

  window.GHReady = true;
  onScroll();
})();
