// Encrypts a file for a password-protected download on the site (wind's source zip): AES-256-GCM
// with the key derived from the password by PBKDF2-SHA256, in the format that the page's
// src/wind/unlock.ts opens:
//   "CFDZ" | version 1 | PBKDF2 iterations (uint32, big-endian) | salt (16) | IV (12) | ciphertext + tag
//
//   DOWNLOAD_PASSWORD='...' node tools/encrypt-download.mjs in.zip out.zip.enc
//
// The password comes from the environment and is never written anywhere: the user keeps it.
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto } from "node:crypto";

const [input, output] = process.argv.slice(2);
const password = process.env.DOWNLOAD_PASSWORD?.trim();
if (!input || !output || !password) {
  console.error("usage: DOWNLOAD_PASSWORD=... node tools/encrypt-download.mjs in.zip out.zip.enc");
  process.exit(1);
}
const ITERATIONS = 600_000;
const { subtle } = webcrypto;
const salt = webcrypto.getRandomValues(new Uint8Array(16));
const iv = webcrypto.getRandomValues(new Uint8Array(12));
const base = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
const key = await subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const sealed = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, readFileSync(input)));
const header = new Uint8Array(4 + 1 + 4 + 16 + 12);
header.set([0x43, 0x46, 0x44, 0x5a, 1]);
new DataView(header.buffer).setUint32(5, ITERATIONS);
header.set(salt, 9);
header.set(iv, 25);
writeFileSync(output, Buffer.concat([header, sealed]));
console.log(`${output}: ${header.length + sealed.length} bytes`);
