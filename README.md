# zenpreference

A semantic preference store for AI applications. Store key-value preferences with natural language content and retrieve them by semantic similarity.

## Features

- **Semantic retrieval** — Find preferences by meaning, not just exact keys
- **Key routing** — Known keys (e.g. `theme`, `packageManager`) get exact matches first
- **SQLite storage** — Persistent storage with optional lazy loading
- **AI SDK embeddings** — Uses any AI SDK–compatible embedding model

## Installation

```bash
bun add zenpreference
```

## Usage

```typescript
import { embed } from "ai";
import { createEmbeddingModel } from "@openrouter/ai-sdk-provider";
import { PreferenceStore } from "zenpreference";

const embeddingModel = createEmbeddingModel({
  provider: "openrouter",
  model: "openai/text-embedding-3-small",
});

const store = new PreferenceStore({
  embeddingModel,
  filePath: "./.preferences.db",
  knownKeys: ["theme", "packageManager", "language", "framework"],
});

await store.storePreference({
  key: "theme",
  value: "dark",
  content: "User prefers dark mode for all applications",
});

const prefs = await store.recallPreference("user's color scheme preference");
```

## API

- `PreferenceStore` — Main store class
- `storePreference(preference)` — Store a preference
- `getPreference(key)` — Get by exact key
- `recallPreference(query)` — Semantic search over preferences

## License

MIT
