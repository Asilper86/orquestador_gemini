import { AgentConfig, AgentRole, DepartmentId } from '../types/domain';

export type MapOrientation = 'landscape' | 'portrait';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DepartmentDef {
  id: DepartmentId;
  name: string;
  shortName: string;
  icon: string;
  accent: string;
  bounds: Rect;
  doorNodeId: string;
  leadSpot: Point;
  extraSpots: Point[];
  roleSpots: Record<AgentRole, Point>;
}

interface GraphNode {
  id: string;
  pos: Point;
  neighbors: string[];
}

export interface OfficeLayoutSpec {
  orientation: MapOrientation;
  width: number;
  height: number;
  entrance: Point;
  entranceNodeId: string;
  departments: Record<DepartmentId, DepartmentDef>;
  graph: Record<string, GraphNode>;
}

const LANDSCAPE_SPEC: OfficeLayoutSpec = {
  orientation: 'landscape',
  width: 1024,
  height: 576,
  entrance: { x: 26, y: 306 },
  entranceNodeId: 'cor_entrance',
  graph: {
    cor_entrance: { id: 'cor_entrance', pos: { x: 26, y: 306 }, neighbors: ['cor_bl'] },
    cor_bl: {
      id: 'cor_bl',
      pos: { x: 188, y: 306 },
      neighbors: ['cor_entrance', 'door_qa_lab', 'cor_tl'],
    },
    cor_tl: {
      id: 'cor_tl',
      pos: { x: 200, y: 306 },
      neighbors: ['door_executive', 'cor_bl', 'cor_mid'],
    },
    cor_mid: {
      id: 'cor_mid',
      pos: { x: 510, y: 306 },
      neighbors: ['door_meeting', 'door_lounge', 'cor_tl', 'cor_br'],
    },
    cor_br: {
      id: 'cor_br',
      pos: { x: 762, y: 306 },
      neighbors: ['door_design', 'cor_mid', 'cor_tr'],
    },
    cor_tr: {
      id: 'cor_tr',
      pos: { x: 812, y: 306 },
      neighbors: ['door_engineering', 'cor_br'],
    },
    door_executive: { id: 'door_executive', pos: { x: 200, y: 188 }, neighbors: ['cor_tl'] },
    door_meeting: { id: 'door_meeting', pos: { x: 508, y: 192 }, neighbors: ['cor_mid'] },
    door_engineering: { id: 'door_engineering', pos: { x: 812, y: 192 }, neighbors: ['cor_tr'] },
    door_qa_lab: { id: 'door_qa_lab', pos: { x: 188, y: 404 }, neighbors: ['cor_bl'] },
    door_lounge: { id: 'door_lounge', pos: { x: 512, y: 404 }, neighbors: ['cor_mid'] },
    door_design: { id: 'door_design', pos: { x: 762, y: 404 }, neighbors: ['cor_br'] },
  },
  departments: {
    executive: {
      id: 'executive',
      name: 'Dirección / Comando HQ',
      shortName: 'DIRECCIÓN',
      icon: 'fa-crown',
      accent: '#38bdf8',
      bounds: { x: 12, y: 10, w: 322, h: 202 },
      doorNodeId: 'door_executive',
      leadSpot: { x: 170, y: 138 },
      extraSpots: [
        { x: 126, y: 174 },
        { x: 248, y: 162 },
        { x: 286, y: 138 },
        { x: 72, y: 158 },
      ],
      roleSpots: {
        orchestrator: { x: 170, y: 138 },
        developer: { x: 126, y: 174 },
        analyst_qa: { x: 248, y: 162 },
        creative: { x: 286, y: 138 },
      },
    },
    meeting: {
      id: 'meeting',
      name: 'Sala de Reuniones / War Room',
      shortName: 'WAR ROOM',
      icon: 'fa-people-group',
      accent: '#22d3ee',
      bounds: { x: 346, y: 10, w: 332, h: 202 },
      doorNodeId: 'door_meeting',
      leadSpot: { x: 426, y: 144 },
      extraSpots: [
        { x: 484, y: 104 },
        { x: 540, y: 104 },
        { x: 596, y: 144 },
        { x: 484, y: 184 },
        { x: 544, y: 184 },
      ],
      roleSpots: {
        orchestrator: { x: 426, y: 144 },
        developer: { x: 484, y: 104 },
        analyst_qa: { x: 540, y: 104 },
        creative: { x: 596, y: 144 },
      },
    },
    engineering: {
      id: 'engineering',
      name: 'Ingeniería / Dev Lab',
      shortName: 'INGENIERÍA',
      icon: 'fa-code',
      accent: '#f59e0b',
      bounds: { x: 690, y: 10, w: 322, h: 202 },
      doorNodeId: 'door_engineering',
      leadSpot: { x: 820, y: 138 },
      extraSpots: [
        { x: 744, y: 162 },
        { x: 886, y: 168 },
        { x: 744, y: 116 },
        { x: 886, y: 122 },
      ],
      roleSpots: {
        orchestrator: { x: 744, y: 162 },
        developer: { x: 820, y: 138 },
        analyst_qa: { x: 886, y: 168 },
        creative: { x: 744, y: 116 },
      },
    },
    qa_lab: {
      id: 'qa_lab',
      name: 'Laboratorio QA & Seguridad',
      shortName: 'LAB QA',
      icon: 'fa-flask',
      accent: '#fb923c',
      bounds: { x: 12, y: 360, w: 322, h: 206 },
      doorNodeId: 'door_qa_lab',
      leadSpot: { x: 96, y: 452 },
      extraSpots: [
        { x: 168, y: 446 },
        { x: 244, y: 432 },
        { x: 214, y: 492 },
        { x: 108, y: 516 },
      ],
      roleSpots: {
        orchestrator: { x: 244, y: 432 },
        developer: { x: 168, y: 446 },
        analyst_qa: { x: 96, y: 452 },
        creative: { x: 214, y: 492 },
      },
    },
    lounge: {
      id: 'lounge',
      name: 'Cafetería / Break Room',
      shortName: 'CAFETERÍA',
      icon: 'fa-mug-hot',
      accent: '#10b981',
      bounds: { x: 346, y: 360, w: 332, h: 206 },
      doorNodeId: 'door_lounge',
      leadSpot: { x: 456, y: 462 },
      extraSpots: [
        { x: 586, y: 446 },
        { x: 556, y: 506 },
        { x: 486, y: 506 },
        { x: 416, y: 518 },
      ],
      roleSpots: {
        orchestrator: { x: 456, y: 462 },
        developer: { x: 586, y: 446 },
        analyst_qa: { x: 556, y: 506 },
        creative: { x: 486, y: 506 },
      },
    },
    design: {
      id: 'design',
      name: 'Estudio Creativo / Diseño UI',
      shortName: 'DISEÑO UI',
      icon: 'fa-palette',
      accent: '#a855f7',
      bounds: { x: 690, y: 360, w: 322, h: 206 },
      doorNodeId: 'door_design',
      leadSpot: { x: 912, y: 474 },
      extraSpots: [
        { x: 846, y: 446 },
        { x: 786, y: 462 },
        { x: 834, y: 514 },
        { x: 756, y: 514 },
      ],
      roleSpots: {
        orchestrator: { x: 786, y: 462 },
        developer: { x: 834, y: 514 },
        analyst_qa: { x: 846, y: 446 },
        creative: { x: 912, y: 474 },
      },
    },
  },
};

const PORTRAIT_SPEC: OfficeLayoutSpec = {
  orientation: 'portrait',
  width: 576,
  height: 1024,
  entrance: { x: 288, y: 984 },
  entranceNodeId: 'cor_entrance',
  graph: {
    cor_entrance: { id: 'cor_entrance', pos: { x: 288, y: 984 }, neighbors: ['cor_bot'] },
    cor_bot: {
      id: 'cor_bot',
      pos: { x: 288, y: 845 },
      neighbors: ['cor_entrance', 'door_qa_lab', 'door_lounge', 'cor_mid'],
    },
    cor_mid: {
      id: 'cor_mid',
      pos: { x: 288, y: 535 },
      neighbors: ['cor_bot', 'door_meeting', 'door_design', 'cor_top'],
    },
    cor_top: {
      id: 'cor_top',
      pos: { x: 288, y: 192 },
      neighbors: ['cor_mid', 'door_executive', 'door_engineering'],
    },
    door_executive: { id: 'door_executive', pos: { x: 194, y: 192 }, neighbors: ['cor_top'] },
    door_engineering: { id: 'door_engineering', pos: { x: 382, y: 192 }, neighbors: ['cor_top'] },
    door_meeting: { id: 'door_meeting', pos: { x: 194, y: 535 }, neighbors: ['cor_mid'] },
    door_design: { id: 'door_design', pos: { x: 382, y: 535 }, neighbors: ['cor_mid'] },
    door_qa_lab: { id: 'door_qa_lab', pos: { x: 194, y: 845 }, neighbors: ['cor_bot'] },
    door_lounge: { id: 'door_lounge', pos: { x: 382, y: 845 }, neighbors: ['cor_bot'] },
  },
  departments: {
    executive: {
      id: 'executive',
      name: 'Dirección / Comando HQ',
      shortName: 'DIRECCIÓN',
      icon: 'fa-crown',
      accent: '#38bdf8',
      bounds: { x: 12, y: 12, w: 204, h: 314 },
      doorNodeId: 'door_executive',
      leadSpot: { x: 102, y: 170 },
      extraSpots: [
        { x: 118, y: 266 },
        { x: 168, y: 224 },
        { x: 74, y: 244 },
      ],
      roleSpots: {
        orchestrator: { x: 102, y: 170 },
        developer: { x: 118, y: 266 },
        analyst_qa: { x: 168, y: 224 },
        creative: { x: 74, y: 244 },
      },
    },
    engineering: {
      id: 'engineering',
      name: 'Ingeniería / Dev Lab',
      shortName: 'INGENIERÍA',
      icon: 'fa-code',
      accent: '#f59e0b',
      bounds: { x: 360, y: 12, w: 204, h: 314 },
      doorNodeId: 'door_engineering',
      leadSpot: { x: 496, y: 264 },
      extraSpots: [
        { x: 422, y: 222 },
        { x: 438, y: 160 },
        { x: 412, y: 282 },
      ],
      roleSpots: {
        orchestrator: { x: 422, y: 222 },
        developer: { x: 496, y: 264 },
        analyst_qa: { x: 438, y: 160 },
        creative: { x: 412, y: 282 },
      },
    },
    meeting: {
      id: 'meeting',
      name: 'Sala de Reuniones / War Room',
      shortName: 'WAR ROOM',
      icon: 'fa-people-group',
      accent: '#22d3ee',
      bounds: { x: 12, y: 342, w: 204, h: 322 },
      doorNodeId: 'door_meeting',
      leadSpot: { x: 114, y: 444 },
      extraSpots: [
        { x: 64, y: 516 },
        { x: 164, y: 516 },
        { x: 114, y: 598 },
        { x: 66, y: 582 },
      ],
      roleSpots: {
        orchestrator: { x: 114, y: 444 },
        developer: { x: 64, y: 516 },
        analyst_qa: { x: 164, y: 516 },
        creative: { x: 114, y: 598 },
      },
    },
    design: {
      id: 'design',
      name: 'Estudio Creativo / Diseño UI',
      shortName: 'DISEÑO UI',
      icon: 'fa-palette',
      accent: '#a855f7',
      bounds: { x: 360, y: 342, w: 204, h: 322 },
      doorNodeId: 'door_design',
      leadSpot: { x: 468, y: 514 },
      extraSpots: [
        { x: 416, y: 472 },
        { x: 416, y: 576 },
        { x: 478, y: 604 },
      ],
      roleSpots: {
        orchestrator: { x: 416, y: 472 },
        developer: { x: 416, y: 576 },
        analyst_qa: { x: 478, y: 604 },
        creative: { x: 468, y: 514 },
      },
    },
    qa_lab: {
      id: 'qa_lab',
      name: 'Laboratorio QA & Seguridad',
      shortName: 'LAB QA',
      icon: 'fa-flask',
      accent: '#fb923c',
      bounds: { x: 12, y: 680, w: 204, h: 332 },
      doorNodeId: 'door_qa_lab',
      leadSpot: { x: 112, y: 794 },
      extraSpots: [
        { x: 158, y: 868 },
        { x: 96, y: 886 },
        { x: 166, y: 944 },
      ],
      roleSpots: {
        orchestrator: { x: 158, y: 868 },
        developer: { x: 96, y: 886 },
        analyst_qa: { x: 112, y: 794 },
        creative: { x: 166, y: 944 },
      },
    },
    lounge: {
      id: 'lounge',
      name: 'Cafetería / Break Room',
      shortName: 'CAFETERÍA',
      icon: 'fa-mug-hot',
      accent: '#10b981',
      bounds: { x: 360, y: 680, w: 204, h: 332 },
      doorNodeId: 'door_lounge',
      leadSpot: { x: 446, y: 822 },
      extraSpots: [
        { x: 518, y: 826 },
        { x: 454, y: 916 },
        { x: 512, y: 896 },
      ],
      roleSpots: {
        orchestrator: { x: 446, y: 822 },
        developer: { x: 518, y: 826 },
        analyst_qa: { x: 454, y: 916 },
        creative: { x: 512, y: 896 },
      },
    },
  },
};

export function getLayoutSpec(orientation: MapOrientation): OfficeLayoutSpec {
  return orientation === 'portrait' ? PORTRAIT_SPEC : LANDSCAPE_SPEC;
}

export const DEPARTMENTS: Record<DepartmentId, DepartmentDef> = LANDSCAPE_SPEC.departments;
export const DEPARTMENT_LIST: DepartmentDef[] = Object.values(LANDSCAPE_SPEC.departments);

export function getDepartmentAtPoint(
  x: number,
  y: number,
  spec: OfficeLayoutSpec = LANDSCAPE_SPEC
): DepartmentId | null {
  for (const dept of Object.values(spec.departments)) {
    const b = dept.bounds;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return dept.id;
    }
  }
  return null;
}

export function getSpotForAgent(
  agent: AgentConfig,
  department: DepartmentId,
  slotIndex: number,
  spec: OfficeLayoutSpec = LANDSCAPE_SPEC
): Point {
  const def = spec.departments[department];
  if (agent.isCore) {
    return def.roleSpots[agent.role];
  }
  const pool = def.extraSpots;
  return pool[slotIndex % pool.length] ?? def.leadSpot;
}

function findNearestNodeId(pos: Point, spec: OfficeLayoutSpec): string {
  const dept = getDepartmentAtPoint(pos.x, pos.y, spec);
  if (dept) {
    return spec.departments[dept].doorNodeId;
  }

  let bestId = spec.entranceNodeId;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const node of Object.values(spec.graph)) {
    if (!node.id.startsWith('cor_')) continue;
    const dist = Math.hypot(pos.x - node.pos.x, pos.y - node.pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = node.id;
    }
  }
  return bestId;
}

function bfsNodeIds(
  startId: string,
  endId: string,
  spec: OfficeLayoutSpec
): string[] {
  if (startId === endId) return [startId];
  const visited = new Set<string>([startId]);
  const queue: string[][] = [[startId]];

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const node = spec.graph[current];
    if (!node) continue;

    for (const nextId of node.neighbors) {
      if (nextId === endId) {
        return [...path, nextId];
      }
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }
  return [endId];
}

export function buildDoorToDoorPath(
  fromPos: Point,
  targetDepartment: DepartmentId,
  destination: Point,
  spec: OfficeLayoutSpec = LANDSCAPE_SPEC
): Point[] {
  const currentDept = getDepartmentAtPoint(fromPos.x, fromPos.y, spec);
  if (currentDept === targetDepartment) {
    return [{ ...destination }];
  }

  const startNode = findNearestNodeId(fromPos, spec);
  const endNode = spec.departments[targetDepartment].doorNodeId;
  const nodeIds = bfsNodeIds(startNode, endNode, spec);

  const waypoints: Point[] = nodeIds.map((id) => ({ ...spec.graph[id].pos }));
  waypoints.push({ ...destination });
  return waypoints;
}

export function buildExitOfficePath(
  fromPos: Point,
  spec: OfficeLayoutSpec = LANDSCAPE_SPEC
): Point[] {
  const startNode = findNearestNodeId(fromPos, spec);
  const nodeIds = bfsNodeIds(startNode, spec.entranceNodeId, spec);
  return nodeIds.map((id) => ({ ...spec.graph[id].pos }));
}
