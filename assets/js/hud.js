/* ==========================================================================
 * Retreat Chai v3 — Telemetry & Audio HUD (branch: feat/telemetry-audio-hud)
 * Hooks used:
 *   - window.RETREAT_STATE (currentBpm, isBoxLocked, audioEnabled)
 *   - window.RETREAT_AUDIO (getAnalyser, getContext, getMasterGain)
 * Upgrades:
 *   #3 — Live Real-Time ECG Heart-Rate Waveform in #bpm-pill
 *   #9 — Live Web Audio 7-Bar Spectrum Visualizer in #audio-toggle-btn
 * ========================================================================== */

(() => {
    'use strict';

    const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
    const lerp = (a, b, t) => a + (b - a) * t;

    // Palette RGB targets matching Tailwind theme tokens
    const PHASE_COLORS = {
        overload: { r: 217, g: 119, b: 54 },    // #D97736 warm ember
        decompress: { r: 200, g: 162, b: 90 },  // #C8A25A brushed brass
        carpathians: { r: 126, g: 145, b: 133 } // #7E9185 mountain sage
    };

    const prefersReducedMotion = () =>
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ======================================================================
     * UPGRADE #3: Live Real-Time ECG Heart-Rate Waveform in #bpm-pill
     * ====================================================================== */
    function initEcgMonitor() {
        const pill = document.getElementById('bpm-pill');
        if (!pill || pill.dataset.hudEcgInit === '1') return;
        pill.dataset.hudEcgInit = '1';
        pill.classList.add('hud-ecg-enhanced');

        const WIDTH = 88;
        const HEIGHT = 26;

        // Build recessed oscilloscope viewport + high-DPI canvas
        const viewport = document.createElement('div');
        viewport.className = 'hud-ecg-viewport';
        viewport.setAttribute('aria-hidden', 'true');

        const canvas = document.createElement('canvas');
        canvas.className = 'hud-ecg-canvas';
        viewport.appendChild(canvas);

        const divider = document.createElement('span');
        divider.className = 'hud-ecg-divider';
        divider.setAttribute('aria-hidden', 'true');

        const dot = document.getElementById('bpm-dot');
        if (dot && dot.parentNode === pill) {
            dot.insertAdjacentElement('afterend', divider);
            dot.insertAdjacentElement('afterend', viewport);
        } else {
            pill.prepend(divider);
            pill.prepend(viewport);
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let dpr = Math.min(window.devicePixelRatio || 1, 3);
        const resizeCanvas = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 3);
            canvas.width = Math.round(WIDTH * dpr);
            canvas.height = Math.round(HEIGHT * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas, { passive: true });

        // Scrolling waveform sample buffer (oldest at index 0, newest at BUFFER_LEN - 1)
        const BUFFER_LEN = 96;
        const samples = new Float32Array(BUFFER_LEN);
        const SAMPLE_RATE = 60; // samples pushed per second (~1.6s visible trace)

        // Authentic P-QRS-T cardiac complex model
        // tInBeat: seconds elapsed since start of current beat
        // stress: 0 (calm Carpathians) .. 1 (overload)
        const sampleEcgComplex = (tInBeat, stress, clock) => {
            // Systolic complex duration tightens slightly under high BPM stress
            const complexDur = lerp(0.46, 0.34, stress);
            const u = tInBeat / complexDur;
            let y = 0;

            if (u >= 0 && u <= 1.05) {
                const gauss = (center, sigma) => {
                    const d = (u - center) / sigma;
                    return Math.exp(-0.5 * d * d);
                };

                // QRS sharpness tightens and spikes higher under stress
                const qrsWidth = lerp(1.18, 0.82, stress);
                const rAmp = lerp(0.84, 1.04, stress);

                // P wave (atrial depolarization)
                y += 0.14 * gauss(0.15, 0.042);

                // Q wave (sharp small downward notch)
                y -= 0.13 * gauss(0.295, 0.013 * qrsWidth);

                // R wave (dominant upward spike)
                y += rAmp * gauss(0.335, 0.0145 * qrsWidth);

                // S wave (sharp downward recovery dip)
                y -= lerp(0.22, 0.31, stress) * gauss(0.378, 0.0155 * qrsWidth);

                // T wave (broader ventricular repolarization)
                const tSigma = u < 0.64 ? 0.068 : 0.052;
                y += lerp(0.24, 0.19, stress) * gauss(0.64, tSigma);
            }

            // Subtle baseline micro-jitter (EMG noise) proportional to overload stress
            if (stress > 0.12) {
                const jitterAmt = Math.pow(clamp((stress - 0.12) / 0.88, 0, 1), 1.45) * 0.055;
                const tremor =
                    Math.sin(clock * 43.7) * 0.55 +
                    Math.sin(clock * 79.3 + 1.3) * 0.3 +
                    Math.sin(clock * 127.1 + 2.7) * 0.15;
                y += tremor * jitterAmt;
            }

            return y;
        };

        // Beat state
        let beatElapsed = 0;
        let currentBeatPeriod = 60 / 114;
        let sampleAccum = 0;
        let simClock = 0;
        let lastTime = performance.now();
        let activeColor = { ...PHASE_COLORS.overload };
        let lastPhase = '';

        // Pre-seed buffer so the ECG trace is immediately alive on first paint
        const seedInitialTrace = () => {
            const state = window.RETREAT_STATE || { currentBpm: 114, isBoxLocked: false };
            const initBpm = clamp(state.currentBpm || 114, 48, 130);
            const initStress = state.isBoxLocked ? 0 : clamp((initBpm - 62) / 52, 0, 1);
            const period = 60 / initBpm;
            let t = 0;
            for (let i = 0; i < BUFFER_LEN; i++) {
                t += 1 / SAMPLE_RATE;
                samples[i] = sampleEcgComplex(t % period, initStress, t);
            }
            beatElapsed = t % period;
            currentBeatPeriod = period;
            simClock = t;
        };
        seedInitialTrace();

        const drawFrame = (now) => {
            requestAnimationFrame(drawFrame);
            if (document.hidden) {
                lastTime = now;
                return;
            }

            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;

            const state = window.RETREAT_STATE || { currentBpm: 114, isBoxLocked: false };
            const bpm = clamp(Number(state.currentBpm) || 58, 46, 135);
            const isLocked = Boolean(state.isBoxLocked);
            const displayBpm = Math.round(bpm);

            // Determine phase & target color
            let phase = 'carpathians';
            if (!isLocked && displayBpm > 92) {
                phase = 'overload';
            } else if (!isLocked && displayBpm > 70) {
                phase = 'decompress';
            }

            if (phase !== lastPhase) {
                pill.setAttribute('data-hud-phase', phase);
                lastPhase = phase;
            }

            const targetCol = PHASE_COLORS[phase];
            const colorLerp = 1 - Math.exp(-dt * 4.5);
            activeColor.r = lerp(activeColor.r, targetCol.r, colorLerp);
            activeColor.g = lerp(activeColor.g, targetCol.g, colorLerp);
            activeColor.b = lerp(activeColor.b, targetCol.b, colorLerp);

            // Continuous stress factor (0 = calm Carpathians, 1 = high overload)
            const stress = isLocked ? 0 : clamp((bpm - 62) / 52, 0, 1);

            // Advance waveform samples at fixed virtual sample rate
            const reduced = prefersReducedMotion();
            const speedMult = reduced ? 0.35 : 1;
            sampleAccum += dt * SAMPLE_RATE * speedMult;

            while (sampleAccum >= 1) {
                sampleAccum -= 1;
                const stepDt = 1 / SAMPLE_RATE;
                simClock += stepDt;
                beatElapsed += stepDt;

                if (beatElapsed >= currentBeatPeriod) {
                    beatElapsed -= currentBeatPeriod;
                    const basePeriod = 60 / bpm;
                    // Subtle erratic R-R variability during OVERLOAD; steady when calm
                    const rrJitter =
                        stress > 0.45
                            ? (Math.sin(simClock * 7.3) * 0.5 + (Math.random() - 0.5)) *
                              0.08 *
                              stress
                            : 0;
                    currentBeatPeriod = Math.max(0.36, basePeriod * (1 + rrJitter));
                }

                // Shift buffer left & push new sample
                samples.copyWithin(0, 1);
                samples[BUFFER_LEN - 1] = sampleEcgComplex(beatElapsed, stress, simClock);
            }

            // ---- Render crisp high-DPI oscilloscope trace ----
            ctx.clearRect(0, 0, WIDTH, HEIGHT);

            const baselineY = HEIGHT * 0.64;
            const ampScale = HEIGHT * 0.52;
            const headX = WIDTH - 4.5;
            const spanX = headX - 1;

            // Subtle isoelectric baseline & micro grid ticks
            ctx.strokeStyle = 'rgba(239, 236, 227, 0.07)';
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(0, baselineY);
            ctx.lineTo(WIDTH, baselineY);
            ctx.stroke();

            ctx.fillStyle = 'rgba(239, 236, 227, 0.06)';
            for (let gx = 16; gx < WIDTH - 8; gx += 18) {
                ctx.fillRect(gx, baselineY - 1.5, 0.75, 3);
            }

            const cr = Math.round(activeColor.r);
            const cg = Math.round(activeColor.g);
            const cb = Math.round(activeColor.b);

            const sampleToX = (i) => 1 + (i / (BUFFER_LEN - 1)) * spanX;
            const sampleToY = (v) => clamp(baselineY - v * ampScale, 2.5, HEIGHT - 2.5);

            // Phosphor bloom under-stroke (only on the newer 70% of the trace)
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const glowStart = Math.floor(BUFFER_LEN * 0.25);
            for (let i = glowStart; i < BUFFER_LEN - 1; i++) {
                const age = (i - glowStart) / (BUFFER_LEN - 1 - glowStart);
                const alpha = age * age * 0.24;
                if (alpha < 0.01) continue;
                ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
                ctx.lineWidth = 3.2;
                ctx.beginPath();
                ctx.moveTo(sampleToX(i), sampleToY(samples[i]));
                ctx.lineTo(sampleToX(i + 1), sampleToY(samples[i + 1]));
                ctx.stroke();
            }

            // Crisp luminous core phosphor trace with fading trail
            for (let i = 0; i < BUFFER_LEN - 1; i++) {
                const age = i / (BUFFER_LEN - 1);
                const alpha = Math.pow(age, 1.75) * 0.96;
                if (alpha < 0.015) continue;
                ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
                ctx.lineWidth = 1.35;
                ctx.beginPath();
                ctx.moveTo(sampleToX(i), sampleToY(samples[i]));
                ctx.lineTo(sampleToX(i + 1), sampleToY(samples[i + 1]));
                ctx.stroke();
            }

            // Glowing leading dot (intensifies slightly on R-wave spikes)
            const leadVal = samples[BUFFER_LEN - 1];
            const leadX = sampleToX(BUFFER_LEN - 1);
            const leadY = sampleToY(leadVal);
            const peakBoost = clamp(Math.abs(leadVal), 0, 1);

            // Outer radial phosphor halo
            const haloRadius = 4.5 + peakBoost * 2.5;
            const grad = ctx.createRadialGradient(leadX, leadY, 0.4, leadX, leadY, haloRadius);
            grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${(0.75 + peakBoost * 0.22).toFixed(2)})`);
            grad.addColorStop(0.5, `rgba(${cr}, ${cg}, ${cb}, 0.22)`);
            grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(leadX, leadY, haloRadius, 0, Math.PI * 2);
            ctx.fill();

            // Bright hot core dot
            ctx.fillStyle = `rgb(${Math.min(255, cr + 55)}, ${Math.min(255, cg + 55)}, ${Math.min(255, cb + 55)})`;
            ctx.beginPath();
            ctx.arc(leadX, leadY, 1.65 + peakBoost * 0.35, 0, Math.PI * 2);
            ctx.fill();
        };

        requestAnimationFrame(drawFrame);
    }

    /* ======================================================================
     * UPGRADE #9: Live Web Audio 7-Bar Spectrum Visualizer in #audio-toggle-btn
     * ====================================================================== */
    function initAudioVisualizer() {
        const btn = document.getElementById('audio-toggle-btn');
        if (!btn || btn.dataset.hudAudioInit === '1') return;
        btn.dataset.hudAudioInit = '1';
        btn.classList.add('hud-audio-enhanced');
        btn.setAttribute('data-audio-active', 'false');

        const BAR_COUNT = 7;
        const eqWrap = document.createElement('span');
        eqWrap.className = 'hud-eq';
        eqWrap.setAttribute('aria-hidden', 'true');

        const bars = [];
        for (let i = 0; i < BAR_COUNT; i++) {
            const bar = document.createElement('span');
            bar.className = 'hud-eq-bar';
            eqWrap.appendChild(bar);
            bars.push(bar);
        }

        const legacyInd = document.getElementById('audio-indicator');
        if (legacyInd && legacyInd.parentNode === btn) {
            legacyInd.insertAdjacentElement('afterend', eqWrap);
        } else {
            btn.prepend(eqWrap);
        }

        // Frequency bin ranges tuned to Retreat Chai's 1024-FFT Studio Web Audio engine
        // (fftSize = 1024 -> 512 bins; ~46.875 Hz/bin at 48 kHz)
        // Bar 0: Hearth sub-thump & D2 (47-94 Hz)
        // Bar 1: Pad A2 & F#3 (94-234 Hz)
        // Bar 2: Low Mountain Wind & Brass Chime D4 (234-375 Hz)
        // Bar 3: Mid Mountain Wind Swell (375-656 Hz)
        // Bar 4: High Wind & Warm Mid Embers (656-1312 Hz)
        // Bar 5: Dry Wood Crackle Low & Pine Air (1.3-2.6 kHz)
        // Bar 6: Crisp Wood Snaps & Brass Bell Overtones (2.6-5.2 kHz)
        const BAND_RANGES = [
            { start: 1, end: 2, gain: 1.05, transientWeight: 0.7 },
            { start: 2, end: 5, gain: 1.15, transientWeight: 0.85 },
            { start: 5, end: 8, gain: 1.25, transientWeight: 1.0 },
            { start: 8, end: 14, gain: 1.45, transientWeight: 0.95 },
            { start: 14, end: 28, gain: 1.85, transientWeight: 1.15 },
            { start: 28, end: 56, gain: 2.45, transientWeight: 1.45 },
            { start: 56, end: 112, gain: 3.1, transientWeight: 1.65 }
        ];

        // Natural bell-shaped center weighting for gentle organic wind motion
        const ORGANIC_WEIGHTS = [0.58, 0.78, 0.95, 1.0, 0.92, 0.76, 0.56];
        const BAR_PHASES = [0.0, 1.1, 2.3, 0.7, 1.9, 3.1, 4.2];
        const REST_LEVEL = 0.14;

        const levels = new Float32Array(BAR_COUNT).fill(REST_LEVEL);
        let freqData = null;
        let timeData = null;
        let prevRms = 0;
        let transientEnv = 0;
        let lastTime = performance.now();
        let wasActive = false;

        const renderBars = (now) => {
            requestAnimationFrame(renderBars);
            if (document.hidden) {
                lastTime = now;
                return;
            }

            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;
            const t = now * 0.001;

            const state = window.RETREAT_STATE || { audioEnabled: false };
            const isEnabled = Boolean(state.audioEnabled);

            if (isEnabled !== wasActive) {
                btn.setAttribute('data-audio-active', String(isEnabled));
                wasActive = isEnabled;
            }

            const audioApi = window.RETREAT_AUDIO;
            const analyser =
                isEnabled && audioApi && typeof audioApi.getAnalyser === 'function'
                    ? audioApi.getAnalyser()
                    : null;

            let rms = 0;
            let peak = 0;

            if (analyser && isEnabled) {
                const binCount = analyser.frequencyBinCount;
                if (!freqData || freqData.length !== binCount) {
                    freqData = new Uint8Array(binCount);
                    timeData = new Uint8Array(analyser.fftSize);
                }
                analyser.getByteFrequencyData(freqData);
                analyser.getByteTimeDomainData(timeData);

                // Compute time-domain RMS and peak excursion for crisp crackle/chime response
                let sumSq = 0;
                for (let i = 0; i < timeData.length; i++) {
                    const norm = (timeData[i] - 128) / 128;
                    const absVal = Math.abs(norm);
                    if (absVal > peak) peak = absVal;
                    sumSq += norm * norm;
                }
                rms = Math.sqrt(sumSq / timeData.length);

                // Detect sudden transients (hearth crackles, deep thumps, brass latch chimes)
                const rmsDelta = Math.max(0, rms - prevRms);
                const burst = Math.max(peak * 2.4, rmsDelta * 14);
                transientEnv = Math.max(transientEnv * Math.exp(-dt * 9.5), clamp(burst, 0, 1));
                prevRms = lerp(prevRms, rms, 0.25);
            } else {
                transientEnv *= Math.exp(-dt * 10);
                prevRms = 0;
            }

            const reduced = prefersReducedMotion();
            const attackRate = 1 - Math.exp(-dt * (reduced ? 7 : 22));
            const decayRate = 1 - Math.exp(-dt * (reduced ? 5 : 9.5));

            for (let i = 0; i < BAR_COUNT; i++) {
                let target = REST_LEVEL;

                if (isEnabled) {
                    // 1. Live Web Audio FFT band energy
                    let bandEnergy = 0;
                    if (analyser && freqData) {
                        const band = BAND_RANGES[i];
                        const endBin = Math.min(band.end, freqData.length - 1);
                        let maxBin = 0;
                        let avgBin = 0;
                        let count = 0;
                        for (let b = band.start; b <= endBin; b++) {
                            const v = freqData[b] / 255;
                            if (v > maxBin) maxBin = v;
                            avgBin += v;
                            count++;
                        }
                        avgBin = count > 0 ? avgBin / count : 0;
                        // Blend peak and average so narrow spikes (chime/crackle) pop visibly
                        bandEnergy = clamp((avgBin * 0.55 + maxBin * 0.45) * band.gain, 0, 1);
                    }

                    // 2. Organic gentle breathing floor during quiet mountain wind pauses
                    const slowWave =
                        0.5 +
                        0.32 * Math.sin(t * (1.7 + i * 0.23) + BAR_PHASES[i]) +
                        0.18 * Math.sin(t * (3.1 - i * 0.17) + BAR_PHASES[i] * 1.7);
                    const organicFloor = (0.2 + slowWave * 0.22) * ORGANIC_WEIGHTS[i];

                    // 3. Transient impulse from crackles, hearth thumps, and brass latch chimes
                    const transientKick =
                        transientEnv *
                        BAND_RANGES[i].transientWeight *
                        (0.32 + 0.16 * Math.sin(t * 17 + i * 1.9));

                    // 4. Overall RMS lift so ambient wind swells lift all bars harmoniously
                    const rmsLift = clamp(rms * 3.8, 0, 0.35) * ORGANIC_WEIGHTS[i];

                    target = clamp(
                        Math.max(organicFloor, bandEnergy * 0.85 + rmsLift) + transientKick,
                        0.18,
                        1.0
                    );
                }

                const rate = target > levels[i] ? attackRate : decayRate;
                levels[i] = lerp(levels[i], target, rate);

                const barEl = bars[i];
                barEl.style.transform = `scaleY(${levels[i].toFixed(3)})`;
                barEl.classList.toggle('is-peak', isEnabled && levels[i] > 0.72);
            }
        };

        requestAnimationFrame(renderBars);
    }

    function boot() {
        initEcgMonitor();
        initAudioVisualizer();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
