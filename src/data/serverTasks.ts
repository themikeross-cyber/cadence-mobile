import { apiFetch } from './apiFetch';
import { todayKey } from './dates';
import type { Task } from './types';

const PAGE_LIMIT = 100;

export function taskFromApi(item: unknown, fallbackDate = todayKey()): Task | null {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const raw = item as {
    _id?: unknown;
    id?: unknown;
    title?: unknown;
    done?: unknown;
    dueDate?: unknown;
    imageUrl?: unknown;
  };
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const id = typeof raw._id === 'string' ? raw._id : typeof raw.id === 'string' ? raw.id : '';
  if (!title || !id) {
    return null;
  }
  const scheduledDate =
    typeof raw.dueDate === 'string' && raw.dueDate.length >= 10
      ? raw.dueDate.slice(0, 10)
      : fallbackDate;
  const imageUrl =
    typeof raw.imageUrl === 'string' && raw.imageUrl.trim() ? raw.imageUrl.trim() : undefined;
  return {
    id,
    title,
    scheduledDate,
    completedDates: raw.done === true ? [scheduledDate] : [],
    repeat: 'none',
    imageUrl,
  };
}

function readPage(body: unknown) {
  if (Array.isArray(body)) {
    return { list: body, total: body.length };
  }
  if (body && typeof body === 'object' && Array.isArray((body as { tasks?: unknown }).tasks)) {
    const page = body as { tasks: unknown[]; total?: unknown };
    return {
      list: page.tasks,
      total: typeof page.total === 'number' ? page.total : page.tasks.length,
    };
  }
  return { list: [] as unknown[], total: 0 };
}

export function isNetworkFailure(error: unknown) {
  if (error instanceof Error && error.name === 'AbortError') {
    return false;
  }
  const message = error instanceof Error ? error.message.trim().toLowerCase() : '';
  return (
    !message ||
    message === 'failed to fetch' ||
    message === 'network request failed' ||
    message === 'load failed' ||
    message.includes('networkerror') ||
    message.includes('network request') ||
    message.includes('failed to fetch') ||
    message.includes('internet connection')
  );
}

export async function fetchServerTasks(signal?: AbortSignal) {
  try {
    return await readServerTasks(signal);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw error;
    }
    if (isNetworkFailure(error)) {
      throw new Error('Could not reach the server.');
    }
    throw error;
  }
}

async function readServerTasks(signal?: AbortSignal) {
  const tasks: Task[] = [];
  let page = 1;
  let seen = 0;
  let total = 0;

  do {
    const response = await apiFetch(`/tasks?limit=${PAGE_LIMIT}&page=${page}`, { signal });
    if (!response.ok) {
      let message = 'Could not load tasks.';
      try {
        const body = (await response.json()) as { error?: unknown };
        if (typeof body.error === 'string' && body.error.trim()) {
          message = body.error;
        }
      } catch {
        // The status is enough when the body is not JSON.
      }
      throw new Error(message);
    }

    const { list, total: pageTotal } = readPage(await response.json());
    total = pageTotal;
    seen += list.length;
    for (const item of list) {
      const task = taskFromApi(item);
      if (task && !tasks.some((current) => current.id === task.id)) {
        tasks.push(task);
      }
    }
    if (list.length < PAGE_LIMIT) {
      break;
    }
    page += 1;
  } while (seen < total && page <= 10);

  return tasks;
}
