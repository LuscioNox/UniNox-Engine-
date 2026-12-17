import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const nameGate = document.getElementById('nameGate');
const projectNameInput = document.getElementById('projectNameInput');
const startBtn = document.getElementById('startProjectBtn');
const app = document.getElementById('app');

startBtn.addEventListener('click', () => {
    const name = projectNameInput.value.trim() || 'UniNox Project';
    localStorage.setItem('uninox_project', name);
    
    nameGate.style.display = 'none';
    app.hidden = false;

    initEngine();
});

let renderer, scene, camera, controls, cube;

function initEngine() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return console.error("Canvas not found");

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111122);

    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
    camera.position.set(5, 5, 5);

    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.target.set(0, 1, 0);

    // Lights
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
    const dir = new THREE.DirectionalLight(0xffffff, 2);
    dir.position.set(5, 10, 5);
    dir.castShadow = true;
    scene.add(dir);

    // Grid + Rotating Cube
    scene.add(new THREE.GridHelper(20, 20, 0xff9a3c, 0x333344));

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff9a3c, metalness: 0.3, roughness: 0.4 });
    cube = new THREE.Mesh(geo, mat);
    cube.position.y = 0.5;
    cube.castShadow = true;
    scene.add(cube);

    // Resize handling
    const resize = () => {
        const vp = document.getElementById('viewport');
        if (!vp) return;
        const w = vp.clientWidth;
        const h = vp.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();

    // UI updates
    const list = document.getElementById('hierarchyList');
    if (list) {
        const li = document.createElement('li');
        li.textContent = 'TestCube';
        list.appendChild(li);
    }

    const log = document.getElementById('consoleLog');
    if (log) log.textContent = "[UniNox] Engine running...";

    // Play/Stop
    let isRunning = true;
    document.getElementById('btnPlay').onclick = () => isRunning = true;
    document.getElementById('btnStop').onclick = () => isRunning = false;

    // Loop
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const dt = clock.getDelta();
        if (isRunning && cube) cube.rotation.y += dt;
        controls.update();
        renderer.render(scene, camera);
    }
    animate();
}
