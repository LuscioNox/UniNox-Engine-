// ============================================================
// UniNox PlayerController
// Play mode: Walk / Run / Jump + Third/First Person Camera
// Supports: Keyboard (WASD) + Mobile D-pad + Mouse/Touch look
// ============================================================

import * as THREE from 'three';

const CFG = {
    walkSpeed: 4.5,
    runSpeed: 9.0,
    jumpForce: 8.5,
    gravity: -22,
    playerHeight: 1.8,
    playerRadius: 0.4,
    cameraDistance: 5.5,
    cameraHeight: 2.4,
    mouseSensitivity: 0.0025,
    touchSensitivity: 0.005,
    smoothing: 12
};

let scene, camera, renderer, canvas;
let playerGroup = null;
let playerModel = null;
let isPlaying = false;
let isFirstPerson = false;

// Movement state
const velocity = new THREE.Vector3();
let isGrounded = true;
let yaw = 0;
let pitch = 0;
let keys = {};

// Input from mobile D-pad (set by MobileControls module)
let mobileMove = { x: 0, z: 0 };
let mobileJump = false;
let mobileRun = false;

// Temp vectors
const forward = new THREE.Vector3();
const right = new THREE.Vector3();

// Callbacks
let onPositionChange = null;

// ============================================================
// PLAYER MODEL (procedural humanoid - capsule + head)
// ============================================================
function buildPlayerModel() {
    const g = new THREE.Group();

    // Body (capsule-ish)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.9, 8, 16), bodyMat);
    body.position.y = 0.9;
    body.castShadow = true;
    g.add(body);

    // Head
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf2c28f, roughness: 0.8 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), headMat);
    head.position.y = 1.85;
    head.castShadow = true;
    g.add(head);

    // Eyes (simple markers)
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
    eyeL.position.set(-0.1, 1.9, 0.25);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    g.add(eyeL, eyeR);

    return g;
}

// ============================================================
// PUBLIC API
// ============================================================
export const PlayerController = {

    init(threeScene, cam, rend, canvasEl) {
        scene = threeScene;
        camera = cam;
        renderer = rend;
        canvas = canvasEl;

        bindKeyboard();
        bindLookEvents();
        return this;
    },

    /**
     * Play mode start karo
     */
    start() {
        if (isPlaying) return;
        isPlaying = true;

        // Player spawn karo
        if (!playerGroup) {
            playerGroup = buildPlayerModel();
            playerGroup.position.set(0, 0, 0);
            scene.add(playerGroup);
        }

        // Camera ko third-person set karo
        isFirstPerson = false;
        yaw = 0;
        pitch = 0;
        velocity.set(0, 0, 0);

        if (canvas) canvas.style.cursor = 'crosshair';
    },

    /**
     * Play mode stop karo (editor camera wapas)
     */
    stop() {
        if (!isPlaying) return;
        isPlaying = false;
        if (canvas) canvas.style.cursor = 'default';
    },

    /**
     * First/Third person toggle
     */
    toggleView() {
        isFirstPerson = !isFirstPerson;
    },

    /**
     * Mobile D-pad se input set karo (MobileControls se call)
     */
    setMobileInput(x, z) {
        mobileMove.x = x;
        mobileMove.z = z;
    },

    setMobileJump(val) {
        mobileJump = !!val;
    },

    setMobileRun(val) {
        mobileRun = !!val;
    },

    isPlaying() {
        return isPlaying;
    },

    getPlayer() {
        return playerGroup;
    },

    getPlayerPosition() {
        return playerGroup ? playerGroup.position.clone() : new THREE.Vector3();
    },

    setPlayerPosition(x, y, z) {
        if (playerGroup) playerGroup.position.set(x, y, z);
    },

    onPositionChange(cb) {
        onPositionChange = cb;
    },

    /**
     * Har frame update
     */
    update(dt) {
        if (!isPlaying || !playerGroup) return;

        // --- Compute input direction ---
        let inputX = mobileMove.x;
        let inputZ = mobileMove.z;

        if (keys['KeyW'] || keys['ArrowUp']) inputZ = -1;
        if (keys['KeyS'] || keys['ArrowDown']) inputZ = 1;
        if (keys['KeyA'] || keys['ArrowLeft']) inputX = -1;
        if (keys['KeyD'] || keys['ArrowRight']) inputX = 1;

        const running = mobileRun || keys['ShiftLeft'] || keys['ShiftRight'];
        const speed = running ? CFG.runSpeed : CFG.walkSpeed;

        // Forward/right vectors based on yaw
        forward.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(-1);
        right.set(Math.cos(yaw), 0, -Math.sin(yaw));

        const moveDir = new THREE.Vector3();
        moveDir.addScaledVector(forward, -inputZ);
        moveDir.addScaledVector(right, inputX);

        if (moveDir.lengthSq() > 0) {
            moveDir.normalize();
            velocity.x = moveDir.x * speed;
            velocity.z = moveDir.z * speed;
        } else {
            velocity.x *= 0.8;
            velocity.z *= 0.8;
        }

        // Jump / Gravity
        if ((mobileJump || keys['Space']) && isGrounded) {
            velocity.y = CFG.jumpForce;
            isGrounded = false;
        }
        velocity.y += CFG.gravity * dt;

        // Apply movement
        playerGroup.position.x += velocity.x * dt;
        playerGroup.position.z += velocity.z * dt;
        playerGroup.position.y += velocity.y * dt;

        // Ground collision
        if (playerGroup.position.y <= 0) {
            playerGroup.position.y = 0;
            velocity.y = 0;
            isGrounded = true;
        }

        // Rotate model towards movement direction
        if (moveDir.lengthSq() > 0.01) {
            const targetAngle = Math.atan2(moveDir.x, moveDir.z);
            playerGroup.rotation.y = targetAngle;
        }

        // Update camera
        updateCamera(dt);

        if (onPositionChange) {
            onPositionChange(playerGroup.position);
        }
    },

    /**
     * Cleanup (stop ke baad optional)
     */
    dispose() {
        if (playerGroup && playerGroup.parent) {
            playerGroup.parent.remove(playerGroup);
        }
        playerGroup = null;
        isPlaying = false;
    }
};

// ============================================================
// CAMERA FOLLOW
// ============================================================
function updateCamera(dt) {
    if (!playerGroup || !camera) return;

    const headPos = new THREE.Vector3(
        playerGroup.position.x,
        playerGroup.position.y + 1.6,
        playerGroup.position.z
    );

    if (isFirstPerson) {
        camera.position.copy(headPos);
        const lookDir = new THREE.Vector3(
            Math.sin(yaw) * Math.cos(pitch),
            Math.sin(pitch),
            Math.cos(yaw) * Math.cos(pitch)
        ).multiplyScalar(-1);
        camera.lookAt(headPos.clone().add(lookDir));
    } else {
        // Third-person orbit
        const camDir = new THREE.Vector3(
            Math.sin(yaw) * Math.cos(pitch),
            Math.sin(pitch) + 0.35,
            Math.cos(yaw) * Math.cos(pitch)
        );
        const targetPos = headPos.clone().addScaledVector(camDir, CFG.cameraDistance);
        targetPos.y = Math.max(0.5, targetPos.y);

        // Smooth follow
        camera.position.lerp(targetPos, Math.min(1, dt * CFG.smoothing));
        camera.lookAt(headPos);
    }
}

// ============================================================
// KEYBOARD INPUT
// ============================================================
function bindKeyboard() {
    window.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (e.code === 'KeyV' && isPlaying) PlayerController.toggleView();
    });
    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });
}

// ============================================================
// MOUSE / TOUCH LOOK (camera rotate)
// ============================================================
function bindLookEvents() {
    if (!canvas) return;

    let isLooking = false;
    let lastX = 0;
    let lastY = 0;

    const startLook = (x, y) => {
        isLooking = true;
        lastX = x;
        lastY = y;
    };
    const moveLook = (x, y, sens) => {
        if (!isLooking) return;
        const dx = x - lastX;
        const dy = y - lastY;
        lastX = x;
        lastY = y;
        yaw -= dx * sens;
        pitch -= dy * sens;
        pitch = Math.max(-1.2, Math.min(1.2, pitch));
    };
    const endLook = () => { isLooking = false; };

    // Mouse - right button drag for camera look
    canvas.addEventListener('mousedown', (e) => {
        if (!isPlaying) return;
        if (e.button === 2 || (e.button === 0 && isFirstPerson)) {
            e.preventDefault();
            startLook(e.clientX, e.clientY);
        }
    });
    window.addEventListener('mousemove', (e) => {
        if (isPlaying) moveLook(e.clientX, e.clientY, CFG.mouseSensitivity);
    });
    window.addEventListener('mouseup', endLook);

    canvas.addEventListener('contextmenu', (e) => {
        if (isPlaying) e.preventDefault();
    });

    // Touch - right half of screen drag for camera look
    canvas.addEventListener('touchstart', (e) => {
        if (!isPlaying) return;
        const t = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        if (t.clientX - rect.left > rect.width * 0.5) {
            startLook(t.clientX, t.clientY);
        }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
        if (!isPlaying || !isLooking) return;
        const t = e.touches[0];
        moveLook(t.clientX, t.clientY, CFG.touchSensitivity);
    }, { passive: true });

    canvas.addEventListener('touchend', endLook);
}

export default PlayerController;
