/* Автодрайвер Плюс — interactions. No dependencies. */
(() => {
  'use strict';

  const CFG = Object.assign({ leadEndpoint: '', viberNumber: '+380681490057', phone: '+380681490057', phoneLabel: '068 149 00 57' }, window.ADP_CONFIG || {});
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.dataLayer = window.dataLayer || [];
  const track = (event, data = {}) => window.dataLayer.push(Object.assign({ event }, data));

  /* ---------- Header: scrolled state ---------- */
  const header = $('[data-header]');
  const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile navigation ---------- */
  const nav = $('[data-nav]');
  const burger = $('[data-burger]');
  const setNav = (open) => {
    if (!nav || !burger) return;
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    document.body.classList.toggle('nav-open', open);
  };
  burger && burger.addEventListener('click', () => setNav(burger.getAttribute('aria-expanded') !== 'true'));
  nav && nav.addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) setNav(false);
  });
  window.addEventListener('resize', () => { if (window.innerWidth >= 1000) setNav(false); });

  /* ---------- Dropdown ---------- */
  $$('[data-sub]').forEach((item) => {
    const btn = $('.nav__toggle', item);
    btn.addEventListener('click', () => {
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
    item.addEventListener('focusout', (e) => {
      if (window.innerWidth >= 1000 && !item.contains(e.relatedTarget)) {
        item.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    $$('[data-sub].is-open').forEach((i) => { i.classList.remove('is-open'); $('.nav__toggle', i).setAttribute('aria-expanded', 'false'); });
    if (nav && nav.classList.contains('is-open')) { setNav(false); burger.focus(); }
  });
  document.addEventListener('click', (e) => {
    $$('[data-sub].is-open').forEach((i) => {
      if (!i.contains(e.target) && window.innerWidth >= 1000) { i.classList.remove('is-open'); $('.nav__toggle', i).setAttribute('aria-expanded', 'false'); }
    });
  });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$('[data-reveal], .acrostic');
  $$('.acrostic__row').forEach((r, i) => { r.style.transitionDelay = `${i * 60}ms`; });
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Tabs ---------- */
  $$('[data-tabs]').forEach((root) => {
    const tabs = $$('[role="tab"]', root);
    const select = (tab, focus, initial) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      if (tab.dataset.hash && !initial) history.replaceState(null, '', `#${tab.dataset.hash}`);
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const k = e.key;
        let n = null;
        if (k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (k === 'Home') n = tabs[0];
        if (k === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    // deep link: galereya/#komand
    const fromHash = tabs.find((t) => t.dataset.hash && `#${t.dataset.hash}` === location.hash);
    if (fromHash) select(fromHash, false, true);
  });

  /* ---------- Lightbox ---------- */
  let lb = null;
  let lbItems = [];
  let lbIndex = 0;
  let lbReturn = null;
  const buildLightbox = () => {
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Перегляд фото');
    lb.innerHTML = `
      <div class="lightbox__bar"><span class="lightbox__count" aria-live="polite"></span>
        <button class="lightbox__btn lightbox__close" type="button" aria-label="Закрити"><svg aria-hidden="true"><use href="#i-close"/></svg></button></div>
      <div class="lightbox__stage">
        <button class="lightbox__btn lightbox__prev" type="button" aria-label="Попереднє фото"><svg aria-hidden="true"><use href="#i-left"/></svg></button>
        <img class="lightbox__img" alt="">
        <button class="lightbox__btn lightbox__next" type="button" aria-label="Наступне фото"><svg aria-hidden="true"><use href="#i-right"/></svg></button>
      </div>
      <p class="lightbox__cap"></p>`;
    document.body.appendChild(lb);
    $('.lightbox__close', lb).addEventListener('click', closeLightbox);
    $('.lightbox__prev', lb).addEventListener('click', () => showLb(lbIndex - 1));
    $('.lightbox__next', lb).addEventListener('click', () => showLb(lbIndex + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lightbox__stage')) closeLightbox(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') showLb(lbIndex + 1);
      if (e.key === 'ArrowLeft') showLb(lbIndex - 1);
      if (e.key === 'Tab') { // focus trap
        const f = $$('button', lb);
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    let x0 = null;
    lb.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) showLb(lbIndex + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  };
  const showLb = (i) => {
    lbIndex = (i + lbItems.length) % lbItems.length;
    const a = lbItems[lbIndex];
    const img = $('.lightbox__img', lb);
    const alt = $('img', a).alt;
    img.style.opacity = '0';
    img.onload = () => { img.style.opacity = '1'; };
    img.src = a.getAttribute('href');
    img.width = Number(a.dataset.w) || 1024;
    img.height = Number(a.dataset.h) || 768;
    img.alt = alt;
    $('.lightbox__cap', lb).textContent = alt;
    $('.lightbox__count', lb).textContent = `${lbIndex + 1} / ${lbItems.length}`;
    [lbIndex + 1, lbIndex - 1].forEach((n) => { const p = lbItems[(n + lbItems.length) % lbItems.length]; if (p) { const im = new Image(); im.src = p.getAttribute('href'); } });
  };
  const openLightbox = (a) => {
    if (!lb) buildLightbox();
    lbItems = $$(`[data-lightbox="${a.dataset.lightbox}"]`);
    lbReturn = a;
    lb.hidden = false;
    document.body.classList.add('modal-open');
    showLb(lbItems.indexOf(a));
    requestAnimationFrame(() => lb.classList.add('is-open'));
    $('.lightbox__close', lb).focus();
  };
  function closeLightbox() {
    if (!lb) return;
    lb.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    setTimeout(() => { lb.hidden = true; }, reduceMotion ? 0 : 220);
    lbReturn && lbReturn.focus();
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-lightbox]');
    if (!a) return;
    e.preventDefault();
    openLightbox(a);
  });

  /* ---------- Lead modal ---------- */
  const modal = $('[data-modal]');
  let modalReturn = null;
  const openModal = (cat, trigger) => {
    if (!modal) return;
    modalReturn = trigger || null;
    const form = $('form', modal);
    resetForm(form);
    if (cat) {
      const r = $$('input[name="category"]', form).find((i) => i.value === cat);
      if (r) r.checked = true;
    }
    setNav(false);
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    document.body.classList.add('modal-open');
    setTimeout(() => { const n = $('input[name="name"]', modal); n && n.focus(); }, 60);
    track('lead_form_open', { category: cat || '' });
  };
  const closeModal = () => {
    if (!modal) return;
    if (typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open');
  };
  modal && modal.addEventListener('close', () => {
    document.body.classList.remove('modal-open');
    modalReturn && modalReturn.focus && modalReturn.focus();
  });
  modal && modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  $$('[data-modal-close]').forEach((b) => b.addEventListener('click', closeModal));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lead]');
    if (!t) return;
    e.preventDefault();
    openModal(t.getAttribute('data-lead') || '', t);
  });

  /* ---------- Click tracking (calls / viber) ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-track]');
    if (t) track(`click_${t.dataset.track}`, { location: t.closest('section, header, footer, .mbar, dialog')?.id || t.className });
  });

  /* ---------- Phone mask: +38 (0XX) XXX-XX-XX ---------- */
  // Normalises anything the user types, pastes or autofills to a 10-digit national number "0XXXXXXXXX".
  const digitsOf = (v) => {
    let d = v.replace(/\D/g, '');
    if (v.trim().startsWith('+38') || d.startsWith('38')) d = d.slice(2); // country code (also our own "+38 (" prefix)
    else if (d.startsWith('80')) d = d.slice(1); // old "8 0XX" format
    if (d.startsWith('0380')) d = d.slice(3); // "+380..." typed after our prefix (no UA code starts with 038)
    if (d.startsWith('080')) d = d.slice(2); // "8 0XX..." typed after our prefix
    if (d.startsWith('00')) d = d.slice(1); // leading 0 typed again after the prefilled "(0"
    if (d && d[0] !== '0') d = `0${d}`;
    return d.slice(0, 10);
  };
  const formatPhone = (d) => {
    if (!d) return '';
    let out = `+38 (${d.slice(0, 3)}`;
    if (d.length >= 3) out += ')';
    if (d.length > 3) out += ` ${d.slice(3, 6)}`;
    if (d.length > 6) out += `-${d.slice(6, 8)}`;
    if (d.length > 8) out += `-${d.slice(8, 10)}`;
    return out;
  };
  $$('input[type="tel"]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const d = digitsOf(inp.value);
      if (e.inputType && e.inputType.startsWith('delete') && inp.value.length < formatPhone(d).length) return;
      inp.value = formatPhone(d);
    });
    inp.addEventListener('focus', () => { if (!inp.value) inp.value = '+38 (0'; });
    inp.addEventListener('blur', () => { if (digitsOf(inp.value).length <= 1) inp.value = ''; });
  });

  /* ---------- Lead forms ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const viberLink = `viber://chat?number=${encodeURIComponent(CFG.viberNumber)}`;
  const telLink = `tel:${CFG.phone}`;

  function resetForm(form) {
    if (!form) return;
    form.reset();
    form.classList.remove('is-done', 'is-loading');
    $$('.field', form).forEach((f) => f.classList.remove('is-invalid'));
    $$('[aria-invalid]', form).forEach((f) => f.removeAttribute('aria-invalid'));
    const res = $('.form-result', form);
    res.hidden = true;
    res.innerHTML = '';
  }

  const validate = (form) => {
    let ok = true;
    const name = form.elements.name;
    const phone = form.elements.phone;
    const nameOk = name.value.trim().length >= 2;
    const phoneOk = digitsOf(phone.value).length === 10;
    [[name, nameOk], [phone, phoneOk]].forEach(([el, valid]) => {
      const field = el.closest('.field');
      field.classList.toggle('is-invalid', !valid);
      if (valid) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); } else { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', `${el.id}-err`); }
      if (!valid && ok) { el.focus(); ok = false; }
    });
    return ok;
  };

  const showResult = (form, html) => {
    const res = $('.form-result', form);
    res.innerHTML = html;
    res.hidden = false;
    form.classList.add('is-done');
    res.focus({ preventScroll: false });
  };

  $$('[data-lead-form]').forEach((form) => {
    form.addEventListener('input', (e) => {
      const f = e.target.closest('.field');
      if (f && f.classList.contains('is-invalid')) {
        const valid = e.target.name === 'phone' ? digitsOf(e.target.value).length === 10 : e.target.value.trim().length >= 2;
        if (valid) { f.classList.remove('is-invalid'); e.target.removeAttribute('aria-invalid'); }
      }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.elements.company && form.elements.company.value) return; // honeypot
      if (!validate(form)) return;
      const data = {
        name: form.elements.name.value.trim(),
        phone: formatPhone(digitsOf(form.elements.phone.value)),
        category: (form.querySelector('input[name="category"]:checked') || {}).value || 'не вказано',
        page: document.title,
        url: location.href,
        form: form.dataset.formId,
        createdAt: new Date().toISOString()
      };
      const message = `Заявка на навчання з сайту\nІм'я: ${data.name}\nТелефон: ${data.phone}\nКатегорія: ${data.category}`;
      form.classList.add('is-loading');
      let sent = false;
      if (CFG.leadEndpoint) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 12000);
          const res = await fetch(CFG.leadEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // simple request: no CORS preflight
            body: JSON.stringify(data),
            mode: CFG.leadEndpoint.includes('script.google.com') ? 'no-cors' : 'cors',
            signal: ctrl.signal
          });
          clearTimeout(timer);
          sent = res.type === 'opaque' || res.ok;
        } catch (err) {
          sent = false;
        }
      }
      form.classList.remove('is-loading');
      track('lead_submit', { category: data.category, delivery: sent ? 'endpoint' : 'messenger', form: data.form });

      if (sent) {
        showResult(form, `
          <div class="form-result__icon"><svg aria-hidden="true"><use href="#i-check"/></svg></div>
          <p class="form-result__title">Дякуємо, ${esc(data.name)}!</p>
          <p>Заявку отримано. Адміністратор зателефонує вам на номер ${esc(data.phone)} у робочий час: Пн–Чт 9:00–18:00, Пт 9:00–17:00.</p>`);
        return;
      }
      let copied = false;
      try { await navigator.clipboard.writeText(message); copied = true; } catch (err) { copied = false; }
      showResult(form, `
        <div class="form-result__icon"><svg aria-hidden="true"><use href="#i-send"/></svg></div>
        <p class="form-result__title">Залишився один крок</p>
        <p>Надішліть заявку нам у Viber${copied ? ' — текст уже скопійовано, просто вставте його в чат' : ''}. Або зателефонуйте — адміністратор одразу запише вас.</p>
        <div class="form-result__msg">${esc(message)}</div>
        <div class="form-result__actions">
          <a class="btn btn--primary btn--block" href="${viberLink}" data-track="viber"><svg aria-hidden="true"><use href="#i-viber"/></svg>Надіслати у Viber</a>
          <a class="btn btn--ghost btn--block" href="${telLink}" data-track="call"><svg aria-hidden="true"><use href="#i-phone"/></svg>Зателефонувати ${esc(CFG.phoneLabel)}</a>
        </div>`);
    });
  });

  /* ---------- Lazy Google map ---------- */
  $$('[data-map]').forEach((box) => {
    const load = () => {
      if (box.querySelector('iframe')) return;
      const f = document.createElement('iframe');
      f.src = box.dataset.src;
      f.title = 'Автошкола «Автодрайвер Плюс» на карті Google';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.allowFullscreen = true;
      box.appendChild(f);
      const ph = $('.map__placeholder', box);
      f.addEventListener('load', () => { ph && ph.remove(); });
    };
    const btn = $('[data-map-load]', box);
    btn && btn.addEventListener('click', load);
  });

  /* ---------- Mobile action bar: hide while a form is on screen ---------- */
  const mbar = $('.mbar');
  if (mbar && 'IntersectionObserver' in window) {
    const visible = new Set();
    const io2 = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
      mbar.classList.toggle('is-hidden', visible.size > 0);
    }, { threshold: 0.25 });
    $$('.contact__card, .footer').forEach((el) => io2.observe(el));
  }
})();
