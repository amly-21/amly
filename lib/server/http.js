import "server-only";

export class RequestError extends Error {
  constructor(code, status, fields) {
    super(code);
    this.fields = fields;
    this.code = code;
    this.status = status;
  }
}
export const invalid = () => new RequestError("invalid", 400);
export const missing = () => new RequestError("missing", 404);
export const conflict = () => new RequestError("conflict", 409);

export async function readBody(request, limit) {
  if (!request.body || Number(request.headers.get("content-length")) > limit) {
    throw new RequestError("limit", 413);
  }
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new RequestError("limit", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, length);
}

export async function readJson(request, schema, limit = 128 * 1024) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw invalid();
  const buffer = await readBody(request, limit);
  let value;
  try {
    value = JSON.parse(buffer.toString("utf8"));
  } catch {
    throw invalid();
  }
  const result = schema.safeParse(value);
  if (!result.success) throw invalid();
  return result.data;
}

export function apiError(error) {
  if (error instanceof RequestError) return Response.json({ error: error.code, fields: error.fields }, { status: error.status });
  if (error?.code === "P2002" || error?.code === "P2034") return apiError(conflict());
  if (error?.code === "P2025") return apiError(missing());
  return Response.json({ error: "unavailable" }, { status: 503 });
}
