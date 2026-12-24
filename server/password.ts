import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scrypt = promisify(_scrypt);
const KEY_LENGTH = 64;

// Pass 56 (C5.9): the password the auth bootstrap gives the first admin and
// the demo logins on a dev boot. It is in the repository, so it is nobody's
// secret: it can never be chosen as a new password, and a production boot
// neither creates a login with it nor lets one sign in with it.
export const SETUP_PASSWORD = "ChangeMe123!";

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
  return `${salt}.${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hashHex] = stored.split(".");
  if (!salt || !hashHex) {
    return false;
  }

  const storedBuffer = Buffer.from(hashHex, "hex");
  const derivedKey = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
  if (storedBuffer.length !== derivedKey.length) {
    return false;
  }

  return timingSafeEqual(storedBuffer, derivedKey);
}

/** A hash of 32 random bytes nobody has: the row's login cannot work until a password is set. */
export async function unusablePasswordHash(): Promise<string> {
  return hashPassword(randomBytes(32).toString("hex"));
}
