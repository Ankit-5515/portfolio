import "server-only";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { z } from "zod";
import { contentSchema, type Content, type messageSchema } from "./content";
import type { MediaAsset, MediaType } from "./media";

export const sessionCookie = "dimension_owner";
export const sessionDuration = 60 * 60 * 12;
const passwordFile = "owner-password.txt";
export const configuredPassword = process.env.DIMENSION_OWNER_PASSWORD;
const dataDirectory = path.resolve(process.env.DIMENSION_DATA_DIR || ".dimension");
const databasePath = path.join(dataDirectory, "studio.sqlite");

let connection: DatabaseSync | undefined;

function database() {
  if (connection) return connection;
  mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(databasePath);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS documents (
        name TEXT PRIMARY KEY, body TEXT NOT NULL, version TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS revisions (
        id INTEGER PRIMARY KEY, body TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS media (
        name TEXT PRIMARY KEY, original_name TEXT NOT NULL, type TEXT NOT NULL, content BLOB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        digest TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS login_limits (
        id INTEGER PRIMARY KEY CHECK (id = 1), attempts INTEGER NOT NULL, reset_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL,
        opportunity TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS message_time ON messages(created_at);
    `);
    connection = db;
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function transact<T>(operation: (db: DatabaseSync) => T) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function prepareLocalOwner() {
  if (configuredPassword !== undefined) {
    if (configuredPassword.length < 12 || configuredPassword.length > 256) throw new Error("DIMENSION_OWNER_PASSWORD must be between 12 and 256 characters.");
    return configuredPassword;
  }
  const filename = path.join(dataDirectory, passwordFile);
  if (existsSync(filename)) return readFileSync(filename, "utf8").trim();
  mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(filename, randomBytes(24).toString("base64url") + "\n", { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (!(error instanceof Error) || (error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return readFileSync(filename, "utf8").trim();
}

function digest(value: string, password: string) {
  return createHmac("sha256", password).update(value).digest("hex");
}

export function localSignIn(password: string) {
  if (password.length < 1 || password.length > 256) return null;
  const expected = prepareLocalOwner();
  const now = Date.now();
  return transact(db => {
    const limit = db.prepare("SELECT attempts, reset_at FROM login_limits WHERE id = 1").get() as
      { attempts: number; reset_at: number } | undefined;
    if (limit && limit.reset_at > now && limit.attempts >= 12) return null;
    const equal = timingSafeEqual(Buffer.from(digest("dimension-sign-in", password)), Buffer.from(digest("dimension-sign-in", expected)));
    if (!equal) {
      const active = limit && limit.reset_at > now;
      db.prepare(`INSERT INTO login_limits VALUES (1, ?, ?)
        ON CONFLICT(id) DO UPDATE SET attempts=excluded.attempts, reset_at=excluded.reset_at`)
        .run(active ? limit.attempts + 1 : 1, active ? limit.reset_at : now + 15 * 60 * 1000);
      return null;
    }
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM login_limits").run();
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    db.prepare("INSERT INTO sessions VALUES (?, ?)").run(digest(token, expected), now + sessionDuration * 1000);
    return token;
  });
}

export function localSession(token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !existsSync(databasePath)) return false;
  return Boolean(database().prepare("SELECT 1 FROM sessions WHERE digest = ? AND expires_at > ?").get(digest(token, prepareLocalOwner()), Date.now()));
}

export function revokeLocalSession(token: string | undefined) {
  if (token && /^[a-f0-9]{64}$/.test(token) && existsSync(databasePath)) {
    database().prepare("DELETE FROM sessions WHERE digest = ?").run(digest(token, prepareLocalOwner()));
  }
}

function document(name: "draft" | "publication") {
  const row = database().prepare("SELECT body, version FROM documents WHERE name = ?").get(name) as
    { body: string; version: string } | undefined;
  return row ? { data: contentSchema.parse(JSON.parse(row.body)), version: row.version } : null;
}

export function localPublished() {
  return existsSync(databasePath) ? document("publication")?.data : undefined;
}

export function localDraft() {
  return document("draft");
}

export function saveLocalDraft(source: Content, snapshot: Content | null, expected: string | null) {
  return transact(db => {
    const current = db.prepare("SELECT version FROM documents WHERE name = 'draft'").get()?.version ?? null;
    if (current !== expected) return null;
    const version = randomUUID();
    const write = db.prepare(`INSERT INTO documents VALUES (?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET body=excluded.body, version=excluded.version`);
    const body = JSON.stringify(source);
    write.run("draft", body, version);
    if (snapshot) {
      write.run("publication", JSON.stringify(snapshot), version);
      db.prepare("INSERT INTO revisions (body, created_at) VALUES (?, ?)").run(body, new Date().toISOString());
    }
    return version;
  });
}

export function localRevisions() {
  const rows = database().prepare("SELECT id, body, created_at FROM revisions ORDER BY id DESC LIMIT 25").all() as
    Array<{ id: number; body: string; created_at: string }>;
  return rows.map(row => ({ ...row, body: contentSchema.parse(JSON.parse(row.body)) }));
}

export function localAsset(name: string, originalName: string, type: string): MediaAsset {
  return { name, originalName, type, url: `/api/media/${name}` };
}

export function saveLocalMedia(name: string, originalName: string, type: MediaType, content: Buffer) {
  database().prepare("INSERT INTO media VALUES (?, ?, ?, ?)").run(name, originalName, type, content);
  return localAsset(name, originalName, type);
}

export function localMedia() {
  const rows = database().prepare("SELECT name, original_name, type FROM media ORDER BY rowid DESC LIMIT 100").all() as
    Array<{ name: string; original_name: string; type: string }>;
  return rows.map(row => localAsset(row.name, row.original_name, row.type));
}

export function readLocalMedia(name: string) {
  if (!existsSync(databasePath)) return undefined;
  return database().prepare("SELECT original_name, type, content FROM media WHERE name = ?").get(name) as
    { original_name: string; type: MediaType; content: Uint8Array<ArrayBuffer> } | undefined;
}

export function saveLocalMessage(message: z.output<typeof messageSchema>) {
  return transact(db => {
    const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const count = Number(db.prepare("SELECT COUNT(*) AS count FROM messages WHERE created_at > ?").get(cutoff)?.count);
    if (count >= 4) return false;
    db.prepare("INSERT INTO messages (name, email, subject, opportunity, message, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(message.name, message.email, message.subject, message.opportunity, message.message, new Date().toISOString());
    return true;
  });
}

export function localMessages() {
  return database().prepare("SELECT * FROM messages ORDER BY id DESC LIMIT 100").all() as
    Array<{ id: number; name: string; email: string; subject: string; opportunity: string; message: string; created_at: string }>;
}
