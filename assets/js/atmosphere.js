/* Retreat Chai v3 — WebGL Atmosphere & Cursor Lerp Module (branch: feat/webgl-atmosphere)
 * Upgrades #2 (Custom GLSL Carpathian Topography + Soft Bokeh Embers + Instant Start)
 *          #8 (Smooth GPU Lerp Cursor Glow with Interactive Expansion)
 * Hooks used: window.RETREAT_STATE, window.RETREAT_AUDIO, window.RETREAT_INIT_WEBGL
 */
(() => {
    'use strict';

    const prefersReducedMotion = () =>
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const getState = () =>
        window.RETREAT_STATE || {
            scrollProgress: 0,
            scrollVelocity: 0,
            mouseX: 0,
            mouseY: 0,
            isBoxLocked: false,
            audioEnabled: false,
            currentBpm: 114
        };

    // ==================== UPGRADE #2: CUSTOM GLSL CARPATHIAN WEBGL ====================
    let webglInitialized = false;

    const TERRAIN_VERTEX_SHADER = /* glsl */ `
        uniform float uTime;
        uniform float uScroll;
        uniform float uTension;

        varying float vElevation;
        varying float vRidge;
        varying vec3 vWorldPos;
        varying vec3 vNormalDir;
        varying vec2 vUv;

        // 2D hash & smooth value noise for procedural Carpathian ridgelines
        float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }

        float noise2D(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        // Ridged multifractal + FBM Carpathian topography
        float carpathianHeight(vec2 xz) {
            vec2 p = xz * 0.055;
            float drift = uTime * (0.018 + uTension * 0.025);

            // Octave 1: Broad mountain massifs
            float n1 = noise2D(p + vec2(drift * 0.35, -drift * 0.18));
            float r1 = 1.0 - abs(n1 * 2.0 - 1.0);
            r1 = r1 * r1;

            // Octave 2: Secondary alpine ridges (rotated)
            mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
            vec2 p2 = rot * p * 2.08 + vec2(4.2, -2.7);
            float n2 = noise2D(p2 + vec2(-drift * 0.25, drift * 0.2));
            float r2 = 1.0 - abs(n2 * 2.0 - 1.0);
            r2 = r2 * r2;

            // Octave 3: Fine granite spurs
            vec2 p3 = rot * p2 * 2.15 + vec2(-1.9, 6.4);
            float n3 = noise2D(p3);

            // Octave 4: Micro geological detail
            vec2 p4 = rot * p3 * 2.10 + vec2(3.1, 2.3);
            float n4 = noise2D(p4);

            // Sculpted Carpathian amphitheater: central-back peak + flanking shoulders + foreground valley
            float centralMassif = exp(-(xz.x * xz.x) / 480.0 - ((xz.y + 8.0) * (xz.y + 8.0)) / 260.0) * 7.8;
            float leftShoulder  = exp(-((xz.x + 24.0) * (xz.x + 24.0)) / 360.0 - ((xz.y + 2.0) * (xz.y + 2.0)) / 240.0) * 5.2;
            float rightShoulder = exp(-((xz.x - 23.0) * (xz.x - 23.0)) / 380.0 - ((xz.y + 5.0) * (xz.y + 5.0)) / 250.0) * 5.6;
            float valleyCarve   = exp(-(xz.x * xz.x) / 140.0 - ((xz.y - 11.0) * (xz.y - 11.0)) / 180.0) * 3.2;

            float h = r1 * 5.6 + r2 * 2.6 + n3 * 1.15 + n4 * 0.45;
            h += centralMassif + leftShoulder + rightShoulder - valleyCarve;
            h -= 6.8;
            return h;
        }

        void main() {
            vUv = uv;
            vec3 pos = position;

            float h = carpathianHeight(pos.xz);
            pos.y = h;

            // Finite-difference analytical normal for crisp rim & slope shading
            float eps = 0.45;
            float hx = carpathianHeight(pos.xz + vec2(eps, 0.0));
            float hz = carpathianHeight(pos.xz + vec2(0.0, eps));
            vec3 normalObj = normalize(vec3(h - hx, eps, h - hz));

            vElevation = h;
            vRidge = clamp((h + 4.5) / 11.0, 0.0, 1.0);
            vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
            vWorldPos = worldPosition.xyz;
            vNormalDir = normalize(mat3(modelMatrix) * normalObj);

            gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
    `;

    const TERRAIN_FRAGMENT_SHADER = /* glsl */ `
        uniform float uTime;
        uniform float uScroll;
        uniform float uAudioEnergy;
        uniform vec3 uBgColor;
        uniform vec3 uLineColor;
        uniform vec3 uRimColor;
        uniform vec3 uValleyColor;
        uniform float uOpacity;

        varying float vElevation;
        varying float vRidge;
        varying vec3 vWorldPos;
        varying vec3 vNormalDir;
        varying vec2 vUv;

        void main() {
            vec3 N = normalize(vNormalDir);
            vec3 V = normalize(cameraPosition - vWorldPos);

            // Crisp anti-aliased major & minor topographic contour lines via fwidth()
            float majorFreq = 0.92;
            float majorCoord = vElevation * majorFreq;
            float majorDist = abs(fract(majorCoord - 0.5) - 0.5) / max(fwidth(majorCoord), 0.0001);
            float majorLine = 1.0 - smoothstep(0.0, 1.35, majorDist);

            float minorFreq = 3.68;
            float minorCoord = vElevation * minorFreq;
            float minorDist = abs(fract(minorCoord - 0.5) - 0.5) / max(fwidth(minorCoord), 0.0001);
            float minorLine = (1.0 - smoothstep(0.0, 1.15, minorDist)) * 0.28;

            // Subtle cartographic elevation band glow near ridges
            float slopeFactor = 1.0 - clamp(N.y, 0.0, 1.0);
            float contourMask = clamp(majorLine + minorLine * (0.45 + 0.55 * vRidge), 0.0, 1.0);

            // Soft Fresnel + Carpathian horizon directional rim light
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
            vec3 lightDir = normalize(vec3(-0.35, 0.42, -0.84));
            float rimLight = pow(max(dot(N, lightDir), 0.0), 2.2) * (0.45 + 0.55 * vRidge);

            // Slow breathing wave traveling subtly across elevation bands
            float breath = 0.88 + 0.12 * sin(vElevation * 0.65 - uTime * 0.55) + uAudioEnergy * 0.18;

            // Base obsidian-pine terrain surface with subtle slope relief
            vec3 baseSurface = mix(uBgColor, uValleyColor, vRidge * 0.65 + slopeFactor * 0.25);

            // Blend topographic contour glow (warm brass/ember at peaks, sage/cyan in lower valleys)
            vec3 contourTint = mix(uLineColor, uRimColor, smoothstep(0.28, 0.88, vRidge));
            vec3 color = baseSurface;
            color += contourTint * contourMask * (0.58 + 0.52 * vRidge) * breath;
            color += uRimColor * (fresnel * 0.22 + rimLight * 0.28) * (0.4 + 0.6 * vRidge) * breath;

            // Deep atmospheric mist blending seamlessly into #0B110E
            float camDist = length(cameraPosition - vWorldPos);
            float distFog = 1.0 - exp(-pow(camDist * 0.0235, 2.0));
            float valleyMist = smoothstep(2.0, -5.5, vElevation) * 0.68;

            // Soft edge fade so plane perimeter is completely invisible
            vec2 edge = smoothstep(0.0, 0.18, vUv) * smoothstep(1.0, 0.82, vUv);
            float edgeFade = edge.x * edge.y;

            float totalMist = clamp(max(distFog, valleyMist), 0.0, 1.0);
            color = mix(color, uBgColor, totalMist);

            // Final alpha: terrain stays subtle and atmospheric, never competes with foreground text
            float alpha = edgeFade * (1.0 - distFog * 0.85) * uOpacity;
            alpha *= clamp(0.32 + contourMask * 0.68 + fresnel * 0.25, 0.0, 1.0);

            gl_FragColor = vec4(color, alpha);
        }
    `;

    const PARTICLE_VERTEX_SHADER = /* glsl */ `
        attribute float aScale;
        attribute float aSeed;
        attribute float aLayer;
        attribute vec3 aColor;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uTension;
        uniform float uEmberWeight;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vBokehSoftness;

        void main() {
            vColor = aColor;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            float depth = max(-mvPosition.z, 1.5);

            // Organic multi-harmonic firefly/ember twinkle (faster flicker in tension/ember states)
            float freq = mix(1.2, 4.6, uTension) + uEmberWeight * 1.4;
            float twinkleA = sin(uTime * freq + aSeed * 6.28318);
            float twinkleB = sin(uTime * (freq * 1.73) + aSeed * 19.37);
            float twinkle = 0.58 + 0.26 * twinkleA + 0.16 * twinkleB;

            // Perspective size attenuation with soft foreground bokeh orbs
            float perspectiveSize = aScale * uPixelRatio * (195.0 / depth);
            gl_PointSize = clamp(perspectiveSize * (0.85 + 0.25 * twinkle), 2.0, 56.0);

            // Distance fade so particles never pop abruptly at near/far planes
            float nearFade = smoothstep(2.0, 8.5, depth);
            float farFade = 1.0 - smoothstep(32.0, 62.0, depth);

            vAlpha = clamp(twinkle * nearFade * farFade * (0.52 + 0.42 * aLayer), 0.0, 0.95);
            vBokehSoftness = clamp(gl_PointSize / 34.0, 0.15, 1.0);

            gl_Position = projectionMatrix * mvPosition;
        }
    `;

    const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vBokehSoftness;

        void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float dist = length(uv);
            if (dist > 0.5) discard;

            // Soft radial bokeh disc: luminous core + Gaussian halo + delicate lens-bokeh rim
            float core = smoothstep(0.26, 0.0, dist);
            float halo = exp(-dist * dist * 12.5);
            float bokehRim = smoothstep(0.49, 0.34, dist) * smoothstep(0.22, 0.38, dist) * 0.26 * vBokehSoftness;
            float outerFade = smoothstep(0.5, 0.28, dist);

            float intensity = (core * 0.72 + halo * 0.68 + bokehRim) * outerFade;
            vec3 finalColor = mix(vColor, vec3(1.0, 0.96, 0.88), core * 0.42);

            gl_FragColor = vec4(finalColor, intensity * vAlpha);
        }
    `;

    function initCustomWebGL() {
        if (webglInitialized) return;
        const canvas = document.getElementById('webgl-canvas');
        if (!canvas || typeof THREE === 'undefined') return;

        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance'
            });
        } catch (e) {
            return; // Graceful fallback if WebGL context is unavailable
        }

        webglInitialized = true;

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(window.innerWidth, window.innerHeight);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(
            48,
            window.innerWidth / window.innerHeight,
            0.1,
            160
        );
        camera.position.set(0, 7.2, 27.5);

        // 1. Custom GLSL Carpathian Topographic Terrain
        const terrainGeo = new THREE.PlaneGeometry(96, 68, 148, 108);
        terrainGeo.rotateX(-Math.PI / 2);

        const bgCol = new THREE.Color(0x0B110E);
        const colLineMist = new THREE.Color(0x5F7D6C);
        const colLineCyan = new THREE.Color(0x4EA9B8);
        const colLineBrass = new THREE.Color(0xC8A25A);
        const colLineEmber = new THREE.Color(0xC97A3E);

        const colRimMist = new THREE.Color(0xC8A25A);
        const colRimCyan = new THREE.Color(0x69CEDC);
        const colRimBrass = new THREE.Color(0xE8C884);
        const colRimEmber = new THREE.Color(0xE07A38);

        const colValleyCalm = new THREE.Color(0x16231C);
        const colValleyWarm = new THREE.Color(0x231B14);

        const terrainUniforms = {
            uTime: { value: 0 },
            uScroll: { value: 0 },
            uTension: { value: 0 },
            uAudioEnergy: { value: 0 },
            uBgColor: { value: bgCol.clone() },
            uLineColor: { value: colLineMist.clone() },
            uRimColor: { value: colRimMist.clone() },
            uValleyColor: { value: colValleyCalm.clone() },
            uOpacity: { value: 0.92 }
        };

        const terrainMat = new THREE.ShaderMaterial({
            vertexShader: TERRAIN_VERTEX_SHADER,
            fragmentShader: TERRAIN_FRAGMENT_SHADER,
            uniforms: terrainUniforms,
            transparent: true,
            depthWrite: true,
            extensions: { derivatives: true }
        });

        const terrain = new THREE.Mesh(terrainGeo, terrainMat);
        terrain.position.set(0, -1.8, -8);
        scene.add(terrain);

        // 2. Custom GLSL Soft Bokeh Point Cloud (420 particles)
        const PARTICLE_COUNT = 420;
        const pGeo = new THREE.BufferGeometry();
        const pPos = new Float32Array(PARTICLE_COUNT * 3);
        const pCol = new Float32Array(PARTICLE_COUNT * 3);
        const pScale = new Float32Array(PARTICLE_COUNT);
        const pSeed = new Float32Array(PARTICLE_COUNT);
        const pLayer = new Float32Array(PARTICLE_COUNT);
        const pMeta = new Array(PARTICLE_COUNT);

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const x = (Math.random() - 0.5) * 52;
            const y = (Math.random() - 0.5) * 28;
            const z = (Math.random() - 0.5) * 34 - 2;
            pPos[i * 3] = x;
            pPos[i * 3 + 1] = y;
            pPos[i * 3 + 2] = z;

            pCol[i * 3] = 0.52;
            pCol[i * 3 + 1] = 0.62;
            pCol[i * 3 + 2] = 0.56;

            // Varied bokeh sizes: mostly fine dust/embers, ~14% dreamy soft foreground bokeh orbs
            const isOrb = Math.random() < 0.14;
            pScale[i] = isOrb ? 1.55 + Math.random() * 1.45 : 0.45 + Math.random() * 0.85;
            pSeed[i] = Math.random();
            pLayer[i] = 0.35 + Math.random() * 0.65;

            pMeta[i] = {
                seed: Math.random() * Math.PI * 2,
                speed: 0.007 + Math.random() * 0.019,
                driftFreq: 0.45 + Math.random() * 0.85,
                hueShift: (Math.random() - 0.5) * 0.14
            };
        }

        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
        pGeo.setAttribute('aScale', new THREE.BufferAttribute(pScale, 1));
        pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
        pGeo.setAttribute('aLayer', new THREE.BufferAttribute(pLayer, 1));

        const particleUniforms = {
            uTime: { value: 0 },
            uPixelRatio: { value: pixelRatio },
            uTension: { value: 0 },
            uEmberWeight: { value: 0 }
        };

        const pMat = new THREE.ShaderMaterial({
            vertexShader: PARTICLE_VERTEX_SHADER,
            fragmentShader: PARTICLE_FRAGMENT_SHADER,
            uniforms: particleUniforms,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        const particles = new THREE.Points(pGeo, pMat);
        scene.add(particles);

        // Particle palette colors
        const pMist = new THREE.Color(0x8CA194);
        const pCyan = new THREE.Color(0x56C2D1);
        const pGold = new THREE.Color(0xD8B064);
        const pEmber = new THREE.Color(0xE07B39);
        const targetParticleCol = new THREE.Color();
        const targetLineCol = new THREE.Color();
        const targetRimCol = new THREE.Color();
        const targetValleyCol = new THREE.Color();

        // Optional subtle audio energy sampling if audio is enabled
        let audioBins = null;

        // Smooth resize handler
        const onResize = () => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            const pr = Math.min(window.devicePixelRatio || 1, 2);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(pr);
            renderer.setSize(w, h);
            particleUniforms.uPixelRatio.value = pr;
        };
        window.addEventListener('resize', onResize, { passive: true });

        // Fade canvas in smoothly on first frame
        requestAnimationFrame(() => canvas.classList.add('is-ready'));

        // Smoothly interpolated phase weights
        let wMist = 1.0;
        let wCyan = 0.0;
        let wGold = 0.0;
        let wEmber = 0.0;
        let smoothScroll = 0.0;
        let smoothAudio = 0.0;
        let lastTs = performance.now();
        let elapsed = 0;

        const lookTarget = new THREE.Vector3(0, -0.5, -8);

        const animate = (now) => {
            requestAnimationFrame(animate);
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            const reduced = prefersReducedMotion();
            const state = getState();
            const p = state.scrollProgress || 0;
            const locked = Boolean(state.isBoxLocked);

            smoothScroll += (p - smoothScroll) * 0.06;

            // Determine target atmospheric phase weights
            const inEmbers = p >= 0.66;
            const inProblem = p > 0.11 && p < 0.38 && !locked;
            const inCalm = !inEmbers && (locked || p >= 0.38);

            const tEmber = inEmbers ? 1 : 0;
            const tCyan = inProblem ? 1 : 0;
            const tGold = inCalm ? 1 : 0;
            const tMist = !inEmbers && !inProblem && !inCalm ? 1 : 0;

            const blend = 1 - Math.exp(-dt * 2.4);
            wMist += (tMist - wMist) * blend;
            wCyan += (tCyan - wCyan) * blend;
            wGold += (tGold - wGold) * blend;
            wEmber += (tEmber - wEmber) * blend;

            // Optional Web Audio analyser energy (very subtle organic glow boost)
            let targetAudio = 0;
            if (state.audioEnabled && window.RETREAT_AUDIO && typeof window.RETREAT_AUDIO.getAnalyser === 'function') {
                const analyser = window.RETREAT_AUDIO.getAnalyser();
                if (analyser) {
                    if (!audioBins || audioBins.length !== analyser.frequencyBinCount) {
                        audioBins = new Uint8Array(analyser.frequencyBinCount);
                    }
                    analyser.getByteFrequencyData(audioBins);
                    let sum = 0;
                    const len = Math.min(24, audioBins.length);
                    for (let i = 0; i < len; i++) sum += audioBins[i];
                    targetAudio = (sum / (len * 255)) * 0.85;
                }
            }
            smoothAudio += (targetAudio - smoothAudio) * 0.08;

            // Time progression (slows gracefully when calm/reduced-motion)
            const timeRate = reduced ? 0.12 : (0.55 + wCyan * 0.85);
            elapsed += dt * timeRate;

            // Update terrain uniforms & gentle scroll descent
            terrainUniforms.uTime.value = elapsed;
            terrainUniforms.uScroll.value = smoothScroll;
            terrainUniforms.uTension.value = wCyan;
            terrainUniforms.uAudioEnergy.value = smoothAudio;

            targetLineCol.setRGB(
                colLineMist.r * wMist + colLineCyan.r * wCyan + colLineBrass.r * wGold + colLineEmber.r * wEmber,
                colLineMist.g * wMist + colLineCyan.g * wCyan + colLineBrass.g * wGold + colLineEmber.g * wEmber,
                colLineMist.b * wMist + colLineCyan.b * wCyan + colLineBrass.b * wGold + colLineEmber.b * wEmber
            );
            targetRimCol.setRGB(
                colRimMist.r * wMist + colRimCyan.r * wCyan + colRimBrass.r * wGold + colRimEmber.r * wEmber,
                colRimMist.g * wMist + colRimCyan.g * wCyan + colRimBrass.g * wGold + colRimEmber.g * wEmber,
                colRimMist.b * wMist + colRimCyan.b * wCyan + colRimBrass.b * wGold + colRimEmber.b * wEmber
            );
            targetValleyCol.copy(colValleyCalm).lerp(colValleyWarm, wEmber * 0.85 + wGold * 0.25);

            terrainUniforms.uLineColor.value.lerp(targetLineCol, 0.08);
            terrainUniforms.uRimColor.value.lerp(targetRimCol, 0.08);
            terrainUniforms.uValleyColor.value.lerp(targetValleyCol, 0.08);

            // Terrain recedes slightly into obsidian depth in lower sections so pricing/form stay pristine
            terrain.position.y = -1.8 - smoothScroll * 4.8;
            terrain.position.z = -8.0 - smoothScroll * 3.5;
            terrainUniforms.uOpacity.value = Math.max(0.32, 0.94 - smoothScroll * 0.48);

            // Smooth camera parallax from mouseX/mouseY + scroll altitude glide
            const mx = state.mouseX || 0;
            const my = state.mouseY || 0;
            const camXTarget = reduced ? 0 : mx * 2.6;
            const camYTarget = 7.2 - smoothScroll * 3.4 + (reduced ? 0 : my * 1.25);
            const camZTarget = 27.5 - smoothScroll * 2.2;

            camera.position.x += (camXTarget - camera.position.x) * 0.038;
            camera.position.y += (camYTarget - camera.position.y) * 0.038;
            camera.position.z += (camZTarget - camera.position.z) * 0.038;

            lookTarget.x += (mx * 0.9 - lookTarget.x) * 0.04;
            lookTarget.y += (-0.6 - smoothScroll * 2.4 + my * 0.45 - lookTarget.y) * 0.04;
            camera.lookAt(lookTarget);

            // Update particle uniforms & per-particle motion/color morphing
            particleUniforms.uTime.value = elapsed;
            particleUniforms.uTension.value = wCyan;
            particleUniforms.uEmberWeight.value = wEmber;

            targetParticleCol.setRGB(
                pMist.r * wMist + pCyan.r * wCyan + pGold.r * wGold + pEmber.r * wEmber,
                pMist.g * wMist + pCyan.g * wCyan + pGold.g * wGold + pEmber.g * wEmber,
                pMist.b * wMist + pCyan.b * wCyan + pGold.b * wGold + pEmber.b * wEmber
            );

            const posArr = pGeo.attributes.position.array;
            const colArr = pGeo.attributes.aColor.array;
            const stepScale = reduced ? 0.18 : dt * 60.0;

            for (let i = 0; i < PARTICLE_COUNT; i++) {
                const ix = i * 3;
                const meta = pMeta[i];

                // Blended velocity components across all 4 atmospheric states
                const mistVx = Math.sin(elapsed * meta.driftFreq + meta.seed) * 0.011;
                const mistVy = meta.speed * 0.38;

                const cyanVx = Math.sin(elapsed * 7.5 + meta.seed * 3.1) * 0.042;
                const cyanVy = Math.cos(elapsed * 8.8 + meta.seed * 2.7) * 0.036;

                const goldVx = Math.sin(elapsed * 0.85 + meta.seed) * 0.016;
                const goldVy = Math.cos(elapsed * 0.65 + meta.seed * 1.4) * 0.009 + meta.speed * 0.28;

                const emberVx = Math.sin(elapsed * 1.65 + meta.seed + posArr[ix + 1] * 0.14) * 0.024;
                const emberVy = meta.speed * 1.65;

                const vx = mistVx * wMist + cyanVx * wCyan + goldVx * wGold + emberVx * wEmber;
                const vy = mistVy * wMist + cyanVy * wCyan + goldVy * wGold + emberVy * wEmber;

                posArr[ix] += vx * stepScale;
                posArr[ix + 1] += vy * stepScale;

                // Seamless toroidal wrapping
                if (posArr[ix + 1] > 15.5) {
                    posArr[ix + 1] = -13.5;
                    posArr[ix] = (Math.random() - 0.5) * 52;
                } else if (posArr[ix + 1] < -14.5) {
                    posArr[ix + 1] = 14.5;
                }
                if (posArr[ix] > 27) posArr[ix] = -27;
                else if (posArr[ix] < -27) posArr[ix] = 27;

                // Smooth color morph with subtle per-particle warmth variation
                const warmShift = meta.hueShift * (wEmber * 0.9 + wGold * 0.5);
                const tr = Math.min(1, Math.max(0, targetParticleCol.r + warmShift));
                const tg = Math.min(1, Math.max(0, targetParticleCol.g + warmShift * 0.55));
                const tb = Math.min(1, Math.max(0, targetParticleCol.b - warmShift * 0.35));

                colArr[ix] += (tr - colArr[ix]) * 0.045;
                colArr[ix + 1] += (tg - colArr[ix + 1]) * 0.045;
                colArr[ix + 2] += (tb - colArr[ix + 2]) * 0.045;
            }

            pGeo.attributes.position.needsUpdate = true;
            pGeo.attributes.aColor.needsUpdate = true;

            renderer.render(scene, camera);
        };

        requestAnimationFrame(animate);
    }

    // Expose hook for index.html window.onload AND launch immediately on DOMContentLoaded
    window.RETREAT_INIT_WEBGL = initCustomWebGL;

    // ==================== UPGRADE #8B: SMOOTH GPU LERP CURSOR GLOW ====================
    let cursorInitialized = false;

    function initSmoothCursorGlow() {
        if (cursorInitialized) return;
        const glow = document.getElementById('cursor-glow');
        if (!glow) return;

        const finePointer =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        if (!finePointer) return;

        cursorInitialized = true;

        const INTERACTIVE_SELECTOR =
            'a, button, input, select, textarea, label, [role="button"], .tier-card, .mech-tab, .pick-tier-btn';

        let targetX = window.innerWidth * 0.5;
        let targetY = window.innerHeight * 0.5;
        let curX = targetX;
        let curY = targetY;
        let targetScale = 1.0;
        let curScale = 1.0;
        let hasMoved = false;
        let isVisible = false;

        window.addEventListener(
            'mousemove',
            (e) => {
                if (window.innerWidth < 768) return;
                targetX = e.clientX;
                targetY = e.clientY;
                if (!hasMoved) {
                    curX = targetX;
                    curY = targetY;
                    hasMoved = true;
                }
                if (!isVisible) {
                    isVisible = true;
                    glow.style.opacity = '1';
                }
            },
            { passive: true }
        );

        document.documentElement.addEventListener('mouseleave', () => {
            isVisible = false;
            glow.style.opacity = '0';
        });

        document.addEventListener(
            'mouseover',
            (e) => {
                const interactive = e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR);
                if (interactive) {
                    targetScale = 1.28;
                    glow.classList.add('is-interactive');
                }
            },
            { passive: true }
        );

        document.addEventListener(
            'mouseout',
            (e) => {
                const leaving = e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR);
                if (!leaving) return;
                const entering =
                    e.relatedTarget &&
                    e.relatedTarget.closest &&
                    e.relatedTarget.closest(INTERACTIVE_SELECTOR);
                if (!entering) {
                    targetScale = 1.0;
                    glow.classList.remove('is-interactive');
                }
            },
            { passive: true }
        );

        const tickCursor = () => {
            if (hasMoved && window.innerWidth >= 768) {
                const lerpPos = prefersReducedMotion() ? 0.35 : 0.11;
                const lerpScale = 0.12;
                curX += (targetX - curX) * lerpPos;
                curY += (targetY - curY) * lerpPos;
                curScale += (targetScale - curScale) * lerpScale;

                glow.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curScale.toFixed(3)})`;

                const p = getState().scrollProgress || 0;
                glow.classList.toggle('is-hearth', p >= 0.66);
            }
            requestAnimationFrame(tickCursor);
        };
        requestAnimationFrame(tickCursor);
    }

    // Boot immediately when DOM is ready (no waiting for external images / window.onload)
    const boot = () => {
        initCustomWebGL();
        initSmoothCursorGlow();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }
})();
