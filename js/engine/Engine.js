import * as THREE from 'three';
import { SceneGraph } from './SceneGraph.js';
import { eventBus } from './EventBus.js';

export class Engine {
    constructor(canvas) {
        this.canvas = canvas;
        this.clock = new THREE.Clock();
        this.isRunning = false;
        
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x111122);

        this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
        this.camera.position.set(5, 5, 5);
        this.camera.lookAt(0, 0, 0);

        this.sceneGraph = new SceneGraph(this.scene);
        
        // Mock renderer for now (Renderer.js will be added later)
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        
        this._setupLights();
        this._bindResize();
    }

    _setupLights() {
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
        this.scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 2);
        dirLight.position.set(5, 10, 5);
        dirLight.castShadow = true;
        this.scene.add(dirLight);
    }

    _bindResize() {
        window.addEventListener('resize', () => this.resize());
        this.resize();
    }

    resize() {
        const parent = this.canvas.parentElement;
        if (!parent) return;
        const width = parent.clientWidth;
        const height = parent.clientHeight;
        
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.clock.start();
        this._loop();
        eventBus.emit('engine:start');
    }

    stop() {
        this.isRunning = false;
        eventBus.emit('engine:stop');
    }

    _loop() {
        if (!this.isRunning) return;
        requestAnimationFrame(() => this._loop());

        const dt = this.clock.getDelta();
        this.update(dt);
        this.render();
    }

    update(dt) {
        // Update all components in nodes
        this.sceneGraph.getAllNodes().forEach(node => {
            node.components.forEach(comp => {
                if (comp.enabled) comp.onUpdate(dt);
            });
        });
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}
