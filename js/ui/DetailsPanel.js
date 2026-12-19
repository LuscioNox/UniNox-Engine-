// ============================================================
// UniNox DetailsPanel
// Tabbed premium inspector: Common + Extra options per type
// ============================================================

// SVG Icons (premium stroke)
const ICONS = {
    transform: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="5 9 2 12 5 15"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/></svg>`,
    material: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20"/></svg>`,
    animation: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
    script: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
    physics: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15 15 0 0 1 0 20"/></svg>`,
    sound: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    extra: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`,
    duplicate: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    del: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`,
    reset: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`
};

let detailsBody = null;
let activeTab = 'transform';
let currentObj = null;
let currentId = null;
let callbacks = {};

// ============================================================
// HELPERS
// ============================================================
function field(label, inputHtml) {
    return `<div class="field"><label>${label}</label>${inputHtml}</div>`;
}

function numInput(id, val, step = 0.1) {
    return `<input id="${id}" type="number" step="${step}" value="${val}"/>`;
}

function checkbox(id, checked, labelText) {
    return `<label class="check-row"><input id="${id}" type="checkbox" ${checked ? 'checked' : ''}/> ${labelText}</label>`;
}

// ============================================================
// PUBLIC API
// ============================================================
export const DetailsPanel = {

    init(cbs = {}) {
        detailsBody = document.getElementById('detailsBody');
        callbacks = cbs;
        this._buildShell();
        return this;
    },

    /**
     * Object select hone par panel kholo
     */
    show(obj) {
        if (!obj || !detailsBody) return;
        currentObj = obj;
        currentId = obj.id;
        this._render();
    },

    hide() {
        currentObj = null;
        currentId = null;
        if (detailsBody) {
            detailsBody.innerHTML = `<div class="dp-empty">Select an object</div>`;
        }
    },

    /**
     * Refresh panel (jab duplicate/delete ke baad)
     */
    refresh() {
        if (currentObj) this._render();
    },

    // ============================================================
    // SHELL + TABS
    // ============================================================
    _buildShell() {
        if (!detailsBody) return;
        detailsBody.innerHTML = `
            <div class="dp-tabs">
                <button class="dp-tab active" data-tab="transform">${ICONS.transform}<span>Transform</span></button>
                <button class="dp-tab" data-tab="material">${ICONS.material}<span>Material</span></button>
                <button class="dp-tab" data-tab="animation">${ICONS.animation}<span>Anim</span></button>
                <button class="dp-tab" data-tab="script">${ICONS.script}<span>Script</span></button>
                <button class="dp-tab" data-tab="physics">${ICONS.physics}<span>Physics</span></button>
                <button class="dp-tab" data-tab="sound">${ICONS.sound}<span>Sound</span></button>
                <button class="dp-tab" data-tab="extra">${ICONS.extra}<span>Extra</span></button>
            </div>
            <div id="dp-content" class="dp-content"><div class="dp-empty">Select an object</div></div>
        `;

        detailsBody.querySelectorAll('.dp-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                detailsBody.querySelectorAll('.dp-tab').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                activeTab = btn.dataset.tab;
                this._render();
            });
        });
    },

    // ============================================================
    // RENDER ACTIVE TAB
    // ============================================================
    _render() {
        const content = document.getElementById('dp-content');
        if (!content) return;
        if (!currentObj) {
            content.innerHTML = `<div class="dp-empty">Select an object</div>`;
            return;
        }

        const t = currentObj.three;
        let html = '';

        // Name header (always visible)
        html += `
            <div class="dp-header">
                <input id="dName" type="text" value="${currentObj.name || ''}" placeholder="Object name"/>
                <span class="dp-id">#${currentObj.id}</span>
            </div>
        `;

        // Tab content
        if (activeTab === 'transform') html += this._renderTransform(t, currentObj);
        else if (activeTab === 'material') html += this._renderMaterial(t, currentObj);
        else if (activeTab === 'animation') html += this._renderAnimation(currentObj);
        else if (activeTab === 'script') html += this._renderScript(currentObj);
        else if (activeTab === 'physics') html += this._renderPhysics(currentObj);
        else if (activeTab === 'sound') html += this._renderSound(currentObj);
        else if (activeTab === 'extra') html += this._renderExtra(t, currentObj);

        // Action footer
        html += `
            <div class="dp-actions">
                <button id="dpDuplicate" class="dp-btn">${ICONS.duplicate}<span>Duplicate</span></button>
                <button id="dpDelete" class="dp-btn danger">${ICONS.del}<span>Delete</span></button>
            </div>
        `;

        content.innerHTML = html;
        this._bindCommon();
    },

    // ============================================================
    // TAB: TRANSFORM
    // ============================================================
    _renderTransform(t, o) {
        return `
            <div class="dp-section">
                ${field('Position (X / Y / Z)', `
                    <div class="row">
                        ${numInput('dPx', t.position.x.toFixed(2))}
                        ${numInput('dPy', t.position.y.toFixed(2))}
                        ${numInput('dPz', t.position.z.toFixed(2))}
                    </div>`)}
                ${field('Rotation (X / Y / Z)', `
                    <div class="row">
                        ${numInput('dRx', t.rotation.x.toFixed(2))}
                        ${numInput('dRy', t.rotation.y.toFixed(2))}
                        ${numInput('dRz', t.rotation.z.toFixed(2))}
                    </div>`)}
                ${field('Scale (X / Y / Z)', `
                    <div class="row">
                        ${numInput('dSx', t.scale.x.toFixed(2))}
                        ${numInput('dSy', t.scale.y.toFixed(2))}
                        ${numInput('dSz', t.scale.z.toFixed(2))}
                    </div>`)}
                <button id="dpResetTransform" class="dp-btn small">${ICONS.reset}<span>Reset Transform</span></button>
            </div>
            <div class="dp-section">
                ${checkbox('dViz', t.visible, 'Visible')}
                ${checkbox('dCastShadow', t.castShadow !== false, 'Cast Shadow')}
                ${checkbox('dRecvShadow', t.receiveShadow !== false, 'Receive Shadow')}
            </div>
        `;
    },

    // ============================================================
    // TAB: MATERIAL
    // ============================================================
    _renderMaterial(t, o) {
        let colorHex = '#ffffff';
        let rough = 0.6, metal = 0.0, opacity = 1.0;
        if (t.material && t.material.color) {
            colorHex = '#' + t.material.color.getHexString();
            rough = t.material.roughness ?? 0.6;
            metal = t.material.metalness ?? 0.0;
            opacity = t.material.opacity ?? 1.0;
        }
        return `
            <div class="dp-section">
                ${field('Color', `<input id="dColor" type="color" value="${colorHex}"/>`)}
                ${field(`Roughness (${rough.toFixed(2)})`, `<input id="dRough" type="range" min="0" max="1" step="0.05" value="${rough}"/>`)}
                ${field(`Metalness (${metal.toFixed(2)})`, `<input id="dMetal" type="range" min="0" max="1" step="0.05" value="${metal}"/>`)}
                ${field(`Opacity (${opacity.toFixed(2)})`, `<input id="dOpacity" type="range" min="0" max="1" step="0.05" value="${opacity}"/>`)}
                <button id="dTexBtn" class="dp-btn small">Upload Texture</button>
                <input id="dTexFile" type="file" accept="image/*" style="display:none"/>
            </div>
        `;
    },

    // ============================================================
    // TAB: ANIMATION
    // ============================================================
    _renderAnimation(o) {
        if (!o.mixer || !o.actions || o.actions.length === 0) {
            return `<div class="dp-section">
                <button id="dGlbBtn" class="dp-btn small">Upload GLB Model</button>
                <input id="dGlbFile" type="file" accept=".glb,.gltf" style="display:none"/>
                <div class="dp-empty">No animations loaded</div>
            </div>`;
        }
        let opts = '';
        o.actions.forEach((_, i) => {
            opts += `<option value="${i}" ${o.currentAction === o.actions[i] ? 'selected' : ''}>Clip ${i + 1}</option>`;
        });
        return `
            <div class="dp-section">
                ${field('Animation Clip', `<select id="dAnimClip">${opts}</select>`)}
                ${checkbox('dAnimLoop', o.animLoop !== false, 'Loop')}
                ${field(`Speed (${(o.animSpeed || 1).toFixed(1)}x)`, `<input id="dAnimSpeed" type="range" min="0.1" max="3" step="0.1" value="${o.animSpeed || 1}"/>`)}
                <button id="dAnimPlay" class="dp-btn small">Play</button>
                <button id="dAnimStop" class="dp-btn small">Stop</button>
            </div>
        `;
    },

    // ============================================================
    // TAB: SCRIPT
    // ============================================================
    _renderScript(o) {
        return `
            <div class="dp-section">
                ${field('JavaScript Code (runs per frame)', `<textarea id="dScript" rows="6" placeholder="// object.rotation.y += dt;">${o.script || ''}</textarea>`)}
                <button id="dAddCode" class="dp-btn small">+ Add Code</button>
            </div>
        `;
    },

    // ============================================================
    // TAB: PHYSICS
    // ============================================================
    _renderPhysics(o) {
        const p = o.physics || { collision: true, mass: 1, gravity: true, type: 'dynamic' };
        return `
            <div class="dp-section">
                ${checkbox('dCollision', p.collision, 'Collision')}
                ${field('Mass (weight)', `<input id="dMass" type="number" step="0.1" min="0.1" value="${p.mass}"/>`)}
                ${checkbox('dGravity', p.gravity, 'Gravity')}
                ${field('Body Type', `<select id="dBodyType">
                    <option value="dynamic" ${p.type === 'dynamic' ? 'selected' : ''}>Dynamic (Movable)</option>
                    <option value="fixed" ${p.type === 'fixed' ? 'selected' : ''}>Fixed (Static)</option>
                </select>`)}
            </div>
        `;
    },

    // ============================================================
    // TAB: SOUND
    // ============================================================
    _renderSound(o) {
        const s = o.soundSettings || { volume: 1, maxDistance: 20 };
        return `
            <div class="dp-section">
                <button id="dSoundBtn" class="dp-btn small">Upload Sound</button>
                <input id="dSoundFile" type="file" accept="audio/*" style="display:none"/>
                <button id="dSoundPlay" class="dp-btn small">Play Sound</button>
                ${field(`Volume (${s.volume.toFixed(2)})`, `<input id="dVolume" type="range" min="0" max="1" step="0.05" value="${s.volume}"/>`)}
                ${field('Max Distance (m)', `<input id="dMaxDist" type="number" step="1" min="1" value="${s.maxDistance}"/>`)}
            </div>
        `;
    },

    // ============================================================
    // TAB: EXTRA (Type-specific)
    // ============================================================
    _renderExtra(t, o) {
        const type = o.type || 'box';
        let html = '';

        if (type === 'light') {
            const l = t.isLight ? t : null;
            const ltype = l && l.isPointLight ? 'point' : (l && l.isSpotLight ? 'spot' : 'sun');
            const col = l && l.color ? '#' + l.color.getHexString() : '#ffffff';
            const inten = l && l.intensity !== undefined ? l.intensity : 2;
            html += `
                <div class="dp-section">
                    ${field('Light Type', `<select id="dLightType">
                        <option value="point" ${ltype === 'point' ? 'selected' : ''}>Point</option>
                        <option value="spot" ${ltype === 'spot' ? 'selected' : ''}>Spot</option>
                        <option value="sun" ${ltype === 'sun' ? 'selected' : ''}>Sun</option>
                    </select>`)}
                    ${field('Color', `<input id="dLightColor" type="color" value="${col}"/>`)}
                    ${field('Intensity', `<input id="dLightIntensity" type="number" step="0.1" value="${inten}"/>`)}
                    ${checkbox('dLightShadow', l && l.castShadow, 'Shadow')}
                </div>`;
        } else if (type === 'camera') {
            html += `
                <div class="dp-section">
                    ${field('FOV', `<input id="dFov" type="number" step="1" value="${t.fov || 60}"/>`)}
                    ${field('Near', `<input id="dNear" type="number" step="0.1" value="${t.near || 0.1}"/>`)}
                    ${field('Far', `<input id="dFar" type="number" step="1" value="${t.far || 2000}"/>`)}
                </div>`;
        } else if (type === 'car') {
            html += `
                <div class="dp-section">
                    ${field('Engine Speed', `<input id="dCarSpeed" type="number" step="0.1" value="${o.carSpeed || 10}"/>`)}
                    ${field('Steering Angle', `<input id="dCarSteer" type="number" step="1" value="${o.carSteer || 30}"/>`)}
                    ${field('Brake Power', `<input id="dCarBrake" type="number" step="0.1" value="${o.carBrake || 5}"/>`)}
                </div>`;
        } else if (type === 'block') {
            html += `
                <div class="dp-section">
                    ${field('Block Type', `<input id="dBlockType" type="text" value="${o.blockType || 'stone'}"/>`)}
                    ${checkbox('dBreakable', o.breakable !== false, 'Breakable')}
                </div>`;
        } else if (type === 'line') {
            html += `
                <div class="dp-section">
                    ${field('Color', `<input id="dLineColor" type="color" value="#3366ff"/>`)}
                    ${field('Thickness', `<input id="dLineThick" type="number" step="0.1" value="${o.lineThickness || 1}"/>`)}
                    ${field('Length', `<input id="dLineLen" type="number" step="0.1" value="${o.lineLength || 4}"/>`)}
                </div>`;
        } else {
            html += `<div class="dp-empty">No extra options for this type</div>`;
        }
        return html;
    },

    // ============================================================
    // BIND COMMON EVENTS
    // ============================================================
    _bindCommon() {
        const o = currentObj;
        if (!o) return;
        const t = o.three;

        // Name
        const nameEl = document.getElementById('dName');
        if (nameEl) nameEl.oninput = (e) => {
            o.name = e.target.value;
            if (callbacks.onRename) callbacks.onRename(o.id, o.name);
        };

        // Transform
        ['P', 'R', 'S'].forEach(prefix => {
            ['x', 'y', 'z'].forEach(ax => {
                const el = document.getElementById('d' + prefix + ax);
                if (!el) return;
                el.oninput = (e) => {
                    const v = parseFloat(e.target.value) || 0;
                    if (prefix === 'P') t.position[ax] = v;
                    if (prefix === 'R') t.rotation[ax] = v;
                    if (prefix === 'S') t.scale[ax] = v;
                    if (callbacks.onChange) callbacks.onChange(o);
                };
            });
        });

        // Reset transform
        const resetBtn = document.getElementById('dpResetTransform');
        if (resetBtn) resetBtn.onclick = () => {
            t.position.set(0, 0, 0);
            t.rotation.set(0, 0, 0);
            t.scale.set(1, 1, 1);
            this._render();
            if (callbacks.onChange) callbacks.onChange(o);
        };

        // Visibility / shadows
        const viz = document.getElementById('dViz');
        if (viz) viz.onchange = (e) => { t.visible = e.target.checked; };
        const cs = document.getElementById('dCastShadow');
        if (cs) cs.onchange = (e) => { t.castShadow = e.target.checked; };
        const rs = document.getElementById('dRecvShadow');
        if (rs) rs.onchange = (e) => { t.receiveShadow = e.target.checked; };

        // Material
        const col = document.getElementById('dColor');
        if (col) col.oninput = (e) => {
            if (t.material && t.material.color) t.material.color.set(e.target.value);
        };
        const rough = document.getElementById('dRough');
        if (rough) rough.oninput = (e) => {
            const v = parseFloat(e.target.value) || 0;
            if (t.material) t.material.roughness = v;
            rough.previousElementSibling && (rough.previousElementSibling.textContent = `Roughness (${v.toFixed(2)})`);
        };
        const metal = document.getElementById('dMetal');
        if (metal) metal.oninput = (e) => {
            const v = parseFloat(e.target.value) || 0;
            if (t.material) t.material.metalness = v;
        };
        const opac = document.getElementById('dOpacity');
        if (opac) opac.oninput = (e) => {
            const v = parseFloat(e.target.value) || 1;
            if (t.material) { t.material.opacity = v; t.material.transparent = v < 1; }
        };

        // Texture upload
        const texBtn = document.getElementById('dTexBtn');
        const texFile = document.getElementById('dTexFile');
        if (texBtn && texFile) {
            texBtn.onclick = () => texFile.click();
            texFile.onchange = async (e) => {
                const f = e.target.files[0]; if (!f) return;
                if (callbacks.onUploadTexture) callbacks.onUploadTexture(o, f);
            };
        }

        // GLB upload
        const glbBtn = document.getElementById('dGlbBtn');
        const glbFile = document.getElementById('dGlbFile');
        if (glbBtn && glbFile) {
            glbBtn.onclick = () => glbFile.click();
            glbFile.onchange = async (e) => {
                const f = e.target.files[0]; if (!f) return;
                if (callbacks.onUploadGLB) callbacks.onUploadGLB(o, f);
            };
        }

        // Animation controls
        const animClip = document.getElementById('dAnimClip');
        if (animClip) animClip.onchange = (e) => {
            const idx = parseInt(e.target.value);
            if (o.actions && o.actions[idx]) {
                if (o.currentAction) o.currentAction.stop();
                o.currentAction = o.actions[idx];
                o.currentAction.play();
            }
        };
        const animLoop = document.getElementById('dAnimLoop');
        if (animLoop) animLoop.onchange = (e) => {
            o.animLoop = e.target.checked;
            if (o.currentAction) o.currentAction.loop = o.animLoop ? 2200 : 2201; // LoopRepeat / LoopOnce
        };
        const animSpeed = document.getElementById('dAnimSpeed');
        if (animSpeed) animSpeed.oninput = (e) => {
            o.animSpeed = parseFloat(e.target.value) || 1;
            if (o.currentAction) o.currentAction.timeScale = o.animSpeed;
        };
        const animPlay = document.getElementById('dAnimPlay');
        if (animPlay) animPlay.onclick = () => { if (o.currentAction) o.currentAction.play(); };
        const animStop = document.getElementById('dAnimStop');
        if (animStop) animStop.onclick = () => { if (o.currentAction) o.currentAction.stop(); };

        // Script
        const scriptEl = document.getElementById('dScript');
        if (scriptEl) scriptEl.oninput = (e) => { o.script = e.target.value; };
        const addCodeBtn = document.getElementById('dAddCode');
        if (addCodeBtn) addCodeBtn.onclick = () => {
            scriptEl && scriptEl.focus();
        };

        // Physics
        const phys = o.physics || (o.physics = { collision: true, mass: 1, gravity: true, type: 'dynamic' });
        const colChk = document.getElementById('dCollision');
        if (colChk) colChk.onchange = (e) => { phys.collision = e.target.checked; };
        const massEl = document.getElementById('dMass');
        if (massEl) massEl.oninput = (e) => { phys.mass = parseFloat(e.target.value) || 1; };
        const gravChk = document.getElementById('dGravity');
        if (gravChk) gravChk.onchange = (e) => { phys.gravity = e.target.checked; };
        const bodyType = document.getElementById('dBodyType');
        if (bodyType) bodyType.onchange = (e) => { phys.type = e.target.value; };

        // Sound
        const sndBtn = document.getElementById('dSoundBtn');
        const sndFile = document.getElementById('dSoundFile');
        if (sndBtn && sndFile) {
            sndBtn.onclick = () => sndFile.click();
            sndFile.onchange = async (e) => {
                const f = e.target.files[0]; if (!f) return;
                if (callbacks.onUploadSound) callbacks.onUploadSound(o, f);
            };
        }
        const sndPlay = document.getElementById('dSoundPlay');
        if (sndPlay) sndPlay.onclick = () => {
            if (o.sound) { o.sound.currentTime = 0; o.sound.play(); }
        };
        const volumeEl = document.getElementById('dVolume');
        if (volumeEl) volumeEl.oninput = (e) => {
            o.soundSettings = o.soundSettings || { volume: 1, maxDistance: 20 };
            o.soundSettings.volume = parseFloat(e.target.value) || 1;
            if (o.sound) o.sound.volume = o.soundSettings.volume;
        };
        const maxDistEl = document.getElementById('dMaxDist');
        if (maxDistEl) maxDistEl.oninput = (e) => {
            o.soundSettings = o.soundSettings || { volume: 1, maxDistance: 20 };
            o.soundSettings.maxDistance = parseFloat(e.target.value) || 20;
        };

        // Extra bindings
        const lightInt = document.getElementById('dLightIntensity');
        if (lightInt) lightInt.oninput = (e) => {
            if (t.isLight) t.intensity = parseFloat(e.target.value) || 1;
        };
        const lightCol = document.getElementById('dLightColor');
        if (lightCol) lightCol.oninput = (e) => {
            if (t.isLight && t.color) t.color.set(e.target.value);
        };
        const fovEl = document.getElementById('dFov');
        if (fovEl) fovEl.oninput = (e) => {
            if (t.isCamera) { t.fov = parseFloat(e.target.value) || 60; t.updateProjectionMatrix(); }
        };
        const carSpeed = document.getElementById('dCarSpeed');
        if (carSpeed) carSpeed.oninput = (e) => { o.carSpeed = parseFloat(e.target.value) || 10; };
        const carSteer = document.getElementById('dCarSteer');
        if (carSteer) carSteer.oninput = (e) => { o.carSteer = parseFloat(e.target.value) || 30; };
        const carBrake = document.getElementById('dCarBrake');
        if (carBrake) carBrake.oninput = (e) => { o.carBrake = parseFloat(e.target.value) || 5; };

        // Duplicate / Delete
        const dupBtn = document.getElementById('dpDuplicate');
        if (dupBtn) dupBtn.onclick = () => {
            if (callbacks.onDuplicate) callbacks.onDuplicate(o.id);
        };
        const delBtn = document.getElementById('dpDelete');
        if (delBtn) delBtn.onclick = () => {
            if (callbacks.onDelete) callbacks.onDelete(o.id);
        };
    }
};

export default DetailsPanel;
