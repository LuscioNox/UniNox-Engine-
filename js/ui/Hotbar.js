// ============================================================
// UniNox Hotbar
// Minecraft-style 9-slot quick-spawn hotbar
// Keyboard 1-9 · Click/Tap spawn · Drag/Drop · LocalStorage
// ============================================================

const STORAGE_KEY = 'uninox_hotbar_v1';
const SLOT_COUNT = 9;

let rootEl = null;
let slots = new Array(SLOT_COUNT).fill(null); // { name, type, icon }
let activeSlot = 0;
let visible = true;
let callbacks = {};

// ============================================================
// PERSISTENCE
// ============================================================
function loadSlots() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (Array.isArray(data.slots)) {
            slots = data.slots.slice(0, SLOT_COUNT);
            while (slots.length < SLOT_COUNT) slots.push(null);
        }
        if (typeof data.activeSlot === 'number') activeSlot = data.activeSlot;
    } catch (e) { /* ignore */ }
}

function saveSlots() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ slots, activeSlot }));
    } catch (e) { /* ignore */ }
}

// ============================================================
// BUILD UI
// ============================================================
function ensureRoot() {
    if (rootEl) return rootEl;
    rootEl = document.createElement('div');
    rootEl.id = 'mcHotbar';
    rootEl.className = 'mc-hotbar';
    const vp = document.getElementById('viewport');
    (vp || document.body).appendChild(rootEl);
    return rootEl;
}

function renderSlots() {
    if (!rootEl) return;
    rootEl.innerHTML = '';

    slots.forEach((item, i) => {
        const slot = document.createElement('div');
        slot.className = 'hb-slot' + (i === activeSlot ? ' active' : '');
        slot.dataset.index = i;

        if (item) {
            const iconSpan = document.createElement('span');
            iconSpan.className = 'hb-icon';
            iconSpan.textContent = item.icon || '◻';
            const nameSpan = document.createElement('span');
            nameSpan.className = 'hb-name';
            nameSpan.textContent = item.name || '';
            slot.appendChild(iconSpan);
            slot.appendChild(nameSpan);
        } else {
            slot.innerHTML = `<span class="hb-empty">${i + 1}</span>`;
        }

        // Number badge
        const num = document.createElement('span');
        num.className = 'hb-num';
        num.textContent = i + 1;
        slot.appendChild(num);

        // Click / Tap
        slot.addEventListener('click', () => {
            activeSlot = i;
            saveSlots();
            renderSlots();
            if (item && callbacks.onSpawn) callbacks.onSpawn(item, i);
        });

        // Drag & drop (desktop)
        slot.addEventListener('dragover', (e) => {
            e.preventDefault();
            slot.classList.add('drag-over');
        });
        slot.addEventListener('dragleave', () => {
            slot.classList.remove('drag-over');
        });
        slot.addEventListener('drop', (e) => {
            e.preventDefault();
            slot.classList.remove('drag-over');
            try {
                const raw = e.dataTransfer.getData('application/uninox-item');
                if (raw) {
                    const data = JSON.parse(raw);
                    slots[i] = data;
                    saveSlots();
                    renderSlots();
                }
            } catch (err) { /* ignore */ }
        });

        rootEl.appendChild(slot);
    });
}

// ============================================================
// KEYBOARD 1-9
// ============================================================
function bindKeys() {
    window.addEventListener('keydown', (e) => {
        if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        const n = parseInt(e.key);
        if (n >= 1 && n <= SLOT_COUNT) {
            activeSlot = n - 1;
            saveSlots();
            renderSlots();
            const item = slots[activeSlot];
            if (item && callbacks.onSpawn) callbacks.onSpawn(item, activeSlot);
        }
    });
}

// ============================================================
// PUBLIC API
// ============================================================
export const Hotbar = {

    init(cbs = {}) {
        callbacks = cbs;
        loadSlots();
        ensureRoot();
        renderSlots();
        bindKeys();
        return this;
    },

    /**
     * Slot me item set karo
     */
    setSlot(index, item) {
        if (index < 0 || index >= SLOT_COUNT) return;
        slots[index] = item ? { ...item } : null;
        saveSlots();
        renderSlots();
    },

    /**
     * Item add karo pehle khali slot me
     */
    addItem(item) {
        const idx = slots.findIndex(s => s === null);
        if (idx === -1) {
            slots[SLOT_COUNT - 1] = { ...item };
        } else {
            slots[idx] = { ...item };
        }
        saveSlots();
        renderSlots();
    },

    getSlot(index) {
        return slots[index];
    },

    getActiveItem() {
        return slots[activeSlot];
    },

    show() {
        visible = true;
        if (rootEl) rootEl.style.display = 'flex';
    },

    hide() {
        visible = false;
        if (rootEl) rootEl.style.display = 'none';
    },

    toggle() {
        visible ? this.hide() : this.show();
    },

    refresh() {
        renderSlots();
    },

    clear() {
        slots = new Array(SLOT_COUNT).fill(null);
        activeSlot = 0;
        saveSlots();
        renderSlots();
    }
};

export default Hotbar;
