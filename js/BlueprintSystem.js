// ============================================================
// UniNox BlueprintSystem
// Handles: Spawn Preview + 4 Floating Buttons (Set / Move / Details / Delete)
// Premium UI · SVG Icons · Grid Snap · Camera-Front Spawn
// ============================================================

import * as THREE from 'three';

// ---------- CONFIG ----------
const CFG = {
    spawnDistance: 5,        // camera ke saamne kitne meter door spawn hoga
    gridSize: 1,             // snap-to-grid size (1 meter)
    blueprintOpacity: 0.55,
    blueprintColor: 0x33d6ff,
    pulseSpeed: 2.2
};

// ---------- INTERNAL STATE ----------
const blueprints = new Map(); // objId -> { id, three, buttonsEl, originalColor, originalOpacity, outlined, setCb, moveCb, detailsCb, deleteCb, pulseT }
let overlayRoot = null;       // #bpOverlay container
let activeId = null;          // currently active blueprint object id
let callbacks = {
    onSet: null,
    onMove: null,
    onDetails: null,
    onDelete: null
};

// ---------- SVG ICONS (Premium Stroke Icons) ----------
const ICONS = {
    set: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    move: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
    details: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    del: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`
};

// ============================================================
// INIT OVERLAY ROOT
// ============================================================
function ensureOverlayRoot() {
    if (overlayRoot) return overlayRoot;
    overlayRoot = document.createElement('div');
    overlayRoot.id = 'bpOverlay';
    overlayRoot.className = 'bp-overlay';
    const vp = document.getElementById('viewport');
    (vp || document.body).appendChild(overlayRoot);
    return overlayRoot;
}

// ============================================================
// PUBLIC API
// ============================================================
export const BlueprintSystem = {

    /**
     * Configure global callbacks from main.js
     */
    init(cbs = {}) {
        callbacks = { ...callbacks, ...cbs };
        ensureOverlayRoot();

        // Keyboard shortcuts
        window.addEventListener('keydown', (e) => {
            if (!activeId) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                this.cancelActive();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                this.setActive();
            }
        });
        return this;
    },

    /**
     * Camera ke saamne object spawn position calculate karo
     */
    getSpawnPosition(camera) {
        if (!camera) return new THREE.Vector3(0, 0.5, -5);
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        dir.y = 0; // ground plane par hi rakho
        dir.normalize();
        const pos = camera.position.clone().addScaledVector(dir, CFG.spawnDistance);
        pos.y = 0.5;
        return pos;
    },

    /**
     * Grid par snap karo
     */
    snapToGrid(vec, size = CFG.gridSize) {
        return new THREE.Vector3(
            Math.round(vec.x / size) * size,
            0,
            Math.round(vec.z / size) * size
        );
    },

    /**
     * Naya object blueprint mode me daalo
     */
    enterBlueprintMode(objId, threeObject) {
        if (!objId || !threeObject) return;
        ensureOverlayRoot();

        // Agar pehle koi active hai, use cancel kar do
        if (activeId && activeId !== objId) {
            this.cancelActive();
        }

        // Original material save karo
        let originalColor = null;
        let originalOpacity = 1;

        if (threeObject.material && threeObject.material.color) {
            originalColor = threeObject.material.color.getHex();
            originalOpacity = threeObject.material.opacity;
            threeObject.material.transparent = true;
            threeObject.material.opacity = CFG.blueprintOpacity;
            threeObject.material.color.setHex(CFG.blueprintColor);
        } else if (threeObject.children) {
            threeObject.traverse((c) => {
                if (c.isMesh && c.material) {
                    c.material.transparent = true;
                    c.material.opacity = CFG.blueprintOpacity;
                    if (c.material.color) c.material.color.setHex(CFG.blueprintColor);
                }
            });
        }

        // Buttons banao
        const buttonsEl = this._createButtons(objId);

        blueprints.set(objId, {
            id: objId,
            three: threeObject,
            buttonsEl,
            originalColor,
            originalOpacity,
            pulseT: 0
        });

        activeId = objId;
        this._updateButtonPosition(objId);
        return objId;
    },

    /**
     * Blueprint se Set karo (lock + normal material)
     */
    exitBlueprintMode(objId, applySet = true) {
        const bp = blueprints.get(objId);
        if (!bp) return;

        if (applySet) {
            // Snap to grid
            const snapped = this.snapToGrid(bp.three.position);
            bp.three.position.x = snapped.x;
            bp.three.position.z = snapped.z;
        }

        // Material restore
        if (bp.three.material && bp.three.material.color) {
            if (bp.originalColor !== null) bp.three.material.color.setHex(bp.originalColor);
            bp.three.material.opacity = bp.originalOpacity;
            bp.three.material.transparent = bp.originalOpacity < 1;
        } else if (bp.three.children) {
            bp.three.traverse((c) => {
                if (c.isMesh && c.material) {
                    c.material.opacity = 1;
                    c.material.transparent = false;
                }
            });
        }

        // Buttons hatao
        if (bp.buttonsEl && bp.buttonsEl.parentNode) {
            bp.buttonsEl.parentNode.removeChild(bp.buttonsEl);
        }

        blueprints.delete(objId);
        if (activeId === objId) activeId = null;
    },

    /**
     * Active blueprint ko Set karo
     */
    setActive() {
        if (!activeId) return;
        const id = activeId;
        if (callbacks.onSet) callbacks.onSet(id);
        this.exitBlueprintMode(id, true);
    },

    /**
     * Active blueprint ko cancel karo (delete)
     */
    cancelActive() {
        if (!activeId) return;
        const id = activeId;
        if (callbacks.onDelete) callbacks.onDelete(id);
        this.exitBlueprintMode(id, false);
    },

    /**
     * Kisi bhi object ko delete karo (public)
     */
    deleteObject(objId) {
        if (!objId) return;
        // Agar blueprint me hai toh exit
        if (blueprints.has(objId)) {
            this.exitBlueprintMode(objId, false);
        }
        if (callbacks.onDelete) callbacks.onDelete(objId);
    },

    /**
     * Kisi bhi object ko move mode me daalo
     */
    requestMove(objId) {
        if (callbacks.onMove) callbacks.onMove(objId);
    },

    /**
     * Details open request
     */
    requestDetails(objId) {
        if (callbacks.onDetails) callbacks.onDetails(objId);
    },

    /**
     * Har frame call karo (pulse + button position update)
     */
    update(dt, camera, renderer) {
        if (blueprints.size === 0) return;

        blueprints.forEach((bp, id) => {
            // Pulse outline effect
            bp.pulseT += dt * CFG.pulseSpeed;
            const pulse = 0.4 + Math.sin(bp.pulseT) * 0.15;

            if (bp.three.material && bp.three.material.opacity !== undefined) {
                bp.three.material.opacity = pulse + 0.2;
            } else if (bp.three.children) {
                bp.three.traverse((c) => {
                    if (c.isMesh && c.material) {
                        c.material.opacity = pulse + 0.2;
                    }
                });
            }

            // Button position update
            this._updateButtonPosition(id, camera, renderer);
        });
    },

    /**
     * Current blueprint active id
     */
    getActiveId() {
        return activeId;
    },

    /**
     * Check agar object blueprint me hai
     */
    isBlueprint(objId) {
        return blueprints.has(objId);
    },

    // ============================================================
    // INTERNAL HELPERS
    // ============================================================
    _createButtons(objId) {
        const root = ensureOverlayRoot();
        const el = document.createElement('div');
        el.className = 'bp-buttons';
        el.dataset.objId = objId;

        const makeBtn = (cls, icon, label, handler) => {
            const btn = document.createElement('button');
            btn.className = `bp-btn ${cls}`;
            btn.type = 'button';
            btn.innerHTML = `${icon}<span>${label}</span>`;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                handler();
            });
            btn.addEventListener('touchstart', (e) => {
                e.stopPropagation();
            }, { passive: true });
            return btn;
        };

        const setBtn = makeBtn('set', ICONS.set, 'Set', () => {
            this.setActive();
        });
        const moveBtn = makeBtn('move', ICONS.move, 'Move', () => {
            this.requestMove(objId);
        });
        const detailsBtn = makeBtn('details', ICONS.details, 'Details', () => {
            this.requestDetails(objId);
        });
        const delBtn = makeBtn('delete', ICONS.del, 'Delete', () => {
            this.cancelActive();
        });

        el.appendChild(setBtn);
        el.appendChild(moveBtn);
        el.appendChild(detailsBtn);
        el.appendChild(delBtn);

        root.appendChild(el);
        return el;
    },

    _updateButtonPosition(objId, camera, renderer) {
        const bp = blueprints.get(objId);
        if (!bp || !bp.buttonsEl) return;

        if (!camera) {
            camera = window.__uninoxCamera;
            renderer = window.__uninoxRenderer;
        }
        if (!camera || !renderer) return;

        // Object position ko screen coordinates me project karo
        const pos = new THREE.Vector3();
        bp.three.getWorldPosition(pos);
        pos.y += 1.2; // object ke thoda upar

        const vp = document.getElementById('viewport');
        if (!vp) return;
        const width = vp.clientWidth;
        const height = vp.clientHeight;

        pos.project(camera);

        const x = (pos.x * 0.5 + 0.5) * width;
        const y = (-pos.y * 0.5 + 0.5) * height;

        // Off-screen check
        if (pos.z > 1 || x < -100 || x > width + 100 || y < -100 || y > height + 100) {
            bp.buttonsEl.style.display = 'none';
        } else {
            bp.buttonsEl.style.display = 'flex';
            bp.buttonsEl.style.left = x + 'px';
            bp.buttonsEl.style.top = y + 'px';
        }
    }
};

export default BlueprintSystem;
