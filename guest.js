/* Who somebody is here, the leaderboards, and the guestbook.

   There are no accounts. The browser makes up a random key and keeps it; with
   it a visitor can sign what they did, take their name off again, or delete a
   note, now or later. Without a name they are a random robot part.

   The server is the one in data-room on <html>. If it does not answer, the
   leaderboards and the guestbook stay hidden.
   Exposes window.Guest = { PARTS, HUES, key(), ask(m), finished(run, game), game(name) }. */
(function () {
  "use strict";

  const root = document.documentElement;
  const PARTS = ["Bolt", "Gear", "Servo", "Lidar", "Gripper", "Encoder", "Rotor", "Bearing", "Spring", "Piston", "Wrench", "Gyro"];
  const HUES = [150, 28, 205, 330, 265, 48, 185, 5, 95, 235, 305, 75];
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = local ? "http://127.0.0.1:8788/guest" : root.dataset.room ? root.dataset.room.replace(/^ws/, "http") + "guest" : "";
  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };

  let mine = null, state = null;
  try { mine = localStorage.getItem("guest"); } catch (e) { /* private mode */ }
  function key() {
    if (!/^[0-9a-f]{32}$/.test(mine || "")) {
      mine = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
      try { localStorage.setItem("guest", mine); } catch (e) { /* good for this visit only */ }
    }
    return mine;
  }
  // plain text keeps the browser from asking permission first (no CORS preflight)
  async function ask(m) {
    if (!API) throw new Error("no server");
    const r = await fetch(API, { method: "POST", body: JSON.stringify(Object.assign(mine ? { key: mine } : {}, m)) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  // tenths are cut, not rounded, so that the clock and the leaderboard agree
  function time(ms) {
    const t = Math.floor(Math.round(ms) / 100) / 10;
    return t < 60 ? t.toFixed(1) + " s" : Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0");
  }
  const day = (at) => new Date(at).toLocaleDateString(root.lang || "en", { year: "numeric", month: "short", day: "numeric" });
  function person(p) {
    const el = make("span", "who" + (p.you ? " is-you" : ""), p.name || tr("Anonymous {0}", tr(PARTS[p.part])));
    if (p.you) el.append(make("small", "", " " + tr(p.wait ? "you, waiting for approval" : "you")));
    return el;
  }

  /* ---- anonymous or by name: the same small form for a run and for a note ---- */
  let forms = 0;
  function choice(open) {
    const box = make("fieldset", "sign-as"), id = "sign" + ++forms;
    box.append(make("legend", "", tr("Show me as")));
    const options = [["", tr("Anonymous")], ["1", tr("My name")]].map(([value, text]) => {
      const label = make("label"), input = make("input");
      Object.assign(input, { type: "radio", name: id, value, checked: !!value === !!open });
      label.append(input, " " + text);
      box.append(label);
      return input;
    });
    const name = make("input", "sign-name");
    Object.assign(name, { type: "text", maxLength: 24, value: state ? state.name : "", placeholder: tr("Your name"), autocomplete: "nickname" });
    name.setAttribute("aria-label", tr("Your name"));
    box.append(name);
    const sync = () => { name.hidden = !options[1].checked; name.required = options[1].checked; };
    box.addEventListener("change", (e) => { sync(); if (e.target === options[1]) name.focus(); });
    sync();
    // the name is only sent, and so only stored, when it is going to be shown
    return { box, read: () => (options[1].checked ? { open: true, name: name.value } : { open: false }) };
  }
  const WHY = { busy: "That is a lot for one day. Please try again tomorrow.", empty: "The note is empty.", yours: "This was signed from another browser." };
  function trouble(el, data) { el.textContent = tr(WHY[data && data.error] || "The server did not answer. Please try again."); }

  function signer(kind, id, open, done) {
    const form = make("form", "sign dyn"), who = choice(open), send = make("button", "fun", tr("Save")), note = make("p", "sign-note");
    send.type = "submit";
    const say = () => { note.textContent = tr(state && state.review ? "Names show up once Joe has approved them. You can change this at any time, from this browser." : "You can change this at any time, from this browser."); };
    say();
    form.append(who.box, send, note);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      send.disabled = true;
      const data = await ask(Object.assign({ do: "sign", kind, id }, who.read())).catch(() => null);
      send.disabled = false;
      if (!data || data.error) { trouble(note, data); return; }
      state = Object.assign(state || {}, data);
      done();
    });
    return form;
  }

  /* ---- the leaderboards: one block per game, each shows one level at a time ---- */
  const boards = [...document.querySelectorAll(".ranks")].map((el) => ({ el, game: el.dataset.game, editing: 0, fresh: 0 }));
  function table(board, title, rows) {
    const box = make("div", "rank"), list = make("ol");
    box.append(make("h4", "", title));
    for (const r of rows) {
      const li = make("li", r.id === board.fresh ? "is-fresh" : ""), names = make("span", "rank-who"), you = r.who.find((p) => p.you);
      r.who.forEach((p, i) => { if (i) names.append(", "); names.append(person(p)); });
      li.append(make("b", "", r.rank), make("span", "rank-time", time(r.ms)), names);
      if (you) {
        const edit = make("button", "rank-edit", tr(board.editing === r.id ? "Cancel" : you.open ? "Change" : "Sign it"));
        edit.type = "button";
        edit.addEventListener("click", () => { board.editing = board.editing === r.id ? 0 : r.id; draw(); });
        li.append(edit);
        if (board.editing === r.id) li.append(signer("run", r.id, you.open || (r.id === board.fresh && !!state.name), () => { board.editing = 0; draw(); }));
      }
      li.title = day(r.at);
      list.append(li);
    }
    box.append(rows.length ? list : make("p", "rank-none", tr("Nobody yet. Be the first.")));
    return box;
  }
  function draw() {
    if (!state) return;
    for (const b of boards) {
      const runs = state.runs[b.game], team = b.game.startsWith("haul");
      b.el.hidden = false;
      b.el.textContent = "";
      b.el.append(table(b, tr(team ? "Fastest alone" : b.game === "hard" ? "Fastest, hard maze" : "Fastest, normal maze"), runs.alone));
      if (team) b.el.append(table(b, tr("Fastest team"), runs.team));
    }
    drawNotes();
  }
  // the level or mode somebody is looking at
  function game(name) {
    const b = boards.find((x) => x.game === name || x.game.replace(/\d$/, "") === name.replace(/\d$/, "") || (!/^haul/.test(x.game) && !/^haul/.test(name)));
    if (!b || b.game === name) return;
    b.game = name; b.editing = 0;
    draw();
  }
  // a run of this visitor made it onto the server: offer to sign it, right under the figure
  async function finished(run, name, data) {
    game(name);
    data = data || (await ask({ do: "list" }).catch(() => null));
    if (!data || data.error || !run) return;
    state = data;
    const b = boards.find((x) => x.game === name), shown = [...state.runs[name].alone, ...state.runs[name].team].some((r) => r.id === run);
    b.fresh = run;
    if (shown) b.editing = run;
    draw();
  }

  /* ---- the guestbook ---- */
  const book = document.getElementById("guestbook");
  const write = book && book.querySelector(".book-form"), wall = book && book.querySelector(".book-notes"), more = book && book.querySelector(".book-more"), said = book && book.querySelector(".book-said");
  let as = null, armed = 0;
  function drawNotes() {
    if (!book) return;
    book.hidden = false;
    if (!as) form();
    wall.textContent = "";
    for (const n of state.notes) {
      const li = make("li", n.hold ? "is-held" : ""), foot = make("p", "note-foot");
      li.style.setProperty("--hue", HUES[n.part]);
      li.append(make("p", "note-text", n.text), foot);
      foot.append(person(n), " · " + day(n.at));
      if (n.hold) foot.append(" · " + tr("only you can see it until Joe approves it"));
      if (n.you) {
        const edit = make("button", "rank-edit", tr(armed === n.id ? "Cancel" : "Change")), bin = make("button", "rank-edit", tr("Delete"));
        edit.type = bin.type = "button";
        edit.addEventListener("click", () => { armed = armed === n.id ? 0 : n.id; drawNotes(); });
        bin.addEventListener("click", async () => { bin.disabled = true; const d = await ask({ do: "unnote", id: n.id }).catch(() => null); if (d && !d.error) { state = d; draw(); } else bin.disabled = false; });
        foot.append(" ", edit, " ", bin);
        if (armed === n.id) li.append(signer("note", n.id, n.open, () => { armed = 0; draw(); }));
      }
      wall.append(li);
    }
    if (!state.notes.length) wall.append(make("li", "rank-none", tr("Nothing here yet. Write the first note.")));
    more.hidden = !state.more;
  }
  function form() {
    const old = as && as.read();
    if (as) as.box.remove();
    as = choice(old && old.open);
    write.querySelector("button").before(as.box);
  }
  if (book) {
    const text = write.querySelector("textarea"), left = write.querySelector(".book-left"), send = write.querySelector("button");
    const count = () => { left.textContent = 280 - [...text.value].length; };
    text.addEventListener("input", count); count();
    write.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!text.value.trim()) { text.focus(); return; }
      key();
      send.disabled = true;
      const data = await ask(Object.assign({ do: "note", text: text.value }, as.read())).catch(() => null);
      send.disabled = false;
      if (!data || data.error) { trouble(said, data); return; }
      state = data; text.value = ""; count(); draw();
      said.textContent = tr(state.review ? "Thank you! Joe reads every note before it goes up." : "Thank you!");
    });
    more.addEventListener("click", async () => {
      const data = await ask({ do: "more", before: state.notes[state.notes.length - 1].id }).catch(() => null);
      if (data && data.notes) { state.notes.push(...data.notes); state.more = data.more; drawNotes(); }
    });
  }

  /* ---- fetched when the visitor comes near ---- */
  async function load() { const data = await ask({ do: "list" }).catch(() => null); if (data && data.runs) { state = data; draw(); } }
  const place = document.getElementById("play");
  if (place && API) {
    const near = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { near.disconnect(); load(); } }, { rootMargin: "900px 0px" });
    near.observe(place);
  }
  document.addEventListener("langchange", () => { if (state) { draw(); if (book) { said.textContent = ""; form(); } } });

  window.Guest = { PARTS, HUES, key, ask, finished, game, time, get state() { return state; } };
})();
