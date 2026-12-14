export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function parse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({ error: "server_error" }))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error || "server_error");
  return data as T;
}

async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return parse<T>(res);
}

export const api = {
  get: <T>(url: string) => fetch(url, { credentials: "include" }).then((res) => parse<T>(res)),
  post: <T>(url: string, body?: unknown) => send<T>(url, "POST", body ?? {}),
  patch: <T>(url: string, body?: unknown) => send<T>(url, "PATCH", body ?? {}),
  put: <T>(url: string, body?: unknown) => send<T>(url, "PUT", body ?? {}),
  del: <T>(url: string) => send<T>(url, "DELETE"),
  upload: async (file: File) => {
    const res = await fetch("/api/upload", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/octet-stream", "X-Filename": file.name },
      body: file,
    });
    return parse<{ path: string }>(res);
  },
};
