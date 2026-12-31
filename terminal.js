/* What makes the Terminal style a terminal:
     - a prompt in the nav whose path follows the section on screen
     - the command that "printed" each section, typed as it scrolls into view
     - a tmux-like status bar along the bottom
     - a small shell: press / or ` (or click the status bar) and type help
   All of it is hidden by style.css in the other styles. The shell only reads
   this page and presses its buttons; nothing is sent anywhere. */
(function () {
  "use strict";

  const root = document.documentElement;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => [...(el || document).querySelectorAll(sel)];
  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const lively = root.classList.contains("fx");
  const on = () => root.dataset.style === "terminal";
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
  const clean = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const SECTIONS = ["experience", "projects", "skills", "education", "play"];
  const SHORT = { about: "~", experience: "exp", projects: "proj", skills: "skills", education: "edu", play: "play" };
  const COMMANDS = { experience: "cat experience.log", projects: "ls -lt projects/", skills: "pip list", education: "git log --oneline education", play: "ls games/" };

  /* ---- prompt in the nav ---- */
  const brand = $(".nav-brand");
  const path = make("b", null, "~");
  if (brand) {
    const prompt = make("span", "brand-term dyn");
    prompt.setAttribute("aria-hidden", "true");
    prompt.append("joe@yz-c:", path, "$");
    brand.append(prompt);
  }

  /* ---- the command above each section ---- */
  function commandLine(text) {
    const line = make("p", "term-cmd dyn");
    line.setAttribute("aria-hidden", "true");
    line.append(make("span", "ps1", "joe@yz-c:~$"), " ", make("span", "typed", text));
    return line;
  }
  const hero = $(".hero-copy");
  if (hero) {
    // the visitor's own last visit, kept only in this browser
    const login = make("p", "term-cmd term-login dyn");
    let before = null;
    try { before = localStorage.getItem("seen"); localStorage.setItem("seen", String(Date.now())); } catch (e) { /* private mode */ }
    const say = () => { login.textContent = before ? tr("Last login: {0} on ttys001", new Date(+before).toLocaleString(root.lang, { dateStyle: "medium", timeStyle: "short" })) : tr("First login. Welcome! Press / to open the shell."); };
    say();
    document.addEventListener("langchange", say);
    hero.prepend(login, commandLine("whoami"));
  }
  const typing = [];
  for (const id of SECTIONS) {
    const head = $(`#${id} .section-head`);
    if (!head) continue;
    const line = commandLine(COMMANDS[id]);
    head.before(line);
    typing.push(line);
  }
  const like = $("#like .section-head");
  if (like) { const line = commandLine("./like.py"); like.before(line); typing.push(line); }
  if (lively && window.IntersectionObserver) {
    const seen = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      seen.unobserve(en.target);
      const slot = $(".typed", en.target), text = slot.dataset.text;
      let n = 0;
      en.target.classList.add("is-typing");
      (function next() { slot.textContent = text.slice(0, n); if (n++ < text.length) setTimeout(next, 24 + Math.random() * 34); else en.target.classList.remove("is-typing"); })();
    }), { rootMargin: "0px 0px -8% 0px" });
    for (const line of typing) { const slot = $(".typed", line); slot.dataset.text = slot.textContent; slot.textContent = ""; seen.observe(line); }
  }

  /* ---- status bar ---- */
  const bar = make("div", "term-bar dyn");
  const windows = make("nav", "term-wins");
  windows.setAttribute("aria-label", "tmux");
  const tabs = ["about", ...SECTIONS].map((id, i) => {
    const a = make("a");
    a.href = id === "about" ? "#top" : "#" + id;
    a.dataset.id = id;
    a.append(make("span", null, i + ":"), make("span", "long", id === "about" ? "~" : id), make("span", "short", SHORT[id]));
    windows.append(a);
    return a;
  });
  const opener = make("button", "term-open");
  opener.type = "button";
  opener.setAttribute("aria-expanded", "false");
  const clock = make("span", "term-clock");
  bar.append(make("span", "term-host", "[yz-c]"), windows, opener, clock);
  function tick() { clock.textContent = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); }
  tick(); setInterval(tick, 10000);

  function follow() {
    const active = $(".nav-links a.active"), id = active ? active.getAttribute("href").slice(1) : "about";
    path.textContent = id === "about" ? "~" : "~/" + id;
    for (const a of tabs) a.classList.toggle("is-on", a.dataset.id === id);
  }
  window.addEventListener("scroll", () => requestAnimationFrame(follow), { passive: true });
  follow();

  /* ---- the shell ---- */
  const shell = make("section", "term-shell dyn");
  shell.hidden = true;
  const log = make("div", "term-log");
  log.setAttribute("role", "log");
  log.tabIndex = 0;
  const form = make("form", "term-line"), input = make("input");
  Object.assign(input, { type: "text", autocomplete: "off", spellcheck: false });
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("enterkeyhint", "go");
  form.append(make("span", "ps1", "joe@yz-c:~$"), input);
  const close = make("button", "term-close", "×");
  close.type = "button";
  shell.append(close, log, form);
  document.body.append(shell, bar);

  function label() {
    opener.textContent = "";
    opener.append(make("i", null, ">_"), " ", tr("shell"), " ", make("kbd", null, "/"));
    shell.setAttribute("aria-label", tr("Shell"));
    input.setAttribute("aria-label", tr("Type a command"));
    close.setAttribute("aria-label", tr("Close"));
    input.placeholder = tr("try: help");
  }
  label();
  document.addEventListener("langchange", label);

  function print(text, cls) {
    const line = make("div", cls, text);
    log.append(line);
    log.scrollTop = log.scrollHeight;
    return line;
  }
  // a line whose words can be clicked to run something
  function printLinks(items) {
    const line = make("div", "term-items");
    for (const [text, command] of items) {
      const b = make("button", null, text);
      b.type = "button";
      b.addEventListener("click", () => { run(command); input.focus(); });
      line.append(b);
    }
    log.append(line);
    log.scrollTop = log.scrollHeight;
  }

  let greeted = false;
  function open(yes) {
    if (yes && !on()) return;
    shell.hidden = !yes;
    opener.setAttribute("aria-expanded", yes);
    if (!yes) { if (shell.contains(document.activeElement)) opener.focus({ preventScroll: true }); return; }
    if (!greeted) {
      greeted = true;
      print(tr("joesh 1.0 · a tiny shell for this page. Tab completes, ↑ recalls, Esc closes."), "dim");
      printLinks([["help", "help"], ["neofetch", "neofetch"], ["run teleop", "run teleop"], ["knock", "knock"], ["sudo hire joe", "sudo hire joe"]]);
    }
    input.focus({ preventScroll: true });
  }
  opener.addEventListener("click", () => open(shell.hidden));
  close.addEventListener("click", () => open(false));
  shell.addEventListener("click", (e) => { if (e.target === log && !String(getSelection())) input.focus({ preventScroll: true }); });
  document.addEventListener("keydown", (e) => {
    if (!on() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && !shell.hidden) { open(false); return; }
    if ((e.key === "/" || e.key === "`") && !e.target.closest("input, textarea, [contenteditable]") && !$("dialog[open]")) { e.preventDefault(); open(true); }
  });
  document.addEventListener("stylechange", () => { if (!on()) open(false); });

  /* ---- what it can do; every fact is read off the page ---- */
  const go = (el) => el && el.scrollIntoView({ behavior: lively ? "smooth" : "auto", block: "start" });
  const projects = () => $$(".project h3 a").map((a) => ({ name: clean(a), url: a.href, el: a.closest(".project") }));
  const LINKS = { github: "GitHub", linkedin: "LinkedIn", orcid: "ORCID" };
  const linkTo = (name) => $$(".socials a").find((a) => clean(a) === LINKS[name]);
  const TOYS = {
    teleop: ["teleop", "[data-act=drive]"], nut: ["assemble", "[data-job=nut]"], shaft: ["assemble", "[data-job=shaft]"], bumper: ["assemble", "[data-job=bumper]"],
    grocery: ["grocery", "[data-act=spoil]"], poke: ["deform", "[data-act=poke]"], maze: ["maze", "[data-race=normal]"], haul: ["haul", "[data-act=again]"], selfie: [null, ".flow-btn"], intro: [null, ".spec-replay"],
  };
  const STYLES = ["paper", "blueprint", "terminal", "pop"];
  const FILES = { "about.txt": "about", "experience.log": "experience", "skills.txt": "skills", "education.txt": "education" };

  const PROGRAMS = {
    help() {
      const rows = [
        ["ls [projects]", "list what is here"], ["cd <section>", "go to a section"], ["cat <file>", "print a file, such as skills.txt"],
        ["grep <word>", "search the page"], ["open <n | github | linkedin | orcid>", "open a project or profile"],
        ["run <" + Object.keys(TOYS).join(" | ") + ">", "start one of the demos"], ["guestbook", "leave a note, signed or not"], ["who", "see who else is here"], ["knock", "knock the name to pieces"], ["like [how many]", "tighten a nut for this site"],
        ["style <" + STYLES.join(" | ") + ">", "change how the page looks"], ["dark, light", "change the brightness"], ["lang <en | zh>", "change the language"],
        ["whoami, neofetch, date, history, clear, exit", "the usual"],
      ];
      for (const [cmd, what] of rows) { const line = print("", "term-row"); line.append(make("b", null, cmd), make("span", null, tr(what))); }
    },
    ls(args) {
      if (/^(\.\/)?projects\/?$/.test(args[0] || "")) projects().forEach((p, i) => printLinks([[`${String(i + 1).padStart(2)}  ${p.name}`, "cd " + (i + 1)]]));
      else printLinks([...Object.keys(FILES).map((f) => [f, "cat " + f]), ["projects/", "ls projects"]]);
    },
    cd(args) {
      const to = (args[0] || "~").replace(/^~?\/|\/$/g, "").toLowerCase(), n = parseInt(to, 10), list = projects();
      if (to === "~" || to === "" || to === ".." || to === "about") window.scrollTo({ top: 0, behavior: lively ? "smooth" : "auto" });
      else if (SECTIONS.includes(to)) go(document.getElementById(to));
      else if (list[n - 1]) go(list[n - 1].el);
      else print(tr("cd: no such directory: {0}", args[0]), "err");
    },
    cat(args) {
      const file = (args[0] || "").replace(/^\.\//, ""), id = FILES[file] || (Object.values(FILES).includes(file) ? file : null);
      if (id === "about") { print(clean($(".lead"))); print(clean($(".hero-more"))); }
      else if (id === "experience") $$(".role").forEach((r) => { print(`${clean($(".when", r))}  ${clean($("h3", r))}`, "hi"); print("  " + clean($(".role-title", r))); });
      else if (id === "skills") $$(".skill").forEach((r) => { print(clean($("h3", r)), "hi"); print("  " + $$("li", r).map(clean).join("  ")); });
      else if (id === "education") $$(".edu").forEach((r) => { print(`${clean($(".when", r))}  ${clean($("h3", r))}`, "hi"); $$(".edu-body p", r).forEach((p) => print("  " + clean(p))); });
      else print(file ? tr("cat: {0}: no such file", file) : tr("cat: which file? try ls"), "err");
    },
    grep(args) {
      const word = args.join(" ").replace(/^["']|["']$/g, "");
      if (!word) { print(tr("grep: what should I look for?"), "err"); return; }
      const hits = $$(".lead, .hero-more, .pillar-text p, .role-text, .project-text h3, .project-text > p, .keys li, .edu-body p").filter((el) => clean(el).toLowerCase().includes(word.toLowerCase()));
      hits.slice(0, 8).forEach((el) => {
        const text = clean(el), at = text.toLowerCase().indexOf(word.toLowerCase()), from = Math.max(0, at - 30), line = make("div"), b = make("button", "term-hit");
        b.type = "button";
        b.append((from ? "…" : "") + text.slice(from, at), make("mark", null, text.slice(at, at + word.length)), text.slice(at + word.length, at + word.length + 50));
        b.addEventListener("click", () => { el.scrollIntoView({ behavior: lively ? "smooth" : "auto", block: "center" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); });
        line.append(b); log.append(line);
      });
      print(tr("{0} matches", hits.length), "dim");
    },
    open(args) {
      const what = (args[0] || "").toLowerCase(), p = projects()[parseInt(what, 10) - 1], url = p ? p.url : linkTo(what) && linkTo(what).href;
      if (!url) { print(tr("open: try a project number, github, linkedin or orcid"), "err"); return; }
      print(url, "dim");
      window.open(url, "_blank", "noopener");
    },
    run(args) {
      const toy = TOYS[(args[0] || "").replace(/^\.\/|\.py$/g, "")];
      if (!toy) { print(tr("run: pick one of {0}", Object.keys(TOYS).join(", ")), "err"); return; }
      const figure = toy[0] && $(`[data-toy=${toy[0]}]`), button = $(toy[1], figure || document);
      if (figure) figure.scrollIntoView({ behavior: lively ? "smooth" : "auto", block: "start" }); else window.scrollTo({ top: 0, behavior: lively ? "smooth" : "auto" });
      print(tr("[1] started {0}", args[0]), "ok");
      if (/^(teleop|maze|haul)$/.test(args[0])) open(false);        // the figure needs the pointer
      if (args[0] === "teleop" && button.getAttribute("aria-pressed") === "true") return;
      setTimeout(() => button.click(), lively ? 700 : 0);
    },
    like(args) {
      if (!window.Like) { print(tr("like: the counter is not reachable"), "err"); return; }
      const n = Math.min(Math.max(parseInt(args[0], 10) || 1, 1), 50);
      window.Like.press(n);
      $("#like").scrollIntoView({ behavior: lively ? "smooth" : "auto", block: "start" });
      print(tr("+{0}. There is no unlike.", n), "ok");
    },
    unlike() { print(tr("unlike: permission denied. The arm used thread-locker."), "err"); },
    knock() {
      const h1 = $(".hero h1"), name = window.Letters && window.Letters.mount(h1, { area: ".hero" });
      window.scrollTo({ top: 0, behavior: lively ? "smooth" : "auto" });
      if (!name) { print(tr("knock: motion is turned down on this system"), "err"); return; }
      print(tr("Sorry about the mess. The arms will tidy up."), "ok");
      for (let i = 0; i < 24; i++) setTimeout(() => name.knock(i), 500 + i * 45);
    },
    style(args) {
      const radio = STYLES.includes(args[0]) && $(`#style-menu input[value=${args[0]}]`);
      if (radio) radio.click(); else print(tr("style: pick one of {0}", STYLES.join(", ")), "err");
    },
    lang(args) {
      if (args[0] !== "en" && args[0] !== "zh") { print(tr("lang: en or zh"), "err"); return; }
      window.I18n.set(args[0]);
      print(tr("Language set to English."), "ok");
    },
    who() {
      const t = window.Together;
      if (!t || !t.me) print(tr("nobody can be seen from here"), "dim");
      else print(t.count < 2 ? tr("Only you, {0}.", t.me) : tr("{0} here now, {1} at the robot. You are {2}.", t.count, t.drivers, t.me));
    },
    guestbook() {
      const book = $("#guestbook");
      if (!book || book.hidden) { print(tr("guestbook: the server is not reachable"), "err"); return; }
      open(false); go(book);
      setTimeout(() => $("textarea", book).focus({ preventScroll: true }), lively ? 700 : 0);
    },
    whoami() { print(clean($("h1"))); print(clean($(".eyebrow")), "dim"); },
    neofetch() {
      const art = ["    ╭───────╮    ", "    │ ◉   ◉ │    ", "    ╰───┬───╯    ", " ╭──┬───┴───┬──╮ ", " │  │  VLA  │  │ ", " │  ╰───────╯  │ ", " ╰┤           ├╯ "];
      const box = make("div", "term-fetch"), pre = make("pre", null, art.join("\n")), info = make("div");
      pre.setAttribute("aria-hidden", "true");
      const up = Math.round(performance.now() / 1000);
      const rows = [["host", "yz-c.com"], ["role", clean($(".eyebrow"))], ["focus", $$(".focus li").map(clean).join(", ")], ["projects", projects().length], ["skills", $$(".keys li").length], ["uptime", `${Math.floor(up / 60)}m ${up % 60}s`], ["shell", "joesh 1.0"]];
      info.append(make("b", null, "joe@yz-c"));
      for (const [k, v] of rows) { const r = make("div"); r.append(make("b", null, k + ": "), String(v)); info.append(r); }
      const sw = make("div", "term-swatch"); for (let i = 0; i < 6; i++) sw.append(make("i"));
      info.append(sw); box.append(pre, info); log.append(box); log.scrollTop = log.scrollHeight;
    },
    date() { print(new Date().toString()); },
    echo(args) { print(args.join(" ")); },
    history() { past.forEach((c, i) => print(`${String(i + 1).padStart(3)}  ${c}`)); },
    clear() { log.replaceChildren(); },
    exit() { open(false); },
    pwd() { print("/home/joe/" + (path.textContent === "~" ? "" : path.textContent.slice(2))); },
    sudo(args) {
      if (args.join(" ") !== "hire joe") { print(tr("visitor is not in the sudoers file. This incident will be reported to the robot."), "err"); return; }
      print(tr("[sudo] permission granted. Good choice."), "ok");
      printLinks([[tr("open LinkedIn"), "open linkedin"]]);
    },
    rm() { print(tr("guardrail: deny · this shell is read-only"), "err"); },
    vim() { print(tr("You would never get out. Try cat instead."), "err"); },
    dark() { mode("dark"); }, light() { mode("light"); },
  };
  const ALIAS = { "?": "help", man: "help", theme: "style", ll: "ls", quit: "exit", mv: "rm", nano: "vim", emacs: "vim", less: "cat", python: "run" };
  function mode(want) { if (root.dataset.mode !== want) { const b = $(".theme-toggle"); if (b) b.click(); } }

  const past = [];
  let at = 0;
  function run(text) {
    const line = text.trim();
    const echo = print("", "term-echo"); echo.append(make("span", "ps1", "joe@yz-c:" + path.textContent + "$"), " " + line);
    if (!line) return;
    past.push(line); at = past.length;
    const [name, ...args] = line.split(/\s+/), key = ALIAS[name.toLowerCase()] || name.toLowerCase().replace(/^\.\//, "");
    if (Object.hasOwn(PROGRAMS, key)) PROGRAMS[key](args);
    else if (Object.hasOwn(TOYS, key)) PROGRAMS.run([key]);
    else print(tr("{0}: command not found. Try help.", name), "err");
    log.scrollTop = log.scrollHeight;
  }

  // what could come next, for Tab
  function options(words) {
    if (words.length < 2) return Object.keys(PROGRAMS);
    return { cd: SECTIONS, cat: Object.keys(FILES), ls: ["projects"], run: Object.keys(TOYS), style: STYLES, theme: STYLES, lang: ["en", "zh"], open: Object.keys(LINKS), sudo: ["hire joe"] }[words[0]] || [];
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); const text = input.value; input.value = ""; run(text); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (!past.length) return;
      e.preventDefault();
      at = Math.min(Math.max(at + (e.key === "ArrowUp" ? -1 : 1), 0), past.length);
      input.value = past[at] || "";
    } else if (e.key === "Tab" && !e.shiftKey && input.value) {
      e.preventDefault();
      const words = input.value.split(/\s+/), last = words[words.length - 1], hits = options(words).filter((o) => o.startsWith(last));
      if (hits.length === 1) { words[words.length - 1] = hits[0]; input.value = words.join(" ") + (words.length < 2 ? " " : ""); }
      else if (hits.length) print(hits.join("  "), "dim");
    } else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); PROGRAMS.clear(); }
  });
})();
