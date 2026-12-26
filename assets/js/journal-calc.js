/* ==========================================================================
   Retreat Chai v3 — Editorial Journal & Sabbatical Calculator
   Branch: feat/editorial-journal-calc
   Hooks available: window.RETREAT_STATE, window.RETREAT_AUDIO
   ========================================================================== */
(() => {
    const prefersReducedMotion = () =>
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const formatShekels = (val) => `${Math.round(val).toLocaleString('he-IL')} ₪`;

    /* ======================================================================
       UPGRADE #4 — RTL BRASS SLIDER + EASED NUMBER ROLLING
       ====================================================================== */
    function initSabbaticalCalculator() {
        const section = document.getElementById('act-sabbatical');
        const slider = document.getElementById('calc-slider');
        if (!section || !slider) return;

        const budgetOut = document.getElementById('calc-budget-out');
        const outShort = document.getElementById('out-short');
        const outCenter = document.getElementById('out-center');
        const outExec = document.getElementById('out-exec');
        const priceTargets = Array.from(document.querySelectorAll('.price-target'));
        const dailyTargets = Array.from(document.querySelectorAll('.daily-target'));
        const netLabels = Array.from(document.querySelectorAll('.net-label'));

        const minVal = parseInt(slider.min, 10) || 0;
        const maxVal = parseInt(slider.max, 10) || 18000;
        const sliderWrapper = slider.parentElement;

        // 1. Fix RTL alignment on slider and tick labels
        slider.setAttribute('dir', 'rtl');

        // Wrap slider in a positioned shell with an ambient brass glow rail
        const shell = document.createElement('div');
        shell.className = 'calc-slider-shell';
        const glowRail = document.createElement('div');
        glowRail.className = 'calc-slider-glow';
        glowRail.setAttribute('aria-hidden', 'true');

        sliderWrapper.insertBefore(shell, slider);
        shell.appendChild(glowRail);
        shell.appendChild(slider);

        // Upgrade tick labels row from inverted dir="ltr" to native RTL with clickable ticks
        const tickValues = [0, 6000, 12000, 18000];
        const ticksRow = sliderWrapper.querySelector('div[dir="ltr"], .calc-ticks');
        const tickButtons = [];

        if (ticksRow) {
            ticksRow.setAttribute('dir', 'rtl');
            ticksRow.classList.add('calc-ticks');
            const spans = Array.from(ticksRow.querySelectorAll('span'));

            spans.forEach((span, idx) => {
                const tickVal = tickValues[idx] !== undefined ? tickValues[idx] : idx * 6000;
                const labelText = span.textContent.trim();
                span.textContent = '';

                const numSpan = document.createElement('span');
                numSpan.className = 'calc-tick-num';
                numSpan.textContent = labelText;
                span.appendChild(numSpan);

                span.classList.add('calc-tick');
                span.setAttribute('role', 'button');
                span.setAttribute('tabindex', '0');
                span.setAttribute('data-tick-val', String(tickVal));
                span.setAttribute('aria-label', `קבע השתתפות חברה על ${labelText}`);

                tickButtons.push({ el: span, val: tickVal });
            });
        }

        // 2. Shared requestAnimationFrame eased number-rolling engine
        const rollMap = new Map();
        let rollRafId = null;

        const parseInitialNumber = (el, fallback = 0) => {
            if (!el) return fallback;
            const digits = el.textContent.replace(/[^\d]/g, '');
            const parsed = parseInt(digits, 10);
            return Number.isNaN(parsed) ? fallback : parsed;
        };

        const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

        const stepRolls = (now) => {
            let anyActive = false;

            rollMap.forEach((entry, el) => {
                if (!entry.active) return;
                const elapsed = now - entry.startTime;
                const progress = Math.min(1, elapsed / entry.duration);
                const eased = easeOutCubic(progress);
                const nextVal = entry.start + (entry.target - entry.start) * eased;

                entry.current = nextVal;
                el.textContent = formatShekels(nextVal);

                if (progress < 1) {
                    anyActive = true;
                } else {
                    entry.current = entry.target;
                    entry.active = false;
                    el.textContent = formatShekels(entry.target);
                    el.classList.remove('is-rolling');
                }
            });

            if (anyActive) {
                rollRafId = requestAnimationFrame(stepRolls);
            } else {
                rollRafId = null;
            }
        };

        const rollTo = (el, targetVal, duration = 420) => {
            if (!el) return;
            let entry = rollMap.get(el);
            if (!entry) {
                const initial = parseInitialNumber(el, targetVal);
                entry = {
                    current: initial,
                    start: initial,
                    target: initial,
                    startTime: 0,
                    duration,
                    active: false
                };
                rollMap.set(el, entry);
            }

            if (prefersReducedMotion() || duration <= 0) {
                entry.current = targetVal;
                entry.target = targetVal;
                entry.active = false;
                el.textContent = formatShekels(targetVal);
                el.classList.remove('is-rolling');
                return;
            }

            if (Math.round(entry.target) === Math.round(targetVal) && !entry.active) {
                return;
            }

            entry.start = entry.current;
            entry.target = targetVal;
            entry.startTime = performance.now();
            entry.duration = duration;
            entry.active = true;
            el.classList.add('is-rolling');

            if (rollRafId === null) {
                rollRafId = requestAnimationFrame(stepRolls);
            }
        };

        // 3. Visual slider progress sync
        const syncSliderVisuals = (rawVal) => {
            const clamped = Math.min(maxVal, Math.max(minVal, rawVal));
            const ratio = maxVal > minVal ? (clamped - minVal) / (maxVal - minVal) : 0;
            const pct = `${(ratio * 100).toFixed(2)}%`;

            slider.style.setProperty('--fill-ratio', ratio.toFixed(4));
            slider.style.setProperty('--fill-pct', pct);
            shell.style.setProperty('--fill-ratio', ratio.toFixed(4));
            shell.style.setProperty('--fill-pct', pct);

            tickButtons.forEach(({ el, val }) => {
                el.classList.toggle('is-reached', clamped >= val && val > 0);
                el.classList.toggle('is-active', Math.abs(clamped - val) < 250);
            });
        };

        const applySubsidy = (sub, immediate = false) => {
            const clamped = Math.min(maxVal, Math.max(minVal, sub));
            const dur = immediate ? 0 : 420;

            syncSliderVisuals(clamped);

            if (budgetOut) {
                budgetOut.classList.toggle('is-nonzero', clamped > 0);
                rollTo(budgetOut, clamped, dur);
            }
            rollTo(outShort, Math.max(0, 12900 - clamped), dur);
            rollTo(outCenter, Math.max(0, 18000 - clamped), dur);
            rollTo(outExec, Math.max(0, 32000 - clamped), dur);

            priceTargets.forEach((el, idx) => {
                const base = parseInt(el.getAttribute('data-base'), 10) || 0;
                const net = Math.max(0, base - clamped);
                rollTo(el, net, dur);

                if (dailyTargets[idx]) {
                    const days = parseInt(dailyTargets[idx].getAttribute('data-days'), 10) || 30;
                    rollTo(dailyTargets[idx], Math.round(net / days), dur);
                }
                if (netLabels[idx]) {
                    netLabels[idx].classList.toggle('hidden', clamped === 0);
                }
            });
        };

        // 4. Intercept slider input in capture phase so inline snapping listener does not fight rAF roll
        let thumbGlideRaf = null;
        const cancelThumbGlide = () => {
            if (thumbGlideRaf !== null) {
                cancelAnimationFrame(thumbGlideRaf);
                thumbGlideRaf = null;
            }
        };

        shell.addEventListener(
            'input',
            (e) => {
                if (e.target !== slider) return;
                e.stopPropagation();
                cancelThumbGlide();
                const sub = parseInt(slider.value, 10) || 0;
                applySubsidy(sub, false);
            },
            true
        );

        // Dragging visual feedback
        const setDragging = (active) => slider.classList.toggle('is-dragging', active);
        slider.addEventListener('pointerdown', () => {
            cancelThumbGlide();
            setDragging(true);
        });
        window.addEventListener('pointerup', () => setDragging(false));
        slider.addEventListener('pointercancel', () => setDragging(false));

        // 5. Clickable tick labels with smooth thumb glide + eased number roll
        const glideSliderTo = (targetVal) => {
            cancelThumbGlide();
            const startVal = parseFloat(slider.value) || 0;

            if (prefersReducedMotion() || Math.abs(targetVal - startVal) < 1) {
                slider.value = String(targetVal);
                applySubsidy(targetVal, false);
                return;
            }

            // Start the eased number roll immediately toward target
            applySubsidy(targetVal, false);

            // Smoothly glide the slider thumb & brass track to the clicked tick
            const glideDuration = 320;
            const startTime = performance.now();

            const animateThumb = (now) => {
                const t = Math.min(1, (now - startTime) / glideDuration);
                const eased = easeOutCubic(t);
                const current = startVal + (targetVal - startVal) * eased;
                slider.value = String(Math.round(current / 500) * 500);
                syncSliderVisuals(current);

                if (t < 1) {
                    thumbGlideRaf = requestAnimationFrame(animateThumb);
                } else {
                    slider.value = String(targetVal);
                    syncSliderVisuals(targetVal);
                    thumbGlideRaf = null;
                }
            };
            thumbGlideRaf = requestAnimationFrame(animateThumb);
        };

        tickButtons.forEach(({ el, val }) => {
            el.addEventListener('click', () => glideSliderTo(val));
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    glideSliderTo(val);
                }
            });
        });

        // Initialize baseline state cleanly
        const initialSub = parseInt(slider.value, 10) || 0;
        applySubsidy(initialSub, true);
    }

    /* ======================================================================
       UPGRADE #5 — 4-WEEK EDITORIAL JOURNAL (VISUALS, CROSSFADE & INK REVEAL)
       ====================================================================== */
    function initEditorialJournal() {
        const section = document.getElementById('act-mechanism');
        if (!section) return;

        const tablist = section.querySelector('[role="tablist"]');
        const tabs = Array.from(section.querySelectorAll('.mech-tab'));
        const metaEl = document.getElementById('mech-meta');
        const titleEl = document.getElementById('mech-title');
        const bodyEl = document.getElementById('mech-body');
        const pointsEl = document.getElementById('mech-points');
        const captionEl = document.getElementById('mech-caption');
        const visualContainer = section.querySelector('.parallax-frame');

        if (!tablist || tabs.length === 0 || !visualContainer) return;

        const WEEKS = {
            1: {
                meta: 'WEEK 01 // CORTISOL DROP',
                title: 'הורדת דופק',
                body: 'הלפטופים ננעלים בקופסת הפליז, והגוף עובר מהתראות בלתי פוסקות להליכות יער ארוכות באוויר הקרפטים ושינה עמוקה של 8–9 שעות. זה השלב שבו הקורטיזול באמת יורד.',
                points: ['הפקדת מסכים מלאה', 'הליכות יער ללא מסך', 'איפוס מחזור השינה'],
                caption: '"מחברת, עט נובע וקופסת פליז — בלי מסך אחד בחדר."',
                folio: '01 / 04 • FOREST & STILLNESS',
                img: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=85',
                alt: 'יער אורנים ערפילי בהרי הקרפטים בשעת בוקר מוקדמת'
            },
            2: {
                meta: 'WEEK 02 // CRAFT & HANDS',
                title: 'יצירה בידיים',
                body: 'נגרות בעץ מלא, בישול איטי משותף ותנועה בבוקר. אחרי שנים של פיקסלים וטוקנים, הגוף נזכר איך מרגישה עבודה פיזית אמיתית שיש לה התחלה, אמצע וסוף.',
                points: ['סדנאות נגרות ועץ מלא', 'בישול משותף על אש', 'תנועה וחיזוק בבוקר'],
                caption: '"ריח של עץ אורן במקום מאוורר של לפטופ."',
                folio: '02 / 04 • TIMBER & HANDS',
                img: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=1200&q=85',
                alt: 'סדנת נגרות בעץ מלא ויצירה בידיים'
            },
            3: {
                meta: 'WEEK 03 // DEEP CLARITY',
                title: 'חשיבה עמוקה סביב האש',
                body: 'מחברת ועט נובע בלבד, לצד שיחות עומק סביב המדורה עם קולגות ברמה שלך. כשהרעש הדיגיטלי נעלם, מתבהרות החלטות הקריירה וההנהלה שנדחו שנים.',
                points: ['כתיבה במחברת בלבד', 'שיחות עומק סביב האש', 'בהירות אסטרטגית'],
                caption: '"חשיבה שלא נקטעת כל 4 דקות על ידי התראה."',
                folio: '03 / 04 • INK & HEARTH',
                img: 'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=1200&q=85',
                alt: 'מחברת פתוחה ועט נובע על שולחן עץ לחשיבה עמוקה'
            },
            4: {
                meta: 'WEEK 04 // BOUNDARY ARCHITECTURE',
                title: 'בניית פרוטוקול גבולות לחזרה',
                body: 'בניית מנגנון עבודה מעשי וברור מול סוכני AI, סלאק וצוותים עוד לפני שפותחים שוב את הטרמינל — כדי שהריסטארט יחזיק לאורך זמן.',
                points: ['תוכנית גבולות כתובה', 'פרוטוקול עבודה מול סוכנים', 'חזרה מדורגת לצוות'],
                caption: '"חוזרים לעולם האמיתי עם מערכת הפעלה חדשה."',
                folio: '04 / 04 • CLARITY & PROTOCOL',
                img: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85',
                alt: 'רכס הרים מואר בזריחה צלולה ובהירה'
            }
        };

        // 1. Build 4-layer crossfade visual stage inside .parallax-frame
        visualContainer.classList.add('mech-visual-stage');
        const existingImg = visualContainer.querySelector('img');
        if (existingImg) existingImg.style.display = 'none';

        const existingOverlay = visualContainer.querySelector('div.absolute');
        if (existingOverlay) {
            existingOverlay.className = 'mech-visual-overlay';
        }

        // Add editorial folio badge at top of overlay
        const folioBadge = document.createElement('div');
        folioBadge.className = 'mech-folio-badge ink-field ink-visible';
        folioBadge.innerHTML = `<span class="mech-folio-dot"></span><span class="mech-folio-text">${WEEKS[1].folio}</span>`;
        const folioTextEl = folioBadge.querySelector('.mech-folio-text');

        if (existingOverlay) {
            existingOverlay.insertBefore(folioBadge, existingOverlay.firstChild);
        }

        const visualLayers = {};
        Object.keys(WEEKS).forEach((key) => {
            const weekNum = Number(key);
            const data = WEEKS[weekNum];
            const layer = document.createElement('div');
            layer.className = 'mech-visual-layer' + (weekNum === 1 ? ' is-active' : '');
            layer.setAttribute('data-week-visual', String(weekNum));

            const img = document.createElement('img');
            img.src = data.img;
            img.alt = data.alt;
            img.loading = weekNum === 1 ? 'eager' : 'lazy';
            img.decoding = 'async';
            img.addEventListener('error', () => {
                img.style.display = 'none';
            });

            layer.appendChild(img);
            visualContainer.insertBefore(layer, existingOverlay || visualContainer.firstChild);
            visualLayers[weekNum] = layer;
        });

        // Preload week 2-4 images gently after initial frame
        window.requestAnimationFrame(() => {
            [2, 3, 4].forEach((n) => {
                const pre = new Image();
                pre.src = WEEKS[n].img;
            });
        });

        // 2. Mark ink-reveal text fields
        const inkFields = [metaEl, titleEl, bodyEl, captionEl, folioBadge].filter(Boolean);
        inkFields.forEach((el) => el.classList.add('ink-field', 'ink-visible'));
        if (pointsEl) pointsEl.classList.add('ink-visible');

        // 3. Inject gliding brass active indicator bar into tablist
        const indicator = document.createElement('div');
        indicator.className = 'mech-tab-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        tablist.appendChild(indicator);

        let activeWeek = 1;
        let transitionToken = 0;

        const positionIndicator = (tabEl, instant = false) => {
            if (!tabEl) return;
            const prevTransition = indicator.style.transition;
            if (instant) indicator.style.transition = 'none';

            const left = tabEl.offsetLeft;
            const top = tabEl.offsetTop + tabEl.offsetHeight - 3;
            const width = tabEl.offsetWidth;

            indicator.style.width = `${width}px`;
            indicator.style.transform = `translate3d(${left}px, ${top}px, 0)`;

            if (instant) {
                // Force reflow before restoring smooth transition
                void indicator.offsetWidth;
                indicator.style.transition = prevTransition;
            }
        };

        // Initialize tab ARIA states
        tabs.forEach((tab) => {
            const w = Number(tab.getAttribute('data-week'));
            const isCurrent = w === activeWeek;
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-selected', String(isCurrent));
            tab.setAttribute('tabindex', isCurrent ? '0' : '-1');
            tab.classList.toggle('is-active', isCurrent);
        });

        positionIndicator(tabs[0], true);

        // Keep indicator aligned on resize / layout shifts
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(() => {
                const currentTab = tabs.find((t) => Number(t.getAttribute('data-week')) === activeWeek);
                positionIndicator(currentTab, true);
            });
            ro.observe(tablist);
        } else {
            window.addEventListener('resize', () => {
                const currentTab = tabs.find((t) => Number(t.getAttribute('data-week')) === activeWeek);
                positionIndicator(currentTab, true);
            });
        }

        // 4. Visual crossfade + clip-path reveal
        const transitionVisual = (fromWeek, toWeek) => {
            const incoming = visualLayers[toWeek];
            const outgoing = visualLayers[fromWeek];
            if (!incoming || fromWeek === toWeek) return;

            const isForward = toWeek > fromWeek;
            const prepClass = isForward ? 'is-preparing-next' : 'is-preparing-prev';

            Object.values(visualLayers).forEach((layer) => {
                if (layer !== incoming && layer !== outgoing) {
                    layer.classList.remove('is-active', 'is-leaving', 'is-preparing-next', 'is-preparing-prev');
                }
            });

            if (outgoing) {
                outgoing.classList.remove('is-active', 'is-preparing-next', 'is-preparing-prev');
                outgoing.classList.add('is-leaving');
            }

            if (prefersReducedMotion()) {
                incoming.classList.remove('is-leaving', 'is-preparing-next', 'is-preparing-prev');
                incoming.classList.add('is-active');
                if (outgoing) outgoing.classList.remove('is-leaving');
                return;
            }

            incoming.classList.remove('is-active', 'is-leaving', 'is-preparing-next', 'is-preparing-prev');
            incoming.classList.add(prepClass);

            // Force reflow so browser registers the initial clip-path state
            void incoming.offsetWidth;

            requestAnimationFrame(() => {
                incoming.classList.remove(prepClass);
                incoming.classList.add('is-active');
            });

            const myToken = transitionToken;
            setTimeout(() => {
                if (myToken !== transitionToken) return;
                if (outgoing && outgoing !== incoming) {
                    outgoing.classList.remove('is-leaving');
                }
            }, 820);
        };

        // 5. Ink-reveal text swap with subtle stagger
        const swapEditorialCopy = (weekData) => {
            if (metaEl) metaEl.textContent = weekData.meta;
            if (titleEl) titleEl.textContent = weekData.title;
            if (bodyEl) bodyEl.textContent = weekData.body;
            if (captionEl) captionEl.textContent = weekData.caption;
            if (folioTextEl) folioTextEl.textContent = weekData.folio;
            if (pointsEl) {
                pointsEl.innerHTML = weekData.points
                    .map(
                        (pt) =>
                            `<div class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-ember"></span><span>${pt}</span></div>`
                    )
                    .join('');
            }
        };

        const transitionCopy = (weekData) => {
            if (prefersReducedMotion()) {
                swapEditorialCopy(weekData);
                return;
            }

            const myToken = transitionToken;

            // Phase 1: subtle ink lift-out
            inkFields.forEach((el) => {
                el.style.transitionDelay = '0ms';
                el.classList.remove('ink-visible', 'ink-entering');
                el.classList.add('ink-exiting');
            });
            if (pointsEl) {
                pointsEl.classList.remove('ink-visible', 'ink-entering');
                pointsEl.classList.add('ink-exiting');
            }

            // Phase 2: swap text & staggered ink reveal
            setTimeout(() => {
                if (myToken !== transitionToken) return;

                swapEditorialCopy(weekData);

                inkFields.forEach((el) => {
                    el.classList.remove('ink-exiting', 'ink-visible');
                    el.classList.add('ink-entering');
                });
                if (pointsEl) {
                    pointsEl.classList.remove('ink-exiting', 'ink-visible');
                    pointsEl.classList.add('ink-entering');
                }

                // Force reflow before triggering entrance
                if (titleEl) void titleEl.offsetWidth;

                const delays = new Map([
                    [metaEl, 0],
                    [titleEl, 55],
                    [bodyEl, 110],
                    [captionEl, 145],
                    [folioBadge, 60]
                ]);

                requestAnimationFrame(() => {
                    if (myToken !== transitionToken) return;
                    inkFields.forEach((el) => {
                        el.style.transitionDelay = `${delays.get(el) || 0}ms`;
                        el.classList.remove('ink-entering');
                        el.classList.add('ink-visible');
                    });
                    if (pointsEl) {
                        pointsEl.classList.remove('ink-entering');
                        pointsEl.classList.add('ink-visible');
                    }
                });
            }, 145);
        };

        const selectWeek = (weekNum) => {
            const data = WEEKS[weekNum];
            if (!data || weekNum === activeWeek) return;

            const prevWeek = activeWeek;
            activeWeek = weekNum;
            transitionToken += 1;

            let targetTab = null;
            tabs.forEach((tab) => {
                const w = Number(tab.getAttribute('data-week'));
                const isCurrent = w === weekNum;
                if (isCurrent) targetTab = tab;

                tab.classList.toggle('is-active', isCurrent);
                tab.classList.toggle('bg-paper-soft', isCurrent);
                tab.classList.toggle('opacity-60', !isCurrent);
                tab.setAttribute('aria-selected', String(isCurrent));
                tab.setAttribute('tabindex', isCurrent ? '0' : '-1');
            });

            positionIndicator(targetTab, false);
            transitionVisual(prevWeek, weekNum);
            transitionCopy(data);
        };

        // 6. Capture-phase click interception on tablist so inline handler does not overwrite ink animation
        tablist.addEventListener(
            'click',
            (e) => {
                const tab = e.target.closest('.mech-tab');
                if (!tab || !tablist.contains(tab)) return;
                e.stopPropagation();
                const weekNum = Number(tab.getAttribute('data-week'));
                selectWeek(weekNum);
            },
            true
        );

        // Accessible RTL keyboard navigation (ArrowLeft = next week, ArrowRight = previous week)
        tablist.addEventListener('keydown', (e) => {
            const currentTab = e.target.closest('.mech-tab');
            if (!currentTab) return;

            let nextWeek = null;
            if (e.key === 'ArrowLeft') {
                nextWeek = activeWeek < 4 ? activeWeek + 1 : 1;
            } else if (e.key === 'ArrowRight') {
                nextWeek = activeWeek > 1 ? activeWeek - 1 : 4;
            } else if (e.key === 'Home') {
                nextWeek = 1;
            } else if (e.key === 'End') {
                nextWeek = 4;
            }

            if (nextWeek !== null) {
                e.preventDefault();
                selectWeek(nextWeek);
                const nextTab = tabs.find((t) => Number(t.getAttribute('data-week')) === nextWeek);
                nextTab?.focus();
            }
        });
    }

    const boot = () => {
        initSabbaticalCalculator();
        initEditorialJournal();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
