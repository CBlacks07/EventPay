import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>;

/** Mot de passe → « scrypt$sel$empreinte » (jamais stocké en clair) */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, salt64, key64] = stored.split("$");
  if (algo !== "scrypt" || !salt64 || !key64) return false;
  const expected = Buffer.from(key64, "base64");
  const key = await scryptAsync(password, Buffer.from(salt64, "base64"), expected.length);
  return timingSafeEqual(key, expected);
}

/** Code à 6 chiffres pour les agents de contrôle */
export const staffAccessCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Valeur secrète aléatoire, utilisable dans une URL ou un QR code */
export const randomToken = (bytes = 24) => randomBytes(bytes).toString("base64url");

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Compare une valeur à son empreinte sans fuite d'information par le temps de réponse */
export function matchesHash(value: string, hash: string) {
  const a = Buffer.from(sha256(value));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Numéro de commande lisible : 6 caractères sans 0/O ni 1/I */
export function orderRef() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...randomBytes(6)].map((b) => alphabet[b % alphabet.length]).join("");
}
