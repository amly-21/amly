import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = await derive(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  const [salt, hex] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  const actual = await derive(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hex, "hex")) && Boolean(stored);
}
