(function () {
  "use strict";

  const root = document.documentElement;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => [...(el || document).querySelectorAll(sel)];

  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));

  /* ---------- Footer year ---------- */
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Theme ---------- */
  const toggle = $(".theme-toggle");
  const themeMeta = $('meta[name="theme-color"]');
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const theme = () => root.dataset.theme || (root.dataset.style === "terminal" || darkQuery.matches ? "dark" : "light");   // as in the head of index.html

  function paintTheme() {
    const dark = theme() === "dark";
    root.dataset.mode = dark ? "dark" : "light";
    if (toggle) toggle.setAttribute("aria-label", tr(dark ? "Switch to light theme" : "Switch to dark theme"));
    if (themeMeta) themeMeta.content = getComputedStyle(root).getPropertyValue("--bg").trim();
  }

  // a new look opens as a circle from the button that asked for it
  function unveil(from, change) {
    if (!document.startViewTransition || !root.classList.contains("fx")) { change(); return; }
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("switching");
    const move = document.startViewTransition(change);
    move.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: 520, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
    )).catch(() => { /* skipped: the change is applied anyway */ });
    move.finished.finally(() => root.classList.remove("switching"));
  }

  function flip(e) {
    unveil(e.currentTarget, () => {
      const next = theme() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (err) { /* private mode */ }
      paintTheme();
    });
  }
  if (toggle) toggle.addEventListener("click", flip);
  if ($(".mode-flip")) $(".mode-flip").addEventListener("click", flip);
  darkQuery.addEventListener("change", paintTheme);
  paintTheme();

  /* ---------- Style ---------- */
  const styleButton = $(".style-toggle"), menu = $("#style-menu");
  if (styleButton && menu) {
    const open = (on) => { menu.hidden = !on; styleButton.setAttribute("aria-expanded", on); };
    const radios = $$("input", menu);
    radios.forEach((radio) => {
      radio.checked = radio.value === (root.dataset.style || "paper");
      radio.addEventListener("change", () => unveil(styleButton, () => {
        if (radio.value === "paper") delete root.dataset.style; else root.dataset.style = radio.value;
        try { localStorage.setItem("style", radio.value); } catch (e) { /* private mode */ }
        paintTheme();
        document.dispatchEvent(new Event("stylechange"));
      }));
    });
    styleButton.addEventListener("click", () => { open(menu.hidden); if (!menu.hidden) $("input:checked", menu).focus({ preventScroll: true }); });
    document.addEventListener("pointerdown", (e) => { if (!menu.hidden && !e.target.closest(".style-pick")) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { open(false); styleButton.focus(); } });
  }

  /* ---------- Language ---------- */
  const langButton = $(".lang-toggle");
  if (langButton && window.I18n) {
    const paintLang = () => {
      const zh = window.I18n.lang === "zh";
      langButton.textContent = zh ? "EN" : "中";
      langButton.lang = zh ? "en" : "zh-Hans";
      langButton.setAttribute("aria-label", zh ? "Switch to English" : "切换到中文");
      paintTheme();
    };
    langButton.addEventListener("click", () => window.I18n.set(window.I18n.lang === "zh" ? "en" : "zh"));
    document.addEventListener("langchange", paintLang);
    paintLang();
  }

  /* ---------- Nav: hairline once scrolled, marker on the section in view ---------- */
  const header = $(".nav");
  const links = $$(".nav-links a");
  const sections = links.map((a) => $(a.getAttribute("href")));

  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 8);
    const y = window.scrollY + window.innerHeight * 0.35;
    let current = null;
    for (const s of sections) if (s && s.offsetTop <= y) current = s;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = sections[sections.length - 1];
    }
    links.forEach((a) => {
      const on = !!current && a.getAttribute("href") === "#" + current.id;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Scroll reveal ----------
     Anything at or above the bottom of the viewport is revealed, so fast
     scrolls and nav jumps never leave a section hidden. */
  let pending = $$(".reveal");
  let ticking = false;
  function reveal() {
    ticking = false;
    const limit = window.innerHeight * 0.94;
    pending = pending.filter((el) => {
      if (el.getBoundingClientRect().top < limit) { el.classList.add("visible"); return false; }
      return true;
    });
    if (!pending.length) window.removeEventListener("scroll", queueReveal);
  }
  function queueReveal() {
    if (!ticking) { ticking = true; requestAnimationFrame(reveal); }
  }
  window.addEventListener("scroll", queueReveal, { passive: true });
  window.addEventListener("resize", queueReveal);
  window.addEventListener("load", reveal);
  reveal();

  /* ---------- Figure clips: play only while on screen ---------- */
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clips = $$("video.shot");
  if (clips.length && "IntersectionObserver" in window) {
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const clip = entry.target;
        if (entry.isIntersecting && !calm.matches) {
          const started = clip.play();
          if (started) started.catch(() => { /* autoplay refused: the poster stays */ });
        } else {
          clip.pause();
        }
      });
    }, { rootMargin: "200px 0px" });
    clips.forEach((clip) => watcher.observe(clip));
  }

  /* ---------- Figures: click to enlarge ---------- */
  const box = $(".lightbox");
  if (box && typeof box.showModal === "function") {
    const slot = $(".lightbox-media", box);
    const caption = $(".lightbox-caption", box);

    // fill the viewport, but never blow a small source up past 2x
    function fit(el, w, h) {
      const scale = Math.min((window.innerWidth * 0.92) / w, (window.innerHeight * 0.8) / h, 2);
      el.style.width = Math.round(w * scale) + "px";
      el.style.aspectRatio = w + " / " + h;
    }

    $$(".zoom").forEach((button) => {
      const media = $("img, video", button);
      const figure = button.closest("figure");
      const name = () => media.alt || media.getAttribute("aria-label") || "";
      const title = () => (figure && $("figcaption", figure) ? $("figcaption", figure).textContent.trim() : name());
      const describe = () => button.setAttribute("aria-label", tr("Enlarge figure: {0}", title()));
      describe();
      document.addEventListener("langchange", describe);
      button.addEventListener("click", () => {
        const label = name(), text = title();
        let big;
        if (media.tagName === "VIDEO") {
          big = document.createElement("video");
          big.src = media.currentSrc || $("source", media).src;
          big.poster = media.poster;
          big.muted = true;
          big.loop = true;
          big.playsInline = true;
          big.controls = true;
          big.autoplay = !calm.matches;
          big.setAttribute("aria-label", label);
        } else {
          big = document.createElement("img");
          big.src = media.currentSrc || media.src;
          big.alt = label;
        }
        fit(big, +media.getAttribute("width"), +media.getAttribute("height"));
        slot.replaceChildren(big);
        caption.textContent = text;
        box.showModal();
      });
    });

    // click anywhere but the player controls to close
    box.addEventListener("click", (e) => { if (e.target.tagName !== "VIDEO") box.close(); });
    box.addEventListener("close", () => slot.replaceChildren());
  }

  /* ---------- Fig. 1: live planner ---------- */
  const canvas = $("#planner");
  if (canvas && window.Planner) {
    window.Planner.mount(canvas, { pointerArea: $(".hero") });
  }

  /* ---------- Figs. 2 to 6: the toys in the experience entries ---------- */
  if (window.Toys) window.Toys.mountAll();
})();
