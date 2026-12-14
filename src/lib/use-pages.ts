import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import {
  usePaginatedQuery,
  type PaginatedQueryArgs,
  type PaginatedQueryItem,
  type PaginatedQueryReference,
  type UsePaginatedQueryReturnType,
} from "convex/react";
import { getFunctionName } from "convex/server";

export const PAGE_SIZE = 20;

/**
 * A paginated query that grows by a page each time `more` is called.
 *
 * With `cache`, the first page is also kept in TanStack's cache, so a screen
 * that comes back shows its last list at once while the live query reloads.
 */
export function usePages<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query> | "skip",
  options: { cache?: boolean } = {}
) {
  const result: UsePaginatedQueryReturnType<Query> = usePaginatedQuery(query, args, { initialNumItems: PAGE_SIZE });
  const { status, loadMore, results } = result;
  const more = useCallback(() => {
    if (status === "CanLoadMore") loadMore(PAGE_SIZE);
  }, [status, loadMore]);

  const keep = options.cache === true && args !== "skip";
  const hash = JSON.stringify(["pages", getFunctionName(query), args]);
  const key = useMemo(() => JSON.parse(hash) as unknown[], [hash]);
  const client = useQueryClient();
  const { data: cached } = useQuery<PaginatedQueryItem<Query>[]>({
    queryKey: key,
    queryFn: skipToken,
    enabled: keep,
  });

  useEffect(() => {
    if (keep && status !== "LoadingFirstPage") client.setQueryData(key, results.slice(0, PAGE_SIZE));
  }, [keep, status, results, client, key]);

  if (keep && status === "LoadingFirstPage" && cached) {
    const restored = { ...result, results: cached, status: "LoadingMore", isLoading: true } as UsePaginatedQueryReturnType<Query>;
    return { ...restored, more };
  }
  return { ...result, more };
}
