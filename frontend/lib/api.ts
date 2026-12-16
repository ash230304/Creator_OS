import { getToken, clearToken } from './auth';
import type {
  AuthResponse,
  Project,
  Script,
  GenerateScriptRequest,
  Video,
  ProcessingJob,
  Clip,
  Transcript,
} from './types';

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080') + '/api/v1';
function checkSession(res: Response) {
  if (res.status === 401 && getToken()) {
    clearToken();
    window.location.replace('/auth');
    throw new Error('Session expired. Please sign in again.');
  }
}

export async function media(path: string, edit?: object): Promise<Blob> {
  const res = await fetch(BASE + path, {
    method: edit ? 'POST' : 'GET',
    headers: {Authorization: 'Bearer ' + getToken(), ...(edit ? {'Content-Type':'application/json'} : {})},
    body: edit ? JSON.stringify(edit) : undefined
  });
  checkSession(res);
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || 'Media unavailable');
  return res.blob();
}

export function saveFile(data: Blob, name: string) {
  const href = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  checkSession(res);
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({message: 'Request failed (' + res.status + ')'}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Request failed');
  }
  return data.data as T;
}

/** Multipart upload — no Content-Type header (browser sets boundary automatically) */
export async function upload<T>(path: string, formData: FormData): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  checkSession(res);
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({message: 'Request failed (' + res.status + ')'}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Upload failed');
  }
  return data.data as T;
}

export const api = {
  auth: {
    register: (body: { name: string; email: string; password: string }) =>
      request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },

  projects: {
    list: () => request<Project[]>('/projects'),
    create: (body: { name: string; platform: string; description?: string }) =>
      request<Project>('/projects', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      request<void>(`/projects/${id}`, { method: 'DELETE' }),
  },

  scripts: {
    generate: (body: GenerateScriptRequest) =>
      request<Script>('/scripts/generate', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    forProject: (projectId: string) =>
      request<Script[]>(`/scripts/project/${projectId}`),
  },

  videos: {
    /** Upload a video file (multipart/form-data) to a project */
    upload: (projectId: string, file: File) => {
      const form = new FormData();
      form.append('projectId', projectId);
      form.append('file', file);
      return upload<Video>('/videos', form);
    },
    forProject: (projectId: string) =>
      request<Video[]>(`/videos/project/${projectId}`),
    getById: (videoId: string) =>
      request<Video>(`/videos/${videoId}`),
    delete: (videoId: string) =>
      request<void>(`/videos/${videoId}`, { method: 'DELETE' }),
  },

  studio: {
    settings: () => request<{template:boolean, local:boolean}>('/studio'),
    revisions: (id: string) => request<string[]>('/videos/' + id + '/edits'),
    save: (id: string, edit: object) => request<void>('/videos/' + id + '/edits', {method:'POST', body:JSON.stringify(edit)}),
  },
  processing: {
    latest: (id: string) => request<ProcessingJob | null>('/videos/' + id + '/latest-job'),
    /** Trigger async processing pipeline for a video — returns a job */
    start: (videoId: string) =>
      request<ProcessingJob>(`/videos/${videoId}/process`, { method: 'POST' }),
    /** Poll job status */
    getJob: (jobId: string) =>
      request<ProcessingJob>(`/jobs/${jobId}`),
  },

  clips: {
    forVideo: (videoId: string) =>
      request<Clip[]>(`/videos/${videoId}/clips`),
    getById: (clipId: string) =>
      request<Clip>(`/clips/${clipId}`),
  },

  transcript: {
    forVideo: (videoId: string) =>
      request<Transcript>(`/videos/${videoId}/transcript`),
  },
};
