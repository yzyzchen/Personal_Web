(function () {
  "use strict";

  const root = document.documentElement;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => [...(el || document).querySelectorAll(sel)];

  /* ---------- Footer year ---------- */
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Theme ---------- */
  const toggle = $(".theme-toggle");
  const themeMeta = $('meta[name="theme-color"]');
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const theme = () => root.dataset.theme || (darkQuery.matches ? "dark" : "light");

  function paintTheme() {
    const dark = theme() === "dark";
    if (toggle) toggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    if (themeMeta) themeMeta.content = getComputedStyle(root).getPropertyValue("--bg").trim();
  }

  if (toggle) {
    toggle.addEventListener("click", () => {
      const next = theme() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
      paintTheme();
    });
  }
  darkQuery.addEventListener("change", paintTheme);
  paintTheme();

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
      const label = media.alt || media.getAttribute("aria-label") || "";
      const text = figure && $("figcaption", figure) ? $("figcaption", figure).textContent.trim() : label;
      button.setAttribute("aria-label", "Enlarge figure: " + text);
      button.addEventListener("click", () => {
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
