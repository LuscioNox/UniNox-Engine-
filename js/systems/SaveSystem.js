// ============================================================
// UniNox SaveSystem — IndexedDB (mobile storage) + localStorage
// 100% offline, works in APK & browser, no server needed
// ============================================================

const DB_NAME = 'UniNoxEngineDB';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const LS_LAST_PROJECT = 'uninox_lastProjectId';

let dbPromise = null;

function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
                db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
            }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
    return dbPromise;
}

export const SaveSystem = {

    async saveProject(project) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_PROJECTS, 'readwrite');
            const store = tx.objectStore(STORE_PROJECTS);
            project.updatedAt = Date.now();
            if (!project.id) project.id = 'proj_' + Date.now();
            store.put(project);
            tx.oncomplete = () => {
                localStorage.setItem(LS_LAST_PROJECT, project.id);
                try {
                    localStorage.setItem('uninox_scene_backup', JSON.stringify(project));
                } catch (e) { /* quota exceeded, ignore */ }
                resolve(project.id);
            };
            tx.onerror = () => reject(tx.error);
        });
    },

    async loadProject(id) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_PROJECTS, 'readonly');
            const store = tx.objectStore(STORE_PROJECTS);
            const req = store.get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    },

    async loadLastProject() {
        const lastId = localStorage.getItem(LS_LAST_PROJECT);
        if (lastId) {
            const p = await this.loadProject(lastId);
            if (p) return p;
        }
        const backup = localStorage.getItem('uninox_scene_backup');
        return backup ? JSON.parse(backup) : null;
    },

    async listProjects() {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_PROJECTS, 'readonly');
            const store = tx.objectStore(STORE_PROJECTS);
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
    },

    async deleteProject(id) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_PROJECTS, 'readwrite');
            tx.objectStore(STORE_PROJECTS).delete(id);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => reject(tx.error);
        });
    },

    exportJSON(project) {
        return JSON.stringify(project, null, 2);
    },

    importJSON(jsonStr) {
        const data = JSON.parse(jsonStr);
        data.id = 'proj_' + Date.now();
        return data;
    },

    downloadJSON(project) {
        const blob = new Blob([this.exportJSON(project)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (project.name || 'uninox_project') + '.json';
        a.click();
        URL.revokeObjectURL(url);
    }
};
