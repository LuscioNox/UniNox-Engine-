// ============================================================
// UniNox GizmoManager
// RGB 3-Axis Move / Rotate / Scale Gizmo (Touch + Mouse)
// ============================================================

import * as THREE from 'three';

const CFG = {
    gridSize: 1,
    axisSize: 1.2,
    axisColors: {
        x: 0xff3b30,
        y: 0x34c759,
        z: 0x007aff
    },
    highlightColor: 0xffd60a
};

let scene, camera, renderer, canvas;
let gizmoGroup = null;
let activeObject = null;
let mode = 'translate'; // 'translate' | 'rotate' | 'scale'
let snapEnabled = true;

// Drag state
let isDragging = false;
let dragAxis = null;
let dragStart = new THREE.Vector3();
let dragPlane = new THREE.Plane();
let dragOffset = new THREE.Vector3();
let raycaster = new THREE.Raycaster();
let pointer = new THREE.Vector2();

// Callbacks
let onChangeCallback = null;

// ============================================================
// BUILD GIZMO VISUALS
// ============================================================
function buildGizmo() {
    gizmoGroup = new THREE.Group();
    gizmoGroup.visible = false;

    // X Axis (Red)
    const xArrow = createArrow(CFG.axisColors.x, new THREE.Vector3(1, 0, 0));
    xArrow.userData.axis = 'x';
    gizmoGroup.add(xArrow);

    // Y Axis (Green)
    const yArrow = createArrow(CFG.axisColors.y, new THREE.Vector3(0, 1, 0));
    yArrow.userData.axis = 'y';
    gizmoGroup.add(yArrow);

    // Z Axis (Blue)
    const zArrow = createArrow(CFG.axisColors.z, new THREE.Vector3(0, 0, 1));
    zArrow.userData.axis = 'z';
    gizmoGroup.add(zArrow);

    // Center sphere
    const center = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })
    );
    center.renderOrder = 999;
    gizmoGroup.add(center);

    scene.add(gizmoGroup);
}

function createArrow(color, dir) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color, depthTest: false });
    mat.userData.axis = dir.x ? 'x' : dir.y ? 'y' : 'z';

    // Shaft
    const shaftGeo = new THREE.CylinderGeometry(0.03, 0.03, CFG.axisSize, 8);
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.renderOrder = 999;
    shaft.userData.axis = mat.userData.axis;

    // Head (cone)
    const headGeo = new THREE.ConeGeometry(0.1, 0.25, 12);
    const head = new THREE.Mesh(headGeo, mat);
    head.renderOrder = 999;
    head.userData.axis = mat.userData.axis;

    // Align along dir
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    shaft.quaternion.copy(quat);
    shaft.position.copy(dir.clone().multiplyScalar(CFG.axisSize / 2));

    head.quaternion.copy(quat);
    head.position.copy(dir.clone().multiplyScalar(CFG.axisSize + 0.12));

    group.add(shaft, head);
    group.userData.axis = mat.userData.axis;
    return group;
}

// ============================================================
// PUBLIC API
// ============================================================
export const GizmoManager = {

    init(threeScene, cam, rend, canvasEl) {
        scene = threeScene;
        camera = cam;
        renderer = rend;
        canvas = canvasEl;

        buildGizmo();
        bindPointerEvents();
        return this;
    },

    /**
     * Object select karo (gizmo attach ho jayega)
     */
    select(objThree) {
        activeObject = objThree;
        if (gizmoGroup) {
            gizmoGroup.visible = !!objThree;
            if (objThree) updateGizmoPosition();
        }
    },

    deselect() {
        activeObject = null;
        if (gizmoGroup) gizmoGroup.visible = false;
    },

    /**
     * Mode set karo: 'translate' | 'rotate' | 'scale'
     */
    setMode(newMode) {
        mode = newMode;
        rebuildForMode();
    },

    getMode() {
        return mode;
    },

    setSnap(enabled) {
        snapEnabled = enabled;
    },

    /**
     * Callback jab object move/rotate/scale ho
     */
    onChange(cb) {
        onChangeCallback = cb;
    },

    /**
     * Har frame update karo
     */
    update() {
        if (!gizmoGroup || !activeObject) return;
        updateGizmoPosition();
    },

    /**
     * Force refresh (object delete hone par call karo)
     */
    refresh() {
        if (activeObject && !activeObject.parent) {
            this.deselect();
        }
    }
};

// ============================================================
// GIZMO POSITION UPDATE
// ============================================================
function updateGizmoPosition() {
    if (!activeObject || !gizmoGroup) return;
    const worldPos = new THREE.Vector3();
    activeObject.getWorldPosition(worldPos);
    gizmoGroup.position.copy(worldPos);

    // Camera distance ke hisaab se scale adjust (taaki gizmo hamesha same size dikhe)
    if (camera) {
        const dist = camera.position.distanceTo(worldPos);
        const scale = Math.max(0.5, dist * 0.12);
        gizmoGroup.scale.setScalar(scale);
    }
}

// ============================================================
// MODE SWITCH
// ============================================================
function rebuildForMode() {
    if (!gizmoGroup) return;
    // Simple scale change: rotate me rings, scale me cubes (later visual)
    // Filhaal translate arrows hi rehte hain, mode internally handle hota hai
    gizmoGroup.visible = !!activeObject;
}

// ============================================================
// POINTER EVENTS (Touch + Mouse)
// ============================================================
function bindPointerEvents() {
    if (!canvas) return;

    const onDown = (e) => {
        if (!activeObject || !gizmoGroup || !gizmoGroup.visible) return;

        const rect = canvas.getBoundingClientRect();
        const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
        const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;

        pointer.x = (cx / rect.width) * 2 - 1;
        pointer.y = -(cy / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObjects(gizmoGroup.children, true);

        if (intersects.length > 0) {
            const hit = intersects[0].object;
            const axis = hit.userData.axis || (hit.parent && hit.parent.userData.axis);
            if (axis) {
                e.preventDefault();
                startDrag(axis, e);
            }
        }
    };

    const onMove = (e) => {
        if (!isDragging) return;
        e.preventDefault();
        moveDrag(e);
    };

    const onUp = (e) => {
        if (!isDragging) return;
        endDrag();
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    canvas.addEventListener('touchstart', onDown, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
}

// ============================================================
// DRAG LOGIC
// ============================================================
function startDrag(axis, e) {
    isDragging = true;
    dragAxis = axis;

    // Cursor change
    if (canvas) canvas.style.cursor = 'grabbing';

    // Drag plane set karo (axis ke perpendicular)
    const objPos = new THREE.Vector3();
    activeObject.getWorldPosition(objPos);

    if (axis === 'x') {
        dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), objPos);
    } else if (axis === 'y') {
        dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), objPos);
    } else {
        dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), objPos);
    }

    // Store start
    const hitPoint = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
        dragStart.copy(hitPoint);
        dragOffset.copy(objPos);
    }
}

function moveDrag(e) {
    if (!activeObject) return;

    const rect = canvas.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;

    pointer.x = (cx / rect.width) * 2 - 1;
    pointer.y = -(cy / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);

    const hitPoint = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(dragPlane, hitPoint)) return;

    const delta = hitPoint.clone().sub(dragStart);

    if (mode === 'translate') {
        const pos = dragOffset.clone();
        if (dragAxis === 'x') {
            pos.x += delta.x;
            pos.y = dragOffset.y; // lock Y
            pos.z = dragOffset.z;
        } else if (dragAxis === 'y') {
            pos.y = dragOffset.y; // Y lock (ground plane)
            pos.x = dragOffset.x + delta.x * 0.3;
            pos.z = dragOffset.z + delta.z * 0.3;
        } else if (dragAxis === 'z') {
            pos.z += delta.z;
            pos.x = dragOffset.x;
            pos.y = dragOffset.y;
        }

        // Snap to grid
        if (snapEnabled) {
            pos.x = Math.round(pos.x / CFG.gridSize) * CFG.gridSize;
            pos.z = Math.round(pos.z / CFG.gridSize) * CFG.gridSize;
        }

        activeObject.position.copy(pos);

        if (onChangeCallback) onChangeCallback(activeObject);
    } else if (mode === 'scale') {
        const s = activeObject.scale.clone();
        const amt = delta.x + delta.y + delta.z;
        const newVal = Math.max(0.1, s.x + amt * 0.5);
        activeObject.scale.setScalar(newVal);
        if (onChangeCallback) onChangeCallback(activeObject);
    } else if (mode === 'rotate') {
        const rot = activeObject.rotation;
        const amt = (delta.x + delta.z) * 0.5;
        if (dragAxis === 'x') rot.x += amt;
        else if (dragAxis === 'y') rot.y += amt;
        else if (dragAxis === 'z') rot.z += amt;
        if (onChangeCallback) onChangeCallback(activeObject);
    }
}

function endDrag() {
    isDragging = false;
    dragAxis = null;
    if (canvas) canvas.style.cursor = 'default';
}

export default GizmoManager;
