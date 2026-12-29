export const MODEL_LIST_PAGE_SIZE = 1000;

type ModelListPage<T> = {
  data?: T[] | null;
  nextToken?: string | null;
  errors?: Array<{ message?: string }> | null;
};

function modelListErrorMessage(errors: Array<{ message?: string }>): string {
  return (
    errors
      .map((error) => error.message)
      .filter((message): message is string => Boolean(message))
      .join("; ") || "List query failed"
  );
}

/**
 * Follow page tokens until all rows have been loaded.
 * Throws when a page includes query errors so callers cannot treat a
 * failed or partial list as complete (e.g. orphan storage deletes).
 */
export async function listAllModelPages<T>(
  fetchPage: (nextToken?: string) => Promise<ModelListPage<T>>,
): Promise<T[]> {
  const items: T[] = [];
  let nextToken: string | undefined;

  do {
    const page = await fetchPage(nextToken);
    if (page.errors?.length) {
      throw new Error(modelListErrorMessage(page.errors));
    }
    items.push(...(page.data ?? []));
    nextToken = page.nextToken ?? undefined;
  } while (nextToken);

  return items;
}
