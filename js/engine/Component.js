import { generateUUID } from './Utils.js';

export class Component {
    constructor(name = 'Component') {
        this.id = generateUUID();
        this.name = name;
        this.entity = null;
        this.enabled = true;
    }

    onAttach(entity) {
        this.entity = entity;
    }

    onStart() {}

    onUpdate(deltaTime) {}

    onDestroy() {}
}
