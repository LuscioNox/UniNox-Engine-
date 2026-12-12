import * as THREE from 'three';
import { generateUUID } from './Utils.js';

export class SceneGraph {
    constructor(threeScene) {
        this.scene = threeScene;
        this.nodes = new Map();
    }

    addObject(name, threeObject, type = 'mesh', parentId = null) {
        const id = generateUUID();
        
        const node = {
            id: id,
            name: name,
            type: type,
            three: threeObject,
            children: [],
            parentId: parentId,
            components: []
        };

        this.nodes.set(id, node);

        if (parentId && this.nodes.has(parentId)) {
            const parent = this.nodes.get(parentId);
            parent.children.push(id);
            parent.three.add(threeObject);
        } else {
            this.scene.add(threeObject);
        }

        // Bind id to three object for easy lookup
        threeObject.userData.editorId = id;
        return id;
    }

    removeObject(id) {
        if (!this.nodes.has(id)) return;
        const node = this.nodes.get(id);

        // Remove children recursively
        node.children.forEach(childId => this.removeObject(childId));

        // Remove from parent or scene
        if (node.parentId && this.nodes.has(node.parentId)) {
            const parent = this.nodes.get(node.parentId);
            parent.children = parent.children.filter(cid => cid !== id);
        }
        
        if (node.three.parent) {
            node.three.parent.remove(node.three);
        }

        this.nodes.delete(id);
    }

    getNode(id) {
        return this.nodes.get(id);
    }

    getAllNodes() {
        return Array.from(this.nodes.values());
    }
}
