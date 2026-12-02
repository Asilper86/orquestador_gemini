import { AgentRole, DepartmentId } from '../types/domain';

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
  labelPos: Point;
  doorNodeId: string;
  spots: Record<AgentRole, Point>;
}

export const MAP_WIDTH = 1024;
export const MAP_HEIGHT = 576;

interface GraphNode {
  id: string;
  pos: Point;
  neighbors: string[];
}

const WAYPOINT_GRAPH: Record<string, GraphNode> = {
  cor_bl: { id: 'cor_bl', pos: { x: 188, y: 306 }, neighbors: ['door_qa_lab', 'cor_tl'] },
  cor_tl: { id: 'cor_tl', pos: { x: 200, y: 306 }, neighbors: ['door_executive', 'cor_bl', 'cor_mid'] },
  cor_mid: { id: 'cor_mid', pos: { x: 510, y: 306 }, neighbors: ['door_meeting', 'door_lounge', 'cor_tl', 'cor_br'] },
  cor_br: { id: 'cor_br', pos: { x: 762, y: 306 }, neighbors: ['door_design', 'cor_mid', 'cor_tr'] },
  cor_tr: { id: 'cor_tr', pos: { x: 812, y: 306 }, neighbors: ['door_engineering', 'cor_br'] },

  door_executive: { id: 'door_executive', pos: { x: 200, y: 188 }, neighbors: ['cor_tl'] },
  door_meeting: { id: 'door_meeting', pos: { x: 508, y: 192 }, neighbors: ['cor_mid'] },
  door_engineering: { id: 'door_engineering', pos: { x: 812, y: 192 }, neighbors: ['cor_tr'] },
  door_qa_lab: { id: 'door_qa_lab', pos: { x: 188, y: 404 }, neighbors: ['cor_bl'] },
  door_lounge: { id: 'door_lounge', pos: { x: 512, y: 404 }, neighbors: ['cor_mid'] },
  door_design: { id: 'door_design', pos: { x: 762, y: 404 }, neighbors: ['cor_br'] },
};

export const DEPARTMENTS: Record<DepartmentId, DepartmentDef> = {
  executive: {
    id: 'executive',
    name: 'Dirección / Comando HQ',
    shortName: 'DIRECCIÓN',
    icon: 'fa-crown',
    accent: '#38bdf8',
    bounds: { x: 12, y: 10, w: 322, h: 202 },
    labelPos: { x: 82, y: 28 },
    doorNodeId: 'door_executive',
    spots: {
      orchestrator: { x: 170, y: 138 },
      developer: { x: 148, y: 176 },
      analyst_qa: { x: 244, y: 164 },
      creative: { x: 278, y: 146 },
    },
  },
  meeting: {
    id: 'meeting',
    name: 'Sala de Reuniones / War Room',
    shortName: 'WAR ROOM',
    icon: 'fa-people-group',
    accent: '#22d3ee',
    bounds: { x: 346, y: 10, w: 332, h: 202 },
    labelPos: { x: 422, y: 28 },
    doorNodeId: 'door_meeting',
    spots: {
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
    labelPos: { x: 768, y: 28 },
    doorNodeId: 'door_engineering',
    spots: {
      orchestrator: { x: 752, y: 164 },
      developer: { x: 820, y: 138 },
      analyst_qa: { x: 896, y: 162 },
      creative: { x: 752, y: 130 },
    },
  },
  qa_lab: {
    id: 'qa_lab',
    name: 'Laboratorio QA & Seguridad',
    shortName: 'LAB QA',
    icon: 'fa-flask',
    accent: '#fb923c',
    bounds: { x: 12, y: 360, w: 322, h: 206 },
    labelPos: { x: 78, y: 378 },
    doorNodeId: 'door_qa_lab',
    spots: {
      orchestrator: { x: 246, y: 428 },
      developer: { x: 168, y: 444 },
      analyst_qa: { x: 96, y: 452 },
      creative: { x: 214, y: 472 },
    },
  },
  lounge: {
    id: 'lounge',
    name: 'Cafetería / Break Room',
    shortName: 'CAFETERÍA',
    icon: 'fa-mug-hot',
    accent: '#10b981',
    bounds: { x: 346, y: 360, w: 332, h: 206 },
    labelPos: { x: 422, y: 378 },
    doorNodeId: 'door_lounge',
    spots: {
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
    labelPos: { x: 766, y: 378 },
    doorNodeId: 'door_design',
    spots: {
      orchestrator: { x: 788, y: 454 },
      developer: { x: 834, y: 492 },
      analyst_qa: { x: 856, y: 444 },
      creative: { x: 912, y: 474 },
    },
  },
};

export const DEPARTMENT_LIST: DepartmentDef[] = Object.values(DEPARTMENTS);

export function getDepartmentAtPoint(x: number, y: number): DepartmentId | null {
  for (const dept of DEPARTMENT_LIST) {
    const b = dept.bounds;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return dept.id;
    }
  }
  return null;
}

function findNearestNodeId(pos: Point): string {
  const dept = getDepartmentAtPoint(pos.x, pos.y);
  if (dept) {
    return DEPARTMENTS[dept].doorNodeId;
  }

  let bestId = 'cor_mid';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const node of Object.values(WAYPOINT_GRAPH)) {
    if (!node.id.startsWith('cor_')) continue;
    const dist = Math.hypot(pos.x - node.pos.x, pos.y - node.pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = node.id;
    }
  }
  return bestId;
}

function bfsNodeIds(startId: string, endId: string): string[] {
  if (startId === endId) return [startId];
  const visited = new Set<string>([startId]);
  const queue: string[][] = [[startId]];

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const node = WAYPOINT_GRAPH[current];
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
  role: AgentRole
): Point[] {
  const destination = DEPARTMENTS[targetDepartment].spots[role];
  const currentDept = getDepartmentAtPoint(fromPos.x, fromPos.y);

  if (currentDept === targetDepartment) {
    return [destination];
  }

  const startNode = findNearestNodeId(fromPos);
  const endNode = DEPARTMENTS[targetDepartment].doorNodeId;
  const nodeIds = bfsNodeIds(startNode, endNode);

  const waypoints: Point[] = nodeIds.map((id) => ({ ...WAYPOINT_GRAPH[id].pos }));
  waypoints.push({ ...destination });
  return waypoints;
}
