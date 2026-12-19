import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { AssetManager } from './systems/AssetManager.js';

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

let renderer, scene, camera, orbit, playCamera;
let sunLight, hemiLight, moonLight;
let clock;
let keys = {};
let yaw = 0, pitch = 0;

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
    await initEngine(null);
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

    playCamera = new THREE.PerspectiveCamera(70, 1, 0.1, 2000);
    playCamera.position.set(0, 2, 8);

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

    // Base Land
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
    window.addEventListener('keydown', e => keys[e.code] = true);
    window.addEventListener('keyup', e => keys[e.code] = false);
    window.addEventListener('mousemove', e => {
        if (state.isPlaying && e.buttons === 1) {
            yaw -= e.movementX * 0.002;
            pitch -= e.movementY * 0.002;
            pitch = Math.max(-1.4, Math.min(1.4, pitch));
        }
    });

    bindToolbar();
    bindInventory();
    bindAddModal();
    bindImportExport();
    bindCommandBar();

    refreshHierarchy();
    refreshInventory();

    if (savedProject && savedProject.objects && savedProject.objects.length > 0) {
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
    if (playCamera) {
        playCamera.aspect = w / h;
        playCamera.updateProjectionMatrix();
    }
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

    const obj = {
        id, name, three: threeObj, type,
        script: '',
        mixer: null,
        actions: [],
        currentAction: null,
        animSpeed: 1,
        animLoop: true,
        sound: null
    };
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
        tree: '🌳', car: '🚗', light: '💡', custom: '✨', glb: '🎭'
    };
    return icons[t] || '📦';
}

// ============================================================
// SELECT + DETAILS PANEL
// ============================================================
function selectObject(id) {
    state.selectedId = id;
    refreshHierarchy();
    const o = state.objects.find(x => x.id === id);
    const body = document.getElementById('detailsBody');
    if (!o) { body.innerHTML = 'Select an object'; return; }

    const t = o.three;
    let colorHex = '#ffffff';
    if (t.material && t.material.color) {
        colorHex = '#' + t.material.color.getHexString();
    }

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
        <button id="dTexBtn" class="btn-small">🖼 Upload Texture</button>
        <input id="dTexFile" type="file" accept="image/*" style="display:none"/>

        <div class="section-title">Model (GLB / GLTF)</div>
        <button id="dGlbBtn" class="btn-small">📦 Upload GLB Model</button>
        <input id="dGlbFile" type="file" accept=".glb,.gltf" style="display:none"/>

        <div class="section-title">Animation</div>
        <div id="dAnimSection">${o.mixer ? renderAnimControls(o) : '<small style="color:#888">No animations loaded</small>'}</div>

        <div class="section-title">Sound</div>
        <button id="dSoundBtn" class="btn-small">🔊 Upload Sound</button>
        <input id="dSoundFile" type="file" accept="audio/*" style="display:none"/>
        <button id="dSoundPlay" class="btn-small">▶ Play Sound</button>

        <div class="section-title">Script (JS)</div>
        <div class="field">
            <textarea id="dScript" rows="4" placeholder="// object.rotation.y += dt;">${o.script || ''}</textarea>
        </div>

        <button id="dDelete" class="btn-small danger">🗑 Delete Object</button>
    `;

    document.getElementById('dName').oninput = e => { o.name = e.target.value; refreshHierarchy(); };
    ['P', 'R', 'S'].forEach(prefix => {
        ['x', 'y', 'z'].forEach(ax => {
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

    const texFile = document.getElementById('dTexFile');
    document.getElementById('dTexBtn').onclick = () => texFile.click();
    texFile.onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
            const tex = await AssetManager.loadTextureFile(f);
            if (t.material) {
                t.material.map = tex; t.material.needsUpdate = true;
                log('🖼 Texture applied to ' + o.name);
            } else if (t.children) {
                t.traverse(c => { if (c.isMesh && c.material) { c.material.map = tex; c.material.needsUpdate = true; } });
            }
        } catch (err) { log('! Texture failed: ' + err.message); }
    };

    const glbFile = document.getElementById('dGlbFile');
    document.getElementById('dGlbBtn').onclick = () => glbFile.click();
    glbFile.onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
            const gltf = await AssetManager.loadGLBFile(f);
            t.add(gltf.scene);
            gltf.scene.position.set(0, 0, 0);
            if (gltf.animations && gltf.animations.length > 0) {
                o.mixer = new THREE.AnimationMixer(gltf.scene);
                o.actions = gltf.animations.map(clip => {
                    const action = o.mixer.clipAction(clip);
                    action.loop = THREE.LoopRepeat;
                    return action;
                });
                if (o.actions.length > 0) {
                    o.actions[0].play();
                    o.currentAction = o.actions[0];
                }
            }
            log('📦 GLB loaded: ' + f.name);
            selectObject(o.id);
        } catch (err) { log('! GLB failed: ' + err.message); }
    };

    const animSelect = document.getElementById('dAnimClip');
    if (animSelect) {
        animSelect.onchange = e => {
            const idx = parseInt(e.target.value);
            if (o.actions[idx]) {
                if (o.currentAction) o.currentAction.stop();
                o.currentAction = o.actions[idx];
                o.currentAction.play();
            }
        };
    }
    const animLoop = document.getElementById('dAnimLoop');
    if (animLoop) {
        animLoop.onchange = e => {
            o.animLoop = e.target.checked;
            if (o.currentAction) o.currentAction.loop = o.animLoop ? THREE.LoopRepeat : THREE.LoopOnce;
        };
    }
    const animSpeed = document.getElementById('dAnimSpeed');
    if (animSpeed) {
        animSpeed.oninput = e => {
            const v = parseFloat(e.target.value) || 1;
            o.animSpeed = v;
            if (o.currentAction) o.currentAction.timeScale = v;
        };
    }

    const sndFile = document.getElementById('dSoundFile');
    document.getElementById('dSoundBtn').onclick = () => sndFile.click();
    sndFile.onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
            const snd = await AssetManager.loadAudioFile(f);
            o.sound = snd.audio;
            log('🔊 Sound loaded: ' + f.name);
        } catch (err) { log('! Sound failed: ' + err.message); }
    };
    document.getElementById('dSoundPlay').onclick = () => {
        if (o.sound) { o.sound.currentTime = 0; o.sound.play(); }
        else log('! No sound loaded');
    };

    document.getElementById('dScript').oninput = e => { o.script = e.target.value; };
    document.getElementById('dDelete').onclick = () => deleteObject(o.id);
}

function renderAnimControls(o) {
    let html = '<div class="field"><label>Animation Clip</label><select id="dAnimClip">';
    o.actions.forEach((_, i) => { html += `<option value="${i}">Clip ${i + 1}</option>`; });
    html += '</select></div>';
    html += `<div class="field"><label class="check-row"><input type="checkbox" id="dAnimLoop" ${o.animLoop ? 'checked' : ''}/> Loop</label></div>`;
    html += `<div class="field"><label>Speed (${o.animSpeed}x)</label><input id="dAnimSpeed" type="range" min="0.1" max="3" step="0.1" value="${o.animSpeed}"/></div>`;
    return html;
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
// TOOLBAR (UPDATED — modal conflict fixed)
// ============================================================
function bindToolbar() {
    document.getElementById('btnPlay').onclick = () => { state.isPlaying = true; log('▶ Playing'); };
    document.getElementById('btnStop').onclick = () => { state.isPlaying = false; log('■ Stopped'); };
    document.getElementById('btnSave').onclick = () => saveCurrentProject(true);
    document.getElementById('btnDayNight').onclick = toggleDayNight;

    document.getElementById('btnAdd').onclick = () => {
        document.getElementById('projectsModal').hidden = true;
        document.getElementById('addModal').hidden = false;
    };

    document.getElementById('btnProjects').onclick = () => {
        document.getElementById('addModal').hidden = true;
        openProjectsModal();
    };
}

function toggleDayNight() {
    state.isDay = !state.isDay;
    const btn = document.getElementById('btnDayNight');
    if (state.isDay) {
        btn.textContent = '☀️ Day';
        scene.background.set(0x87ceeb);
        scene.fog.color.set(0x87ceeb);
        sunLight.intensity = 2.2; moonLight.intensity = 0; hemiLight.intensity = 0.9;
    } else {
        btn.textContent = '🌙 Night';
        scene.background.set(0x0a0a1a);
        scene.fog.color.set(0x0a0a1a);
        sunLight.intensity = 0.1; moonLight.intensity = 1.2; hemiLight.intensity = 0.25;
    }
    log('🌗 ' + (state.isDay ? 'Day' : 'Night') + ' mode');
}

// ============ END OF PART 1 — Bolo "Part 2" ============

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
        { name: 'Slum House', type: 'house', icon: '🏚️' },
        { name: 'Haveli', type: 'house', icon: '🏛️' },
        { name: 'Row House', type: 'house', icon: '🏠' },
        { name: 'Duplex', type: 'house', icon: '🏠' }
    ],
    buildings: [
        { name: 'Office Tower', type: 'building', icon: '🏢' },
        { name: 'Mall', type: 'building', icon: '🏬' },
        { name: 'Hospital', type: 'building', icon: '🏥' },
        { name: 'School', type: 'building', icon: '🏫' },
        { name: 'Hotel', type: 'building', icon: '🏨' },
        { name: 'Cinema', type: 'building', icon: '🎬' },
        { name: 'Market', type: 'building', icon: '🏪' },
        { name: 'Temple', type: 'building', icon: '🛕' },
        { name: 'Bank', type: 'building', icon: '🏦' }
    ],
    roads: [
        { name: 'Road Straight', type: 'road', icon: '🛣️' },
        { name: 'Highway', type: 'road', icon: '🛤️' },
        { name: 'Zebra Crossing', type: 'road', icon: '🦓' }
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
    const s = document.getElementById('invSearch');
    if (s) s.oninput = () => refreshInventory();
}

function refreshInventory() {
    const list = document.getElementById('inventoryList');
    if (!list) return;
    list.innerHTML = '';
    const s = document.getElementById('invSearch');
    const q = (s ? s.value : '').toLowerCase();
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
// SPAWN OBJECTS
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
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.5, 8), new THREE.MeshStandardMaterial({ color: 0x6a4422 }));
        trunk.position.y = 0.75; trunk.castShadow = true;
        const leaves = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: 0x33aa44 }));
        leaves.position.y = 2.2; leaves.castShadow = true;
        g.add(trunk, leaves);
        mesh = g;
    } else if (type === 'car') {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 4), new THREE.MeshStandardMaterial({ color: 0xcc3333 }));
        body.position.y = 0.55; body.castShadow = true;
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 2), new THREE.MeshStandardMaterial({ color: 0x222222 }));
        cabin.position.y = 1.15; cabin.castShadow = true;
        g.add(body, cabin);
        mesh = g;
    } else if (type === 'light') {
        mesh = new THREE.PointLight(0xffffff, 3, 20);
        mesh.position.set(0, 3, 0);
    } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
        mesh.position.y = 0.5;
    }

    if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
    }

    mesh.position.x += (Math.random() - 0.5) * 6;
    mesh.position.z += (Math.random() - 0.5) * 6;

    const id = registerObject(name || (type + '_' + state.nextId), mesh, type);
    refreshHierarchy();
    log('✨ Spawned: ' + (name || type));
    return id;
}

// ============================================================
// ADD MODAL (UPDATED — proper close)
// ============================================================
function bindAddModal() {
    const modal = document.getElementById('addModal');
    document.getElementById('modalCancelBtn').onclick = () => { modal.hidden = true; };
    document.getElementById('modalCreateBtn').onclick = () => {
        const name = document.getElementById('newObjName').value.trim() || ('Object_' + state.nextId);
        const type = document.getElementById('newObjType').value;
        const code = document.getElementById('newObjCode').value.trim();
        const id = spawnObject(type, name);
        if (id && code) {
            const o = state.objects.find(x => x.id === id);
            if (o) o.script = code;
        }
        modal.hidden = true;
        document.getElementById('newObjName').value = '';
        document.getElementById('newObjCode').value = '';
        if (id) selectObject(id);
    };
}

// ============================================================
// COMMAND BAR
// ============================================================
const COMMANDS = [
    { name: 'cube', run: () => spawnObject('box', 'Cube_' + state.nextId) },
    { name: 'sphere', run: () => spawnObject('sphere', 'Sphere_' + state.nextId) },
    { name: 'cylinder', run: () => spawnObject('cylinder', 'Cylinder_' + state.nextId) },
    { name: 'plane', run: () => spawnObject('plane', 'Plane_' + state.nextId) },
    { name: 'road', run: () => spawnObject('road', 'Road_' + state.nextId) },
    { name: 'mountain', run: () => spawnObject('mountain', 'Mountain_' + state.nextId) },
    { name: 'house', run: () => spawnObject('house', 'House_' + state.nextId) },
    { name: 'building', run: () => spawnObject('building', 'Building_' + state.nextId) },
    { name: 'tree', run: () => spawnObject('tree', 'Tree_' + state.nextId) },
    { name: 'car', run: () => spawnObject('car', 'Car_' + state.nextId) },
    { name: 'light', run: () => spawnObject('light', 'Light_' + state.nextId) },
    { name: 'delete', run: () => { if (state.selectedId) deleteObject(state.selectedId); } },
    { name: 'save', run: () => saveCurrentProject(true) },
    { name: 'day', run: () => { if (!state.isDay) toggleDayNight(); } },
    { name: 'night', run: () => { if (state.isDay) toggleDayNight(); } }
];

function bindCommandBar() {
    const bar = document.getElementById('commandBar');
    const input = document.getElementById('commandInput');
    const suggestions = document.getElementById('commandSuggestions');
    const btn = document.getElementById('btnCommand');
    if (!btn) return;

    btn.onclick = () => {
        bar.hidden = !bar.hidden;
        if (!bar.hidden) input.focus();
    };

    input.oninput = () => {
        const q = input.value.toLowerCase().trim();
        suggestions.innerHTML = '';
        if (!q) return;
        COMMANDS.filter(c => c.name.includes(q)).forEach(c => {
            const li = document.createElement('li');
            li.textContent = c.name;
            li.onclick = () => runCommand(c.name);
            suggestions.appendChild(li);
        });
    };

    input.onkeydown = e => {
        if (e.key === 'Enter') runCommand(input.value);
        if (e.key === 'Escape') bar.hidden = true;
    };
}

function runCommand(text) {
    const name = text.toLowerCase().trim();
    const cmd = COMMANDS.find(c => c.name === name);
    if (cmd) {
        cmd.run();
        log('> ' + name);
    } else if (name.startsWith('color ')) {
        const c = new THREE.Color(name.slice(6));
        const o = state.objects.find(x => x.id === state.selectedId);
        if (o && o.three.material) o.three.material.color = c;
    } else if (name.startsWith('add ')) {
        spawnObject('box', name.slice(4));
    } else {
        log('! unknown command: ' + name);
    }

    const bar = document.getElementById('commandBar');
    const input = document.getElementById('commandInput');
    const suggestions = document.getElementById('commandSuggestions');
    if (input) input.value = '';
    if (suggestions) suggestions.innerHTML = '';
    if (bar) bar.hidden = true;
}

// ============================================================
// SAVE / LOAD / PROJECTS
// ============================================================
function serializeScene() {
    return {
        id: state.projectId,
        name: state.projectName,
        nextId: state.nextId,
        objects: state.objects
            .filter(o => o.type !== 'land')
            .map(o => ({
                name: o.name,
                type: o.type,
                position: o.three.position.toArray(),
                rotation: [o.three.rotation.x, o.three.rotation.y, o.three.rotation.z],
                scale: o.three.scale.toArray(),
                color: (o.three.material && o.three.material.color) ? o.three.material.color.getHex() : 0xffffff,
                script: o.script || ''
            }))
    };
}

async function saveCurrentProject(showLog = false) {
    const data = serializeScene();
    await SaveSystem.saveProject(data);
    if (showLog) log('💾 Saved: ' + state.projectName);
}

async function autosave() {
    try {
        await saveCurrentProject(false);
        log('💾 Auto-saved');
    } catch (e) {
        console.warn(e);
    }
}

// ============ END OF PART 2 — Bolo "Part 3" ============

// ============================================================
// LOAD SCENE / PROJECT MODAL
// ============================================================
function loadSceneData(data) {
    if (!data.objects) return;
    data.objects.forEach(o => {
        const id = spawnObject(o.type, o.name);
        if (id) {
            const obj = state.objects.find(x => x.id === id);
            if (obj) {
                if (o.position) obj.three.position.fromArray(o.position);
                if (o.rotation) obj.three.rotation.set(o.rotation[0], o.rotation[1], o.rotation[2]);
                if (o.scale) obj.three.scale.fromArray(o.scale);
                if (o.color !== undefined && obj.three.material && obj.three.material.color) {
                    obj.three.material.color.setHex(o.color);
                }
                if (o.script) obj.script = o.script;
            }
        }
    });
    if (data.nextId) state.nextId = data.nextId;
    refreshHierarchy();
}

async function openProjectsModal() {
    const modal = document.getElementById('projectsModal');
    const list = document.getElementById('projectsList');
    if (!modal || !list) return;
    list.innerHTML = '';

    const projs = await SaveSystem.listProjects();
    projs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    if (projs.length === 0) {
        list.innerHTML = '<li style="color:#888; cursor:default;">No saved projects yet</li>';
    }

    projs.forEach(p => {
        const li = document.createElement('li');
        const dt = p.updatedAt ? new Date(p.updatedAt).toLocaleString() : 'Unknown';
        li.innerHTML = `<div>
            <strong>${p.name || 'Untitled'}</strong><br/>
            <span class="proj-meta">${dt}</span>
        </div>
        <button class="proj-del" type="button">🗑</button>`;

        li.querySelector('.proj-del').onclick = async (e) => {
            e.stopPropagation();
            await SaveSystem.deleteProject(p.id);
            openProjectsModal();
        };

        li.onclick = async () => {
            modal.hidden = true;
            state.projectId = p.id;
            state.projectName = p.name;
            clearSceneObjects();
            loadSceneData(p);
            log('📂 Loaded: ' + p.name);
        };
        list.appendChild(li);
    });

    modal.hidden = false;
    const closeBtn = document.getElementById('projectsCloseBtn');
    if (closeBtn) closeBtn.onclick = () => { modal.hidden = true; };
}

function clearSceneObjects() {
    state.objects.forEach(o => {
        if (o.type !== 'land') scene.remove(o.three);
    });
    state.objects = state.objects.filter(o => o.type === 'land');
    state.selectedId = null;
    refreshHierarchy();
    document.getElementById('detailsBody').innerHTML = 'Select an object';
}

// ============================================================
// IMPORT / EXPORT
// ============================================================
function bindImportExport() {
    const btnExport = document.getElementById('btnExport');
    const btnImport = document.getElementById('btnImport');
    const fileInput = document.getElementById('importFileInput');

    if (btnExport) {
        btnExport.onclick = () => {
            const data = serializeScene();
            SaveSystem.downloadJSON(data);
            log('⬇ Exported JSON');
        };
    }

    if (btnImport && fileInput) {
        btnImport.onclick = () => fileInput.click();
        fileInput.onchange = (e) => {
            const f = e.target.files[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = async () => {
                try {
                    const data = SaveSystem.importJSON(reader.result);
                    data.id = data.id || ('proj_' + Date.now());
                    await SaveSystem.saveProject(data);
                    state.projectId = data.id;
                    state.projectName = data.name;
                    clearSceneObjects();
                    loadSceneData(data);
                    log('⬆ Imported: ' + data.name);
                } catch (err) {
                    log('! Import failed: ' + err.message);
                }
            };
            reader.readAsText(f);
            fileInput.value = '';
        };
    }
}

// ============================================================
// ANIMATION LOOP & FREE CAMERA
// ============================================================
let lastFpsT = performance.now();
let fpsFrames = 0;

function updatePlayCamera(dt) {
    if (!state.isPlaying) return;
    const speed = 8 * dt;
    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

    if (keys['KeyW']) playCamera.position.addScaledVector(forward, speed);
    if (keys['KeyS']) playCamera.position.addScaledVector(forward, -speed);
    if (keys['KeyA']) playCamera.position.addScaledVector(right, -speed);
    if (keys['KeyD']) playCamera.position.addScaledVector(right, speed);
    if (keys['Space']) playCamera.position.y += speed;
    if (keys['ShiftLeft']) playCamera.position.y -= speed;

    playCamera.rotation.set(pitch, yaw, 0, 'YXZ');
}

function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();

    // Run object scripts
    state.objects.forEach(o => {
        if (o.script && o.script.trim()) {
            try {
                const fn = new Function('object', 'dt', o.script);
                fn(o.three, dt);
            } catch (e) { /* silent */ }
        }
        // Update animation mixer if exists
        if (o.mixer) {
            o.mixer.update(dt * (o.animSpeed || 1));
        }
    });

    if (state.isPlaying) {
        updatePlayCamera(dt);
        renderer.render(scene, playCamera);
    } else {
        orbit.update();
        renderer.render(scene, camera);
    }

    // FPS counter
    fpsFrames++;
    const now = performance.now();
    if (now - lastFpsT > 500) {
        state.fps = Math.round((fpsFrames * 1000) / (now - lastFpsT));
        const fpsEl = document.getElementById('fpsCounter');
        if (fpsEl) fpsEl.textContent = state.fps + ' FPS';
        fpsFrames = 0;
        lastFpsT = now;
    }
}

// ============================================================
// LOG
// ============================================================
function log(msg) {
    const el = document.getElementById('consoleLog');
    if (!el) return;
    const line = document.createElement('div');
    line.textContent = '[' + new Date().toLocaleTimeString() + '] ' + msg;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
}
