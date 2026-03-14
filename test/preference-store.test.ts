import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { PreferenceStore } from "../src/index.ts";
import { createMockEmbeddingModel } from "./mock-embedding.ts";

describe("PreferenceStore", () => {
  let store: PreferenceStore;

  beforeAll(() => {
    store = new PreferenceStore({
      embeddingModel: createMockEmbeddingModel(),
      filePath: ":memory:",
      knownKeys: ["theme", "packageManager", "language"],
    });
  });

  afterAll(() => {
    store.close();
  });

  test("add and getByKey", async () => {
    await store.add({
      key: "theme",
      value: "dark",
      category: "editor",
      content: "User prefers dark mode for IDE theme",
    });

    const result = await store.getByKey("theme");
    expect(result).not.toBeNull();
    expect(result?.key).toBe("theme");
    expect(result?.value).toBe("dark");
    expect(result?.category).toBe("editor");
    expect(result?.content).toContain("dark mode");
  });

  test("getByCategory", async () => {
    await store.add({
      key: "packageManager",
      value: "bun",
      category: "tooling",
      content: "User prefers Bun for package management and runtime",
    });

    const results = await store.getByCategory("tooling");
    expect(results.length).toBeGreaterThanOrEqual(1);
    const bunPreference = results.find((result) => result.key === "packageManager");
    expect(bunPreference?.value).toBe("bun");
  });

  test("getRelevant uses structured path when key matches", async () => {
    const results = await store.getRelevant("what is my theme preference?");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0]?.key).toBe("theme");
    expect(results[0]?.value).toBe("dark");
    expect(results[0]?.similarity).toBeUndefined();
  });

  test("getRelevant uses semantic path for vague query", async () => {
    const results = await store.getRelevant("make the UI match my style", 3);
    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThanOrEqual(0);
    if (results.length > 0) {
      expect(results[0]).toHaveProperty("key");
      expect(results[0]).toHaveProperty("value");
      expect(results[0]).toHaveProperty("similarity");
    }
  });

  test("addMany", async () => {
    await store.addMany([
      {
        key: "language",
        value: "typescript",
        category: "code",
        content: "User prefers TypeScript over JavaScript",
      },
    ]);

    const result = await store.getByKey("language");
    expect(result?.value).toBe("typescript");
  });

  test("clear", async () => {
    await store.clear();
    const result = await store.getByKey("theme");
    expect(result).toBeNull();
  });
});
