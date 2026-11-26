/* =============================================================
   Homely — interactions
   Smooth scroll (Lenis) · scroll-driven house tour · reveals
   ============================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, n) => a + (b - a) * n;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);

  /* ---------------- Smooth scroll ---------------- */
  const lenis = window.Lenis && !reduced
    ? new Lenis({ lerp: 0.075, smoothWheel: true, wheelMultiplier: 0.85, touchMultiplier: 1.4 })
    : null;
  if (lenis) lenis.stop();

  const scrollToY = (y, duration = 1.8) => {
    if (lenis) lenis.scrollTo(y, { duration, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  /* ---------------- Preloader (real image progress) ---------------- */
  const loader = $(".loader");
  const loadBar = $(".loader__bar i");
  const tourImgs = $$(".room img");
  let loaded = 0;
  let shown = 0;
  let finished = false;
  let introDone = false;
  const startTime = performance.now();

  tourImgs.forEach((img) => {
    if (img.complete && img.naturalWidth) loaded++;
    else {
      img.addEventListener("load", () => loaded++, { once: true });
      img.addEventListener("error", () => loaded++, { once: true });
    }
  });

  function loaderTick() {
    if (finished) return;
    // Use real progress, but never wait longer than ~5s on a slow connection
    const real = loaded / tourImgs.length;
    const timed = clamp((performance.now() - startTime) / 5000, 0, 1);
    const target = Math.max(real, timed) * 100;
    shown = lerp(shown, target, 0.08);
    if (target >= 100 && shown > 99.2) shown = 100;
    loadBar.style.transform = `scaleX(${shown / 100})`;
    if (shown >= 100 && introDone) return finishLoading();
    requestAnimationFrame(loaderTick);
  }
  requestAnimationFrame(loaderTick);

  /* Opening: photos pop up, then the name, then the centre photo fills the screen */
  const logo = $(".header__logo");
  const word = $(".loader__word");
  const popHero = $(".pop__hero");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = (img, max) => Promise.race([img.decode().catch(() => {}), wait(max)]);

  const placeWord = () => {
    word.style.left = `${(document.documentElement.clientWidth - word.offsetWidth) / 2}px`;
    word.style.top = `${(innerHeight - word.offsetHeight) / 2}px`;
  };
  placeWord();
  addEventListener("resize", placeWord);
  if (document.fonts) document.fonts.ready.then(placeWord);

  (async () => {
    await Promise.race([document.fonts ? document.fonts.ready : 0, wait(1200)]);
    for (const card of $$(".pop__card")) {
      await ready($("img", card), 900);
      card.classList.add("is-in");
      await wait(reduced ? 0 : 190);
    }
    await ready($("img", popHero), 2500);
    popHero.classList.add("is-in");
    await wait(reduced ? 0 : 260);
    placeWord();
    word.classList.add("is-in");
    await wait(reduced ? 300 : 1500);
    introDone = true;
  })();

  function finishLoading() {
    finished = true;
    removeEventListener("resize", placeWord);
    // fly the name into the logo's place
    const r = logo.getBoundingClientRect();
    const k = r.width / word.offsetWidth;
    const dy = r.top + r.height / 2 - (word.offsetTop + (word.offsetHeight * k) / 2);
    word.style.transform = `translate(${r.left - word.offsetLeft}px, ${dy}px) scale(${k})`;
    loader.classList.add("is-done");
    setTimeout(() => {
      document.body.classList.remove("is-loading");
      document.body.classList.add("is-ready");
      if (lenis) lenis.start();
      setActive(0, true);
    }, 1150);
    setTimeout(() => loader.classList.add("is-gone"), 1300);
    setTimeout(() => loader.remove(), 1900);
  }

  /* ---------------- Navigation links ---------------- */
  $$("[data-goto]").forEach((a) => {
    a.addEventListener("click", (e) => {
      const href = a.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      e.preventDefault();
      toggleSheet(false);
      const target = href === "#top" ? 0 : $(href);
      if (target === null) return;
      scrollToY(target === 0 ? 0 : target.getBoundingClientRect().top + window.scrollY);
    });
  });
  const menuBtn = $(".header__menu");
  function toggleSheet(open) {
    if (open === document.body.classList.contains("sheet-open")) return;
    document.body.classList.toggle("sheet-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    if (lenis) lenis[open ? "stop" : "start"]();
  }
  matchMedia("(min-width: 901px)").addEventListener("change", () => toggleSheet(false));
  menuBtn.addEventListener("click", () => toggleSheet(!document.body.classList.contains("sheet-open")));
  addEventListener("keydown", (e) => { if (e.key === "Escape") toggleSheet(false); });

  /* Letters that roll over on hover */
  $$(".nav a, .header__book").forEach((a) => {
    const t = a.textContent.trim();
    a.setAttribute("aria-label", t);
    a.innerHTML = `<span class="roll" aria-hidden="true">${[...t].map((l, i) => `<i style="--i:${i}" data-l="${l}">${l}</i>`).join("")}</span>`;
  });

  /* Navbar line: follows the mouse, rests on the section you are in */
  const bar = $(".header");
  const navLinks = $$(".nav a");
  const navTargets = navLinks.map((l) => $(l.getAttribute("href")));
  const navInd = $(".nav__ind");
  let navCurrent = null;
  const moveInd = (l) => {
    navInd.style.opacity = l ? 1 : 0;
    if (!l) return;
    navInd.style.width = `${l.offsetWidth}px`;
    navInd.style.transform = `translateX(${l.offsetLeft}px)`;
  };
  navLinks.forEach((l) => l.addEventListener("mouseenter", () => moveInd(l)));
  $(".nav").addEventListener("mouseleave", () => moveInd(navCurrent));

  navLinks.forEach((l) => l.addEventListener("focus", () => { if (l.matches(":focus-visible")) moveInd(l); }));
  $(".nav").addEventListener("focusout", () => moveInd(navCurrent));
  function updateNav(vh) {
    bar.classList.toggle("is-scrolled", scrollY > 60);
    const i = navTargets.findIndex((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= vh * 0.4 && r.bottom > vh * 0.4;
    });
    const l = navLinks[i] || null;
    if (l === navCurrent) return;
    navCurrent = l;
    navLinks.forEach((n) => n.classList.toggle("is-current", n === l));
    moveInd(l);
  }

  /* ---------------- Tour ---------------- */
  const tour = $(".tour");
  const rooms = $$(".room");
  const roomImgs = rooms.map((r) => $("img", r));
  const titles = $$(".title");
  const tourBar = $(".tour__progress i");
  const N = rooms.length;
  let active = -1;

  function setActive(a, force = false) {
    if (a === active && !force) return;
    const prev = active;
    const forward = a > prev;
    active = a;

    titles.forEach((t, n) => {
      if (n === a) {
        t.classList.remove("is-leaving", "is-reset");
        t.classList.add("is-active");
      } else if (t.classList.contains("is-active")) {
        t.classList.remove("is-active");
        if (forward) {
          // exit upwards, then quietly reset below for next time
          t.classList.add("is-leaving");
          clearTimeout(t._reset);
          t._reset = setTimeout(() => {
            if (t.classList.contains("is-active")) return;
            t.classList.add("is-reset");
            t.classList.remove("is-leaving");
            void t.offsetWidth;
            t.classList.remove("is-reset");
          }, 750);
        }
      }
    });

  }

  function tourMetrics() {
    const r = tour.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    return { r, total };
  }

  function updateTour(vh) {
    const { r, total } = tourMetrics();
    if (r.bottom < 0 || r.top > vh) return;

    const p = clamp(-r.top / total, 0, 1);
    const P = p * (N - 1);
    const i = Math.min(Math.floor(P), N - 1);
    const t = i === N - 1 ? 0 : P - i;
    // each room holds still for the first part of its segment, then hands over
    const tt = easeInOut(clamp((t - 0.32) / 0.68, 0, 1));

    rooms.forEach((room, j) => {
      const img = roomImgs[j];
      if (j === i) {
        room.classList.add("is-visible");
        room.style.zIndex = 1;
        room.style.clipPath = "none";
        const s = 1.04 + 0.05 * t + 0.1 * tt; // slow dolly forward
        img.style.transform = `scale(${s}) translate3d(0, ${-tt * 2}%, 0)`;
      } else if (j === i + 1 && tt > 0) {
        room.classList.add("is-visible");
        room.style.zIndex = 2;
        room.style.clipPath = `inset(${(1 - tt) * 100}% 0 0 0)`;
        const s = 1.32 - 0.28 * tt;
        img.style.transform = `scale(${s}) translate3d(0, ${(1 - tt) * 6}%, 0)`;
      } else {
        room.classList.remove("is-visible");
      }
    });

    if (document.body.classList.contains("is-ready")) {
      setActive(tt > 0.5 ? i + 1 : i);
    }
    tourBar.style.transform = `scaleX(${p})`;
  }

  /* ---------------- Reveals ---------------- */
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    }),
    { threshold: 0.15, rootMargin: "0px 0px -5% 0px" }
  );
  $$(".reveal, .reveal-clip, .reveal-line").forEach((el) => io.observe(el));

  /* ---------------- Contact doors — open once the doorway is properly in view ---------------- */
  const door = $("[data-door]");
  if (door) {
    new IntersectionObserver(([en], o) => {
      if (en.isIntersecting) { door.classList.add("is-open"); o.disconnect(); }
    }, { threshold: 0.6 }).observe(door);
  }

  /* ---------------- Studio: heading, arches and words come in once, then one trade at a time is in the light ---------------- */
  const tr = $("[data-tr]");
  if (tr) {
    const trades = $$(".trade", tr);
    let trNow = 0;
    let trTimer = 0;
    let trHover = false;
    let trSeen = false;
    const wide = matchMedia("(min-width: 761px)");
    const light = (n) => {
      trNow = n;
      trades.forEach((t, i) => t.classList.toggle("is-on", i === n));
      trNext();
    };
    function trNext() {
      clearTimeout(trTimer);
      if (reduced || trHover || !trSeen || !wide.matches) return;
      trTimer = setTimeout(() => light((trNow + 1) % trades.length), 3000);
    }
    trades.forEach((t, i) => t.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { trHover = true; light(i); } }));
    $(".tr__list", tr).addEventListener("pointerleave", () => { trHover = false; trNext(); });
    new IntersectionObserver(([en]) => {
      trSeen = en.isIntersecting;
      if (trSeen) tr.classList.add("is-in");
      trNext();
    }, { threshold: 0.15 }).observe(tr);
  }

  /* ---------------- Services — the wheel turns every 3 seconds, or pick one yourself ---------------- */
  const wheel = $(".wheel");
  if (wheel) {
    const cards = $$(".wc", wheel);
    const svDots = $$(".svc__dot");
    const count = svDots.length;
    const total = cards.length; // the four photos appear twice, so the wheel never ends
    let turn = 0; // how many photos the wheel has turned
    let svNow = 0;
    let svTimer = 0;
    let svHover = false;
    let svVisible = false;
    const mod = (a, n) => ((a % n) + n) % n;

    // titles come in letter by letter
    $$(".wc__cap h3", wheel).forEach((t) => {
      const text = t.textContent;
      let i = 0;
      t.setAttribute("aria-label", text);
      t.innerHTML = text.split(" ").map((w) => `<span class="sv__m" aria-hidden="true">${[...w].map((l) => `<span class="sv__l" style="--i:${i++}">${l}</span>`).join("")}</span>`).join(" ");
    });

    const placeWheel = () => cards.forEach((card, i) => {
      const k = mod(i - turn + total / 2, total) - total / 2;
      // a photo going from one end to the other does so unseen
      card.classList.toggle("is-jump", card._k !== undefined && Math.abs(k - card._k) > count);
      card._k = k;
      card.style.setProperty("--k", k);
      card.style.setProperty("--a", Math.abs(k));
      card.classList.toggle("is-now", k === 0);
      card.classList.toggle("is-far", Math.abs(k) > 2);
    });
    const svNext = () => {
      clearTimeout(svTimer);
      if (reduced || svHover || !svVisible) return;
      svTimer = setTimeout(() => turnBy(1), 3000);
    };
    const turnBy = (d) => {
      if (d) {
        turn += d;
        svNow = mod(turn, count);
        svDots.forEach((t, i) => { t.classList.toggle("is-on", i === svNow); t.setAttribute("aria-pressed", String(i === svNow)); });
        placeWheel();
      }
      svNext();
    };
    // shortest way round to a service
    const turnTo = (n) => turnBy(mod(n - svNow + 1, count) - 1);

    svDots.forEach((t, i) => t.addEventListener("click", () => turnTo(i)));
    // hold while the mouse is on the front photo, so its words can be read
    wheel.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      svHover = !!(e.target.closest && e.target.closest(".wc.is-now"));
      if (svHover) clearTimeout(svTimer); else svNext();
    });
    wheel.addEventListener("pointerleave", () => { svHover = false; svNext(); });
    // swipe or drag the wheel, or press a photo at the side
    let from = null;
    wheel.addEventListener("pointerdown", (e) => { from = e.clientX; });
    addEventListener("pointercancel", () => { from = null; });
    addEventListener("pointerup", (e) => {
      if (from === null) return;
      const dx = e.clientX - from;
      from = null;
      if (Math.abs(dx) > 36) return turnBy(dx < 0 ? 1 : -1);
      const card = e.target.closest && e.target.closest(".wc");
      if (card && card._k) turnBy(card._k);
    });

    new IntersectionObserver(([en]) => { svVisible = en.isIntersecting; svNext(); }, { threshold: 0.4 }).observe(wheel);
    new IntersectionObserver(([en], o) => {
      if (en.isIntersecting) { wheel.classList.add("is-in"); o.disconnect(); }
    }, { threshold: 0.35 }).observe(wheel);
    placeWheel();
  }

  /* ---------------- Contact — studio visit booking ---------------- */
  const bk = $("[data-booking]");
  bk.addEventListener("submit", (e) => {
    e.preventDefault();
    // Front-end only for now: send new FormData(bk) to your backend or booking tool here
    const f = new FormData(bk);
    $("[data-done]", bk).textContent = `Thank you, ${String(f.get("name")).trim().split(" ")[0]}.`;
    bk.classList.add("is-sent");
  });
  $("[data-again]", bk).addEventListener("click", () => bk.classList.remove("is-sent"));

  /* ---------------- Project gallery ---------------- */
  const gallery = $(".gallery");
  const gTrack = $(".gallery__track");
  let gDistance = 0;

  function sizeGallery() {
    if (innerWidth <= 760) {
      gallery.style.height = "";
      gTrack.style.transform = "";
      gDistance = 0;
      return;
    }
    gDistance = Math.max(0, gTrack.scrollWidth - innerWidth);
    gallery.style.height = `${gDistance + innerHeight}px`;
  }

  function updateGallery(vh) {
    if (!gDistance) return;
    const r = gallery.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const p = clamp(-r.top / (r.height - vh), 0, 1);
    gTrack.style.transform = `translate3d(${-p * gDistance}px, 0, 0)`;
  }

  /* ---------------- Process — opening panels ---------------- */
  const panels = $$(".pp");
  const openPanel = (p) => panels.forEach((x) => {
    x.classList.toggle("is-open", x === p);
    $(".pp__btn", x).setAttribute("aria-expanded", String(x === p));
  });
  panels.forEach((p) => {
    $(".pp__btn", p).addEventListener("click", () => openPanel(p));
    p.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") openPanel(p); });
    p.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) openPanel(p); });
  });

  /* ---------------- Reviews — row of cards that glides on its own and stops under the mouse ---------------- */
  const notes = $("[data-notes]");
  if (notes) {
    const track = $(".notes__track", notes);
    const originals = [...track.children];
    // a second set after the first makes the loop endless
    originals.forEach((n) => {
      const copy = n.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.append(copy);
    });
    const loop = () => (originals[1].offsetLeft - originals[0].offsetLeft) * originals.length;
    const SPEED = reduced ? 0 : 48; // px a second
    let pos = 0;
    let vel = SPEED;
    let drag = null;
    let hover = false;
    let visible = false;
    let last = 0;

    const place = () => {
      const w = loop();
      pos = ((pos % w) + w) % w;
      track.style.transform = `translate3d(${-pos}px, 0, 0)`;
    };
    const tick = (now) => {
      if (!visible) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!drag) {
        // stop under the mouse; otherwise ease back to the steady pace
        vel = lerp(vel, hover ? 0 : SPEED, hover ? 0.14 : 0.04);
        pos += vel * dt;
        place();
      }
      requestAnimationFrame(tick);
    };
    new IntersectionObserver(([en]) => {
      const was = visible;
      visible = en.isIntersecting;
      if (visible && !was) { last = performance.now(); requestAnimationFrame(tick); }
    }).observe(notes);

    notes.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
    notes.addEventListener("pointerleave", () => { hover = false; });

    // drag or swipe
    notes.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, t: performance.now() };
      vel = 0;
      notes.setPointerCapture(e.pointerId);
      notes.classList.add("is-dragging");
    });
    notes.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const now = performance.now();
      const dx = drag.x - e.clientX;
      vel = clamp(dx / Math.max((now - drag.t) / 1000, 0.008), -1600, 1600);
      drag = { x: e.clientX, t: now };
      pos += dx;
      place();
    });
    const drop = () => { drag = null; notes.classList.remove("is-dragging"); };
    notes.addEventListener("pointerup", drop);
    notes.addEventListener("pointercancel", drop);
    notes.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") vel = 900;
      else if (e.key === "ArrowLeft") vel = -900;
      else return;
      e.preventDefault();
    });
  }

  /* ---------------- Header colour ---------------- */
  const header = $(".header");
  const lightSections = $$(".theme-light");

  /* ---------------- Parallax ---------------- */
  const parallax = $$("[data-parallax]");

  /* ---------------- Main loop ---------------- */
  function update() {
    const vh = innerHeight;

    updateNav(vh);
    updateTour(vh);
    updateGallery(vh);

    const onLight = lightSections.some((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= 40 && r.bottom >= 40;
    });
    header.classList.toggle("on-light", onLight);

    if (!reduced) {
      parallax.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const c = r.top + r.height / 2 - vh / 2;
        el.style.transform = `translate3d(0, ${c * -(+el.dataset.speed || 0.12)}px, 0)`;
      });
    }

  }

  function raf(time) {
    if (lenis) lenis.raf(time);
    update();
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  const onResize = () => { sizeGallery(); if (lenis) lenis.resize(); };
  addEventListener("resize", onResize);
  addEventListener("load", onResize);
  sizeGallery();
})();
