/* Retreat Chai v3 — 3D Metallic Brass Vault (Three.js PBR) + Kinetic Agent Noise Feed
 * Branch: feat/3d-brass-vault
 * Hooks used: window.RETREAT_STATE, window.RETREAT_AUDIO
 * Strict ownership: enhances DOM inside #brass-ritual-panel on DOMContentLoaded without modifying index.html.
 */
(() => {
    'use strict';

    // ==================== PROCEDURAL TEXTURE GENERATORS ====================

    /**
     * Generates a warm studio/hearth equirectangular environment texture
     * so MeshStandardMaterial brushed brass has rich specular reflections.
     */
    function createStudioEnvMap(renderer) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        // Dark Carpathian obsidian studio backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, 256);
        bg.addColorStop(0.0, '#1C221E');
        bg.addColorStop(0.45, '#121512');
        bg.addColorStop(0.55, '#090C0A');
        bg.addColorStop(1.0, '#060807');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 256);

        // Soft warm overhead key softbox
        const keyGrad = ctx.createRadialGradient(165, 62, 6, 165, 62, 110);
        keyGrad.addColorStop(0, 'rgba(255, 244, 214, 0.98)');
        keyGrad.addColorStop(0.35, 'rgba(232, 196, 126, 0.55)');
        keyGrad.addColorStop(1, 'rgba(232, 196, 126, 0)');
        ctx.fillStyle = keyGrad;
        ctx.fillRect(0, 0, 512, 256);

        // Warm hearth ember strip (side reflection)
        const emberGrad = ctx.createRadialGradient(405, 118, 4, 405, 118, 86);
        emberGrad.addColorStop(0, 'rgba(255, 180, 108, 0.85)');
        emberGrad.addColorStop(0.4, 'rgba(217, 119, 54, 0.42)');
        emberGrad.addColorStop(1, 'rgba(217, 119, 54, 0)');
        ctx.fillStyle = emberGrad;
        ctx.fillRect(0, 0, 512, 256);

        // Subtle cool mountain-mist rim highlight
        const rimGrad = ctx.createRadialGradient(55, 92, 4, 55, 92, 74);
        rimGrad.addColorStop(0, 'rgba(182, 206, 192, 0.48)');
        rimGrad.addColorStop(1, 'rgba(126, 145, 133, 0)');
        ctx.fillStyle = rimGrad;
        ctx.fillRect(0, 0, 512, 256);

        // Crisp architectural highlight bars for metallic edge sheen
        ctx.fillStyle = 'rgba(255, 246, 224, 0.65)';
        ctx.fillRect(110, 26, 125, 12);
        ctx.fillStyle = 'rgba(224, 190, 124, 0.45)';
        ctx.fillRect(300, 46, 95, 8);

        const tex = new THREE.CanvasTexture(canvas);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.encoding = THREE.sRGBEncoding;

        if (THREE.PMREMGenerator) {
            const pmrem = new THREE.PMREMGenerator(renderer);
            pmrem.compileEquirectangularShader();
            const envRT = pmrem.fromEquirectangular(tex);
            tex.dispose();
            pmrem.dispose();
            return envRT.texture;
        }
        return tex;
    }

    /**
     * Generates brushed-brass bump & roughness CanvasTextures with fine directional grain.
     */
    function createBrushedBrassTextures() {
        const size = 512;
        const bumpCanvas = document.createElement('canvas');
        bumpCanvas.width = size;
        bumpCanvas.height = size;
        const bCtx = bumpCanvas.getContext('2d');

        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, size, size);

        // Fine horizontal brushed metal striations
        for (let y = 0; y < size; y++) {
            const v = 112 + Math.floor(Math.random() * 34);
            bCtx.fillStyle = `rgb(${v},${v},${v})`;
            bCtx.fillRect(0, y, size, 1);
        }
        for (let i = 0; i < 650; i++) {
            const y = Math.random() * size;
            const x = Math.random() * size;
            const len = 35 + Math.random() * 140;
            const bright = Math.random() > 0.5;
            bCtx.fillStyle = bright ? 'rgba(220,220,220,0.16)' : 'rgba(55,55,55,0.16)';
            bCtx.fillRect(x, y, len, 1);
        }

        // Roughness map (subtle brushed variation around 0.28 - 0.42)
        const roughCanvas = document.createElement('canvas');
        roughCanvas.width = size;
        roughCanvas.height = size;
        const rCtx = roughCanvas.getContext('2d');
        rCtx.fillStyle = '#5C5C5C';
        rCtx.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 2) {
            const v = 74 + Math.floor(Math.random() * 34);
            rCtx.fillStyle = `rgb(${v},${v},${v})`;
            rCtx.fillRect(0, y, size, 2);
        }

        const bumpMap = new THREE.CanvasTexture(bumpCanvas);
        bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(2, 2);

        const roughnessMap = new THREE.CanvasTexture(roughCanvas);
        roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
        roughnessMap.repeat.set(2, 2);

        return { bumpMap, roughnessMap };
    }

    /**
     * Generates matte obsidian velvet texture for the recessed vault cavity.
     */
    function createVelvetTexture() {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0D120F';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 5000; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const a = Math.random() * 0.08;
            ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.4})`;
            ctx.fillRect(x, y, 1.5, 1.5);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3);
        return tex;
    }

    /**
     * Generates crisp engraved/embossed "ח״י" emblem albedo + bump maps for the brass lid.
     */
    function createLidEmblemTextures() {
        const w = 1024;
        const h = 680;

        // Color / Albedo canvas
        const colCanvas = document.createElement('canvas');
        colCanvas.width = w;
        colCanvas.height = h;
        const cCtx = colCanvas.getContext('2d');

        // Brushed warm brass base gradient
        const grad = cCtx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0.0, '#D4B16B');
        grad.addColorStop(0.42, '#C29A4E');
        grad.addColorStop(0.76, '#A67F38');
        grad.addColorStop(1.0, '#8D6A2C');
        cCtx.fillStyle = grad;
        cCtx.fillRect(0, 0, w, h);

        // Subtle horizontal brushed sheen
        for (let y = 0; y < h; y += 2) {
            const alpha = (Math.random() - 0.5) * 0.06;
            cCtx.fillStyle = alpha > 0 ? `rgba(255,244,214,${alpha})` : `rgba(30,20,8,${-alpha})`;
            cCtx.fillRect(0, y, w, 1.5);
        }

        // Bump canvas (mid-gray = flat, lighter = raised, darker = engraved)
        const bumpCanvas = document.createElement('canvas');
        bumpCanvas.width = w;
        bumpCanvas.height = h;
        const bCtx = bumpCanvas.getContext('2d');
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, w, h);

        // Helper to draw engraved geometry on both color and bump maps
        const drawEngraving = (ctx, strokeStyle, fillStyle) => {
            // Double architectural hairline border
            ctx.strokeStyle = strokeStyle;
            ctx.lineWidth = 4;
            ctx.strokeRect(46, 42, w - 92, h - 84);
            ctx.lineWidth = 2;
            ctx.strokeRect(64, 60, w - 128, h - 120);

            // Corner milled screw heads
            const corners = [
                [88, 84], [w - 88, 84],
                [88, h - 84], [w - 88, h - 84]
            ];
            corners.forEach(([cx, cy]) => {
                ctx.beginPath();
                ctx.arc(cx, cy, 10, 0, Math.PI * 2);
                ctx.lineWidth = 2.5;
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(cx - 6, cy - 3);
                ctx.lineTo(cx + 6, cy + 3);
                ctx.stroke();
            });

            // Central medallion rings
            const cx = w / 2;
            const cy = h / 2 - 22;
            ctx.beginPath();
            ctx.arc(cx, cy, 134, 0, Math.PI * 2);
            ctx.lineWidth = 4.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx, cy, 118, 0, Math.PI * 2);
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Engraved Hebrew "ח״י" emblem
            ctx.fillStyle = fillStyle;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '700 132px "Frank Ruhl Libre", Georgia, serif';
            ctx.fillText('ח״י', cx, cy + 8);

            // Subtle micro-engraved telemetry below medallion
            ctx.font = '500 22px "IBM Plex Mono", monospace';
            ctx.fillText('CHAI VAULT  //  30 DAYS OFFLINE', cx, h - 134);
            ctx.font = '400 16px "IBM Plex Mono", monospace';
            ctx.fillText('45.5°N  25.4°E  •  CARPATHIANS', cx, h - 98);
        };

        // Slight bevel highlight offset for realism on color map
        cCtx.save();
        cCtx.translate(1.5, 1.5);
        drawEngraving(cCtx, 'rgba(255, 244, 210, 0.42)', 'rgba(255, 244, 210, 0.35)');
        cCtx.restore();

        // Dark etched brass inlay
        drawEngraving(cCtx, 'rgba(54, 39, 14, 0.78)', 'rgba(46, 33, 12, 0.86)');

        // Deep engraved recesses on bump map
        drawEngraving(bCtx, '#2E2E2E', '#242424');

        const map = new THREE.CanvasTexture(colCanvas);
        map.encoding = THREE.sRGBEncoding;
        map.anisotropy = 4;

        const bumpMap = new THREE.CanvasTexture(bumpCanvas);
        bumpMap.anisotropy = 4;

        return { map, bumpMap };
    }

    /**
     * Generates a sleek glowing code-screen CanvasTexture for the minimalist laptop inside the vault.
     */
    function createLaptopScreenTexture() {
        const w = 512;
        const h = 320;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        // Dark IDE slate background
        ctx.fillStyle = '#091014';
        ctx.fillRect(0, 0, w, h);

        // Top editor tab bar
        ctx.fillStyle = '#111B21';
        ctx.fillRect(0, 0, w, 26);
        ctx.fillStyle = '#E85D3F';
        ctx.beginPath(); ctx.arc(16, 13, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#C8A25A';
        ctx.beginPath(); ctx.arc(30, 13, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#52B2BF';
        ctx.beginPath(); ctx.arc(44, 13, 4, 0, Math.PI * 2); ctx.fill();

        // Sidebar
        ctx.fillStyle = '#0C1418';
        ctx.fillRect(0, 26, 86, h - 26);

        // Stylized glowing code lines
        const colors = ['#52B2BF', '#C8A25A', '#7E9185', '#D97736', '#9DD9E3', '#EFECE3'];
        let y = 46;
        for (let row = 0; row < 15; row++) {
            const indent = (row % 4) * 18;
            let x = 104 + indent;
            const segs = 2 + (row % 3);
            for (let s = 0; s < segs; s++) {
                const segW = 28 + ((row * 37 + s * 53) % 72);
                if (x + segW > w - 24) break;
                ctx.fillStyle = colors[(row + s) % colors.length];
                ctx.globalAlpha = 0.72;
                ctx.fillRect(x, y, segW, 5);
                x += segW + 10;
            }
            y += 16;
        }
        ctx.globalAlpha = 1;

        // Bottom agent status bar
        ctx.fillStyle = '#15252D';
        ctx.fillRect(0, h - 28, w, 28);
        ctx.fillStyle = '#52B2BF';
        ctx.font = '600 13px "IBM Plex Mono", monospace';
        ctx.fillText('AGENTS: 12 ACTIVE  //  DIFFS: 14  //  CTX 96%', 14, h - 10);

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    /**
     * Helper: rounded rectangle THREE.Shape centered at (0, 0).
     */
    function createRoundedRectShape(width, height, radius) {
        const shape = new THREE.Shape();
        const x = -width / 2;
        const y = -height / 2;
        const r = Math.min(radius, width / 2, height / 2);

        shape.moveTo(x + r, y);
        shape.lineTo(x + width - r, y);
        shape.quadraticCurveTo(x + width, y, x + width, y + r);
        shape.lineTo(x + width, y + height - r);
        shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
        shape.lineTo(x + r, y + height);
        shape.quadraticCurveTo(x, y + height, x, y + height - r);
        shape.lineTo(x, y + r);
        shape.quadraticCurveTo(x, y, x + r, y);
        return shape;
    }

    /**
     * Helper: hollow rounded-rectangle frame (outer rect with inner hole).
     */
    function createRoundedFrameShape(outerW, outerH, outerR, wallThickness) {
        const shape = createRoundedRectShape(outerW, outerH, outerR);
        const innerW = outerW - wallThickness * 2;
        const innerH = outerH - wallThickness * 2;
        const innerR = Math.max(0.04, outerR - wallThickness * 0.65);
        const hole = new THREE.Path();
        const x = -innerW / 2;
        const y = -innerH / 2;
        hole.moveTo(x + innerR, y);
        hole.lineTo(x + innerW - innerR, y);
        hole.quadraticCurveTo(x + innerW, y, x + innerW, y + innerR);
        hole.lineTo(x + innerW, y + innerH - innerR);
        hole.quadraticCurveTo(x + innerW, y + innerH, x + innerW - innerR, y + innerH);
        hole.lineTo(x + innerR, y + innerH);
        hole.quadraticCurveTo(x, y + innerH, x, y + innerH - innerR);
        hole.lineTo(x, y + innerR);
        hole.quadraticCurveTo(x, y, x + innerR, y);
        shape.holes.push(hole);
        return shape;
    }

    // ==================== UPGRADE #7: KINETIC AGENT NOISE FEED ====================

    function classifyNoiseLine(rawText) {
        const text = rawText.trim();
        const srcMatch = text.match(/^\[([^\]]+)\]\s*(.*)$/);
        const source = srcMatch ? srcMatch[1] : 'agent';
        const message = srcMatch ? srcMatch[2] : text;
        const lower = text.toLowerCase();

        if (lower.includes('prod') || lower.includes('latency') || lower.includes('spike')) {
            return { badge: 'PROD', cls: 'vault-badge-prod', source, message };
        }
        if (lower.includes('conflict') || lower.includes('merge')) {
            return { badge: 'CONFLICT', cls: 'vault-badge-conflict', source, message };
        }
        if (lower.includes('96%') || lower.includes('context') || lower.includes('ctx')) {
            return { badge: 'CTX 96%', cls: 'vault-badge-ctx', source, message };
        }
        if (lower.includes('diff') || lower.includes('refactor')) {
            return { badge: 'DIFF', cls: 'vault-badge-diff', source, message };
        }
        if (lower.includes('pr #') || lower.includes('review')) {
            return { badge: 'PR', cls: 'vault-badge-pr', source, message };
        }
        return { badge: 'SYNC', cls: 'vault-badge-sync', source, message };
    }

    function formatShortTime() {
        const d = new Date();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        const ss = String(d.getSeconds()).padStart(2, '0');
        return `${hh}:${mm}:${ss}`;
    }

    function initKineticNoiseFeed(panel) {
        const noiseFeed = document.getElementById('agent-noise-feed');
        const noiseLines = document.getElementById('agent-noise-lines');
        const quietBanner = document.getElementById('agent-quiet-banner');
        if (!noiseFeed || !noiseLines || !quietBanner) return { setLockedState: () => {} };

        // Wrap noiseFeed and quietBanner in a stable stage container to prevent layout jumps
        const stage = document.createElement('div');
        stage.className = 'vault-feed-stage';
        noiseFeed.parentNode.insertBefore(stage, noiseFeed);
        stage.appendChild(noiseFeed);
        stage.appendChild(quietBanner);

        // Inject live pulsing agent-count header into #agent-noise-feed
        const header = document.createElement('div');
        header.className = 'vault-terminal-header';
        header.innerHTML = `
            <div class="vault-term-left">
                <span class="vault-live-dot" aria-hidden="true"></span>
                <span class="vault-agent-count">12 AGENTS ACTIVE</span>
            </div>
            <div class="vault-term-right">
                <span class="vault-term-metric">64 SW/HR</span>
                <span class="vault-term-ctx">CTX 96%</span>
            </div>
        `;
        noiseFeed.insertBefore(header, noiseLines);

        const countEl = header.querySelector('.vault-agent-count');
        const ctxEl = header.querySelector('.vault-term-ctx');

        // Upgrade a raw noise line div into a kinetic badge-styled terminal row
        const upgradeLineNode = (node) => {
            if (!node || node.nodeType !== 1 || node.dataset.vaultUpgraded === '1') return;
            const raw = node.textContent || '';
            const { badge, cls, source, message } = classifyNoiseLine(raw);
            node.dataset.vaultUpgraded = '1';
            node.className = 'vault-log-entry';
            node.textContent = '';

            const timeSpan = document.createElement('span');
            timeSpan.className = 'vault-log-time';
            timeSpan.textContent = formatShortTime();

            const badgeSpan = document.createElement('span');
            badgeSpan.className = `vault-badge ${cls}`;
            badgeSpan.textContent = badge;

            const srcSpan = document.createElement('span');
            srcSpan.className = 'vault-log-src';
            srcSpan.textContent = `${source}:`;

            const msgSpan = document.createElement('span');
            msgSpan.className = 'vault-log-msg';
            msgSpan.textContent = message;

            node.appendChild(timeSpan);
            node.appendChild(badgeSpan);
            node.appendChild(srcSpan);
            node.appendChild(msgSpan);
        };

        // Upgrade existing initial lines
        Array.from(noiseLines.children).forEach(upgradeLineNode);

        // Observe new lines appended by index.html's interval
        const lineObserver = new MutationObserver((mutations) => {
            let added = false;
            mutations.forEach((m) => {
                m.addedNodes.forEach((n) => {
                    if (n.nodeType === 1 && n.dataset.vaultUpgraded !== '1') {
                        upgradeLineNode(n);
                        added = true;
                    }
                });
            });
            if (added && !window.RETREAT_STATE?.isBoxLocked) {
                // Subtle live jitter in header telemetry
                const activeCount = 11 + Math.floor(Math.random() * 4);
                const ctxPct = 93 + Math.floor(Math.random() * 6);
                if (countEl) countEl.textContent = `${activeCount} AGENTS ACTIVE`;
                if (ctxEl) ctxEl.textContent = `CTX ${ctxPct}%`;

                // Occasional subtle glitch micro-flicker
                if (Math.random() < 0.38) {
                    noiseFeed.classList.remove('vault-glitch-tick');
                    void noiseFeed.offsetWidth;
                    noiseFeed.classList.add('vault-glitch-tick');
                }
            }
        });
        lineObserver.observe(noiseLines, { childList: true });

        const setLockedState = (locked) => {
            noiseFeed.classList.toggle('vault-feed-collapsed', locked);
            quietBanner.classList.toggle('vault-quiet-visible', locked);
        };

        // Sync initial state
        setLockedState(Boolean(window.RETREAT_STATE?.isBoxLocked));

        return { setLockedState };
    }

    // ==================== UPGRADE #1: TRUE 3D METALLIC BRASS VAULT ====================

    function init3DBrassVault(panel) {
        const brassScene = panel.querySelector('.brass-scene');
        if (!brassScene || typeof THREE === 'undefined') return null;

        // Build 3D stage DOM
        const stage = document.createElement('div');
        stage.className = 'vault-3d-stage';
        stage.setAttribute('aria-label', 'קופסת הפליז בתלת-ממד');

        const glowAura = document.createElement('div');
        glowAura.className = 'vault-glow-aura';
        glowAura.setAttribute('aria-hidden', 'true');

        const shockwave = document.createElement('div');
        shockwave.className = 'vault-shockwave';
        shockwave.setAttribute('aria-hidden', 'true');

        const canvas = document.createElement('canvas');
        canvas.className = 'vault-3d-canvas';

        const metaBar = document.createElement('div');
        metaBar.className = 'vault-stage-meta';
        metaBar.innerHTML = `
            <span class="vault-stage-hint">PBR BRASS // HOVER TO ORBIT</span>
            <span class="vault-stage-status">
                <span class="vault-stage-status-dot"></span>
                <span class="vault-stage-status-text">VAULT OPEN</span>
            </span>
        `;

        stage.appendChild(glowAura);
        stage.appendChild(shockwave);
        stage.appendChild(canvas);
        stage.appendChild(metaBar);
        brassScene.appendChild(stage);

        const statusTextEl = metaBar.querySelector('.vault-stage-status-text');

        // Initialize Three.js WebGLRenderer with graceful fallback
        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance'
            });
        } catch (err) {
            stage.remove();
            return null;
        }

        // WebGL succeeded: hide flat CSS fallback box
        brassScene.classList.add('vault-webgl-active');

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.22;
        renderer.outputEncoding = THREE.sRGBEncoding;

        const scene = new THREE.Scene();
        const envMap = createStudioEnvMap(renderer);
        scene.environment = envMap;

        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
        camera.position.set(0.35, 3.15, 6.25);
        camera.lookAt(0, 0.08, 0);

        // Studio Lighting: Warm key + Brass rim + Carpathian sage fill + Hearth ember point
        const ambientLight = new THREE.AmbientLight(0x28241C, 0.7);
        scene.add(ambientLight);

        const keyLight = new THREE.DirectionalLight(0xFFF1D6, 2.15);
        keyLight.position.set(4.5, 6.8, 5.2);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xE8C478, 1.55);
        rimLight.position.set(-4.2, 4.6, -5.0);
        scene.add(rimLight);

        const sageFill = new THREE.DirectionalLight(0x7E9185, 0.55);
        sageFill.position.set(-5.0, 2.2, 3.5);
        scene.add(sageFill);

        const emberPoint = new THREE.PointLight(0xD97736, 1.05, 11);
        emberPoint.position.set(-2.4, -0.4, 3.2);
        scene.add(emberPoint);

        // Dynamic interior laptop glow light (dims as lid closes)
        const laptopGlowLight = new THREE.PointLight(0x52B2BF, 0.95, 4.2);
        laptopGlowLight.position.set(0, 0.45, 0.1);
        scene.add(laptopGlowLight);

        // Dynamic golden pulse light on lock snap
        const lockPulseLight = new THREE.PointLight(0xF5CE7E, 0.0, 9.0);
        lockPulseLight.position.set(0, 1.4, 2.4);
        scene.add(lockPulseLight);

        // Materials
        const { bumpMap: brassBump, roughnessMap: brassRough } = createBrushedBrassTextures();
        const velvetTex = createVelvetTexture();
        const lidEmblem = createLidEmblemTextures();
        const laptopScreenTex = createLaptopScreenTexture();

        const brushedBrassMat = new THREE.MeshStandardMaterial({
            color: 0xC8A25A,
            metalness: 0.88,
            roughness: 0.32,
            bumpMap: brassBump,
            bumpScale: 0.014,
            roughnessMap: brassRough,
            envMapIntensity: 1.35
        });

        const darkBrassMat = new THREE.MeshStandardMaterial({
            color: 0x8F6D32,
            metalness: 0.86,
            roughness: 0.4,
            bumpMap: brassBump,
            bumpScale: 0.012,
            envMapIntensity: 1.15
        });

        const polishedBrassMat = new THREE.MeshStandardMaterial({
            color: 0xE6C782,
            metalness: 0.94,
            roughness: 0.18,
            envMapIntensity: 1.65
        });

        const lidTopPlateMat = new THREE.MeshStandardMaterial({
            map: lidEmblem.map,
            bumpMap: lidEmblem.bumpMap,
            bumpScale: 0.022,
            metalness: 0.84,
            roughness: 0.3,
            envMapIntensity: 1.35
        });

        // Re-render engraved Hebrew emblem once Google Fonts (Frank Ruhl Libre) finishes loading
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                const refreshed = createLidEmblemTextures();
                const oldMap = lidTopPlateMat.map;
                const oldBump = lidTopPlateMat.bumpMap;
                lidTopPlateMat.map = refreshed.map;
                lidTopPlateMat.bumpMap = refreshed.bumpMap;
                lidTopPlateMat.needsUpdate = true;
                if (oldMap) oldMap.dispose();
                if (oldBump) oldBump.dispose();
            }).catch(() => {});
        }

        const velvetMat = new THREE.MeshStandardMaterial({
            color: 0x101613,
            map: velvetTex,
            metalness: 0.04,
            roughness: 0.95
        });

        const laptopBodyMat = new THREE.MeshStandardMaterial({
            color: 0x252B2E,
            metalness: 0.72,
            roughness: 0.34,
            envMapIntensity: 0.9
        });

        const laptopScreenMat = new THREE.MeshStandardMaterial({
            color: 0x10181D,
            map: laptopScreenTex,
            emissive: 0x6FD6E6,
            emissiveMap: laptopScreenTex,
            emissiveIntensity: 1.15,
            metalness: 0.15,
            roughness: 0.2
        });

        const statusGemMat = new THREE.MeshStandardMaterial({
            color: 0xD97736,
            emissive: 0xD97736,
            emissiveIntensity: 1.3,
            metalness: 0.2,
            roughness: 0.15
        });

        // ==================== BUILD VAULT HIERARCHY ====================
        const vaultRoot = new THREE.Group();
        vaultRoot.position.y = -0.18;
        scene.add(vaultRoot);

        const W = 3.25;
        const D = 2.18;
        const wallH = 0.68;
        const wallT = 0.22;
        const cornerR = 0.2;

        // 1. Thick Milled Brushed-Brass Vault Body (Hollow beveled walls + solid base plate)
        const basePlateShape = createRoundedRectShape(W, D, cornerR);
        const basePlateGeo = new THREE.ExtrudeGeometry(basePlateShape, {
            depth: 0.16,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.04,
            bevelSegments: 3
        });
        basePlateGeo.rotateX(Math.PI / 2);
        const basePlate = new THREE.Mesh(basePlateGeo, darkBrassMat);
        basePlate.position.y = -0.34;
        vaultRoot.add(basePlate);

        const wallFrameShape = createRoundedFrameShape(W, D, cornerR, wallT);
        const wallGeo = new THREE.ExtrudeGeometry(wallFrameShape, {
            depth: wallH,
            bevelEnabled: true,
            bevelThickness: 0.045,
            bevelSize: 0.045,
            bevelSegments: 4
        });
        wallGeo.rotateX(-Math.PI / 2);
        const vaultWalls = new THREE.Mesh(wallGeo, brushedBrassMat);
        vaultWalls.position.y = -0.34;
        vaultRoot.add(vaultWalls);

        // Polished brass inner rim lip around the cavity opening
        const lipShape = createRoundedFrameShape(W - 0.14, D - 0.14, cornerR - 0.04, 0.06);
        const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
            depth: 0.05,
            bevelEnabled: true,
            bevelThickness: 0.015,
            bevelSize: 0.015,
            bevelSegments: 2
        });
        lipGeo.rotateX(-Math.PI / 2);
        const innerLip = new THREE.Mesh(lipGeo, polishedBrassMat);
        innerLip.position.y = 0.34;
        vaultRoot.add(innerLip);

        // 4 Machined Corner Brass Feet
        const footGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.09, 20);
        const footCoords = [
            [-W / 2 + 0.34, -D / 2 + 0.3],
            [W / 2 - 0.34, -D / 2 + 0.3],
            [-W / 2 + 0.34, D / 2 - 0.3],
            [W / 2 - 0.34, D / 2 - 0.3]
        ];
        footCoords.forEach(([fx, fz]) => {
            const foot = new THREE.Mesh(footGeo, darkBrassMat);
            foot.position.set(fx, -0.56, fz);
            vaultRoot.add(foot);
        });

        // 2. Recessed Obsidian Velvet Interior Cavity
        const cavityW = W - wallT * 2 + 0.02;
        const cavityD = D - wallT * 2 + 0.02;
        const velvetFloor = new THREE.Mesh(
            new THREE.BoxGeometry(cavityW, 0.08, cavityD),
            velvetMat
        );
        velvetFloor.position.y = -0.26;
        vaultRoot.add(velvetFloor);

        // Subtle velvet inner side liners
        const linerMat = velvetMat;
        const linerBack = new THREE.Mesh(new THREE.BoxGeometry(cavityW, wallH - 0.12, 0.04), linerMat);
        linerBack.position.set(0, 0.04, -cavityD / 2 + 0.02);
        vaultRoot.add(linerBack);

        const linerFront = new THREE.Mesh(new THREE.BoxGeometry(cavityW, wallH - 0.12, 0.04), linerMat);
        linerFront.position.set(0, 0.04, cavityD / 2 - 0.02);
        vaultRoot.add(linerFront);

        // 3. Sleek Minimalist Laptop Silhouette resting inside the cavity
        const laptopGroup = new THREE.Group();
        laptopGroup.position.set(0, -0.17, 0.02);
        vaultRoot.add(laptopGroup);

        const lapW = 2.28;
        const lapD = 1.46;
        const lapBase = new THREE.Mesh(
            new THREE.BoxGeometry(lapW, 0.065, lapD),
            laptopBodyMat
        );
        laptopGroup.add(lapBase);

        // Subtle recessed keyboard well & trackpad
        const kbWell = new THREE.Mesh(
            new THREE.BoxGeometry(lapW * 0.84, 0.012, lapD * 0.44),
            new THREE.MeshStandardMaterial({ color: 0x111518, metalness: 0.25, roughness: 0.78 })
        );
        kbWell.position.set(0, 0.036, -0.14);
        laptopGroup.add(kbWell);

        const trackpad = new THREE.Mesh(
            new THREE.BoxGeometry(lapW * 0.28, 0.01, lapD * 0.22),
            new THREE.MeshStandardMaterial({ color: 0x1B2125, metalness: 0.55, roughness: 0.35 })
        );
        trackpad.position.set(0, 0.035, 0.36);
        laptopGroup.add(trackpad);

        // Laptop hinged display lid (gently folds down as vault lid closes)
        const laptopScreenPivot = new THREE.Group();
        laptopScreenPivot.position.set(0, 0.036, -lapD / 2 + 0.03);
        laptopGroup.add(laptopScreenPivot);

        const lapLidBack = new THREE.Mesh(
            new THREE.BoxGeometry(lapW, 0.038, lapD - 0.04),
            laptopBodyMat
        );
        lapLidBack.position.set(0, 0.019, (lapD - 0.04) / 2);
        laptopScreenPivot.add(lapLidBack);

        const lapScreenPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(lapW - 0.14, lapD - 0.18),
            laptopScreenMat
        );
        lapScreenPanel.rotation.x = Math.PI / 2; // faces downward onto keyboard when closed (0), faces viewer when opened upward (-angle)
        lapScreenPanel.position.set(0, -0.002, (lapD - 0.04) / 2);
        laptopScreenPivot.add(lapScreenPanel);

        // 4. Rear Machined Brass Hinges
        const hingeCylGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.42, 18);
        hingeCylGeo.rotateZ(Math.PI / 2);
        [-1.02, 1.02].forEach((hx) => {
            const hinge = new THREE.Mesh(hingeCylGeo, polishedBrassMat);
            hinge.position.set(hx, 0.39, -D / 2 - 0.02);
            vaultRoot.add(hinge);
        });

        // 5. Front Catch Plate + Status Jewel on Vault Body
        const catchPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.64, 0.32, 0.08),
            polishedBrassMat
        );
        catchPlate.position.set(0, 0.08, D / 2 + 0.055);
        vaultRoot.add(catchPlate);

        const statusGem = new THREE.Mesh(
            new THREE.SphereGeometry(0.042, 16, 16),
            statusGemMat
        );
        statusGem.position.set(0, 0.08, D / 2 + 0.105);
        vaultRoot.add(statusGem);

        // 6. Heavy Hinged 3D Brass Lid (pivots cleanly at rear hinge axis)
        const lidPivot = new THREE.Group();
        lidPivot.position.set(0, 0.39, -D / 2);
        vaultRoot.add(lidPivot);

        const lidSlabShape = createRoundedRectShape(W + 0.04, D + 0.04, cornerR + 0.01);
        const lidSlabGeo = new THREE.ExtrudeGeometry(lidSlabShape, {
            depth: 0.13,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.04,
            bevelSegments: 4
        });
        lidSlabGeo.rotateX(-Math.PI / 2);
        const lidSlab = new THREE.Mesh(lidSlabGeo, brushedBrassMat);
        lidSlab.position.set(0, 0.02, D / 2);
        lidPivot.add(lidSlab);

        // Raised milled border around top of lid
        const lidRimShape = createRoundedFrameShape(W - 0.06, D - 0.06, cornerR - 0.02, 0.13);
        const lidRimGeo = new THREE.ExtrudeGeometry(lidRimShape, {
            depth: 0.06,
            bevelEnabled: true,
            bevelThickness: 0.018,
            bevelSize: 0.018,
            bevelSegments: 3
        });
        lidRimGeo.rotateX(-Math.PI / 2);
        const lidRim = new THREE.Mesh(lidRimGeo, polishedBrassMat);
        lidRim.position.set(0, 0.17, D / 2);
        lidPivot.add(lidRim);

        // Recessed top emblem plate with engraved "ח״י"
        const emblemPlate = new THREE.Mesh(
            new THREE.PlaneGeometry(W - 0.34, D - 0.34),
            lidTopPlateMat
        );
        emblemPlate.rotation.x = -Math.PI / 2;
        emblemPlate.position.set(0, 0.194, D / 2);
        lidPivot.add(emblemPlate);

        // Velvet underside liner on lid
        const lidVelvet = new THREE.Mesh(
            new THREE.PlaneGeometry(cavityW - 0.04, cavityD - 0.04),
            velvetMat
        );
        lidVelvet.rotation.x = Math.PI / 2;
        lidVelvet.position.set(0, -0.022, D / 2);
        lidPivot.add(lidVelvet);

        // 7. Mechanical Brass Clasp (hinged on front edge of lid, rotates/latches shut)
        const claspPivot = new THREE.Group();
        claspPivot.position.set(0, 0.08, D + 0.05);
        lidPivot.add(claspPivot);

        const claspTongue = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.34, 0.075),
            polishedBrassMat
        );
        claspTongue.position.set(0, -0.16, 0.04);
        claspPivot.add(claspTongue);

        const claspBar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.042, 0.48, 16),
            darkBrassMat
        );
        claspBar.rotation.z = Math.PI / 2;
        claspBar.position.set(0, 0, 0.03);
        claspPivot.add(claspBar);

        // ==================== INTERACTIVE PHYSICS & STATE SYNC ====================
        const OPEN_LID_ANGLE = -1.68; // Tilts lid backward/open ~96 deg
        const CLOSED_LID_ANGLE = 0.0;
        const OPEN_LAPTOP_ANGLE = -1.18; // Sleek open code screen clearly visible inside open vault
        const CLOSED_LAPTOP_ANGLE = 0.0;

        let currentLidAngle = OPEN_LID_ANGLE;
        let lidVelocity = 0;
        let currentClaspAngle = -0.55;
        let currentLaptopAngle = OPEN_LAPTOP_ANGLE;
        let recoilY = 0;
        let recoilVel = 0;
        let pulseEnergy = 0;

        let pointerHover = false;
        let hoverX = 0;
        let hoverY = 0;
        let targetRotY = -0.32;
        let targetRotX = 0.16;
        let currentRotY = -0.32;
        let currentRotX = 0.16;

        let isHolding = false;
        let holdProgress = 0;
        let wasLocked = Boolean(window.RETREAT_STATE?.isBoxLocked);

        const holdBtn = document.getElementById('brass-hold-trigger');
        const holdRing = document.getElementById('brass-ring-circle');

        const onHoldStart = () => {
            if (!window.RETREAT_STATE?.isBoxLocked) {
                isHolding = true;
                stage.classList.add('is-holding');
            }
        };
        const onHoldEnd = () => {
            isHolding = false;
            stage.classList.remove('is-holding');
        };

        if (holdBtn) {
            holdBtn.addEventListener('mousedown', onHoldStart);
            holdBtn.addEventListener('touchstart', onHoldStart, { passive: true });
            window.addEventListener('mouseup', onHoldEnd);
            holdBtn.addEventListener('mouseleave', onHoldEnd);
            holdBtn.addEventListener('touchend', onHoldEnd);
        }

        // Hover 3D orbit/tilt tracking
        stage.addEventListener('mousemove', (e) => {
            const rect = stage.getBoundingClientRect();
            hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
            pointerHover = true;
        });
        stage.addEventListener('mouseleave', () => {
            pointerHover = false;
        });

        // Clicking directly on the 3D vault toggles lock via the existing button handler
        stage.addEventListener('click', () => {
            holdBtn?.click();
        });

        // Responsive ResizeObserver
        const handleResize = () => {
            const w = stage.clientWidth || 320;
            const h = stage.clientHeight || 260;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
        };
        handleResize();
        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(handleResize).observe(stage);
        } else {
            window.addEventListener('resize', handleResize);
        }

        // Pause rendering when scrolled off-screen to preserve 60fps across the page
        let isVisible = true;
        if (typeof IntersectionObserver !== 'undefined') {
            const io = new IntersectionObserver((entries) => {
                isVisible = entries[0]?.isIntersecting ?? true;
            }, { threshold: 0.02 });
            io.observe(stage);
        }

        const triggerLockSnapFX = () => {
            // Heavy physical downward weight impulse + lid slam velocity + golden glow pulse
            recoilVel = -0.055;
            lidVelocity = 0.22;
            pulseEnergy = 1.0;

            shockwave.classList.remove('pulse');
            void shockwave.offsetWidth;
            shockwave.classList.add('pulse');
        };

        const cEmberGem = new THREE.Color(0xD97736);
        const cGoldGem = new THREE.Color(0xE8CA8C);

        let clockTime = 0;
        const animate = () => {
            requestAnimationFrame(animate);
            if (!isVisible) return;

            clockTime += 0.016;
            const locked = Boolean(window.RETREAT_STATE?.isBoxLocked);

            // Detect lock state transitions cleanly (works for both hold & click toggles)
            if (locked !== wasLocked) {
                wasLocked = locked;
                isHolding = false;
                stage.classList.remove('is-holding');
                stage.classList.toggle('is-locked', locked);
                panel.classList.toggle('is-vault-locked', locked);
                if (statusTextEl) statusTextEl.textContent = locked ? 'VAULT SEALED' : 'VAULT OPEN';
                if (locked) {
                    triggerLockSnapFX();
                } else {
                    // Gentle unlatch pop
                    recoilVel = 0.02;
                }
                if (typeof onLockChangeCallback === 'function') {
                    onLockChangeCallback(locked);
                }
            }

            // Read live 0..1 hold progress from the existing SVG hold ring
            if (isHolding && !locked && holdRing) {
                const offset = parseFloat(holdRing.style.strokeDashoffset);
                if (!Number.isNaN(offset)) {
                    holdProgress = Math.min(1, Math.max(0, 1 - offset / 94.25));
                }
            } else if (!locked) {
                holdProgress += (0 - holdProgress) * 0.14;
            } else {
                holdProgress = 1;
            }

            // Compute target lid angle
            let targetLidAngle;
            if (locked) {
                targetLidAngle = CLOSED_LID_ANGLE;
            } else {
                // Smoothly lower lid up to 84% closed during 1.5s hold
                targetLidAngle = OPEN_LID_ANGLE * (1 - holdProgress * 0.84);
            }

            // Spring-damped lid physics with heavy metallic snap feel
            const stiffness = locked ? 0.18 : (isHolding ? 0.16 : 0.1);
            const damping = locked ? 0.68 : 0.78;
            lidVelocity += (targetLidAngle - currentLidAngle) * stiffness;
            lidVelocity *= damping;
            currentLidAngle += lidVelocity;

            // Prevent lid from clipping through the vault body
            if (currentLidAngle > 0.015) {
                currentLidAngle = 0.015;
                lidVelocity *= -0.18; // subtle mechanical bounce on contact
            }
            lidPivot.rotation.x = currentLidAngle;

            // Mechanical brass clasp latches shut once lid is nearly closed
            const lidClosedRatio = Math.min(1, Math.max(0, 1 - Math.abs(currentLidAngle / OPEN_LID_ANGLE)));
            const targetClaspAngle = (locked && lidClosedRatio > 0.88) ? 0.02 : -0.58;
            currentClaspAngle += (targetClaspAngle - currentClaspAngle) * 0.2;
            claspPivot.rotation.x = currentClaspAngle;

            // Laptop screen smoothly folds down & dims as lid closes
            const targetLaptopAngle = locked
                ? CLOSED_LAPTOP_ANGLE
                : OPEN_LAPTOP_ANGLE * Math.max(0, 1 - holdProgress * 1.15);
            currentLaptopAngle += (targetLaptopAngle - currentLaptopAngle) * 0.14;
            laptopScreenPivot.rotation.x = currentLaptopAngle;

            const screenBrightness = locked
                ? 0.02
                : Math.max(0.06, (1 - holdProgress * 0.92) * (0.95 + Math.sin(clockTime * 3.8) * 0.08));
            laptopScreenMat.emissiveIntensity += (screenBrightness * 1.15 - laptopScreenMat.emissiveIntensity) * 0.12;
            laptopGlowLight.intensity += (screenBrightness * 0.95 - laptopGlowLight.intensity) * 0.12;

            // Laptop settles slightly deeper into velvet when locked
            const targetLapY = locked ? -0.2 : -0.165;
            laptopGroup.position.y += (targetLapY - laptopGroup.position.y) * 0.1;

            // Status gem color transition (ember -> calm gold)
            const targetGemColor = locked ? cGoldGem : cEmberGem;
            statusGemMat.color.lerp(targetGemColor, 0.1);
            statusGemMat.emissive.lerp(targetGemColor, 0.1);
            statusGemMat.emissiveIntensity = locked
                ? 1.1 + Math.sin(clockTime * 1.8) * 0.2
                : 1.0 + Math.sin(clockTime * 6.5) * 0.45;

            // Golden glow pulse decay on lock snap
            if (pulseEnergy > 0.002) {
                pulseEnergy *= 0.92;
                lockPulseLight.intensity = pulseEnergy * 3.8;
            } else {
                lockPulseLight.intensity = locked ? 0.45 + Math.sin(clockTime * 1.6) * 0.12 : 0;
            }

            // Recoil vertical spring (weight impact when lid slams shut)
            recoilVel += (0 - recoilY) * 0.22;
            recoilVel *= 0.72;
            recoilY += recoilVel;

            // Interactive mouse-hover 3D orbit/tilt + subtle idle breathing
            const globalMx = window.RETREAT_STATE?.mouseX || 0;
            const globalMy = window.RETREAT_STATE?.mouseY || 0;
            const baseRotY = locked ? -0.18 : -0.34;
            const baseRotX = locked ? 0.22 : 0.14;

            if (pointerHover) {
                targetRotY = baseRotY + hoverX * 0.42;
                targetRotX = baseRotX + hoverY * 0.22;
            } else {
                targetRotY = baseRotY + globalMx * 0.12 + Math.sin(clockTime * 0.55) * 0.04;
                targetRotX = baseRotX - globalMy * 0.06;
            }

            currentRotY += (targetRotY - currentRotY) * 0.075;
            currentRotX += (targetRotX - currentRotX) * 0.075;

            // Subtle tension vibration near end of hold
            const holdJitter = (isHolding && holdProgress > 0.35 && !locked)
                ? (Math.random() - 0.5) * 0.012 * holdProgress
                : 0;

            vaultRoot.rotation.y = currentRotY;
            vaultRoot.rotation.x = currentRotX;
            vaultRoot.position.y = -0.18 + Math.sin(clockTime * 1.15) * 0.035 + recoilY + holdJitter;
            vaultRoot.position.x = holdJitter;

            renderer.render(scene, camera);
        };

        let onLockChangeCallback = null;
        animate();

        return {
            onLockChange(cb) {
                onLockChangeCallback = cb;
            }
        };
    }

    // ==================== BOOTSTRAP ON DOMCONTENTLOADED ====================
    document.addEventListener('DOMContentLoaded', () => {
        const panel = document.getElementById('brass-ritual-panel');
        if (!panel) return;

        panel.classList.add('vault-enhanced');

        const feedController = initKineticNoiseFeed(panel);
        const vault3D = init3DBrassVault(panel);

        if (vault3D) {
            vault3D.onLockChange((locked) => {
                feedController.setLockedState(locked);
            });
        } else {
            // Fallback observer if WebGL failed: still sync Upgrade #7 collapse transition
            const brassBox = document.getElementById('brass-box-3d');
            if (brassBox) {
                const mo = new MutationObserver(() => {
                    const locked = brassBox.classList.contains('is-locked');
                    panel.classList.toggle('is-vault-locked', locked);
                    feedController.setLockedState(locked);
                });
                mo.observe(brassBox, { attributes: true, attributeFilter: ['class'] });
            }
        }
    });
})();
