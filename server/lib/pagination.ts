export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export function parsePagination(query: Record<string, unknown>, maxLimit = 100): PaginationParams {
  const rawPage = Number(query.page ?? 1);
  const rawLimit = Number(query.limit ?? 25);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), maxLimit) : 25;
  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export function paginateArray<T>(
  items: T[],
  query: Record<string, unknown>,
  maxLimit = 100
): { items: T[]; total: number; page: number; limit: number; totalPages: number } {
  const { page, limit, offset } = parsePagination(query, maxLimit);
  const total = items.length;
  return {
    items: items.slice(offset, offset + limit),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
