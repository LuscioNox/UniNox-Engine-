// ============================================================
// UniNox MobileControls
// Minecraft-style D-Pad + Jump / Run / Use + Top Quick Buttons
// Touch + Mouse support · Premium SVG Icons · Compact
// ============================================================

const ICONS = {
    up: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
    down: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    left: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    right: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    jump: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/></svg>`,
    run: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    use: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    hotbar: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
    cam: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`
};

let rootEl = null;
let dpadEl = null;
let actionsEl = null;
let topBtnsEl = null;

let input = { x: 0, z: 0 };
let keys = { up: false, down: false, left: false, right: false };
let jumpPressed = false;
let runActive = false;

let callbacks = {};

function ensureRoot() {
    if (rootEl) return rootEl;
    rootEl = document.createElement('div');
    rootEl.id = 'mcRoot';
    rootEl.className = 'mc-root';
    const vp = document.getElementById('viewport');
    (vp || document.body).appendChild(rootEl);
    return rootEl;
}

// ============================================================
// UPDATE INPUT VECTOR
// ============================================================
function updateInput() {
    let x = 0, z = 0;
    if (keys.up) z -= 1;
    if (keys.down) z += 1;
    if (keys.left) x -= 1;
    if (keys.right) x += 1;
    input.x = x;
    input.z = z;
    if (callbacks.onMove) callbacks.onMove(x, z);
}

function makeButton(icon, label, className, onDown, onUp) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mc-btn ${className || ''}`;
    btn.innerHTML = `${icon}${label ? `<span>${label}</span>` : ''}`;

    const start = (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('active');
        if (onDown) onDown();
    };
    const end = (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.remove('active');
        if (onUp) onUp();
    };

    btn.addEventListener('touchstart', start, { passive: false });
    btn.addEventListener('touchend', end, { passive: false });
    btn.addEventListener('touchcancel', end, { passive: false });
    btn.addEventListener('mousedown', start);
    btn.addEventListener('mouseup', end);
    btn.addEventListener('mouseleave', end);

    return btn;
}

// ============================================================
// PUBLIC API
// ============================================================
export const MobileControls = {

    init(cbs = {}) {
        callbacks = cbs;
        ensureRoot();
        this._buildDpad();
        this._buildActions();
        this._buildTopBar();
        return this;
    },

    getInput() { return input; },

    show() { if (rootEl) rootEl.style.display = 'block'; },
    hide() { if (rootEl) rootEl.style.display = 'none'; },

    reset() {
        keys = { up: false, down: false, left: false, right: false };
        jumpPressed = false;
        runActive = false;
        updateInput();
    },

    // ============================================================
    // D-PAD
    // ============================================================
    _buildDpad() {
        dpadEl = document.createElement('div');
        dpadEl.className = 'mc-dpad';

        const upBtn = makeButton(ICONS.up, '', 'mc-dpad-btn mc-dpad-up',
            () => { keys.up = true; updateInput(); },
            () => { keys.up = false; updateInput(); });

        const downBtn = makeButton(ICONS.down, '', 'mc-dpad-btn mc-dpad-down',
            () => { keys.down = true; updateInput(); },
            () => { keys.down = false; updateInput(); });

        const leftBtn = makeButton(ICONS.left, '', 'mc-dpad-btn mc-dpad-left',
            () => { keys.left = true; updateInput(); },
            () => { keys.left = false; updateInput(); });

        const rightBtn = makeButton(ICONS.right, '', 'mc-dpad-btn mc-dpad-right',
            () => { keys.right = true; updateInput(); },
            () => { keys.right = false; updateInput(); });

        const center = document.createElement('div');
        center.className = 'mc-dpad-center';

        dpadEl.appendChild(upBtn);
        dpadEl.appendChild(downBtn);
        dpadEl.appendChild(leftBtn);
        dpadEl.appendChild(rightBtn);
        dpadEl.appendChild(center);

        rootEl.appendChild(dpadEl);
    },

    // ============================================================
    // ACTION BUTTONS
    // ============================================================
    _buildActions() {
        actionsEl = document.createElement('div');
        actionsEl.className = 'mc-actions';

        const jumpBtn = makeButton(ICONS.jump, 'Jump', 'mc-action-btn mc-jump',
            () => {
                jumpPressed = true;
                if (callbacks.onJump) callbacks.onJump();
            },
            () => {
                jumpPressed = false;
            });

        const runBtn = makeButton(ICONS.run, 'Run', 'mc-action-btn mc-run',
            () => {
                runActive = !runActive;
                runBtn.classList.toggle('toggled', runActive);
                if (callbacks.onRun) callbacks.onRun(runActive);
            },
            () => {});

        const useBtn = makeButton(ICONS.use, 'Use', 'mc-action-btn mc-use',
            () => { if (callbacks.onUse) callbacks.onUse(); },
            () => {});

        actionsEl.appendChild(jumpBtn);
        actionsEl.appendChild(runBtn);
        actionsEl.appendChild(useBtn);

        rootEl.appendChild(actionsEl);
    },

    // ============================================================
    // TOP QUICK BUTTONS
    // ============================================================
    _buildTopBar() {
        topBtnsEl = document.createElement('div');
        topBtnsEl.className = 'mc-topbar';

        const mk = (icon, label, cb) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'mc-top-btn';
            b.title = label;
            b.innerHTML = icon;
            b.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (cb) cb();
            });
            return b;
        };

        topBtnsEl.appendChild(mk(ICONS.menu, 'Menu', () => callbacks.onMenu && callbacks.onMenu()));
        topBtnsEl.appendChild(mk(ICONS.chat, 'Console', () => callbacks.onConsole && callbacks.onConsole()));
        topBtnsEl.appendChild(mk(ICONS.hotbar, 'Hotbar', () => callbacks.onHotbar && callbacks.onHotbar()));
        topBtnsEl.appendChild(mk(ICONS.cam, 'Camera', () => callbacks.onCamera && callbacks.onCamera()));
        topBtnsEl.appendChild(mk(ICONS.settings, 'Settings', () => callbacks.onSettings && callbacks.onSettings()));

        rootEl.appendChild(topBtnsEl);
    }
};

export default MobileControls;
