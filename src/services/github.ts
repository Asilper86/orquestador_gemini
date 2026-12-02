import { GitHubIssueSummary, GitHubRepoSummary } from '../types/domain';

function buildHeaders(token: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export async function fetchGitHubRepos(
  username: string,
  token: string
): Promise<GitHubRepoSummary[]> {
  const cleanUser = username.trim();
  const cleanToken = token.trim();

  if (!cleanUser && !cleanToken) {
    throw new Error('Configura tu usuario o token de GitHub primero.');
  }

  const endpoint = cleanToken
    ? 'https://api.github.com/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator'
    : `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=updated&per_page=50`;

  const response = await fetch(endpoint, {
    headers: buildHeaders(cleanToken),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Token de GitHub inválido o caducado.');
    }
    if (response.status === 404) {
      throw new Error(`No se encontró el usuario de GitHub "${cleanUser}".`);
    }
    if (response.status === 403) {
      throw new Error('Límite de peticiones de GitHub alcanzado. Añade un Personal Access Token.');
    }
    throw new Error(`Error al conectar con GitHub (HTTP ${response.status}).`);
  }

  const rawList = (await response.json()) as Array<Record<string, unknown>>;

  return rawList.map((item) => ({
    id: Number(item.id ?? 0),
    fullName: String(item.full_name ?? ''),
    name: String(item.name ?? ''),
    description: String(item.description ?? ''),
    language: String(item.language ?? 'Multi-stack'),
    private: Boolean(item.private),
    defaultBranch: String(item.default_branch ?? 'main'),
    htmlUrl: String(item.html_url ?? ''),
    openIssuesCount: Number(item.open_issues_count ?? 0),
    updatedAt: String(item.updated_at ?? ''),
  }));
}

export async function fetchRepoIssues(
  fullName: string,
  token: string
): Promise<GitHubIssueSummary[]> {
  const cleanRepo = fullName.trim();
  if (!cleanRepo || !cleanRepo.includes('/')) {
    return [];
  }

  const response = await fetch(
    `https://api.github.com/repos/${cleanRepo}/issues?state=open&per_page=15`,
    { headers: buildHeaders(token) }
  );

  if (!response.ok) {
    throw new Error(`No se pudieron cargar issues de ${cleanRepo} (HTTP ${response.status}).`);
  }

  const rawList = (await response.json()) as Array<Record<string, unknown>>;

  return rawList
    .filter((item) => !item.pull_request)
    .map((item) => ({
      id: Number(item.id ?? 0),
      number: Number(item.number ?? 0),
      title: String(item.title ?? ''),
      body: String(item.body ?? ''),
      htmlUrl: String(item.html_url ?? ''),
      state: String(item.state ?? 'open'),
      createdAt: String(item.created_at ?? ''),
    }));
}
