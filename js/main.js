import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SaveSystem } from './systems/SaveSystem.js';

// ============================================================
// GLOBAL STATE
// ============================================================
const state = {
    projectId: null,
    projectName: 'Untitled',
    objects: [],
    selectedId: null,
    nextId: 1,
    isPlaying: false,
    isDay: true,
    inventoryTab: 'primitives',
    fps: 60
};

let renderer, scene, camera, orbit, clock;
let sunLight, hemiLight, moonLight;

// ============================================================
// GATE
// ============================================================
const nameGate = document.getElementById('nameGate');
const appEl = document.getElementById('app');
const projectNameInput = document.getElementById('projectNameInput');

document.getElementById('startProjectBtn').onclick = async () => {
    const name = projectNameInput.value.trim() || 'Nox Game';
    state.projectName = name;
    state.projectId = 'proj_' + Date.now();
    await SaveSystem.saveProject({ id: state.projectId, name, objects: [] });
    enterEditor(null);
};

document.getElementById('loadLastBtn').onclick = async () => {
    const proj = await SaveSystem.loadLastProject();
    if (!proj) { alert('No saved project found!'); return; }
    state.projectId = proj.id;
    state.projectName = proj.name;
    enterEditor(proj);
};

document.getElementById('openProjectsBtn').onclick = async () => {
    appEl.hidden = false;
    nameGate.style.display = 'none';
    await initEngineOnly();
    await openProjectsModal();
};

function enterEditor(savedProject) {
    nameGate.style.display = 'none';
    appEl.hidden = false;
    initEngine(savedProject);
}

// ============================================================
// ENGINE INIT
// ============================================================
let engineInited = false;
async function initEngineOnly() {
    if (engineInited) return;
    engineInited = true;
    await initEngine(null);
}

async function initEngine(savedProject) {
    const canvas = document.getElementById('gameCanvas');

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 100, 500);

    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    camera.position.set(12, 10, 16);

    orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.set(0, 1, 0);
    orbit.maxPolarAngle = Math.PI * 0.495;

    hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, 0.9);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff2d8, 2.2);
    sunLight.position.set(40, 60, 30);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.left = -120;
    sunLight.shadow.camera.right = 120;
    sunLight.shadow.camera.top = 120;
    sunLight.shadow.camera.bottom = -120;
    scene.add(sunLight);

    moonLight = new THREE.DirectionalLight(0x8899ff, 0);
    moonLight.position.set(-30, 50, -20);
    scene.add(moonLight);

    // Base land
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 400),
        new THREE.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    registerObject('BaseLand', ground, 'land', false);

    const grid = new THREE.GridHelper(100, 50, 0x556655, 0x334433);
    grid.position.y = 0.01;
    scene.add(grid);

    clock = new THREE.Clock();
    resize();
    window.addEventListener('resize', resize);

    bindToolbar();
    bindInventory();
    bindAddModal();
    bindImportExport();

    refreshHierarchy();
    refreshInventory();

    if (savedProject && savedProject.objects) {
        loadSceneData(savedProject);
    }

    animate();
    log('🚀 UniNox Engine ready — project: ' + state.projectName);
    setInterval(autosave, 30000);
}

function resize() {
    const vp = document.getElementById('viewport');
    if (!vp) return;
    const w = vp.clientWidth, h = vp.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
}

// ============================================================
// REGISTRY
// ============================================================
function registerObject(name, threeObj, type, addToScene = true) {
    const id = state.nextId++;
    threeObj.userData.editorId = id;
    threeObj.userData.editorName = name;
    threeObj.userData.editorType = type;
    if (addToScene && !threeObj.parent) scene.add(threeObj);

    const obj = { id, name, three: threeObj, type, script: '' };
    state.objects.push(obj);
    return id;
}

function refreshHierarchy() {
    const list = document.getElementById('hierarchyList');
    if (!list) return;
    list.innerHTML = '';
    state.objects.forEach(o => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="inv-icon">${typeIcon(o.type)}</span>${o.name}`;
        li.dataset.id = o.id;
        if (o.id === state.selectedId) li.classList.add('selected');
        li.onclick = () => selectObject(o.id);
        list.appendChild(li);
    });
}

function typeIcon(t) {
    const icons = {
        land: '🟩', box: '🧊', sphere: '⚪', cylinder: '🛢️', plane: '⬜',
        road: '🛣️', mountain: '⛰️', house: '🏠', building: '🏢',
        tree: '🌳', car: '🚗', light: '💡', custom: '✨'
    };
    return icons[t] || '📦';
}

// ============================================================
// SELECT + DETAILS
// ============================================================
function selectObject(id) {
    state.selectedId = id;
    refreshHierarchy();
    const o = state.objects.find(x => x.id === id);
    const body = document.getElementById('detailsBody');
    if (!o) { body.innerHTML = 'Select an object'; return; }

    const t = o.three;
    const colorHex = t.material?.color ? '#' + t.material.color.getHexString() : '#ffffff';

    body.innerHTML = `
        <div class="field"><label>Name</label>
            <input id="dName" type="text" value="${o.name}"/></div>

        <div class="section-title">Transform</div>
        <div class="field"><label>Position (X / Y / Z)</label>
            <div class="row">
                <input id="dPx" type="number" step="0.1" value="${t.position.x.toFixed(2)}"/>
                <input id="dPy" type="number" step="0.1" value="${t.position.y.toFixed(2)}"/>
                <input id="dPz" type="number" step="0.1" value="${t.position.z.toFixed(2)}"/>
            </div></div>
        <div class="field"><label>Rotation (X / Y / Z)</label>
            <div class="row">
                <input id="dRx" type="number" step="0.1" value="${t.rotation.x.toFixed(2)}"/>
                <input id="dRy" type="number" step="0.1" value="${t.rotation.y.toFixed(2)}"/>
                <input id="dRz" type="number" step="0.1" value="${t.rotation.z.toFixed(2)}"/>
            </div></div>
        <div class="field"><label>Scale (X / Y / Z)</label>
            <div class="row">
                <input id="dSx" type="number" step="0.1" value="${t.scale.x.toFixed(2)}"/>
                <input id="dSy" type="number" step="0.1" value="${t.scale.y.toFixed(2)}"/>
                <input id="dSz" type="number" step="0.1" value="${t.scale.z.toFixed(2)}"/>
            </div></div>

        <div class="section-title">Material</div>
        <div class="field"><label>Color</label>
            <input id="dColor" type="color" value="${colorHex}"/></div>

        <div class="section-title">Script (JS)</div>
        <div class="field">
            <textarea id="dScript" rows="4" placeholder="// object.rotation.y += dt;">${o.script || ''}</textarea>
        </div>

        <button id="dDelete" class="btn-small danger">🗑 Delete Object</button>
    `;

    document.getElementById('dName').oninput = e => { o.name = e.target.value; refreshHierarchy(); };
    ['P','R','S'].forEach(prefix => {
        ['x','y','z'].forEach(ax => {
            const el = document.getElementById('d' + prefix + ax);
            if (!el) return;
            el.oninput = e => {
                const v = parseFloat(e.target.value) || 0;
                if (prefix === 'P') t.position[ax] = v;
                if (prefix === 'R') t.rotation[ax] = v;
                if (prefix === 'S') t.scale[ax] = v;
            };
        });
    });
    document.getElementById('dColor').oninput = e => {
        if (t.material && t.material.color) t.material.color.set(e.target.value);
    };
    document.getElementById('dScript').oninput = e => { o.script = e.target.value; };
    document.getElementById('dDelete').onclick = () => deleteObject(o.id);
}

function deleteObject(id) {
    const o = state.objects.find(x => x.id === id);
    if (!o) return;
    scene.remove(o.three);
    state.objects = state.objects.filter(x => x.id !== id);
    if (state.selectedId === id) state.selectedId = null;
    refreshHierarchy();
    document.getElementById('detailsBody').innerHTML = 'Select an object';
    log('🗑 Deleted: ' + o.name);
}

// ============================================================
// TOOLBAR
// ============================================================
function bindToolbar() {
    document.getElementById('btnPlay').onclick = () => { state.isPlaying = true; log('▶ Playing'); };
    document.getElementById('btnStop').onclick = () => { state.isPlaying = false; log('■ Stopped'); };
    document.getElementById('btnSave').onclick = () => saveCurrentProject(true);
    document.getElementById('btnDayNight').onclick = toggleDayNight;
    document.getElementById('btnAdd').onclick = () => document.getElementById('addModal').hidden = false;
    document.getElementById('btnProjects').onclick = openProjectsModal;
}

function toggleDayNight() {
    state.isDay = !state.isDay;
    const btn = document.getElementById('btnDayNight');
    if (state.isDay) {
        btn.textContent = '☀️ Day';
        scene.background.set(0x87ceeb);
        scene.fog.color.set(0x87ceeb);
        sunLight.intensity = 2.2;
        moonLight.intensity = 0;
        hemiLight.intensity = 0.9;
    } else {
        btn.textContent = '🌙 Night';
        scene.background.set(0x0a0a1a);
        scene.fog.color.set(0x0a0a1a);
        sunLight.intensity = 0.1;
        moonLight.intensity = 1.2;
        hemiLight.intensity = 0.25;
    }
    log('🌗 ' + (state.isDay ? 'Day' : 'Night') + ' mode');
}

// ============================================================
// INVENTORY
// ============================================================
const INVENTORY = {
    primitives: [
        { name: 'Cube', type: 'box', icon: '🧊' },
        { name: 'Sphere', type: 'sphere', icon: '⚪' },
        { name: 'Cylinder', type: 'cylinder', icon: '🛢️' },
        { name: 'Plane', type: 'plane', icon: '⬜' }
    ],
    houses: [
        { name: 'Small House', type: 'house', icon: '🏠' },
        { name: 'Big House', type: 'house', icon: '🏠' },
        { name: 'Villa', type: 'house', icon: '🏡' },
        { name: 'Bungalow', type: 'house', icon: '🏘️' },
        { name: 'Slum House', type: 'house', icon: '🏚️' }
    ],
    buildings: [
        { name: 'Office Tower', type: 'building', icon: '🏢' },
        { name: 'Mall', type: 'building', icon: '🏬' },
        { name: 'Hospital', type: 'building', icon: '🏥' },
        { name: 'School', type: 'building', icon: '🏫' },
        { name: 'Hotel', type: 'building', icon: '🏨' }
    ],
    roads: [
        { name: 'Road Straight', type: 'road', icon: '🛣️' },
        { name: 'Highway', type: 'road', icon: '🛤️' },
        { name: 'Zebra Crossing', type: 'road', icon: '🛣️' }
    ],
    nature: [
        { name: 'Tree', type: 'tree', icon: '🌳' },
        { name: 'Palm', type: 'tree', icon: '🌴' },
        { name: 'Mountain', type: 'mountain', icon: '⛰️' },
        { name: 'Bush', type: 'tree', icon: '🌿' }
    ],
    vehicles: [
        { name: 'Car', type: 'car', icon: '🚗' },
        { name: 'SUV', type: 'car', icon: '🚙' },
        { name: 'Bus', type: 'car', icon: '🚌' },
        { name: 'Truck', type: 'car', icon: '🚚' }
    ],
    lights: [
        { name: 'Point Light', type: 'light', icon: '💡' }
    ],
    custom: []
};

function bindInventory() {
    document.querySelectorAll('.inv-tab').forEach(tab => {
        tab.onclick = () => {
            document.querySelectorAll('.inv-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            state.inventoryTab = tab.dataset.cat;
            refreshInventory();
        };
    });
    document.getElementById('invSearch').oninput = () => refreshInventory();
}

function refreshInventory() {
    const list = document.getElementById('inventoryList');
    if (!list) return;
    list.innerHTML = '';
    const q = (document.getElementById('invSearch').value || '').toLowerCase();
    const items = INVENTORY[state.inventoryTab] || [];
    items.filter(it => !q || it.name.toLowerCase().includes(q)).forEach(item => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="inv-icon">${item.icon}</span>${item.name}`;
        li.onclick = () => spawnFromInventory(item);
        list.appendChild(li);
    });
}

function spawnFromInventory(item) {
    const id = spawnObject(item.type, item.name);
    if (id) selectObject(id);
}

// ============================================================
// SPAWN OBJECTS (procedural geometry)
// ============================================================
function spawnObject(type, name) {
    let mesh;
    const mat = new THREE.MeshStandardMaterial({ color: 0x88ccff, roughness: 0.6 });

    if (type === 'box') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
        mesh.position.y = 0.5;
    } else if (type === 'sphere') {
        mesh = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16), new THREE.MeshStandardMaterial({ color: 0xff88cc }));
        mesh.position.y = 0.6;
    } else if (type === 'cylinder') {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0xffdd66 }));
        mesh.position.y = 0.7;
    } else if (type === 'plane') {
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ color: 0x44ff88, side: THREE.DoubleSide }));
        mesh.rotation.x = -Math.PI / 2;
    } else if (type === 'road') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 1.4), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
        mesh.position.y = 0.03;
    } else if (type === 'mountain') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(6, 5, 8), new THREE.MeshStandardMaterial({ color: 0x6b6b6b, flatShading: true }));
        mesh.position.y = 2.5;
    } else if (type === 'house') {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(3, 2.5, 3), new THREE.MeshStandardMaterial({ color: 0xddbb88 }));
        body.position.y = 1.25; body.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.5, 4), new THREE.MeshStandardMaterial({ color: 0xaa4433 }));
        roof.position.y = 3.25; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
        g.add(body, roof);
        mesh = g;
    } else if (type === 'building') {
        const g = new THREE.Group();
        const tower = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 4), new THREE.MeshStandardMaterial({ color: 0x7788aa }));
        tower.position.y = 5; tower.castShadow = true;
        g.add(tower);
        mesh = g;
    } else if (type === 'tree') {
        const g = new THREE.Group
