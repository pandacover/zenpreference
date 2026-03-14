import { Database } from "bun:sqlite";
import { embed, embedMany, cosineSimilarity } from "ai";
import type { EmbeddingModel } from "ai";
import { mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Preference, PreferenceStoreConfig, RetrievedPreference } from "./preference-types.ts";
import { extractKeyFromQuery } from "./routing.ts";

const TABLE = "preferences";
const DEFAULT_FILE = "./.preferences.db";
const DEFAULT_KNOWN_KEYS = ["theme", "packageManager", "language", "runtime", "framework"];
const DEFAULT_TOP_K = 5;

interface PreferenceRow {
  key: string;
  value: string;
  category: string;
  content: string;
  embedding: string;
}

export class PreferenceStore {
  private db: Database | null = null;
  private readonly embeddingModel: EmbeddingModel;
  private readonly filePath: string;
  private readonly knownKeys: string[];
  private readonly lazyLoad: boolean;
  private readonly topK: number;

  constructor(config: PreferenceStoreConfig) {
    this.embeddingModel = config.embeddingModel;
    const filePath = config.filePath ?? DEFAULT_FILE;
    this.filePath = filePath === ":memory:" ? filePath : resolve(filePath);
    this.knownKeys = config.knownKeys ?? DEFAULT_KNOWN_KEYS;
    this.lazyLoad = config.lazyLoad ?? false;
    this.topK = DEFAULT_TOP_K;
    if (!this.lazyLoad) {
      this.ensureOpen();
    }
  }

  private ensureOpen(): Database {
    if (this.db == null) {
      if (this.filePath !== ":memory:") {
        const dir = dirname(this.filePath);
        if (!existsSync(dir)) {
          mkdirSync(dir, { recursive: true });
        }
      }

      this.db = new Database(this.filePath);
      this.db.run(`
        CREATE TABLE IF NOT EXISTS ${TABLE} (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          key TEXT NOT NULL,
          value TEXT NOT NULL,
          category TEXT DEFAULT '',
          content TEXT NOT NULL,
          embedding TEXT NOT NULL
        )
      `);
    }

    return this.db;
  }

  async add(preference: Preference): Promise<void> {
    const database = this.ensureOpen();
    const { embedding } = await embed({
      model: this.embeddingModel,
      value: preference.content,
    });

    database.run(
      `INSERT INTO ${TABLE} (key, value, category, content, embedding) VALUES (?, ?, ?, ?, ?)`,
      preference.key,
      preference.value,
      preference.category ?? "",
      preference.content,
      JSON.stringify(embedding)
    );
  }

  async addMany(preferences: Preference[]): Promise<void> {
    if (preferences.length === 0) return;

    const { embeddings } = await embedMany({
      model: this.embeddingModel,
      values: preferences.map((preference) => preference.content),
    });

    const database = this.ensureOpen();
    const stmt = database.prepare(
      `INSERT INTO ${TABLE} (key, value, category, content, embedding) VALUES (?, ?, ?, ?, ?)`
    );

    const insertMany = database.transaction(() => {
      for (let i = 0; i < preferences.length; i++) {
        const preference = preferences[i]!;
        const embedding = embeddings[i]!;
        stmt.run(
          preference.key,
          preference.value,
          preference.category ?? "",
          preference.content,
          JSON.stringify(embedding)
        );
      }
    });

    insertMany();
  }

  async getByKey(key: string): Promise<RetrievedPreference | null> {
    const database = this.ensureOpen();
    const row = database
      .query<PreferenceRow>(
        `SELECT key, value, category, content FROM ${TABLE} WHERE key = ?`
      )
      .get(key) as PreferenceRow | undefined;

    if (!row) return null;

    return {
      key: row.key,
      value: row.value,
      category: row.category || undefined,
      content: row.content,
    };
  }

  async getByCategory(category: string): Promise<RetrievedPreference[]> {
    const database = this.ensureOpen();
    const rows = database
      .query<PreferenceRow>(
        `SELECT key, value, category, content FROM ${TABLE} WHERE category = ?`
      )
      .all(category) as PreferenceRow[];

    return rows.map((row) => ({
      key: row.key,
      value: row.value,
      category: row.category || undefined,
      content: row.content,
    }));
  }

  async getRelevant(query: string, topK?: number): Promise<RetrievedPreference[]> {
    const k = topK ?? this.topK;

    const key = extractKeyFromQuery(query, this.knownKeys);
    if (key != null) {
      const result = await this.getByKey(key);
      return result ? [result] : [];
    }

    const { embedding } = await embed({
      model: this.embeddingModel,
      value: query,
    });

    const database = this.ensureOpen();
    const rows = database
      .query<PreferenceRow>(
        `SELECT key, value, category, content, embedding FROM ${TABLE}`
      )
      .all() as PreferenceRow[];

    if (rows.length === 0) return [];

    const scored = rows.map((row) => {
      const rowEmbedding = JSON.parse(row.embedding) as number[];
      const similarity = cosineSimilarity(embedding, rowEmbedding);
      return {
        key: row.key,
        value: row.value,
        category: row.category || undefined,
        content: row.content,
        similarity,
      };
    });

    scored.sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));

    return scored.slice(0, k).map(({ key, value, category, content, similarity }) => ({
      key,
      value,
      category,
      content,
      similarity,
    }));
  }

  async clear(): Promise<void> {
    const database = this.ensureOpen();
    database.run(`DELETE FROM ${TABLE}`);
  }

  close(): void {
    if (this.db != null) {
      this.db.close();
      this.db = null;
    }
  }
}
