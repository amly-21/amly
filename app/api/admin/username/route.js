import { z } from "zod";
import { username, sameOrigin } from "../../../../lib/rules";
import { currentAdmin } from "../../../../lib/server/auth";
import { db } from "../../../../lib/server/db";
import { apiError, readJson } from "../../../../lib/server/http";

export async function PATCH(request) {
  try {
    const id = sameOrigin(request, process.env.NEXTAUTH_URL) && await currentAdmin();
    if (!id) return Response.json({ error: "unauthorized" }, { status: 403 });
    const data = await readJson(request, z.object({ username }).strict(), 1024);
    const result = await db.admin.update({ where: { id }, data, select: { username: true } });
    return Response.json(result);
  } catch (error) {
    return apiError(error);
  }
}
