import { samGovAdapter } from "./sam/client";
import type { ProcurementSourceAdapter, SearchQuery, SearchResultPage } from "./types";

export const procurementAdapters: ProcurementSourceAdapter[] = [samGovAdapter];

export function getAdapter(id: string): ProcurementSourceAdapter | undefined {
  return procurementAdapters.find((a) => a.id === id);
}

export function listAdapters() {
  return procurementAdapters.map((a) => ({
    id: a.id,
    name: a.name,
    configured: a.configured(),
  }));
}

/** Fan-out search across configured adapters (unconfigured return empty + message). */
export async function searchAllSources(
  query: SearchQuery,
  sourceIds?: string[],
): Promise<SearchResultPage[]> {
  const adapters = sourceIds?.length
    ? procurementAdapters.filter((a) => sourceIds.includes(a.id))
    : procurementAdapters;

  return Promise.all(adapters.map((a) => a.search(query)));
}
