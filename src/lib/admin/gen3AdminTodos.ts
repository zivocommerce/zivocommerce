import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type AdminTodo = {
  id: string;
  title: string;
  category: string | null;
  notes: string | null;
  isDone: boolean;
  sortOrder: number;
  createdAt: string;
};

const fields =
  "id,title,category,notes,isDone:is_done,sortOrder:sort_order,createdAt:created_at";
const pageSize = 100;

export async function listAdminTodos(): Promise<AdminTodo[]> {
  const client = getGen3BrowserClient();
  const todos: AdminTodo[] = [];
  let lastId: string | undefined;
  while (true) {
    const query = client
      .from("admin_todos")
      .select(fields)
      .order("id")
      .limit(pageSize);
    if (lastId !== undefined) query.gt("id", lastId);
    const { data, error } = await query.overrideTypes<
      AdminTodo[],
      { merge: false }
    >();
    if (error) throw error;
    if (!data.length) return todos;
    todos.push(...data);
    lastId = data[data.length - 1].id;
  }
}

export async function addAdminTodo(
  title: string,
  category: string | undefined,
): Promise<AdminTodo> {
  const { data, error } = await getGen3BrowserClient()
    .from("admin_todos")
    .insert({ title, category: category || null })
    .select(fields)
    .single()
    .overrideTypes<AdminTodo, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function setAdminTodoDone(id: string, done: boolean) {
  const { error } = await getGen3BrowserClient()
    .from("admin_todos")
    .update({ is_done: done })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}

export async function deleteAdminTodo(id: string) {
  const { error } = await getGen3BrowserClient()
    .from("admin_todos")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
