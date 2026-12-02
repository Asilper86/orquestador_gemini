export type EngineMode = 'gemini_only' | 'gemini_claude';

export type ClaudeBridgeMode = 'claude_code_local' | 'handoff' | 'api';

export type AgentProvider = 'gemini' | 'claude';

export type AgentRole = 'orchestrator' | 'developer' | 'analyst_qa' | 'creative';

export type AgentRuntimeStatus =
  | 'idle'
  | 'walking'
  | 'working'
  | 'waiting_handoff'
  | 'done'
  | 'error';

export type SpriteMode = 'static' | 'sheet' | 'placeholder';

export interface SpriteSheetConfig {
  frameWidth: number;
  frameHeight: number;
  framesPerRow: number;
  fps: number;
  rows: {
    idle: number;
    working: number;
    walking: number;
  };
}

export interface SpriteConfig {
  mode: SpriteMode;
  src: string;
  sheet: SpriteSheetConfig;
}

export interface AgentConfig {
  id: string;
  role: AgentRole;
  roleLabel: string;
  characterName: string;
  tagline: string;
  provider: AgentProvider;
  accentColor: string;
  systemPrompt: string;
  sprite: SpriteConfig;
}

export type DepartmentId =
  | 'executive'
  | 'meeting'
  | 'engineering'
  | 'qa_lab'
  | 'lounge'
  | 'design';

export interface AgentRuntimeState {
  agentId: string;
  status: AgentRuntimeStatus;
  bubbleText: string;
  targetDepartment: DepartmentId;
  activityEmoji?: string;
  progress: number;
}

export interface OfficeChatMessage {
  id: string;
  senderName: string;
  senderType: 'user' | 'agent' | 'system';
  provider?: AgentProvider;
  department?: DepartmentId;
  text: string;
  timestamp: string;
}

export type MissionStatus = 'pending' | 'in_progress' | 'review' | 'done';

export type MissionPriority = 'low' | 'medium' | 'high';

export interface MissionLog {
  id: string;
  missionId: string;
  agentId: string;
  agentName: string;
  agentRole: AgentRole;
  provider: AgentProvider;
  level: 'info' | 'action' | 'success' | 'warning' | 'error';
  message: string;
  timestamp: string;
}

export interface Mission {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: MissionStatus;
  priority: MissionPriority;
  createdAt: string;
  updatedAt: string;
  outputMarkdown: string;
  logs: MissionLog[];
  githubIssueUrl?: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  techStack: string;
  githubRepo: string;
  githubBranch?: string;
  systemPrompt: string;
  engineMode: EngineMode;
  claudeBridgeMode: ClaudeBridgeMode;
  officeBackgroundUrl: string;
  agents: AgentConfig[];
  createdAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  icon: string;
  accent: 'cyan' | 'amber' | 'violet' | 'emerald';
  createdAt: string;
}

export interface GitHubRepoSummary {
  id: number;
  fullName: string;
  name: string;
  description: string;
  language: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
  openIssuesCount: number;
  updatedAt: string;
}

export interface GitHubIssueSummary {
  id: number;
  number: number;
  title: string;
  body: string;
  htmlUrl: string;
  state: string;
  createdAt: string;
}

export interface ConnectionsConfig {
  githubUsername: string;
  githubToken: string;
  gmailAddress: string;
  geminiAccountEmail: string;
  geminiEnabled: boolean;
  claudeLocalEnabled: boolean;
  claudeBridgeUrl: string;
}

export interface AppDataState {
  workspaces: Workspace[];
  projects: Project[];
  missions: Mission[];
  activeWorkspaceId: string;
  activeProjectId: string;
  connections: ConnectionsConfig;
}

export interface PresetSpriteOption {
  id: string;
  label: string;
  src: string;
  roleHint: AgentRole;
}
