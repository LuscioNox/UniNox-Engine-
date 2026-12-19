// ============================================================
// UniNox AssetManager — GLB Model, Animation, Texture, Sound
// ============================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

export const AssetManager = {

    // Load GLB/GLTF model from a File object
    loadGLBFile(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            gltfLoader.load(url, (gltf) => {
                URL.revokeObjectURL(url);
                resolve(gltf); // { scene, animations }
            }, undefined, (err) => {
                URL.revokeObjectURL(url);
                reject(err);
            });
        });
    },

    // Load Texture from File object
    loadTextureFile(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            textureLoader.load(url, (tex) => {
                URL.revokeObjectURL(url);
                tex.colorSpace = THREE.SRGBColorSpace;
                resolve(tex);
            }, undefined, (err) => {
                URL.revokeObjectURL(url);
                reject(err);
            });
        });
    },

    // Load Audio from File object
    loadAudioFile(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const audio = new Audio(url);
            audio.oncanplaythrough = () => resolve({ audio, url });
            audio.onerror = (e) => reject(e);
            audio.load();
        });
    }
};
