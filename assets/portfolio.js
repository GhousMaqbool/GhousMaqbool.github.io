(() => {
  'use strict';
  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const qs = (s, parent = document) => parent.querySelector(s);
  const qsa = (s, parent = document) => Array.from(parent.querySelectorAll(s));
  root.classList.add('js-ready');
  qs('#year').textContent = new Date().getFullYear();

  // Navigation: mobile disclosure, section highlighting and page progress.
  const nav = qs('#navlinks'), menu = qs('.menu-toggle'), header = qs('header');
  const closeMenu = () => {
    nav.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', 'Open navigation');
  };
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  qsa('a', nav).forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menu.focus(); }
  });
  document.addEventListener('click', e => {
    if (!header.contains(e.target) && nav.classList.contains('open')) closeMenu();
  });
  const progress = qs('.scroll-progress span'), topButton = qs('#toTop');
  const navSections = qsa('a[href^="#"]', nav).map(a => ({a, section:qs(a.getAttribute('href'))})).filter(x => x.section);
  let scrollPending = false;
  function updateScroll() {
    scrollPending = false;
    const y = window.scrollY, range = Math.max(0, root.scrollHeight - innerHeight);
    const fraction = range ? Math.max(0, Math.min(1, y / range)) : 0;
    progress.style.transform = 'scaleX(' + fraction + ')';
    topButton.style.setProperty('--prog', (fraction * 100) + '%');
    topButton.classList.toggle('show', y > 420);
    header.classList.toggle('compact', y > 12);
    let active = null;
    navSections.forEach(x => {
      if (x.section.getBoundingClientRect().top <= innerHeight * .38) active = x;
    });
    if (range && y >= range - 3) active = navSections[navSections.length - 1];
    navSections.forEach(x => {
      const isActive = active === x;
      x.a.classList.toggle('active', isActive);
      if (isActive) x.a.setAttribute('aria-current', 'location');
      else x.a.removeAttribute('aria-current');
    });
  }
  function requestScroll() {
    if (!scrollPending) { scrollPending = true; requestAnimationFrame(updateScroll); }
  }
  window.addEventListener('scroll', requestScroll, {passive:true});
  window.addEventListener('resize', requestScroll, {passive:true});
  topButton.addEventListener('click', () => window.scrollTo({top:0, behavior: motion.matches ? 'auto' : 'smooth'}));
  updateScroll();

  // Role cycling; accessible role summary is static.
  const typing = qs('#typing');
  const roles = ['Flutter Developer', 'React Developer', 'Django Developer', 'Python Developer', 'Aspiring Software Engineer'];
  let role = 0, chars = roles[0].length, removing = true, typeTimer;
  function type() {
    if (motion.matches || document.hidden) return;
    const current = roles[role];
    if (removing) {
      chars--;
      if (chars < 0) { role = (role + 1) % roles.length; chars = 0; removing = false; }
    } else { chars++; }
    typing.textContent = roles[role].slice(0, Math.max(0, chars));
    if (!removing && chars === roles[role].length) {
      removing = true; typeTimer = setTimeout(type, 1900);
    } else typeTimer = setTimeout(type, removing ? 42 : 72);
  }
  function resetTyping() {
    clearTimeout(typeTimer);
    if (motion.matches) { role = 0; chars = roles[0].length; removing = true; typing.textContent = roles[0]; }
    else if (!document.hidden) typeTimer = setTimeout(type, 1800);
  }
  resetTyping();
  motion.addEventListener('change', resetTyping);
  document.addEventListener('visibilitychange', resetTyping);

  // Reveal once when a section or card enters the viewport.
  const revealEls = qsa('section .sec-label, section h2, section .sub, .about p:not(.sub), .skill-card, .project, .step, .titem, .cert, .contact-grid');
  const heroChildren = qsa('.hero-copy > *');
  heroChildren.forEach((el, i) => el.style.setProperty('--i', i));
  let revealObserver;
  if ('IntersectionObserver' in window && !motion.matches) {
    root.classList.add('motion-ready');
    revealObserver = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (isIntersecting) { target.classList.add('visible'); revealObserver.unobserve(target); }
      }
    }, {threshold:.07, rootMargin:'0px 0px -18px 0px'});
    revealEls.forEach((el, i) => {
      el.classList.add('reveal');
      el.style.setProperty('--delay', (i % 3) * 75 + 'ms');
      revealObserver.observe(el);
    });
  }
  // Focus must never land on an invisible link or input.
  document.addEventListener('focusin', e => {
    const item = e.target.closest('.reveal');
    if (item) item.classList.add('visible');
  });
  motion.addEventListener('change', () => {
    if (motion.matches) {
      root.classList.remove('motion-ready');
      revealEls.forEach(el => el.classList.add('visible'));
      revealObserver?.disconnect();
    }
  });

  // Count up only once, leaving the correct value in static HTML.
  const counters = qsa('[data-count]');
  function count(el) {
    const end = Number(el.dataset.count), suffix = el.dataset.suffix || '';
    if (motion.matches) return;
    const start = performance.now();
    function frame(now) {
      const p = Math.min(1, (now - start) / 1050);
      el.textContent = (motion.matches ? end : Math.round(end * (1 - Math.pow(1 - p, 3)))) + suffix;
      if (p < 1 && !motion.matches) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window && !motion.matches) {
    const counterObserver = new IntersectionObserver(entries => {
      entries.forEach(({target, isIntersecting}) => {
        if (isIntersecting) { counterObserver.unobserve(target); count(target); }
      });
    }, {threshold:.5});
    counters.forEach(el => counterObserver.observe(el));
  }

  // Pointer-aware card lighting and restrained perspective tilt; no touch effects.
  const cards = qsa('.project, .skill-card, .step, .cert');
  const portrait = qs('.photo-wrap');
  const resetPointer = card => {
    ['--px','--py','--rx','--ry','--hero-rx','--hero-ry'].forEach(name => card.style.removeProperty(name));
  };
  cards.forEach(card => {
    card.addEventListener('pointermove', e => {
      if (motion.matches || !finePointer.matches || e.pointerType === 'touch') return;
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left)/r.width, y = (e.clientY - r.top)/r.height;
      card.style.setProperty('--px', (x*100)+'%');
      card.style.setProperty('--py', (y*100)+'%');
      if (card.classList.contains('project')) {
        card.style.setProperty('--rx', ((.5-y)*5)+'deg');
        card.style.setProperty('--ry', ((x-.5)*5)+'deg');
      }
    }, {passive:true});
    card.addEventListener('pointerleave', () => resetPointer(card));
  });
  portrait.addEventListener('pointermove', e => {
    if (motion.matches || !finePointer.matches || e.pointerType === 'touch') return;
    const r = portrait.getBoundingClientRect();
    portrait.style.setProperty('--hero-rx', ((.5-(e.clientY-r.top)/r.height)*7)+'deg');
    portrait.style.setProperty('--hero-ry', (((e.clientX-r.left)/r.width-.5)*7)+'deg');
  }, {passive:true});
  portrait.addEventListener('pointerleave', () => resetPointer(portrait));

  // Category filters preserve existing links and details.
  const filters = qsa('.filter'), projects = qsa('.project'), projectCount = qs('#project-count');
  filters.forEach(filter => {
    filter.addEventListener('click', () => {
      const category = filter.dataset.filter;
      filters.forEach(b => {
        const active = b === filter;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      let count = 0;
      projects.forEach(project => {
        const visible = category === 'all' || project.dataset.category === category;
        project.hidden = !visible;
        if (visible) {
          count++;
          project.classList.add('visible');
          revealObserver?.unobserve(project);
          if (!motion.matches && typeof project.animate === 'function') {
            project.getAnimations().forEach(a => a.cancel());
            project.animate([{opacity:.35, translate:'0 10px'}, {opacity:1,translate:'0 0'}], {duration:280, easing:'ease-out', delay:(count-1)*35, fill:'backwards'});
          }
        }
      });
      projectCount.textContent = count + (count === 1 ? ' project' : ' projects');
      requestScroll();
    });
  });

  // Match the width of the duplicated marquee for a seamless loop.
  const marquee = qs('#marquee');
  const clone = qs('.marquee-group',marquee).cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  marquee.append(clone);

  // Lightweight Canvas constellation, paused offscreen or on hidden tabs.
  const hero = qs('.hero'), canvas = qs('.hero-canvas');
  const ctx = canvas.getContext('2d');
  if (ctx) {
    let dots = [], width = 0, height = 0, dpr = 1, frameId = 0, inView = true, previous = 0;
    const mouse = {x: -2000, y:-2000};
    function resize() {
      const rect = hero.getBoundingClientRect();
      width = rect.width; height = rect.height;
      dpr = Math.min(devicePixelRatio || 1, 1.7);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const n = width < 700 ? 16 : Math.min(39, Math.round(width / 35));
      dots = Array.from({length:n}, () => ({x:Math.random()*width,y:Math.random()*height,vx:(Math.random()-.5)*.32,vy:(Math.random()-.5)*.32,r:.75+Math.random()*1.6}));
    }
    function draw(now) {
      frameId = 0;
      if (!inView || document.hidden || motion.matches) return;
      const dt = Math.min((now - previous) / 16.67 || 1, 2);
      previous = now;
      ctx.clearRect(0,0,width,height);
      dots.forEach((p,i) => {
        p.x += p.vx*dt; p.y += p.vy*dt;
        if (p.x < -4) p.x = width+4; if (p.x > width+4) p.x = -4;
        if (p.y < -4) p.y = height+4; if (p.y > height+4) p.y = -4;
        for (let j = i+1; j < dots.length; j++) {
          const q = dots[j], distance = Math.hypot(q.x - p.x, q.y - p.y);
          if (distance < 105) {
            ctx.strokeStyle = 'rgba(255,208,109,' + (1-distance/105)*.14 + ')';
            ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke();
          }
        }
        const md = Math.hypot(mouse.x-p.x, mouse.y-p.y);
        ctx.fillStyle = md < 125 ? '#ffdf8ea8' : '#fcd18055';
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
        if (md < 105) {
          ctx.strokeStyle = 'rgba(255,208,109,' + (1-md/105)*.22 + ')';
          ctx.beginPath(); ctx.moveTo(mouse.x,mouse.y); ctx.lineTo(p.x,p.y);ctx.stroke();
        }
      });
      frameId = requestAnimationFrame(draw);
    }
    function run() {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      if (inView && !document.hidden && !motion.matches) { previous = performance.now(); frameId = requestAnimationFrame(draw); }
      else ctx.clearRect(0,0,width,height);
    }
    hero.addEventListener('pointermove',e => {
      if (!finePointer.matches) return;
      const r = hero.getBoundingClientRect();
      mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;
    },{passive:true});
    hero.addEventListener('pointerleave', () => { mouse.x=mouse.y=-2000; });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
    else window.addEventListener('resize',resize,{passive:true});
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
      inView=entries[0].isIntersecting;run();
    }).observe(hero);
    document.addEventListener('visibilitychange',run);
    motion.addEventListener('change',run);
    resize();run();
  }

  // Static GitHub Pages contact form: draft an email locally, never pretend it was sent.
  const form = qs('#contact-form'), toast = qs('#toast');
  let toastTimer;
  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 4500);
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = qs('#cf-name').value.trim(), email = qs('#cf-email').value.trim();
    const subject = qs('#cf-subject').value.trim() || 'Message from your portfolio';
    const message = qs('#cf-message').value.trim();
    if (!name || !email || !message) { showToast('Please fill in your name, email and message.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Please enter a valid email address.'); return; }
    const body = 'Hi Ghous,\n\n' + message + '\n\n— ' + name + ' (' + email + ')';
    showToast('Opening your email app. Review your message and press Send there.');
    window.location.href = 'mailto:ghousmaqbool@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
})();
