import { z } from "zod";

/** Normalized opportunity from any procurement source adapter */
export const normalizedOpportunitySchema = z.object({
  sourceId: z.string(),
  externalId: z.string(),
  title: z.string(),
  agency: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  postedAt: z.string().nullable().optional(),
  dueAt: z.string().nullable().optional(),
  naics: z.array(z.string()).optional(),
  psc: z.array(z.string()).optional(),
  setAside: z.string().nullable().optional(),
  estimatedValue: z.number().nullable().optional(),
  summary: z.string().nullable().optional(),
  noticeType: z.string().nullable().optional(),
  solicitationNumber: z.string().nullable().optional(),
  sourceUrl: z.string().nullable().optional(),
  /** True only for labeled demo/synthetic rows — never for live SAM */
  isSynthetic: z.boolean().default(false),
  /** Parent notice id when this row is an amendment */
  amendmentOfExternalId: z.string().nullable().optional(),
  rawMetadata: z.record(z.string(), z.unknown()).optional(),
});

export type NormalizedOpportunity = z.infer<typeof normalizedOpportunitySchema>;

export type SearchQuery = {
  keywords?: string;
  naics?: string[];
  psc?: string[];
  states?: string[];
  setAside?: string;
  postedFrom?: string;
  postedTo?: string;
  limit?: number;
  offset?: number;
};

export type SearchResultPage = {
  items: NormalizedOpportunity[];
  total: number | null;
  nextOffset: number | null;
  sourceId: string;
  /** Accurate connection / fetch metadata for UI */
  meta: {
    configured: boolean;
    synthetic: boolean;
    message?: string;
    rateLimited?: boolean;
    retries?: number;
  };
};

export type ProcurementSourceAdapter = {
  id: string;
  name: string;
  configured: () => boolean;
  search: (query: SearchQuery) => Promise<SearchResultPage>;
};
