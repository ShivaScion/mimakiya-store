/* ==========================================================================
   MIMAKIYA BY MCLOTHINGS — Interactive Storefront Engine (v2)
   Modular vanilla JS architecture matching Shopify OS 2.0 snippets/assets
   ========================================================================== */
(() => {
  'use strict';

  const DATA = window.MIMAKIYA_DATA;
  if (!DATA) return;

  const FREE_SHIP_THRESHOLD = 2999;
  const REDUCED_MOTION = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const byId = (id) => document.getElementById(id);
  const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
  const productById = (id) => DATA.products.find((p) => p.id === id);

  /* ---------------- Persistent State ---------------- */
  const loadJSON = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k)) ?? fallback; }
    catch { return fallback; }
  };
  const state = {
    cart: loadJSON('mk_v2_cart', []),
    wishlist: loadJSON('mk_v2_wish', []),
    activeFilter: 'all',
    showAllFits: false,
    heroIdx: 0,
    heroPaused: REDUCED_MOTION(),
    cfIdx: 2,
    cfPaused: REDUCED_MOTION(),
    reelIdx: 0,
    reelFrameIdx: 0,
    reelSize: 'M',
    reelPaused: false,
    reelTimer: null,
    reelStartTs: 0,
    reelElapsedMs: 0,
    qvSize: 'M',
    activeMegaKey: null,
    megaCloseTimer: null
  };

  const saveCart = () => { try { localStorage.setItem('mk_v2_cart', JSON.stringify(state.cart)); } catch {} };
  const saveWish = () => { try { localStorage.setItem('mk_v2_wish', JSON.stringify(state.wishlist)); } catch {} };

  /* ---------------- SVG Icon Library ---------------- */
  const ICONS = {
    truck: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6h12v11H2zM14 9h4l4 4v4h-8z"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/></svg>`,
    returns: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M9 12.5 11.2 15 15.5 9.5"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
    video: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><circle cx="12" cy="9.5" r="2.2"/><path d="M8.5 16c.8-1.8 2-2.7 3.5-2.7s2.7.9 3.5 2.7"/></svg>`,
    sewing: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 19h18M5 19v-7a4 4 0 0 1 4-4h9v11M18 8V5h-4v3M9 12h4"/><path d="M10.5 12v3.5"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a15 15 0 0 1 0 19M12 2.5a15 15 0 0 0 0 19"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 2.5 4.5 6v6c0 4.5 3.1 8.4 7.5 9.5 4.4-1.1 7.5-5 7.5-9.5V6L12 2.5Z"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.5-9.1C1.1 8.2 3.1 4.5 6.8 4.5c2.1 0 3.7 1.1 5.2 2.9 1.5-1.8 3.1-2.9 5.2-2.9 3.7 0 5.7 3.7 4.3 6.9-2 4.5-9.5 9.1-9.5 9.1Z"/></svg>`
  };

  /* ---------------- Top-Layer Dialog Exit Fallback (Modern Web Guidance) ---------------- */
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) return false;
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }
  const supportsTopLayerExit = () => window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();

  function openDialog(el) {
    if (!el || el.open) return;
    el.removeAttribute('data-closing');
    el.showModal();
  }

  async function closeTopLayer(el) {
    if (!el || !el.open) return;
    if (el.id === 'reel-dialog') stopReelTimer();
    if (!supportsTopLayerExit()) {
      el.setAttribute('data-closing', '');
      const anims = el.getAnimations({ subtree: true });
      if (anims.length > 0) {
        await Promise.race([
          Promise.allSettled(anims.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400))
        ]);
      }
      if (!el.hasAttribute('data-closing')) return;
      el.removeAttribute('data-closing');
    }
    el.close();
  }

  document.querySelectorAll('dialog').forEach((dlg) => {
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeTopLayer(dlg);
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) closeTopLayer(dlg);
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => closeTopLayer(byId(btn.dataset.closeDialog)));
  });

  /* ---------------- Toast Feedback ---------------- */
  function toast(msg) {
    const region = byId('toast-region');
    if (!region) return;
    const node = document.createElement('div');
    node.className = 'toast-msg';
    node.textContent = msg;
    region.appendChild(node);
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateY(8px)';
      node.style.transition = 'opacity 220ms ease, transform 220ms ease';
      setTimeout(() => node.remove(), 260);
    }, 2600);
  }

  /* ---------------- 1. Announcement Bar ---------------- */
  function renderAnnouncements() {
    const track = byId('announcement-track');
    const toggle = byId('ticker-toggle');
    if (!track || !toggle) return;
    const items = DATA.announcements || [];
    const build = () => items.map((it) => `
      <span class="ticker-item">${ICONS[it.icon] || ''}<span>${it.text}</span></span>
      <span class="ticker-sep" aria-hidden="true">•</span>
    `).join('');
    track.innerHTML = build() + build();

    const bar = document.querySelector('.announcement-bar');
    toggle.addEventListener('click', () => {
      const paused = bar.classList.toggle('is-paused');
      toggle.setAttribute('aria-label', paused ? 'Play announcements' : 'Pause announcements');
    });
  }

  /* ---------------- 2. Header Scroll + Fabindia Mega-Menu ---------------- */
  function initHeaderAndMegaMenu() {
    const header = byId('site-header');
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 120);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    byId('desktop-menu-btn')?.addEventListener('click', () => {
      openDialog(byId('nav-drawer'));
    });

    // Scroll progress hairline JS fallback when scroll() timeline unsupported
    if (!CSS.supports('(animation-timeline: scroll()) and (animation-range: entry)')) {
      const bar = byId('scroll-progress');
      window.addEventListener('scroll', () => {
        const h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform = `scaleX(${h > 0 ? Math.min(1, window.scrollY / h) : 0})`;
      }, { passive: true });
    }

    const menu = byId('mega-menu');
    const menuContent = byId('mega-menu-content');
    const backdrop = byId('mega-backdrop');
    const triggers = document.querySelectorAll('[data-mega-trigger]');

    function closeMega() {
      state.activeMegaKey = null;
      menu.hidden = true;
      backdrop.hidden = true;
      triggers.forEach((t) => t.setAttribute('aria-expanded', 'false'));
    }

    function openMega(key) {
      const cfg = DATA.megaMenus?.[key];
      if (!cfg) return;
      clearTimeout(state.megaCloseTimer);
      state.activeMegaKey = key;
      triggers.forEach((t) => t.setAttribute('aria-expanded', String(t.dataset.megaTrigger === key)));

      menuContent.innerHTML = `
        <div class="mega-cols-wrap">
          <div class="mega-cols">
            ${cfg.columns.map((col) => `
              <div class="mega-col">
                <h4>${col.heading}</h4>
                <ul>
                  ${col.links.map((lk) => lk.action === 'live-shopping'
                    ? `<li><button type="button" data-mega-live>${lk.label}</button></li>`
                    : `<li><a href="${lk.href}" ${lk.filter ? `data-mega-filter="${lk.filter}"` : ''} ${lk.href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${lk.label}</a></li>`
                  ).join('')}
                </ul>
              </div>
            `).join('')}
          </div>
          <a href="#curated-fits" class="mega-cta-link" data-mega-filter="${cfg.ctaFilter || 'all'}">${cfg.ctaText}</a>
        </div>
        <div class="mega-cards">
          ${cfg.cards.map((c) => `
            <a href="${c.href}" class="mega-card" ${c.filter ? `data-mega-filter="${c.filter}"` : ''}>
              <img src="${c.image}" alt="${c.title}" loading="lazy">
              <div class="mega-card-label">
                <strong>${c.title}</strong>
                <span>${c.subtitle}</span>
              </div>
            </a>
          `).join('')}
        </div>
      `;

      menuContent.querySelectorAll('[data-mega-filter]').forEach((el) => {
        el.addEventListener('click', () => {
          applyFitsFilter(el.dataset.megaFilter);
          closeMega();
        });
      });
      menuContent.querySelectorAll('[data-mega-live]').forEach((el) => {
        el.addEventListener('click', () => {
          closeMega();
          openDialog(byId('live-dialog'));
        });
      });

      const rect = header.getBoundingClientRect();
      backdrop.style.top = `${Math.max(0, Math.round(rect.bottom))}px`;
      menu.hidden = false;
      backdrop.hidden = false;
    }

    let megaOpenedByHoverAt = 0;
    triggers.forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (state.activeMegaKey !== btn.dataset.megaTrigger) megaOpenedByHoverAt = Date.now();
        openMega(btn.dataset.megaTrigger);
      });
      btn.addEventListener('click', () => {
        if (state.activeMegaKey === btn.dataset.megaTrigger && Date.now() - megaOpenedByHoverAt > 420) {
          closeMega();
        } else {
          openMega(btn.dataset.megaTrigger);
        }
      });
    });

    header.addEventListener('mouseleave', () => {
      state.megaCloseTimer = setTimeout(closeMega, 180);
    });
    header.addEventListener('mouseenter', () => clearTimeout(state.megaCloseTimer));
    backdrop.addEventListener('click', closeMega);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.activeMegaKey) closeMega();
    });

    // Utility button bindings
    byId('find-store-btn')?.addEventListener('click', () => openStoresModal());
    byId('account-btn')?.addEventListener('click', () => openDialog(byId('live-dialog')));
    byId('search-inline-trigger')?.addEventListener('click', () => openSearch());
    byId('search-icon-submit')?.addEventListener('click', () => openSearch());
    byId('search-open')?.addEventListener('click', () => openSearch());
    byId('visual-search-btn')?.addEventListener('click', () => {
      toast('Visual AI photo search slot is UI-ready (optional Shopify app add-on).');
    });
    byId('wishlist-open')?.addEventListener('click', () => { renderWishlist(); openDialog(byId('wishlist-dialog')); });
    byId('cart-open')?.addEventListener('click', () => { renderCart(); openDialog(byId('cart-dialog')); });
    byId('menu-open')?.addEventListener('click', () => openDialog(byId('nav-drawer')));
    document.querySelectorAll('[data-nav-close]').forEach((el) => {
      el.addEventListener('click', () => closeTopLayer(byId('nav-drawer')));
    });
  }

  /* ---------------- 3. Nishorama Hero Slider ---------------- */
  function initHero() {
    const track = byId('hero-track');
    const dots = byId('hero-dots');
    const frame = document.querySelector('.hero-frame');
    const pauseBtn = byId('hero-pause');
    const slides = DATA.heroSlides;

    track.innerHTML = slides.map((s, i) => `
      <article class="hero-slide ${s.layout} ${i === 0 ? 'is-active' : ''}" data-slide="${i}">
        <img src="${s.image}" alt="${s.alt}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
        <div class="hero-content">
          <div>
            ${s.tag ? `<span class="hero-tag">${s.tag}</span>` : ''}
            <span class="eyebrow" style="display:block;">${s.eyebrow}</span>
            <h1 class="hero-title">${s.title}</h1>
            <p class="hero-subtitle">${s.subtitle}</p>
          </div>
          <div class="hero-ctas">
            <a href="${s.ctaHref}" class="btn-primary">${s.ctaText}</a>
            <a href="${s.secondaryHref}" class="btn-outline">${s.secondaryText}</a>
          </div>
        </div>
      </article>
    `).join('');

    dots.innerHTML = slides.map((_, i) => `
      <button type="button" class="hero-dot ${i === 0 ? 'is-active' : ''}" role="tab" aria-selected="${i === 0}" aria-label="Slide ${i + 1}" data-hero-dot="${i}"></button>
    `).join('');

    let timer = null;
    function setActiveUI(idx) {
      state.heroIdx = (idx + slides.length) % slides.length;
      track.querySelectorAll('.hero-slide').forEach((s, i) => {
        s.classList.toggle('is-active', i === state.heroIdx);
      });
      dots.querySelectorAll('.hero-dot').forEach((d, i) => {
        const active = i === state.heroIdx;
        d.classList.remove('is-active');
        void d.offsetWidth; // restart progress bar cleanly
        d.classList.toggle('is-active', active);
        d.setAttribute('aria-selected', String(active));
      });
    }

    function goToSlide(idx) {
      setActiveUI(idx);
      track.scrollTo({ left: state.heroIdx * track.clientWidth, behavior: 'smooth' });
      restartTimer();
    }

    function restartTimer() {
      clearInterval(timer);
      if (state.heroPaused || REDUCED_MOTION()) return;
      timer = setInterval(() => {
        if (document.hidden) return;
        goToSlide(state.heroIdx + 1);
      }, 6500);
    }

    document.querySelectorAll('[data-hero-dir]').forEach((btn) => {
      btn.addEventListener('click', () => goToSlide(state.heroIdx + (btn.dataset.heroDir === 'next' ? 1 : -1)));
    });
    dots.querySelectorAll('[data-hero-dot]').forEach((dot) => {
      dot.addEventListener('click', () => goToSlide(Number(dot.dataset.heroDot)));
    });

    pauseBtn.addEventListener('click', () => {
      state.heroPaused = !state.heroPaused;
      frame.classList.toggle('is-paused', state.heroPaused);
      pauseBtn.setAttribute('aria-label', state.heroPaused ? 'Play hero slideshow' : 'Pause hero slideshow');
      restartTimer();
    });

    if (state.heroPaused) frame.classList.add('is-paused');

    let scrollDebounce;
    track.addEventListener('scroll', () => {
      clearTimeout(scrollDebounce);
      scrollDebounce = setTimeout(() => {
        const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        if (idx !== state.heroIdx) setActiveUI(idx);
      }, 80);
    }, { passive: true });

    restartTimer();
  }

  /* ---------------- 4. KALKI 4-Icon Dispatch Strip ---------------- */
  function renderDispatchStrip() {
    const grid = byId('dispatch-grid');
    grid.innerHTML = DATA.dispatchFeatures.map((f) => `
      <div class="dispatch-item">
        <div class="dispatch-icon">${ICONS[f.icon] || ''}</div>
        <strong>${f.title}</strong>
        <span>${f.subtitle}</span>
      </div>
    `).join('');
  }

  /* ---------------- 5. KALKI 5-Card Staggered Video Coverflow ---------------- */
  function initCoverflow() {
    const stage = byId('coverflow-stage');
    const dotsWrap = byId('coverflow-dots');
    const pauseBtn = byId('coverflow-pause');
    const items = DATA.coverflowStyles;

    stage.innerHTML = items.map((c, i) => `
      <article class="cf-card" data-cf-index="${i}" data-offset="hidden" tabindex="0" aria-label="${c.title}">
        <img src="${c.image}" alt="${c.alt}" loading="lazy">
        <span class="cf-video-pill"><span class="cf-live-dot"></span>${c.tag}</span>
        <div class="cf-overlay">
          <strong>${c.title}</strong>
          <button type="button" class="cf-view-btn" data-cf-view="${c.productId}">View</button>
        </div>
      </article>
    `).join('');

    dotsWrap.innerHTML = items.map((_, i) => `
      <button type="button" class="cf-dot" data-cf-dot="${i}" aria-label="Show style ${i + 1}"></button>
    `).join('');

    const cards = [...stage.querySelectorAll('.cf-card')];
    const dots = [...dotsWrap.querySelectorAll('.cf-dot')];
    let cfTimer = null;

    function layoutCoverflow() {
      const n = items.length;
      cards.forEach((card, i) => {
        let diff = i - state.cfIdx;
        if (diff > n / 2) diff -= n;
        if (diff < -n / 2) diff += n;
        card.dataset.offset = Math.abs(diff) <= 2 ? String(diff) : 'hidden';
      });
      dots.forEach((d, i) => d.classList.toggle('is-active', i === state.cfIdx));
    }

    function stepCoverflow(dir) {
      state.cfIdx = (state.cfIdx + dir + items.length) % items.length;
      layoutCoverflow();
      restartCf();
    }

    function restartCf() {
      clearInterval(cfTimer);
      if (state.cfPaused || REDUCED_MOTION()) return;
      cfTimer = setInterval(() => {
        if (document.hidden) return;
        stepCoverflow(1);
      }, 4800);
    }

    cards.forEach((card, i) => {
      card.addEventListener('click', (e) => {
        const viewBtn = e.target.closest('[data-cf-view]');
        if (viewBtn) {
          e.stopPropagation();
          openQuickView(viewBtn.dataset.cfView);
          return;
        }
        if (i === state.cfIdx) openQuickView(items[i].productId);
        else { state.cfIdx = i; layoutCoverflow(); restartCf(); }
      });
    });

    dots.forEach((d) => {
      d.addEventListener('click', () => {
        state.cfIdx = Number(d.dataset.cfDot);
        layoutCoverflow();
        restartCf();
      });
    });

    byId('coverflow-prev').addEventListener('click', () => stepCoverflow(-1));
    byId('coverflow-next').addEventListener('click', () => stepCoverflow(1));

    pauseBtn.addEventListener('click', () => {
      state.cfPaused = !state.cfPaused;
      pauseBtn.textContent = state.cfPaused ? 'Play auto-slide' : 'Pause auto-slide';
      restartCf();
    });
    if (state.cfPaused) pauseBtn.textContent = 'Play auto-slide';

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') stepCoverflow(-1);
      if (e.key === 'ArrowRight') stepCoverflow(1);
    });

    // Simple swipe support
    let startX = null;
    stage.addEventListener('pointerdown', (e) => { startX = e.clientX; });
    stage.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 42) stepCoverflow(dx < 0 ? 1 : -1);
    });

    layoutCoverflow();
    restartCf();
  }

  /* ---------------- Product Card Renderer ---------------- */
  function cardHTML(p, eager = false) {
    const saved = state.wishlist.includes(p.id);
    const pct = p.comparePrice && p.comparePrice > p.price
      ? Math.round((1 - p.price / p.comparePrice) * 100)
      : 0;
    const badgeClass = p.soldOut ? 'is-soldout' : (p.badge === 'New In' ? 'is-new' : '');
    const loadAttr = eager ? 'loading="eager"' : 'loading="lazy"';

    return `
      <article class="product-card">
        <div class="card-media">
          <a href="#qv" data-qv="${p.id}" aria-label="Quick view ${p.title}">
            <img class="main-img" src="${p.images[0]}" alt="${p.title}" ${loadAttr}>
            ${p.images[1] ? `<img class="alt-img" src="${p.images[1]}" alt="" loading="lazy" aria-hidden="true">` : ''}
          </a>
          ${p.badge ? `<span class="card-badge ${badgeClass}">${p.badge}</span>` : ''}
          <button type="button" class="card-wish ${saved ? 'is-saved' : ''}" data-wish="${p.id}" aria-label="${saved ? 'Remove from wishlist' : 'Save to wishlist'}" aria-pressed="${saved}">
            ${ICONS.heart}
          </button>
          ${!p.soldOut ? `
            <div class="card-quick-sizes" role="group" aria-label="Quick add size">
              ${p.sizes.slice(0, 5).map((sz) => `<button type="button" class="qs-btn" data-quick-add="${p.id}" data-size="${sz}">${sz}</button>`).join('')}
            </div>
          ` : ''}
        </div>
        <div class="card-body">
          <span class="card-meta">${p.readyToShip ? 'Ready to Ship' : p.soldOut ? 'Restocking' : 'Made to Order'} · #${p.code}</span>
          <button type="button" class="card-title" data-qv="${p.id}">${p.title}</button>
          <div class="card-price-row">
            <span class="price-now">${fmtINR(p.price)}</span>
            ${p.comparePrice ? `<span class="price-compare">${fmtINR(p.comparePrice)}</span>` : ''}
            ${pct > 0 ? `<span class="price-off">${pct}% off</span>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  function renderStrips() {
    byId('new-in-track').innerHTML = DATA.products.slice(3, 12).map(cardHTML).join('');
    byId('bestsellers-track').innerHTML = [...DATA.products.slice(0, 3), ...DATA.products.slice(14, 21)].map(cardHTML).join('');
  }

  /* ---------------- 7. Lakshita Shoppable Reels Viewer ---------------- */
  function renderReelsStrip() {
    const strip = byId('reels-strip');
    strip.innerHTML = DATA.storyReels.map((r, i) => {
      const p = productById(r.productId);
      return `
        <button type="button" class="reel-card" data-open-reel="${i}" aria-label="Watch reel: ${r.title}">
          <img src="${r.frames[0]}" alt="${r.title}" loading="lazy">
          <span class="reel-card-views">${r.views}</span>
          <span class="reel-card-play" aria-hidden="true">▶</span>
          <div class="reel-card-info">
            <strong>${r.title}</strong>
            <div class="reel-mini-prod">
              <span>${p ? fmtINR(p.price) : ''}</span>
              <span>Shop →</span>
            </div>
          </div>
        </button>
      `;
    }).join('');
  }

  function stopReelTimer() {
    if (state.reelTimer) {
      cancelAnimationFrame(state.reelTimer);
      state.reelTimer = null;
    }
  }

  function renderReelView() {
    const reel = DATA.storyReels[state.reelIdx];
    const prod = productById(reel.productId);
    const bars = byId('reel-progress-bars');
    bars.innerHTML = DATA.storyReels.map((_, i) => `
      <div class="rp-seg ${i < state.reelIdx ? 'is-done' : ''}">
        <div class="rp-fill" id="rp-fill-${i}"></div>
      </div>
    `).join('');

    byId('reel-handle').textContent = reel.handle;
    byId('reel-views').textContent = `${reel.views} views`;
    byId('reel-title').textContent = reel.title;
    byId('reel-caption').textContent = reel.caption;

    const imgEl = byId('reel-img');
    imgEl.classList.remove('is-playing');
    imgEl.src = reel.frames[state.reelFrameIdx % reel.frames.length];
    imgEl.alt = reel.title;
    void imgEl.offsetWidth;
    imgEl.classList.add('is-playing');

    if (prod) {
      byId('reel-prod-img').src = prod.images[0];
      byId('reel-prod-title').textContent = prod.title;
      byId('reel-prod-price').textContent = fmtINR(prod.price);
      byId('reel-sizes').innerHTML = prod.sizes.slice(0, 5).map((sz) => `
        <button type="button" class="reel-sz ${sz === state.reelSize ? 'is-active' : ''}" data-reel-sz="${sz}">${sz}</button>
      `).join('');
      const atc = byId('reel-atc-btn');
      atc.disabled = prod.soldOut;
      atc.textContent = prod.soldOut ? 'Sold Out' : 'Add to Bag';
    }

    state.reelElapsedMs = 0;
    state.reelStartTs = performance.now();
    startReelTimer();
  }

  function startReelTimer() {
    stopReelTimer();
    const reel = DATA.storyReels[state.reelIdx];
    const duration = reel.durationMs || 6000;
    const fill = byId(`rp-fill-${state.reelIdx}`);

    const tick = (now) => {
      if (state.reelPaused) return;
      const pct = Math.min(100, ((state.reelElapsedMs + (now - state.reelStartTs)) / duration) * 100);
      if (fill) fill.style.width = `${pct}%`;
      if (pct >= 100) {
        if (state.reelFrameIdx + 1 < reel.frames.length) {
          state.reelFrameIdx++;
          renderReelView();
        } else {
          state.reelIdx = (state.reelIdx + 1) % DATA.storyReels.length;
          state.reelFrameIdx = 0;
          renderReelView();
        }
        return;
      }
      state.reelTimer = requestAnimationFrame(tick);
    };
    state.reelTimer = requestAnimationFrame(tick);
  }

  function openReel(index) {
    state.reelIdx = (index + DATA.storyReels.length) % DATA.storyReels.length;
    state.reelFrameIdx = 0;
    state.reelPaused = false;
    document.querySelector('.reel-viewer').classList.remove('is-paused');
    openDialog(byId('reel-dialog'));
    renderReelView();
  }

  function initReels() {
    renderReelsStrip();
    byId('open-first-reel').addEventListener('click', () => openReel(0));
    byId('floating-story-ring')?.addEventListener('click', () => openReel(0));
    byId('reel-close-btn').addEventListener('click', () => closeTopLayer(byId('reel-dialog')));
    byId('reel-prev').addEventListener('click', () => openReel(state.reelIdx - 1));
    byId('reel-next').addEventListener('click', () => openReel(state.reelIdx + 1));
    byId('reel-tap-prev').addEventListener('click', () => openReel(state.reelIdx - 1));
    byId('reel-tap-next').addEventListener('click', () => openReel(state.reelIdx + 1));

    byId('reel-pause-btn').addEventListener('click', () => {
      state.reelPaused = !state.reelPaused;
      document.querySelector('.reel-viewer').classList.toggle('is-paused', state.reelPaused);
      if (state.reelPaused) {
        state.reelElapsedMs += performance.now() - state.reelStartTs;
        stopReelTimer();
      } else {
        state.reelStartTs = performance.now();
        startReelTimer();
      }
    });

    byId('reel-mute-btn').addEventListener('click', () => toast('Video audio is ready once Shopify MP4 reels are uploaded.'));

    byId('reel-sizes').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-reel-sz]');
      if (!btn) return;
      state.reelSize = btn.dataset.reelSz;
      byId('reel-sizes').querySelectorAll('.reel-sz').forEach((b) => b.classList.toggle('is-active', b.dataset.reelSz === state.reelSize));
    });

    byId('reel-atc-btn').addEventListener('click', () => {
      const reel = DATA.storyReels[state.reelIdx];
      addToCart(reel.productId, state.reelSize);
      toast(`Added size ${state.reelSize} from reel to your bag!`);
    });

    byId('reel-dialog').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') openReel(state.reelIdx - 1);
      if (e.key === 'ArrowRight') openReel(state.reelIdx + 1);
    });
  }

  /* ---------------- 8. Asymmetric Lookbook Mosaic ---------------- */
  function renderLookbook() {
    byId('lookbook-grid').innerHTML = DATA.collections.map((c) => `
      <a href="#curated-fits" class="lookbook-tile" data-lookbook-handle="${c.handle}">
        <img src="${c.image}" alt="${c.title}" loading="lazy">
        <div class="lookbook-meta">
          <div>
            <span>${c.count}</span>
            <h3>${c.title}</h3>
          </div>
          <span>Explore →</span>
        </div>
      </a>
    `).join('');

    const map = { 'kurta-set': 'all', 'lucknowi-gown': 'festive-silk', 'gown': 'festive-silk', 'co-ord-set': 'co-ord', 'best-selling': 'all', 'top': 'modal-muslin' };
    byId('lookbook-grid').querySelectorAll('[data-lookbook-handle]').forEach((tile) => {
      tile.addEventListener('click', () => applyFitsFilter(map[tile.dataset.lookbookHandle] || 'all'));
    });
  }

  /* ---------------- 10. Curated Fits + Gliding Pill Tabs ---------------- */
  function moveTabGlider() {
    const active = document.querySelector('#fits-tabs .tab-pill.is-active');
    const glider = byId('tab-glider');
    if (!active || !glider) return;
    glider.style.width = `${active.offsetWidth}px`;
    glider.style.transform = `translateX(${active.offsetLeft - 5}px)`;
  }

  function renderFits() {
    const filtered = state.activeFilter === 'all'
      ? DATA.products
      : DATA.products.filter((p) => p.category === state.activeFilter);
    const list = state.showAllFits ? filtered : filtered.slice(0, 8);

    const grid = byId('fits-grid');
    grid.style.opacity = '0.35';
    requestAnimationFrame(() => {
      grid.innerHTML = list.map((p) => cardHTML(p, true)).join('');
      grid.style.transition = 'opacity 240ms ease';
      grid.style.opacity = '1';
    });

    byId('fits-count').textContent = `Showing ${list.length} of ${filtered.length} styles`;
    const toggleBtn = byId('toggle-all-fits');
    toggleBtn.hidden = filtered.length <= 8;
    toggleBtn.textContent = state.showAllFits ? 'Show Less' : `Show All ${filtered.length} Styles`;
  }

  function applyFitsFilter(filter) {
    state.activeFilter = filter || 'all';
    state.showAllFits = false;
    document.querySelectorAll('#fits-tabs .tab-pill').forEach((btn) => {
      const active = btn.dataset.filter === state.activeFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    moveTabGlider();
    renderFits();
  }

  function initFits() {
    document.querySelectorAll('#fits-tabs .tab-pill').forEach((btn) => {
      btn.addEventListener('click', () => applyFitsFilter(btn.dataset.filter));
    });
    document.querySelectorAll('[data-jump-filter], [data-filter-link]').forEach((el) => {
      el.addEventListener('click', () => {
        applyFitsFilter(el.dataset.jumpFilter || el.dataset.filterLink);
        byId('curated-fits').scrollIntoView({ behavior: 'smooth' });
      });
    });
    byId('toggle-all-fits').addEventListener('click', () => {
      state.showAllFits = !state.showAllFits;
      renderFits();
    });
    window.addEventListener('resize', moveTabGlider, { passive: true });
    renderFits();
    requestAnimationFrame(moveTabGlider);
  }

  /* ---------------- 12. Lakshita Celebrity Spotted ---------------- */
  function renderCelebrity() {
    byId('celebrity-track').innerHTML = DATA.celebrityLooks.map((c) => `
      <button type="button" class="celeb-card" data-qv="${c.productId}">
        <img src="${c.image}" alt="${c.name} in Mimakiya" loading="lazy">
        <div class="celeb-meta">
          <strong>${c.name}</strong>
          <span class="celeb-occ">${c.occasion}</span>
          <span class="celeb-shop-tag">Shop This Look →</span>
        </div>
      </button>
    `).join('');
  }

  /* ---------------- 13. Lakshita Our Stores ---------------- */
  function renderStores() {
    byId('stores-gallery').innerHTML = DATA.stores.map((s) => `
      <button type="button" class="store-tile" data-open-stores>
        <img src="${s.image}" alt="${s.name}" loading="lazy">
        <div class="store-tile-meta">
          <span class="store-tag">${s.tag}</span>
          <h3>${s.name}</h3>
          <span>${s.city}</span>
        </div>
      </button>
    `).join('');

    byId('stores-modal-grid').innerHTML = DATA.stores.slice(0, 4).map((s) => `
      <article class="store-detail-card">
        <img src="${s.image}" alt="${s.name}" loading="lazy">
        <div class="store-detail-body">
          <span class="eyebrow">${s.tag}</span>
          <h3>${s.name}</h3>
          <p>${s.address}</p>
          <p><strong>${s.hours}</strong> · ${s.phone}</p>
          <div class="store-detail-actions">
            <a href="${s.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="min-height:36px;padding:0 16px;font-size:12px;">Get Directions</a>
            <button type="button" class="btn-outline" style="min-height:36px;padding:0 14px;font-size:12px;" data-open-live>Book Visit</button>
          </div>
        </div>
      </article>
    `).join('');
  }

  function openStoresModal() { openDialog(byId('stores-dialog')); }

  /* ---------------- Popular Searches ---------------- */
  function renderPopularSearches() {
    const wrap = byId('popular-searches');
    wrap.innerHTML = Object.entries(DATA.popularSearches).map(([group, tags]) => `
      <div class="ps-row">
        <span class="ps-label">${group}:</span>
        ${tags.map((t, i) => `
          <button type="button" class="ps-tag" data-ps-query="${t}">${t}</button>
          ${i < tags.length - 1 ? '<span class="ps-sep" aria-hidden="true">|</span>' : ''}
        `).join('')}
      </div>
    `).join('');

    wrap.querySelectorAll('[data-ps-query]').forEach((btn) => {
      btn.addEventListener('click', () => openSearch(btn.dataset.psQuery));
    });
  }

  /* ---------------- Cart & Wishlist ---------------- */
  function updateBadges() {
    const qty = state.cart.reduce((s, it) => s + it.qty, 0);
    byId('cart-count').textContent = qty;
    byId('cart-drawer-count').textContent = `(${qty})`;

    const wc = byId('wishlist-count');
    wc.textContent = state.wishlist.length;
    wc.hidden = state.wishlist.length === 0;
    byId('wishlist-drawer-count').textContent = `(${state.wishlist.length})`;
  }

  function addToCart(productId, size = 'M') {
    const p = productById(productId);
    if (!p || p.soldOut) return;
    const found = state.cart.find((it) => it.id === productId && it.size === size);
    if (found) found.qty += 1;
    else state.cart.push({ id: productId, size, qty: 1 });
    saveCart();
    updateBadges();
    const bag = byId('cart-open');
    bag.classList.remove('is-pop');
    void bag.offsetWidth;
    bag.classList.add('is-pop');
  }

  function toggleWishlist(productId) {
    const i = state.wishlist.indexOf(productId);
    if (i >= 0) { state.wishlist.splice(i, 1); toast('Removed from wishlist'); }
    else { state.wishlist.push(productId); toast('Saved to wishlist'); }
    saveWish();
    updateBadges();
    document.querySelectorAll(`[data-wish="${productId}"]`).forEach((btn) => {
      const saved = state.wishlist.includes(productId);
      btn.classList.toggle('is-saved', saved);
      btn.setAttribute('aria-pressed', String(saved));
    });
  }

  function renderCart() {
    const wrap = byId('cart-items');
    const upsell = byId('cart-upsell');
    const subtotal = state.cart.reduce((s, it) => {
      const p = productById(it.id);
      return s + (p ? p.price * it.qty : 0);
    }, 0);

    const pct = Math.min(100, (subtotal / FREE_SHIP_THRESHOLD) * 100);
    byId('shipping-meter-fill').style.width = `${pct}%`;
    byId('shipping-meter-text').textContent = subtotal >= FREE_SHIP_THRESHOLD
      ? 'Unlocked: Complimentary express shipping across India'
      : `Add ${fmtINR(FREE_SHIP_THRESHOLD - subtotal)} more for complimentary express shipping`;
    byId('cart-subtotal').textContent = fmtINR(subtotal);

    if (!state.cart.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Your bag is empty</strong><p>Explore our ready-to-ship kurta sets and festive edits.</p></div>`;
    } else {
      wrap.innerHTML = state.cart.map((it, idx) => {
        const p = productById(it.id);
        if (!p) return '';
        return `
          <div class="cart-row">
            <img src="${p.images[0]}" alt="${p.title}">
            <div class="cart-row-info">
              <strong>${p.title}</strong>
              <span class="cart-row-meta">Size: ${it.size} · ${fmtINR(p.price)}</span>
              <div class="cart-row-bottom">
                <div class="qty-stepper">
                  <button type="button" data-qty-delta="-1" data-cart-idx="${idx}" aria-label="Decrease quantity">−</button>
                  <span>${it.qty}</span>
                  <button type="button" data-qty-delta="1" data-cart-idx="${idx}" aria-label="Increase quantity">+</button>
                </div>
                <button type="button" class="remove-link" data-cart-rm="${idx}">Remove</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    const suggest = DATA.products.find((p) => !p.soldOut && !state.cart.some((c) => c.id === p.id));
    upsell.innerHTML = suggest ? `
      <div class="cart-upsell-title">Complete Your Wardrobe</div>
      <div class="upsell-card">
        <img src="${suggest.images[0]}" alt="${suggest.title}">
        <div><strong>${suggest.title}</strong><span>${fmtINR(suggest.price)}</span></div>
        <button type="button" class="upsell-add" data-upsell-add="${suggest.id}">+ Add</button>
      </div>
    ` : '';
  }

  function renderWishlist() {
    const wrap = byId('wishlist-items');
    if (!state.wishlist.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nothing saved yet</strong><p>Tap the heart icon on any silhouette to save it here.</p></div>`;
      return;
    }
    wrap.innerHTML = state.wishlist.map((id) => {
      const p = productById(id);
      if (!p) return '';
      return `
        <div class="cart-row">
          <img src="${p.images[0]}" alt="${p.title}">
          <div class="cart-row-info">
            <strong>${p.title}</strong>
            <span class="cart-row-meta">${fmtINR(p.price)}</span>
            <div class="cart-row-bottom">
              <button type="button" class="upsell-add" data-wish-move="${p.id}" ${p.soldOut ? 'disabled' : ''}>${p.soldOut ? 'Sold Out' : 'Move to Bag'}</button>
              <button type="button" class="remove-link" data-wish="${p.id}">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ---------------- Quick View / Mini-PDP ---------------- */
  function openQuickView(productId) {
    const p = productById(productId);
    if (!p) return;
    state.qvSize = p.sizes.includes('M') ? 'M' : p.sizes[0];

    const body = byId('qv-body');
    body.innerHTML = `
      <div class="qv-media">
        <img class="qv-main-img" id="qv-main-img" src="${p.images[0]}" alt="${p.title}">
        ${p.images.length > 1 ? `
          <div class="qv-thumbs">
            ${p.images.map((src, i) => `
              <button type="button" class="qv-thumb ${i === 0 ? 'is-active' : ''}" data-qv-src="${src}">
                <img src="${src}" alt="View ${i + 1}">
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div class="qv-info">
        <div>
          <span class="eyebrow">SKU #${p.code} · Mimakiya Atelier</span>
          <h2>${p.title}</h2>
        </div>
        <div class="card-price-row">
          <span class="price-now" style="font-size:1.35rem;">${fmtINR(p.price)}</span>
          ${p.comparePrice ? `<span class="price-compare">${fmtINR(p.comparePrice)}</span>` : ''}
        </div>
        <span class="qv-dispatch">${p.dispatch}</span>
        <p class="qv-fabric">${p.fabric}</p>
        <div>
          <div class="size-head"><span>Select Size</span><span>${p.fitNote}</span></div>
          <div class="size-pills">
            ${p.sizes.map((sz) => `<button type="button" class="size-pill ${sz === state.qvSize ? 'is-active' : ''}" data-qv-sz="${sz}">${sz}</button>`).join('')}
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn-primary" style="flex:1;" id="qv-add-btn" ${p.soldOut ? 'disabled' : ''}>${p.soldOut ? 'Currently Sold Out' : 'Add to Bag'}</button>
          <a href="https://wa.me/918849846661?text=${encodeURIComponent(`Hi Mimakiya, I am interested in ${p.title} (#${p.code}).`)}" target="_blank" rel="noopener noreferrer" class="btn-outline">WhatsApp</a>
        </div>
        <div>
          <div class="pincode-box">
            <input type="text" id="pincode-in" maxlength="6" placeholder="Enter 6-digit pincode for ETA">
            <button type="button" class="btn-outline" style="min-height:38px;padding:0 16px;" id="pincode-btn">Check</button>
          </div>
          <p class="pincode-msg" id="pincode-msg"></p>
        </div>
        <details class="qv-acc" open>
          <summary>Fabric &amp; Care Instructions <span>+</span></summary>
          <p>${p.care}</p>
        </details>
      </div>
    `;

    body.querySelectorAll('[data-qv-src]').forEach((t) => {
      t.addEventListener('click', () => {
        byId('qv-main-img').src = t.dataset.qvSrc;
        body.querySelectorAll('.qv-thumb').forEach((x) => x.classList.toggle('is-active', x === t));
      });
    });
    body.querySelectorAll('[data-qv-sz]').forEach((s) => {
      s.addEventListener('click', () => {
        state.qvSize = s.dataset.qvSz;
        body.querySelectorAll('.size-pill').forEach((x) => x.classList.toggle('is-active', x === s));
      });
    });
    byId('qv-add-btn').addEventListener('click', () => {
      addToCart(p.id, state.qvSize);
      closeTopLayer(byId('qv-dialog'));
      renderCart();
      openDialog(byId('cart-dialog'));
    });
    byId('pincode-btn').addEventListener('click', () => {
      const val = byId('pincode-in').value.trim();
      const msg = byId('pincode-msg');
      if (!/^\d{6}$/.test(val)) {
        msg.style.color = '#a2272c';
        msg.textContent = 'Please enter a valid 6-digit Indian pincode.';
      } else {
        msg.style.color = '#1c704c';
        msg.textContent = `Est. delivery to ${val}: 3–5 business days · COD available.`;
      }
    });

    openDialog(byId('qv-dialog'));
  }

  /* ---------------- Predictive Search ---------------- */
  function renderSearchHits(query = '') {
    const q = query.trim().toLowerCase();
    const hits = q
      ? DATA.products.filter((p) => `${p.title} ${p.fabric} ${p.code} ${p.category}`.toLowerCase().includes(q))
      : DATA.products.slice(0, 6);
    const wrap = byId('search-results');
    if (!hits.length) {
      wrap.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><strong>No matches for "${query}"</strong><p>Try Mull Chanderi, Salsa Crush, Shimmer, or Co-Ord.</p></div>`;
      return;
    }
    wrap.innerHTML = hits.slice(0, 10).map((p) => `
      <button type="button" class="search-hit" data-search-qv="${p.id}">
        <img src="${p.images[0]}" alt="${p.title}" loading="lazy">
        <div><strong>${p.title}</strong><span>${fmtINR(p.price)}</span></div>
      </button>
    `).join('');
  }

  function openSearch(prefill = '') {
    const inp = byId('search-input');
    inp.value = prefill;
    renderSearchHits(prefill);
    openDialog(byId('search-dialog'));
    setTimeout(() => inp.focus(), 60);
  }

  /* ---------------- Global Event Delegation ---------------- */
  function initDelegatedEvents() {
    document.addEventListener('click', (e) => {
      const qv = e.target.closest('[data-qv]');
      if (qv) { e.preventDefault(); openQuickView(qv.dataset.qv); return; }

      const searchQv = e.target.closest('[data-search-qv]');
      if (searchQv) { closeTopLayer(byId('search-dialog')); openQuickView(searchQv.dataset.searchQv); return; }

      const wish = e.target.closest('[data-wish]');
      if (wish) { e.preventDefault(); toggleWishlist(wish.dataset.wish); if (byId('wishlist-dialog').open) renderWishlist(); return; }

      const wishMove = e.target.closest('[data-wish-move]');
      if (wishMove) { addToCart(wishMove.dataset.wishMove, 'M'); closeTopLayer(byId('wishlist-dialog')); renderCart(); openDialog(byId('cart-dialog')); return; }

      const qAdd = e.target.closest('[data-quick-add]');
      if (qAdd) { addToCart(qAdd.dataset.quickAdd, qAdd.dataset.size); toast(`Added size ${qAdd.dataset.size} to bag`); return; }

      const upsellAdd = e.target.closest('[data-upsell-add]');
      if (upsellAdd) { addToCart(upsellAdd.dataset.upsellAdd, 'M'); renderCart(); return; }

      const qtyBtn = e.target.closest('[data-qty-delta]');
      if (qtyBtn) {
        const i = Number(qtyBtn.dataset.cartIdx);
        const item = state.cart[i];
        if (!item) return;
        item.qty += Number(qtyBtn.dataset.qtyDelta);
        if (item.qty <= 0) state.cart.splice(i, 1);
        saveCart(); updateBadges(); renderCart(); return;
      }

      const rmBtn = e.target.closest('[data-cart-rm]');
      if (rmBtn) {
        state.cart.splice(Number(rmBtn.dataset.cartRm), 1);
        saveCart(); updateBadges(); renderCart(); return;
      }

      const reelBtn = e.target.closest('[data-open-reel]');
      if (reelBtn) { openReel(Number(reelBtn.dataset.openReel)); return; }

      const liveBtn = e.target.closest('[data-open-live]');
      if (liveBtn) {
        if (byId('stores-dialog').open) closeTopLayer(byId('stores-dialog'));
        openDialog(byId('live-dialog'));
        return;
      }

      const storeBtn = e.target.closest('[data-open-stores]');
      if (storeBtn) { openStoresModal(); return; }

      const scrollerBtn = e.target.closest('[data-scroll-target]');
      if (scrollerBtn) {
        const target = byId(scrollerBtn.dataset.scrollTarget);
        if (target) target.scrollBy({ left: Number(scrollerBtn.dataset.dir) * 320, behavior: 'smooth' });
        return;
      }
    });

    byId('open-stores-btn')?.addEventListener('click', openStoresModal);
    byId('footer-store-btn')?.addEventListener('click', openStoresModal);

    byId('search-input').addEventListener('input', (e) => renderSearchHits(e.target.value));
    document.querySelectorAll('.search-chip').forEach((ch) => {
      ch.addEventListener('click', () => { byId('search-input').value = ch.dataset.query; renderSearchHits(ch.dataset.query); });
    });

    byId('checkout-btn').addEventListener('click', () => {
      if (!state.cart.length) { toast('Add at least one style before checkout.'); return; }
      toast('Checkout preview ready — wires directly to Shopify / GoKwik Checkout.');
    });

    byId('newsletter-form').addEventListener('submit', (e) => {
      e.preventDefault();
      e.target.reset();
      toast('Welcome to the Mimakiya Inner Circle!');
    });

    byId('live-booking-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = e.target.name.value.trim();
      e.target.reset();
      closeTopLayer(byId('live-dialog'));
      toast(`Live video session requested for ${name || 'you'}!`);
    });
  }

  /* ---------------- Reveal Fallback for non-view()-timeline browsers ---------------- */
  function initRevealFallback() {
    if (REDUCED_MOTION() || CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) return;
    const nodes = document.querySelectorAll('.reveal-section');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal-visible');
          entry.target.classList.remove('reveal-pending');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    nodes.forEach((n) => {
      n.classList.add('reveal-pending');
      io.observe(n);
    });
  }

  /* ---------------- Responsive Footer Accordions ---------------- */
  function initFooterAccordions() {
    const sync = () => {
      const mobile = window.innerWidth <= 640;
      document.querySelectorAll('.footer-accordion').forEach((d) => {
        if (mobile) d.removeAttribute('open');
        else d.setAttribute('open', '');
      });
    };
    sync();
    window.addEventListener('resize', sync, { passive: true });
  }

  /* ---------------- Boot ---------------- */
  renderAnnouncements();
  initHeaderAndMegaMenu();
  initHero();
  renderDispatchStrip();
  initCoverflow();
  renderStrips();
  initReels();
  renderLookbook();
  initFits();
  renderCelebrity();
  renderStores();
  renderPopularSearches();
  updateBadges();
  initDelegatedEvents();
  initRevealFallback();
  initFooterAccordions();
})();
