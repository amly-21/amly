import "server-only";
import { createHash } from "node:crypto";
import { getServerSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { adminIdentity, loginCredentials } from "../rules";
import { verifyPassword } from "../password";
import { db } from "./db";

async function allowAttempt(email) {
  const now = new Date();
  const expires = new Date(now.getTime() + 15 * 60_000);
  const emailKey = createHash("sha256").update(email).digest("hex");
  return db.$transaction(async (tx) => {
    const results = [];
    for (const key of ["global", emailKey]) {
      const [row] = await tx.$queryRaw`
        INSERT INTO "LoginRate" ("key", "attempts", "expiresAt") VALUES (${key}, 1, ${expires})
        ON CONFLICT ("key") DO UPDATE SET
          "attempts" = CASE WHEN "LoginRate"."expiresAt" <= ${now} THEN 1 ELSE LEAST("LoginRate"."attempts" + 1, 1000) END,
          "expiresAt" = CASE WHEN "LoginRate"."expiresAt" <= ${now} THEN ${expires} ELSE "LoginRate"."expiresAt" END
        RETURNING "attempts"
      `;
      results.push(row.attempts);
      if (results[0] > 100) return false;
      if (key === "global" && row.attempts === 1) {
        await tx.loginRate.deleteMany({ where: { expiresAt: { lte: now } } });
      }
    }
    return results[1] <= 8;
  });
}

export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  pages: { signIn: "/admin/login/", error: "/admin/login/" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [Credentials({
    credentials: { identifier: { type: "text" }, password: { type: "password" } },
    async authorize(input) {
      const parsed = loginCredentials.safeParse({
        identifier: input?.identifier ?? input?.email, password: input?.password,
      });
      if (!parsed.success) return null;
      const { identifier, password } = parsed.data;
      try {
        const admin = await db.admin.findUnique({
          where: identifier.includes("@") ? { email: identifier } : { username: identifier },
        });
        if (!(await allowAttempt(admin?.email ?? identifier))) return null;
        return (await verifyPassword(password, admin?.passwordHash)) && admin
          ? { id: admin.id, email: admin.email, version: admin.updatedAt.toISOString() }
          : null;
      } catch {
        return null;
      }
    },
  })],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.version = user.version;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub;
      session.user.version = token.version;
      return session;
    },
  },
};

export async function currentAdmin() {
  if (!process.env.NEXTAUTH_SECRET) return null;
  const session = await getServerSession(authOptions);
  const id = adminIdentity(session);
  if (!id) return null;
  const admin = await db.admin.findUnique({ where: { id }, select: { id: true, updatedAt: true } });
  return admin?.updatedAt.toISOString() === session.user.version ? admin.id : null;
}
