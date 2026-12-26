/* ==========================================================================
 * Retreat Chai v3 — Brochure 3D Mockup, Image Fallbacks, Spring Tilt Cards,
 * Staggered Editorial Reveals, Luxury Tier Picker & Animated Checkmark
 * Branch: feat/brochure-cards-form
 * Hooks available: window.RETREAT_STATE, window.RETREAT_AUDIO
 * ========================================================================== */
(() => {
    'use strict';

    const prefersReducedMotion = () =>
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ======================================================================
     * 1. COHESIVE IMAGE FALLBACKS & SMOOTH FADE-IN ([data-local-image])
     * ====================================================================== */
    function initImageFallbacks() {
        const imgs = document.querySelectorAll('img[data-local-image]');
        imgs.forEach((img) => {
            const parent = img.parentElement;
            if (!parent) return;

            const isBookCover = parent.classList.contains('chai-book-cover-front');
            const isBackdrop = parent.classList.contains('pointer-events-none');

            if (!isBookCover && !isBackdrop) {
                parent.classList.add('chai-img-frame');
            }

            const markLoaded = () => {
                img.classList.remove('chai-img-pending');
                if (!isBookCover && !isBackdrop) {
                    parent.classList.add('chai-img-loaded');
                    parent.classList.remove('chai-img-fallback');
                }
            };

            const markFailed = () => {
                img.classList.remove('chai-img-pending');
                if (isBackdrop) {
                    parent.classList.add('chai-backdrop-fallback');
                } else if (!isBookCover) {
                    parent.classList.add('chai-img-fallback');
                }
            };

            if (img.complete) {
                if (img.naturalWidth > 0) {
                    markLoaded();
                } else {
                    markFailed();
                }
            } else {
                img.classList.add('chai-img-pending');
                img.addEventListener('load', markLoaded, { once: true });
                img.addEventListener('error', markFailed, { once: true });
                // Safety fallback so a slow/cached image is never stuck invisible
                setTimeout(() => {
                    if (img.complete && img.naturalWidth > 0) markLoaded();
                }, 2500);
            }
        });
    }

    /* ======================================================================
     * 2. INTERACTIVE 3D HARDCOVER BROCHURE MOCKUP (#act-apply)
     * ====================================================================== */
    let bookStageEl = null;

    function initBrochure3D() {
        const applySec = document.getElementById('act-apply');
        if (!applySec) return;

        const coverImg = applySec.querySelector('img[data-local-image="16752.png"]');
        const flatWrapper = coverImg ? coverImg.parentElement : null;
        if (!flatWrapper || flatWrapper.dataset.chaiEnhanced === 'true') return;

        const imgSrc = coverImg.getAttribute('src') || '';
        const imgAlt = coverImg.getAttribute('alt') || 'כריכת החוברת המלאה של ריטריט ח״י';

        const stage = document.createElement('div');
        stage.className = 'chai-book-stage';
        stage.setAttribute('tabindex', '0');
        stage.setAttribute('role', 'button');
        stage.setAttribute('aria-label', 'הצצה תלת-ממדית לחוברת ריטריט ח״י — העבירו עכבר או לחצו לפתיחה');
        stage.setAttribute('aria-expanded', 'false');

        stage.innerHTML = `
            <div class="chai-book-shadow" aria-hidden="true"></div>
            <div class="chai-book-3d">
                <div class="chai-book-back" aria-hidden="true"></div>
                <div class="chai-book-spine" aria-hidden="true">
                    <span class="chai-book-spine-text">ריטריט ח״י • 2026</span>
                </div>
                <div class="chai-book-pages-edge" aria-hidden="true"></div>
                <div class="chai-book-pages-top" aria-hidden="true"></div>
                <div class="chai-book-pages-bottom" aria-hidden="true"></div>

                <div class="chai-book-inner-page" aria-hidden="true">
                    <div class="chai-book-inner-shadow"></div>
                    <div>
                        <div class="chai-inner-kicker">EDITION 2026 // CARPATHIANS</div>
                        <div class="chai-inner-title">תוכן החוברת המלאה</div>
                        <ul class="chai-inner-list">
                            <li><span>01</span><span>תאריכי מחזור ולו״ז 30 יום מלא</span></li>
                            <li><span>02</span><span>פרוטוקול קופסת הפליז והחירום</span></li>
                            <li><span>03</span><span>גלריית הווילה, הסדנאות והתזונה</span></li>
                            <li><span>04</span><span>סילבוס מוכר לתקציב שבתון / L&amp;D</span></li>
                        </ul>
                    </div>
                    <div class="chai-inner-footer">
                        <span dir="ltr">45.5°N 25.4°E</span>
                        <span>03</span>
                    </div>
                </div>

                <div class="chai-book-cover-wrap">
                    <div class="chai-book-cover-front">
                        <img
                            data-local-image="16752.png"
                            src="${imgSrc}"
                            alt="${imgAlt}"
                            onerror="this.style.display='none'"
                        />
                        <div class="chai-book-crease" aria-hidden="true"></div>
                        <div class="chai-book-sheen" aria-hidden="true"></div>
                        <div class="chai-book-foil-border" aria-hidden="true"></div>
                        <div class="chai-book-foil-content">
                            <div class="flex items-start justify-between">
                                <div class="chai-book-crest">
                                    <span class="font-editorial text-sm font-bold chai-foil-text">ח״י</span>
                                </div>
                                <span class="font-mono text-[9px] tracking-[0.18em] chai-foil-text uppercase" dir="ltr">PDF // 2026</span>
                            </div>

                            <div class="my-auto pt-4">
                                <span class="block font-mono text-[9px] tracking-[0.2em] text-brass/80 uppercase mb-1.5" dir="ltr">CARPATHIAN MOUNTAINS</span>
                                <span class="block font-editorial text-3xl sm:text-[2.15rem] font-medium leading-[1.06] chai-foil-text mb-2">ריטריט ח״י</span>
                                <span class="block text-xs text-paper/80 font-light">חודש בלי קוד. הסוכנים יכולים לחכות.</span>
                            </div>

                            <div class="pt-3 border-t border-brass/25 flex items-center justify-between font-mono text-[9px] text-brass/75" dir="ltr">
                                <span>30 DAYS • 12 SEATS</span>
                                <span>45.5°N 25.4°E</span>
                            </div>
                        </div>
                    </div>
                    <div class="chai-book-cover-inside" aria-hidden="true"></div>
                </div>
            </div>
        `;

        const hint = document.createElement('span');
        hint.className = 'chai-book-hint';
        hint.textContent = 'העבירו עכבר או לחצו להצצה פנימה';

        flatWrapper.dataset.chaiEnhanced = 'true';
        flatWrapper.replaceWith(stage);
        stage.insertAdjacentElement('afterend', hint);
        bookStageEl = stage;

        // Smooth rAF-lerped mouse-tracked tilt + specular foil sheen
        const book3d = stage.querySelector('.chai-book-3d');
        const REST_RY = 15;
        const REST_RX = 5;

        const state = {
            rx: REST_RX,
            ry: REST_RY,
            targetRx: REST_RX,
            targetRy: REST_RY,
            bx: 35,
            by: 28,
            targetBx: 35,
            targetBy: 28,
            raf: null,
        };

        const renderBook = () => {
            state.rx += (state.targetRx - state.rx) * 0.11;
            state.ry += (state.targetRy - state.ry) * 0.11;
            state.bx += (state.targetBx - state.bx) * 0.14;
            state.by += (state.targetBy - state.by) * 0.14;

            book3d.style.transform = `rotateY(${state.ry.toFixed(2)}deg) rotateX(${state.rx.toFixed(2)}deg)`;
            stage.style.setProperty('--bx', `${state.bx.toFixed(1)}%`);
            stage.style.setProperty('--by', `${state.by.toFixed(1)}%`);

            const settled =
                Math.abs(state.targetRx - state.rx) < 0.04 &&
                Math.abs(state.targetRy - state.ry) < 0.04 &&
                Math.abs(state.targetBx - state.bx) < 0.15 &&
                Math.abs(state.targetBy - state.by) < 0.15;

            if (!settled) {
                state.raf = requestAnimationFrame(renderBook);
            } else {
                state.raf = null;
            }
        };

        const wakeBook = () => {
            if (prefersReducedMotion()) return;
            if (!state.raf) state.raf = requestAnimationFrame(renderBook);
        };

        stage.addEventListener('mousemove', (e) => {
            if (prefersReducedMotion()) return;
            const rect = stage.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width; // 0..1
            const ny = (e.clientY - rect.top) / rect.height; // 0..1
            state.targetRy = REST_RY + (nx - 0.5) * 26;
            state.targetRx = REST_RX + (0.5 - ny) * 16;
            state.targetBx = nx * 100;
            state.targetBy = ny * 100;
            wakeBook();
        });

        stage.addEventListener('mouseleave', () => {
            state.targetRx = REST_RX;
            state.targetRy = REST_RY;
            state.targetBx = 35;
            state.targetBy = 28;
            wakeBook();
        });

        // Click / keyboard toggle for touch & accessibility
        const toggleOpen = () => {
            const isOpen = stage.classList.toggle('is-open');
            stage.setAttribute('aria-expanded', String(isOpen));
        };

        stage.addEventListener('click', toggleOpen);
        stage.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleOpen();
            }
        });
    }

    /* ======================================================================
     * 3. 60FPS SPRING-PHYSICS TILT CARDS (.tilt-card)
     * ====================================================================== */
    function initSpringTiltCards() {
        const cards = document.querySelectorAll('.tilt-card');
        if (!cards.length || prefersReducedMotion()) return;

        const STIFFNESS = 0.14;
        const DAMPING = 0.74;

        cards.forEach((card) => {
            const isCenter = card.getAttribute('data-card') === 'center';
            const restScale = isCenter ? 1.04 : 1.0;
            const hoverScale = isCenter ? 1.055 : 1.018;

            const s = {
                rx: 0,
                ry: 0,
                sc: restScale,
                vrx: 0,
                vry: 0,
                vsc: 0,
                trx: 0,
                try: 0,
                tsc: restScale,
                active: false,
                raf: null,
            };

            const applyTransform = () => {
                if (window.innerWidth < 768) {
                    card.style.transform = '';
                    return;
                }
                card.style.transform =
                    `perspective(1000px) rotateX(${s.rx.toFixed(3)}deg) rotateY(${s.ry.toFixed(3)}deg) scale(${s.sc.toFixed(4)})`;
            };

            const step = () => {
                // Damped spring integration
                s.vrx = (s.vrx + (s.trx - s.rx) * STIFFNESS) * DAMPING;
                s.vry = (s.vry + (s.try - s.ry) * STIFFNESS) * DAMPING;
                s.vsc = (s.vsc + (s.tsc - s.sc) * STIFFNESS) * DAMPING;

                s.rx += s.vrx;
                s.ry += s.vry;
                s.sc += s.vsc;

                applyTransform();

                const isSettled =
                    !s.active &&
                    Math.abs(s.trx - s.rx) < 0.015 &&
                    Math.abs(s.try - s.ry) < 0.015 &&
                    Math.abs(s.tsc - s.sc) < 0.0006 &&
                    Math.abs(s.vrx) < 0.015 &&
                    Math.abs(s.vry) < 0.015 &&
                    Math.abs(s.vsc) < 0.0006;

                if (isSettled) {
                    s.rx = 0;
                    s.ry = 0;
                    s.sc = restScale;
                    s.vrx = 0;
                    s.vry = 0;
                    s.vsc = 0;
                    card.style.transform = '';
                    card.classList.remove('chai-tilting');
                    s.raf = null;
                } else {
                    s.raf = requestAnimationFrame(step);
                }
            };

            const wake = () => {
                if (!s.raf) s.raf = requestAnimationFrame(step);
            };

            // Runs synchronously right after index.html's listener, replacing any snap before paint
            card.addEventListener('mousemove', (e) => {
                if (window.innerWidth < 768) return;
                const r = card.getBoundingClientRect();
                const x = e.clientX - r.left;
                const y = e.clientY - r.top;

                card.style.setProperty('--mx', `${x.toFixed(1)}px`);
                card.style.setProperty('--my', `${y.toFixed(1)}px`);

                s.active = true;
                s.trx = ((y / r.height) - 0.5) * -8.5;
                s.try = ((x / r.width) - 0.5) * 8.5;
                s.tsc = hoverScale;
                card.classList.add('chai-tilting');

                // Immediately re-apply current spring state to prevent 1-frame snap from core script
                applyTransform();
                wake();
            });

            card.addEventListener('mouseleave', () => {
                if (window.innerWidth < 768) return;
                s.active = false;
                s.trx = 0;
                s.try = 0;
                s.tsc = restScale;
                // Undo core script's instant `card.style.transform = ''` so spring settles smoothly
                applyTransform();
                wake();
            });
        });
    }

    /* ======================================================================
     * 4. STAGGERED EDITORIAL REVEALS (.reveal-lux)
     * ====================================================================== */
    function initStaggeredReveals() {
        // Assign stagger delays to sibling .reveal-lux items in the same parent
        const parentMap = new Map();
        document.querySelectorAll('.reveal-lux').forEach((el) => {
            const p = el.parentElement;
            if (!p) return;
            if (!parentMap.has(p)) parentMap.set(p, []);
            parentMap.get(p).push(el);
        });

        parentMap.forEach((siblings) => {
            if (siblings.length > 1) {
                siblings.forEach((el, idx) => {
                    el.style.setProperty('--reveal-delay', `${idx * 115}ms`);
                });
            }
        });

        // Stagger direct child cards inside `.grid.reveal-lux` (e.g. 4 "מה זה לא" cards)
        document.querySelectorAll('.grid.reveal-lux').forEach((grid) => {
            Array.from(grid.children).forEach((child, idx) => {
                child.style.setProperty('--stagger-delay', `${idx * 95}ms`);
            });
        });
    }

    /* ======================================================================
     * 5. LUXURY CUSTOM 3-OPTION INTERACTIVE TIER SELECTOR (#inp-tier)
     * ====================================================================== */
    function initCustomTierPicker() {
        const selectEl = document.getElementById('inp-tier');
        if (!selectEl || selectEl.dataset.chaiEnhanced === 'true') return;
        selectEl.dataset.chaiEnhanced = 'true';

        const parent = selectEl.parentElement;
        const label = parent ? parent.querySelector('label[for="inp-tier"]') : null;
        if (label && !label.id) label.id = 'inp-tier-label';

        const tiers = [
            {
                value: 'מסלול טעימה (14 יום) — 12,900 ₪',
                name: 'מסלול טעימה',
                days: '14 יום',
                price: '12,900 ₪',
                badge: '',
            },
            {
                value: 'ריטריט ח״י המלא (30 יום) — 18,000 ₪',
                name: 'ריטריט ח״י המלא',
                days: '30 יום',
                price: '18,000 ₪',
                badge: 'אופטימלי',
            },
            {
                value: 'מסלול Executive / Founder (30 יום + ליווי) — 32,000 ₪',
                name: 'Executive',
                days: '30 יום + ליווי',
                price: '32,000 ₪',
                badge: 'VIP',
            },
        ];

        // Hide native select visually while keeping it synced for form submission
        selectEl.classList.add('chai-tier-native-hidden');
        selectEl.setAttribute('tabindex', '-1');
        selectEl.setAttribute('aria-hidden', 'true');

        const group = document.createElement('div');
        group.className = 'chai-tier-picker';
        group.setAttribute('role', 'radiogroup');
        if (label) group.setAttribute('aria-labelledby', label.id);

        const buttons = tiers.map((tier) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chai-tier-option';
            btn.setAttribute('role', 'radio');
            btn.setAttribute('data-value', tier.value);
            btn.innerHTML = `
                <div class="chai-tier-head">
                    <span class="chai-tier-radio" aria-hidden="true"></span>
                    ${tier.badge ? `<span class="chai-tier-badge">${tier.badge}</span>` : ''}
                </div>
                <div class="chai-tier-name">${tier.name}</div>
                <div class="chai-tier-meta">
                    <span class="chai-tier-days">${tier.days}</span>
                    <span class="chai-tier-price">${tier.price}</span>
                </div>
            `;
            group.appendChild(btn);
            return btn;
        });

        selectEl.insertAdjacentElement('afterend', group);

        const syncFromSelect = (flash = false) => {
            const currentVal = selectEl.value;
            let matched = false;
            buttons.forEach((btn) => {
                const isSelected = btn.getAttribute('data-value') === currentVal;
                if (isSelected) matched = true;
                btn.setAttribute('aria-checked', String(isSelected));
                btn.setAttribute('tabindex', isSelected ? '0' : '-1');
                if (isSelected && flash) {
                    btn.classList.remove('chai-tier-flash');
                    void btn.offsetWidth;
                    btn.classList.add('chai-tier-flash');
                }
            });
            // Fallback to middle tier if value didn't match
            if (!matched && buttons[1]) {
                buttons[1].setAttribute('aria-checked', 'true');
                buttons[1].setAttribute('tabindex', '0');
            }
        };

        const selectTier = (val, focusBtn = false, flash = false) => {
            selectEl.value = val;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            syncFromSelect(flash);
            if (focusBtn) {
                const active = buttons.find((b) => b.getAttribute('data-value') === val);
                active?.focus();
            }
        };

        buttons.forEach((btn, idx) => {
            btn.addEventListener('click', () => {
                selectTier(btn.getAttribute('data-value'), false, false);
            });

            btn.addEventListener('keydown', (e) => {
                // RTL-aware arrow navigation: ArrowLeft goes to next item (visually left), ArrowRight goes to previous
                let nextIdx = null;
                if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                    nextIdx = (idx + 1) % buttons.length;
                } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                    nextIdx = (idx - 1 + buttons.length) % buttons.length;
                } else if (e.key === 'Home') {
                    nextIdx = 0;
                } else if (e.key === 'End') {
                    nextIdx = buttons.length - 1;
                }

                if (nextIdx !== null) {
                    e.preventDefault();
                    selectTier(buttons[nextIdx].getAttribute('data-value'), true, false);
                }
            });
        });

        // Clicking label focuses currently active custom tier option
        label?.addEventListener('click', (e) => {
            e.preventDefault();
            const active = buttons.find((b) => b.getAttribute('aria-checked') === 'true') || buttons[0];
            active?.focus();
        });

        // Bidirectional sync when pricing cards' `.pick-tier-btn` are clicked
        document.querySelectorAll('.pick-tier-btn').forEach((pickBtn) => {
            pickBtn.addEventListener('click', () => {
                const picked = pickBtn.getAttribute('data-pick');
                if (picked) {
                    selectEl.value = picked;
                    syncFromSelect(true);
                }
            });
        });

        selectEl.addEventListener('change', () => syncFromSelect(false));
        syncFromSelect(false);
    }

    /* ======================================================================
     * 6. ANIMATED SVG CHECKMARK STROKE-DRAW (#brochure-success)
     * ====================================================================== */
    function initBrochureSuccessAnimation() {
        const successEl = document.getElementById('brochure-success');
        const formEl = document.getElementById('brochure-lead-form');
        if (!successEl || successEl.dataset.chaiEnhanced === 'true') return;
        successEl.dataset.chaiEnhanced = 'true';

        // Replace static ✓ icon div with bespoke animated SVG badge
        const oldIcon = successEl.firstElementChild;
        if (oldIcon) {
            const badge = document.createElement('div');
            badge.className = 'chai-success-badge';
            badge.setAttribute('aria-hidden', 'true');
            badge.innerHTML = `
                <span class="chai-success-pulse"></span>
                <svg class="chai-success-svg" viewBox="0 0 64 64">
                    <circle class="chai-success-circle-bg" cx="32" cy="32" r="29"></circle>
                    <circle class="chai-success-circle" cx="32" cy="32" r="29"></circle>
                    <path class="chai-success-check" d="M20 33.5L28.5 42L45 23.5"></path>
                </svg>
            `;
            oldIcon.replaceWith(badge);
        }

        // Trigger stroke-draw + ring pulse + book celebration on form submit
        formEl?.addEventListener('submit', () => {
            successEl.classList.remove('chai-success-animate');
            void successEl.offsetWidth; // restart CSS animations cleanly
            successEl.classList.add('chai-success-animate');

            if (bookStageEl) {
                bookStageEl.classList.add('is-sent');
                setTimeout(() => bookStageEl?.classList.remove('is-sent'), 2200);
            }

            if (window.RETREAT_STATE?.audioEnabled && window.RETREAT_AUDIO?.playLatchChime) {
                window.RETREAT_AUDIO.playLatchChime();
            }
        });
    }

    /* ======================================================================
     * BOOTSTRAP ON DOMContentLoaded
     * ====================================================================== */
    document.addEventListener('DOMContentLoaded', () => {
        initBrochure3D();
        initImageFallbacks();
        initSpringTiltCards();
        initStaggeredReveals();
        initCustomTierPicker();
        initBrochureSuccessAnimation();
    });
})();
