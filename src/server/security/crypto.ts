import {
    createCipheriv,
    createDecipheriv,
    hkdfSync,
    randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

export function deriveKey(secret: string, info: string): Buffer {
    return Buffer.from(hkdfSync("sha256", secret, "", info, KEY_LENGTH));
}

export function seal(plaintext: string, key: Buffer): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, key, iv, {
        authTagLength: AUTH_TAG_LENGTH,
    });

    const ciphertext = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    return [
        iv.toString("base64url"),
        tag.toString("base64url"),
        ciphertext.toString("base64url"),
    ].join(".");
}

export function unseal(token: string, key: Buffer): string | null {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [ivB64, tagB64, cipherB64] = parts;
    if (!ivB64 || !tagB64 || !cipherB64) return null;

    try {
        const iv = Buffer.from(ivB64, "base64url");
        const tag = Buffer.from(tagB64, "base64url");
        const ciphertext = Buffer.from(cipherB64, "base64url");

        if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH) {
            return null;
        }

        const decipher = createDecipheriv(ALGORITHM, key, iv, {
            authTagLength: AUTH_TAG_LENGTH,
        });
        decipher.setAuthTag(tag);

        return Buffer.concat([
            decipher.update(ciphertext),
            decipher.final(),
        ]).toString("utf8");
    } catch {
        return null;
    }
}