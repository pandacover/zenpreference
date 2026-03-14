import type { EmbeddingModel } from "ai";

export interface Preference {
  key: string;
  value: string;
  category?: string;
  content: string;
}

export interface RetrievedPreference {
  key: string;
  value: string;
  category?: string;
  content: string;
  similarity?: number;
}

export interface PreferenceStoreConfig {
  embeddingModel: EmbeddingModel;
  filePath?: string;
  knownKeys?: string[];
  lazyLoad?: boolean;
}
