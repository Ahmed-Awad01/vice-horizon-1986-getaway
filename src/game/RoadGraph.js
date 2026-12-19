/**
 * Deterministic 20-intersection street-grid pathfinder (BFS) for VCPD police AI.
 * Computes fast shortest street routes around city blocks, supports line-of-sight
 * shortcuts when clear, and provides tactical interception/flanking/blocking nodes.
 */
import { STREETS } from '../core/Constants.js';

const X_LINES = [...STREETS.nsCentersX, STREETS.oceanDriveX].sort((a, b) => a - b); // [-90, -30, 30, 100]
const Z_LINES = [...STREETS.ewCentersZ].sort((a, b) => a - b);                      // [-120, -60, 0, 60, 120]
const NX = X_LINES.length;
const NZ = Z_LINES.length;

function nodeId(ix, iz) {
  return iz * NX + ix;
}

function getNodePos(id) {
  const iz = Math.floor(id / NX);
  const ix = id % NX;
  return { x: X_LINES[ix], z: Z_LINES[iz], ix, iz };
}

export function findNearestRoadNode(x, z) {
  let bestIx = 0;
  let bestDx = Infinity;
  for (let i = 0; i < NX; i++) {
    const d = Math.abs(X_LINES[i] - x);
    if (d < bestDx) { bestDx = d; bestIx = i; }
  }
  let bestIz = 0;
  let bestDz = Infinity;
  for (let j = 0; j < NZ; j++) {
    const d = Math.abs(Z_LINES[j] - z);
    if (d < bestDz) { bestDz = d; bestIz = j; }
  }
  return nodeId(bestIx, bestIz);
}

/**
 * Checks if the straight segment from (x0,z0) to (x1,z1) clears all building colliders.
 */
export function hasLineOfSight(x0, z0, x1, z1, colliders, pad = 2.0) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-3) return true;
  const step = 3.2;
  const steps = Math.ceil(dist / step);
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (
        px >= c.x - c.hw - pad &&
        px <= c.x + c.hw + pad &&
        pz >= c.z - c.hd - pad &&
        pz <= c.z + c.hd + pad
      ) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Shortest-path BFS on the 4x5 road grid. Optionally avoids a penalized node to encourage
 * multi-cruiser flanking from separate streets.
 */
export function findNextStreetWaypoint(startX, startZ, goalX, goalZ, colliders, avoidNodeId = -1) {
  if (hasLineOfSight(startX, startZ, goalX, goalZ, colliders, 2.2)) {
    return { x: goalX, z: goalZ, viaGrid: false, nodeId: -1 };
  }

  const startNode = findNearestRoadNode(startX, startZ);
  const goalNode = findNearestRoadNode(goalX, goalZ);

  if (startNode === goalNode) {
    const p = getNodePos(goalNode);
    return { x: p.x, z: p.z, viaGrid: true, nodeId: goalNode };
  }

  // Run BFS using Dijkstra-like simple array (only 20 nodes, super fast).
  const dist = new Float32Array(NX * NZ);
  const prev = new Int16Array(NX * NZ);
  const visited = new Uint8Array(NX * NZ);
  dist.fill(Infinity);
  prev.fill(-1);
  dist[startNode] = 0;

  for (let iter = 0; iter < NX * NZ; iter++) {
    let u = -1;
    let bestD = Infinity;
    for (let n = 0; n < NX * NZ; n++) {
      if (!visited[n] && dist[n] < bestD) {
        bestD = dist[n];
        u = n;
      }
    }
    if (u === -1 || u === goalNode) break;
    visited[u] = 1;

    const up = getNodePos(u);
    const neighbors = [
      up.ix > 0 ? nodeId(up.ix - 1, up.iz) : -1,
      up.ix < NX - 1 ? nodeId(up.ix + 1, up.iz) : -1,
      up.iz > 0 ? nodeId(up.ix, up.iz - 1) : -1,
      up.iz < NZ - 1 ? nodeId(up.ix, up.iz + 1) : -1
    ];

    for (let k = 0; k < 4; k++) {
      const v = neighbors[k];
      if (v < 0 || visited[v]) continue;
      const vp = getNodePos(v);
      const edgeLen = Math.hypot(vp.x - up.x, vp.z - up.z);
      const penalty = v === avoidNodeId && v !== goalNode ? 65 : 0;
      const cand = dist[u] + edgeLen + penalty;
      if (cand < dist[v]) {
        dist[v] = cand;
        prev[v] = u;
      }
    }
  }

  // Reconstruct path start -> ... -> goal.
  const path = [];
  let cur = goalNode;
  while (cur !== -1 && path.length < NX * NZ + 1) {
    path.push(cur);
    if (cur === startNode) break;
    cur = prev[cur];
  }
  path.reverse();

  // If already near path[0], aim for path[1] (or further if visible) for silky corner-cutting.
  let chosen = path[0];
  for (let i = Math.min(path.length - 1, 2); i >= 0; i--) {
    const p = getNodePos(path[i]);
    if (i === 0 && Math.hypot(p.x - startX, p.z - startZ) < 10 && path.length > 1) {
      continue;
    }
    if (hasLineOfSight(startX, startZ, p.x, p.z, colliders, 2.0)) {
      chosen = path[i];
      break;
    }
    chosen = path[Math.min(1, path.length - 1)];
  }

  const target = getNodePos(chosen);
  return { x: target.x, z: target.z, viaGrid: true, nodeId: chosen };
}

/**
 * Picks an adjacent intersection ahead of the player for flanking/blocking tactics.
 */
export function getFlankTarget(playerState, side = 1, aheadMeters = 36) {
  const vx = playerState.vx ?? -Math.sin(playerState.yaw) * playerState.speed;
  const vz = playerState.vz ?? -Math.cos(playerState.yaw) * playerState.speed;
  const spd = Math.hypot(vx, vz);
  const fx = spd > 2 ? vx / spd : -Math.sin(playerState.yaw);
  const fz = spd > 2 ? vz / spd : -Math.cos(playerState.yaw);
  const rx = -fz * side;
  const rz = fx * side;
  const px = playerState.x + fx * aheadMeters + rx * 28;
  const pz = playerState.z + fz * aheadMeters + rz * 28;
  const id = findNearestRoadNode(px, pz);
  return getNodePos(id);
}

export function getBlockTarget(playerX, playerZ, escapeX, escapeZ) {
  const midX = playerX * 0.4 + escapeX * 0.6;
  const midZ = playerZ * 0.4 + escapeZ * 0.6;
  const id = findNearestRoadNode(midX, midZ);
  return getNodePos(id);
}
