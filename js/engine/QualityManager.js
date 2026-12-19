// ============================================================
// UniNox QualityManager
// Auto-detects device performance & sets Low / Medium / High / Ultra
// Target: 60 FPS mobile, 120 FPS high-refresh displays
// ============================================================

const PRESETS = {
    low: {
        name: 'Low',
        pixelRatio: 0.75,
        shadowMapSize: 512,
        shadows: false,
        antialias: false,
        fog: true,
        maxDrawDistance: 150,
        targetFPS: 60
    },
    medium: {
        name: 'Medium',
        pixelRatio: 1.0,
        shadowMapSize: 1024,
        shadows: true,
        antialias: false,
        fog: true,
        maxDrawDistance: 300,
        targetFPS: 60
    },
    high: {
        name: 'High',
        pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        shadowMapSize: 2048,
        shadows: true,
        antialias: true,
        fog: true,
        maxDrawDistance: 500,
        targetFPS: 120
    },
    ultra: {
        name: 'Ultra',
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        shadowMapSize: 4096,
        shadows: true,
        antialias: true,
        fog: true,
        maxDrawDistance: 1000,
        targetFPS: 120
    }
};

let renderer = null;
let currentQuality = 'medium';
let adaptiveEnabled = true;
let fpsHistory = [];
let lowFpsCounter = 0;
let lastCheck = performance.now();

// ============================================================
// DEVICE DETECTION
// ============================================================
function detectDeviceTier() {
    const ua = navigator.userAgent || '';
    const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const dpr = window.devicePixelRatio || 1;

    // High refresh rate support check
    const screenH = window.screen.height;
    const screenW = window.screen.width;
    const totalPixels = screenW * screenH * dpr * dpr;

    let score = 0;
    score += Math.min(cores, 8) * 10;       // CPU cores
    score += Math.min(mem, 8) * 10;         // RAM
    score += isMobile ? 0 : 20;             // Desktop bonus
    score += dpr >= 2 ? 15 : 5;             // Retina display

    if (score >= 110) return 'ultra';
    if (score >= 80) return 'high';
    if (score >= 50) return 'medium';
    return 'low';
}

// ============================================================
// PUBLIC API
// ============================================================
export const QualityManager = {

    /**
     * Initialize and apply auto-detected quality
     */
    init(threeRenderer) {
        renderer = threeRenderer;
        const detected = detectDeviceTier();
        this.applyPreset(detected);
        return detected;
    },

    /**
     * Apply specific quality preset
     */
    applyPreset(qualityName) {
        const preset = PRESETS[qualityName] || PRESETS.medium;
        currentQuality = qualityName;

        if (renderer) {
            // Pixel ratio
            renderer.setPixelRatio(
                Math.min(window.devicePixelRatio || 1, preset.pixelRatio)
            );

            // Shadows
            renderer.shadowMap.enabled = preset.shadows;
            renderer.shadowMap.type = 1; // PCFSoftShadowMap = 1

            // Tone mapping for premium look
            renderer.toneMapping = 4; // ACESFilmicToneMapping
            renderer.toneMappingExposure = 1.0;
        }

        // Notify rest of the engine via custom event
        window.dispatchEvent(new CustomEvent('uninox:quality', {
            detail: { quality: qualityName, preset }
        }));

        console.log(`[UniNox] Quality set to: ${preset.name}`);
        return preset;
    },

    getCurrentQuality() {
        return currentQuality;
    },

    getPreset(name) {
        return PRESETS[name || currentQuality] || PRESETS.medium;
    },

    getAllPresets() {
        return PRESETS;
    },

    /**
     * Enable/disable adaptive quality (FPS based)
     */
    setAdaptive(enabled) {
        adaptiveEnabled = !!enabled;
    },

    /**
     * Call every frame from main loop (lightweight)
     */
    update(dt) {
        if (!adaptiveEnabled) return;

        const fps = 1 / Math.max(dt, 0.0001);
        fpsHistory.push(fps);
        if (fpsHistory.length > 30) fpsHistory.shift();

        const now = performance.now();
        if (now - lastCheck < 2000) return; // check every 2s
        lastCheck = now;

        const avgFps = fpsHistory.reduce((a, b) => a + b, 0) / fpsHistory.length;
        const preset = PRESETS[currentQuality];

        if (avgFps < 30) {
            lowFpsCounter++;
            if (lowFpsCounter >= 2) {
                this._stepDownQuality();
                lowFpsCounter = 0;
            }
        } else {
            lowFpsCounter = 0;
        }
    },

    _stepDownQuality() {
        const order = ['ultra', 'high', 'medium', 'low'];
        const idx = order.indexOf(currentQuality);
        if (idx < order.length - 1) {
            this.applyPreset(order[idx + 1]);
        }
    },

    /**
     * Apply shadows setting (for objects)
     */
    shouldCastShadows() {
        return this.getPreset().shadows;
    },

    getShadowMapSize() {
        return this.getPreset().shadowMapSize;
    },

    getMaxDrawDistance() {
        return this.getPreset().maxDrawDistance;
    }
};

export default QualityManager;
