/* ================================================
   SUPERNATURAL — SCRIPT.JS
   Immersive engine + narrative + density
   ================================================ */

(function () {
    'use strict';

    gsap.registerPlugin(ScrollTrigger);

    let soundEnabled = false;
    let audioCtx = null;
    let lastScrollY = 0;
    let lastScrollTime = Date.now();

    // ── CURSOR ────────────────────────────
    const cursor = document.getElementById('cursor');
    const cursorRing = cursor.querySelector('.cursor__ring');
    let mouseX = window.innerWidth / 2, mouseY = window.innerHeight / 2;
    let cursorX = mouseX, cursorY = mouseY, ringX = mouseX, ringY = mouseY;

    document.addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });

    document.querySelectorAll('[data-cursor]').forEach(el => {
        const mode = el.getAttribute('data-cursor');
        el.addEventListener('mouseenter', () => { cursor.className = 'cursor cursor--' + mode; });
        el.addEventListener('mouseleave', () => { cursor.className = 'cursor'; });
    });

    function updateCursor() {
        cursorX += (mouseX - cursorX) * 0.2;
        cursorY += (mouseY - cursorY) * 0.2;
        ringX += (mouseX - ringX) * 0.08;
        ringY += (mouseY - ringY) * 0.08;
        cursor.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;
        cursorRing.style.transform = `translate3d(${ringX - cursorX}px, ${ringY - cursorY}px, 0)`;
        requestAnimationFrame(updateCursor);
    }
    updateCursor();
    document.addEventListener('mouseleave', () => { cursor.style.opacity = '0'; });
    document.addEventListener('mouseenter', () => { cursor.style.opacity = '1'; });


    // ── PROXIMITY LIGHTING ────────────────
    const proximityEls = document.querySelectorAll('[data-proximity]');
    function updateProximity() {
        proximityEls.forEach(el => {
            const r = el.getBoundingClientRect();
            const dist = Math.hypot(mouseX - (r.left + r.width / 2), mouseY - (r.top + r.height / 2));
            el.classList.toggle('proximity-active', dist < 200);
        });
        requestAnimationFrame(updateProximity);
    }
    updateProximity();


    // ── GRAIN ─────────────────────────────
    const grainCanvas = document.getElementById('grain');
    const grainCtx = grainCanvas.getContext('2d');
    let grainIntensity = 25;

    function resizeGrain() { grainCanvas.width = window.innerWidth; grainCanvas.height = window.innerHeight; }
    window.addEventListener('resize', resizeGrain);
    resizeGrain();

    function renderGrain() {
        const w = grainCanvas.width, h = grainCanvas.height;
        const img = grainCtx.createImageData(w, h);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const v = Math.random() * 255;
            d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = grainIntensity;
        }
        grainCtx.putImageData(img, 0, 0);
    }
    setInterval(renderGrain, 80);
    setInterval(() => {
        grainCanvas.classList.add('grain--spike'); grainIntensity = 60;
        setTimeout(() => { grainCanvas.classList.remove('grain--spike'); grainIntensity = 25; }, 300);
    }, 45000);


    // ── MOTION BLUR ───────────────────────
    const motionBlur = document.getElementById('motion-blur');
    let blurTimeout;
    window.addEventListener('scroll', () => {
        const now = Date.now();
        const dt = now - lastScrollTime;
        const dy = Math.abs(window.scrollY - lastScrollY);
        if (dy / Math.max(dt, 1) * 16 > 30) {
            motionBlur.classList.add('active');
            clearTimeout(blurTimeout);
            blurTimeout = setTimeout(() => motionBlur.classList.remove('active'), 150);
        }
        lastScrollY = window.scrollY;
        lastScrollTime = now;
    }, { passive: true });


    // ── DEPTH PARALLAX ────────────────────
    document.querySelectorAll('[data-depth]').forEach(el => {
        const speed = parseFloat(el.getAttribute('data-depth'));
        gsap.to(el, {
            yPercent: speed * 100, ease: 'none',
            scrollTrigger: { trigger: el.closest('.section') || el, start: 'top bottom', end: 'bottom top', scrub: true }
        });
    });


    // ── AUDIO ─────────────────────────────
    const soundToggle = document.getElementById('sound-toggle');
    let engineNode, windNode, crackleNode, masterGain;

    function initAudio() {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0;
        masterGain.connect(audioCtx.destination);
        engineNode = createDrone(55, 'sine', 0.08);
        windNode = createNoise(0.04, 400, 'lowpass');
        crackleNode = createNoise(0.015, 2000, 'highpass');
        masterGain.gain.linearRampToValueAtTime(0.6, audioCtx.currentTime + 2);
    }

    function createDrone(f, t, v) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = t; o.frequency.value = f; g.gain.value = v;
        o.connect(g); g.connect(masterGain); o.start();
        return { osc: o, gain: g };
    }

    function createNoise(v, c, ft) {
        const bs = audioCtx.sampleRate * 2, b = audioCtx.createBuffer(1, bs, audioCtx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < bs; i++) d[i] = Math.random() * 2 - 1;
        const n = audioCtx.createBufferSource(); n.buffer = b; n.loop = true;
        const f = audioCtx.createBiquadFilter(); f.type = ft; f.frequency.value = c;
        const g = audioCtx.createGain(); g.gain.value = v;
        n.connect(f); f.connect(g); g.connect(masterGain); n.start();
        return { noise: n, filter: f, gain: g };
    }

    function updateSoundMix() {
        if (!audioCtx || !soundEnabled) return;
        const p = window.scrollY / (document.documentElement.scrollHeight - window.innerHeight);
        engineNode.gain.gain.linearRampToValueAtTime(Math.max(0, 0.1 * (1 - p * 3)), audioCtx.currentTime + 0.3);
        windNode.gain.gain.linearRampToValueAtTime(0.06 * Math.sin(p * Math.PI), audioCtx.currentTime + 0.3);
        crackleNode.gain.gain.linearRampToValueAtTime(p > 0.3 && p < 0.6 ? 0.025 : 0.01, audioCtx.currentTime + 0.3);
    }
    window.addEventListener('scroll', updateSoundMix, { passive: true });

    soundToggle.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundToggle.classList.toggle('active', soundEnabled);
        if (soundEnabled) {
            if (!audioCtx) initAudio();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            masterGain.gain.linearRampToValueAtTime(0.6, audioCtx.currentTime + 1);
        } else if (masterGain) {
            masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.5);
        }
    });


    // ── HERO ──────────────────────────────
    const heroTL = gsap.timeline({ delay: 0.4 });
    heroTL
        .to('.hero__word', { y: 0, duration: 1.6, ease: 'power4.out', stagger: 0.2 })
        .to('.hero__thesis', { opacity: 1, duration: 1, ease: 'power3.out' }, '-=0.8')
        .to('.hero__meta', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, '-=0.5')
        .to('.hero__scroll-hint', { opacity: 1, duration: 0.8 }, '-=0.3');

    gsap.to('.hero__img', { yPercent: 20, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__content', { opacity: 0, y: -80, ease: 'none', scrollTrigger: { trigger: '.hero', start: '50% top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__scroll-hint', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: '60% top', scrub: true } });


    // ── SUMMARY ───────────────────────────
    gsap.from('.summary .label', {
        opacity: 0, x: -15, duration: 0.6, ease: 'power3.out',
        scrollTrigger: { trigger: '.summary', start: 'top 85%', toggleActions: 'play none none none' }
    });
    gsap.from('.summary__stat', {
        opacity: 0, y: 20, duration: 0.8, stagger: 0.12, ease: 'power3.out',
        scrollTrigger: { trigger: '.summary__stats', start: 'top 85%', toggleActions: 'play none none none' }
    });
    gsap.from('.summary__text', {
        opacity: 0, y: 15, duration: 0.7, stagger: 0.15, ease: 'power3.out',
        scrollTrigger: { trigger: '.summary__right', start: 'top 85%', toggleActions: 'play none none none' }
    });


    // ── CHAPTERS & INSERTS ────────────────
    document.querySelectorAll('[data-chapter]').forEach(ch => {
        gsap.to(ch, {
            opacity: 1, duration: 1.2, ease: 'power2.out',
            scrollTrigger: { trigger: ch, start: 'top 65%', toggleActions: 'play none none none' }
        });
    });


    // ── IMAGE REVEALS ─────────────────────
    document.querySelectorAll('[data-reveal-img]').forEach(wrap => {
        gsap.to(wrap, {
            clipPath: 'inset(0 0% 0 0)', duration: 1.6, ease: 'power4.inOut',
            scrollTrigger: { trigger: wrap, start: 'top 88%', toggleActions: 'play none none none' }
        });
    });


    // ── ROAD ──────────────────────────────
    gsap.from('.road .label', {
        opacity: 0, x: -15, duration: 0.6, ease: 'power3.out',
        scrollTrigger: { trigger: '.road__text-block', start: 'top 85%', toggleActions: 'play none none none' }
    });
    gsap.from('.road__heading', {
        opacity: 0, y: 40, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: '.road__text-block', start: 'top 80%', toggleActions: 'play none none none' }
    });
    gsap.from('.road__essay p', {
        opacity: 0, y: 15, duration: 0.6, stagger: 0.12, ease: 'power3.out',
        scrollTrigger: { trigger: '.road__essay', start: 'top 85%', toggleActions: 'play none none none' }
    });
    gsap.from('.quote-block', {
        opacity: 0, x: -20, duration: 0.8, ease: 'power3.out',
        scrollTrigger: { trigger: '.quote-block', start: 'top 85%', toggleActions: 'play none none none' }
    });


    // ── GALLERY ───────────────────────────
    gsap.from('.gallery .label', {
        opacity: 0, x: -15, duration: 0.6, ease: 'power3.out',
        scrollTrigger: { trigger: '.gallery__header', start: 'top 85%', toggleActions: 'play none none none' }
    });
    gsap.from('.gallery__title', {
        opacity: 0, y: 50, duration: 1.2, ease: 'power3.out',
        scrollTrigger: { trigger: '.gallery__header', start: 'top 80%', toggleActions: 'play none none none' }
    });
    gsap.from('.gallery__subtitle', {
        opacity: 0, y: 15, duration: 0.6, delay: 0.2, ease: 'power3.out',
        scrollTrigger: { trigger: '.gallery__header', start: 'top 80%', toggleActions: 'play none none none' }
    });

    ScrollTrigger.create({
        trigger: '#the-gallery', start: 'top 120%', end: 'top 80%',
        onEnter: () => grainCanvas.classList.add('grain--heavy'),
        onLeaveBack: () => grainCanvas.classList.remove('grain--heavy'),
        onLeave: () => grainCanvas.classList.remove('grain--heavy')
    });


    // ── MAGNETIC HOVER ────────────────────
    document.querySelectorAll('[data-magnetic]').forEach(item => {
        item.addEventListener('mousemove', (e) => {
            const r = item.getBoundingClientRect();
            const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
            gsap.to(item, { x: x * 0.06, y: y * 0.06, rotateX: -y * 0.015, rotateY: x * 0.015, duration: 0.4, ease: 'power2.out' });
        });
        item.addEventListener('mouseleave', () => {
            gsap.to(item, { x: 0, y: 0, rotateX: 0, rotateY: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' });
        });
    });


    // ── PHILOSOPHY TABS ───────────────────
    const tabs = document.querySelectorAll('.philosophy__tab');
    const panels = document.querySelectorAll('.philosophy__panel');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.getAttribute('data-tab');
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            panels.forEach(p => {
                p.classList.remove('active');
                if (p.getAttribute('data-panel') === target) { void p.offsetWidth; p.classList.add('active'); }
            });
        });
    });

    gsap.from('.philosophy .label', {
        opacity: 0, x: -15, duration: 0.6, ease: 'power3.out',
        scrollTrigger: { trigger: '.philosophy', start: 'top 80%', toggleActions: 'play none none none' }
    });
    gsap.from('.philosophy__heading', {
        opacity: 0, y: 30, duration: 0.8, ease: 'power3.out',
        scrollTrigger: { trigger: '.philosophy', start: 'top 80%', toggleActions: 'play none none none' }
    });
    gsap.from('.philosophy__tabs', {
        opacity: 0, y: 15, duration: 0.6, delay: 0.15, ease: 'power3.out',
        scrollTrigger: { trigger: '.philosophy', start: 'top 75%', toggleActions: 'play none none none' }
    });
    gsap.from('.philosophy__panels', {
        opacity: 0, duration: 0.6, delay: 0.3, ease: 'power3.out',
        scrollTrigger: { trigger: '.philosophy', start: 'top 75%', toggleActions: 'play none none none' }
    });


    // ── ATMOSPHERE ────────────────────────
    gsap.to('.carry-on-text', {
        letterSpacing: '0.15em', ease: 'none',
        scrollTrigger: { trigger: '.atmos', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.to('.carry-on-text', {
        webkitTextStroke: '1.5px rgba(255,255,255,0.1)', ease: 'none',
        scrollTrigger: { trigger: '.atmos', start: 'top 60%', end: 'center center', scrub: true }
    });
    gsap.to('.atmos__bg-img', {
        scale: 1.2, ease: 'none',
        scrollTrigger: { trigger: '.atmos', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from('.atmos__quote blockquote', {
        opacity: 0, y: 30, duration: 1.2, ease: 'power3.out',
        scrollTrigger: { trigger: '.atmos__quote', start: 'top 70%', toggleActions: 'play none none none' }
    });
    gsap.from('.atmos__quote cite', {
        opacity: 0, y: 10, duration: 0.6, delay: 0.3, ease: 'power3.out',
        scrollTrigger: { trigger: '.atmos__quote', start: 'top 70%', toggleActions: 'play none none none' }
    });

    ScrollTrigger.create({
        trigger: '.atmos', start: 'top 50%',
        onEnter: () => {
            if (soundEnabled && audioCtx) {
                const o = audioCtx.createOscillator(), g = audioCtx.createGain();
                o.type = 'sine'; o.frequency.value = 110; g.gain.value = 0;
                o.connect(g); g.connect(masterGain); o.start();
                g.gain.linearRampToValueAtTime(0.06, audioCtx.currentTime + 1.5);
                g.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 3);
                setTimeout(() => o.stop(), 3500);
            }
        }, once: true
    });


    // ── LEGACY ────────────────────────────
    gsap.to('.legacy__stat', {
        opacity: 1, y: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out',
        scrollTrigger: { trigger: '.legacy__stats', start: 'top 75%', toggleActions: 'play none none none' }
    });
    gsap.to('.legacy__thesis', {
        opacity: 1, duration: 1.2, delay: 0.3, ease: 'power2.out',
        scrollTrigger: { trigger: '.legacy__thesis', start: 'top 80%', toggleActions: 'play none none none' }
    });

    gsap.from('.timeline__line', {
        scaleX: 0, transformOrigin: 'left center', duration: 1.2, ease: 'power3.inOut',
        scrollTrigger: { trigger: '.timeline', start: 'top 80%', toggleActions: 'play none none none' }
    });
    gsap.from('.timeline__dot', {
        scale: 0, duration: 0.3, stagger: 0.08, delay: 0.6, ease: 'back.out(2)',
        scrollTrigger: { trigger: '.timeline', start: 'top 80%', toggleActions: 'play none none none' }
    });


    // ── EMOTIONAL ─────────────────────────
    gsap.to('.emotional__content', {
        opacity: 1, duration: 1.8, ease: 'power2.out',
        scrollTrigger: { trigger: '.emotional', start: 'top 50%', toggleActions: 'play none none none' }
    });

    let shakeTimeout;
    ScrollTrigger.create({
        trigger: '.emotional', start: 'top 60%', end: 'bottom 40%',
        onUpdate: () => {
            clearTimeout(shakeTimeout);
            shakeTimeout = setTimeout(() => {
                const q = document.getElementById('emotional-question');
                if (q) { q.classList.add('shake'); setTimeout(() => q.classList.remove('shake'), 500); }
            }, 800);
        }
    });


    // ── LETTER ────────────────────────────
    gsap.to('.letter__content', {
        opacity: 1, duration: 1.5, ease: 'power2.out',
        scrollTrigger: { trigger: '.letter', start: 'top 55%', toggleActions: 'play none none none' }
    });
    gsap.from('.letter__body p', {
        opacity: 0, y: 15, duration: 0.6, stagger: 0.2, ease: 'power3.out',
        scrollTrigger: { trigger: '.letter__body', start: 'top 70%', toggleActions: 'play none none none' }
    });


    // ── OUTRO ─────────────────────────────
    gsap.to('.outro__content', {
        opacity: 1, duration: 1.5, ease: 'power2.out',
        scrollTrigger: { trigger: '.outro', start: 'top 55%', toggleActions: 'play none none none' }
    });


    // ── NAV ───────────────────────────────
    gsap.set('.nav', { opacity: 0 });
    gsap.to('.nav', {
        opacity: 1, duration: 0.6,
        scrollTrigger: { trigger: '.road', start: 'top 80%', toggleActions: 'play none none reverse' }
    });


    // ── GHOST TEXT PARALLAX ────────────────
    document.querySelectorAll('.ghost-text').forEach(gt => {
        gsap.to(gt, {
            yPercent: -15, ease: 'none',
            scrollTrigger: { trigger: gt.closest('.section') || gt.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
        });
    });


    // ── TIME-BASED HORROR ─────────────────
    const hiddenSigil = document.getElementById('hidden-sigil');
    function scheduleCursorGlitch() {
        setTimeout(() => {
            cursor.classList.add('cursor--glitch');
            setTimeout(() => cursor.classList.remove('cursor--glitch'), 400);
            scheduleCursorGlitch();
        }, 30000 + Math.random() * 30000);
    }
    scheduleCursorGlitch();

    function scheduleSigilFlash() {
        setTimeout(() => {
            const a = document.getElementById('the-atmosphere');
            if (a) { const r = a.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) { hiddenSigil.classList.add('flash'); setTimeout(() => hiddenSigil.classList.remove('flash'), 300); } }
            scheduleSigilFlash();
        }, 50000 + Math.random() * 40000);
    }
    scheduleSigilFlash();


    // ── EASTER EGGS ───────────────────────
    const konami = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65]; let ki = 0;
    document.addEventListener('keydown', (e) => {
        if (e.keyCode === konami[ki]) { ki++; if (ki === konami.length) { ki = 0; const s = document.querySelector('.outro__symbol'); if (s) gsap.to(s, { color: '#c0392b', filter: 'drop-shadow(0 0 40px rgba(192,57,43,0.8))', duration: 0.3, yoyo: true, repeat: 5, onComplete: () => gsap.to(s, { color: '#a38636', filter: 'drop-shadow(0 0 25px rgba(201,168,76,0.15))', duration: 1 }) }); } } else { ki = 0; }
    });

    let tb = '';
    document.addEventListener('keypress', (e) => {
        tb += e.key.toLowerCase(); if (tb.length > 30) tb = tb.slice(-30);
        if (tb.includes('driver picks the music')) { tb = ''; document.body.style.filter = 'hue-rotate(180deg) invert(0.05)'; grainCanvas.classList.add('grain--spike'); grainIntensity = 80; setTimeout(() => { document.body.style.filter = ''; grainCanvas.classList.remove('grain--spike'); grainIntensity = 25; }, 500); }
    });

    let cc = 0, ct;
    document.addEventListener('click', () => {
        cc++; clearTimeout(ct); ct = setTimeout(() => { cc = 0; }, 600);
        if (cc >= 3) { cc = 0; hiddenSigil.classList.add('flash'); setTimeout(() => hiddenSigil.classList.remove('flash'), 400); }
    });


    // ── INIT ──────────────────────────────
    window.addEventListener('load', () => ScrollTrigger.refresh());

})();
