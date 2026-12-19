// ============================================================
// UniNox CityBuilder
// Snap-to-Grid · Road End Snapping · Car Direction · Land Height
// ============================================================

import * as THREE from 'three';

const CFG = {
    gridSize: 1,
    roadSnapRadius: 2.5,       // nearest road end dhoondhne ka radius
    roadSnapAngle: Math.PI / 4, // 45° tolerance for alignment
    landY: 0                   // base land height
};

let snapEnabled = true;
let gridSize = CFG.gridSize;

// ============================================================
// PUBLIC API
// ============================================================
export const CityBuilder = {

    setSnap(enabled) {
        snapEnabled = !!enabled;
    },

    isSnapEnabled() {
        return snapEnabled;
    },

    setGridSize(size) {
        gridSize = Math.max(0.25, parseFloat(size) || 1);
    },

    getGridSize() {
        return gridSize;
    },

    /**
     * Vector ko grid par snap karo (XZ plane)
     */
    snap(vec) {
        if (!snapEnabled) return vec;
        const out = vec.clone();
        out.x = Math.round(out.x / gridSize) * gridSize;
        out.z = Math.round(out.z / gridSize) * gridSize;
        out.y = CFG.landY;
        return out;
    },

    /**
     * Object ko land height par bithao
     */
    placeOnLand(objThree) {
        if (!objThree) return;
        objThree.position.y = CFG.landY;
    },

    /**
     * Road object ke nearest end point dhoondo
     * Roads are assumed to be aligned along X or Z axis
     */
    findNearestRoadEnd(pos, roadObjects) {
        if (!roadObjects || roadObjects.length === 0) return null;
        let best = null;
        let bestDist = CFG.roadSnapRadius;

        roadObjects.forEach(r => {
            const rPos = new THREE.Vector3();
            r.getWorldPosition(rPos);
            const rot = r.rotation.y;

            // Approx road half-length (6m road default -> half = 3)
            const halfLen = 3;
            const dir = new THREE.Vector3(Math.cos(rot), 0, -Math.sin(rot));

            const end1 = rPos.clone().addScaledVector(dir, halfLen);
            const end2 = rPos.clone().addScaledVector(dir, -halfLen);

            [end1, end2].forEach(end => {
                const d = end.distanceTo(pos);
                if (d < bestDist) {
                    bestDist = d;
                    best = { point: end, road: r, angle: rot };
                }
            });
        });
        return best;
    },

    /**
     * Road align karo nearest road ke saath
     */
    snapRoadToNearest(newRoad, roadObjects) {
        if (!newRoad || !roadObjects || roadObjects.length === 0) return false;
        const pos = new THREE.Vector3();
        newRoad.getWorldPosition(pos);
        const near = this.findNearestRoadEnd(pos, roadObjects);

        if (near) {
            newRoad.position.set(near.point.x, CFG.landY, near.point.z);
            // Align angle
            newRoad.rotation.y = near.angle;
            return true;
        }
        return false;
    },

    /**
     * Car ko road ki direction me align karo
     */
    snapCarToRoad(carObj, roadObjects) {
        if (!carObj || !roadObjects || roadObjects.length === 0) return false;
        const carPos = new THREE.Vector3();
        carObj.getWorldPosition(carPos);
        const near = this.findNearestRoadEnd(carPos, roadObjects);
        if (near) {
            carObj.position.set(near.point.x, CFG.landY, near.point.z);
            carObj.rotation.y = near.angle;
            return true;
        }
        return false;
    },

    /**
     * Building placement validation (thoda check ke liye)
     */
    canPlaceBuilding(pos, existingBuildings, minDistance = 4) {
        if (!existingBuildings || existingBuildings.length === 0) return true;
        for (const b of existingBuildings) {
            const bp = new THREE.Vector3();
            b.getWorldPosition(bp);
            if (bp.distanceTo(pos) < minDistance) return false;
        }
        return true;
    },

    /**
     * Quick road line banao — given start pos, direction, count
     * Returns array of positions
     */
    generateRoadLine(startPos, angle, count, roadLength = 6) {
        const positions = [];
        const dir = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
        for (let i = 0; i < count; i++) {
            const p = startPos.clone().addScaledVector(dir, i * roadLength);
            positions.push(this.snap(p));
        }
        return positions;
    },

    /**
     * Bulk buildings place karo (random but snap-based)
     */
    generateBuildingGrid(centerPos, rows, cols, spacing = 8) {
        const positions = [];
        const startX = centerPos.x - (cols - 1) * spacing / 2;
        const startZ = centerPos.z - (rows - 1) * spacing / 2;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const p = new THREE.Vector3(
                    startX + c * spacing,
                    CFG.landY,
                    startZ + r * spacing
                );
                positions.push(this.snap(p));
            }
        }
        return positions;
    }
};

export default CityBuilder;
