import { describe, expect, test } from "bun:test";
import { extractKeyFromQuery } from "../src/routing.ts";

describe("extractKeyFromQuery", () => {
  const knownKeys = ["theme", "packageManager", "language"];

  test("finds theme in query", () => {
    expect(extractKeyFromQuery("what is my theme preference?", knownKeys)).toBe("theme");
    expect(extractKeyFromQuery("THEME settings", knownKeys)).toBe("theme");
  });

  test("finds packageManager via synonym", () => {
    expect(extractKeyFromQuery("what package manager do I use?", knownKeys)).toBe(
      "packageManager"
    );
    expect(extractKeyFromQuery("pm preference", knownKeys)).toBe("packageManager");
  });

  test("returns null for vague query", () => {
    expect(extractKeyFromQuery("make it pretty", knownKeys)).toBeNull();
    expect(extractKeyFromQuery("", knownKeys)).toBeNull();
  });

  test("respects knownKeys filter", () => {
    expect(extractKeyFromQuery("framework", ["theme", "packageManager"])).toBeNull();
    expect(extractKeyFromQuery("framework", ["theme", "framework"])).toBe("framework");
  });
});
