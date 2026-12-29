"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Autocomplete,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
} from "@mui/material";
import { Add, ChecklistOutlined, Close, Delete } from "@mui/icons-material";
import styles from "./overview.module.css";
import AdminLoading from "@/components/admin/AdminLoading";
import { useLocale, useTranslations } from "next-intl";
import {
  addAdminTodo,
  deleteAdminTodo,
  listAdminTodos,
  setAdminTodoDone,
  type AdminTodo,
} from "@/lib/admin/gen3AdminTodos";
import {
  ADMIN_TODO_CATEGORY_PRESETS,
  isAdminTodoCategoryPreset,
  normalizeAdminTodoCategoryKey,
} from "@/config/adminDashboard";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  adminUiLangToBcp47,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type CategoryOption = {
  key: string;
  label: string;
};

function sortTodos(
  items: AdminTodo[],
  localeTag: string,
  labelOf: (category: string) => string,
): AdminTodo[] {
  return [...items].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
    const catA = labelOf(a.category?.trim() || "");
    const catB = labelOf(b.category?.trim() || "");
    if (catA !== catB) return catA.localeCompare(catB, localeTag);
    const orderA = a.sortOrder ?? 0;
    const orderB = b.sortOrder ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export default function AdminDashboardTodo() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const localeTag = adminUiLangToBcp47(adminLang);

  const categoryLabel = useCallback(
    (raw: string) => {
      const key = normalizeAdminTodoCategoryKey(raw);
      if (isAdminTodoCategoryPreset(key)) {
        return t(`dashboard.todoCategories.${key}`);
      }
      return raw;
    },
    [t],
  );

  const [todos, setTodos] = useState<AdminTodo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newCategory, setNewCategory] = useState<
    CategoryOption | string | null
  >(null);
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<"add" | "list" | null>(null);

  const loadTodos = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listAdminTodos();
      setTodos(sortTodos(data, localeTag, categoryLabel));
    } catch (err) {
      console.error("load todos failed:", err);
      setError(t("dashboard.loadFailedRefresh"));
    } finally {
      setLoading(false);
    }
  }, [categoryLabel, localeTag, t]);

  useEffect(() => {
    void loadTodos();
  }, [loadTodos]);

  const categoryOptions = useMemo((): CategoryOption[] => {
    const presetOptions = ADMIN_TODO_CATEGORY_PRESETS.map((key) => ({
      key,
      label: t(`dashboard.todoCategories.${key}`),
    }));
    const fromTodos = todos
      .map((todo) => normalizeAdminTodoCategoryKey(todo.category))
      .filter(Boolean)
      .filter((key) => !isAdminTodoCategoryPreset(key))
      .map((key) => ({ key, label: key }));

    const merged = new Map<string, CategoryOption>();
    for (const option of [...presetOptions, ...fromTodos]) {
      merged.set(option.key, option);
    }
    return [...merged.values()].sort((a, b) =>
      a.label.localeCompare(b.label, localeTag),
    );
  }, [localeTag, t, todos]);

  const pendingCount = useMemo(
    () => todos.filter((todo) => !todo.isDone).length,
    [todos],
  );

  const resolveCategoryToStore = (
    value: CategoryOption | string | null,
  ): string | undefined => {
    if (value == null) return undefined;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      const matchedPreset = categoryOptions.find(
        (option) => option.label === trimmed || option.key === trimmed,
      );
      if (matchedPreset) return matchedPreset.key;
      return normalizeAdminTodoCategoryKey(trimmed) || trimmed;
    }
    return value.key;
  };

  const handleAdd = async () => {
    const title = newTitle.trim();
    const category = resolveCategoryToStore(newCategory);
    if (!title || saving) return;

    setSaving(true);
    startNavigationProgress({ hold: true });
    setError("");
    try {
      const data = await addAdminTodo(title, category);
      setNewTitle("");
      setNewCategory(null);
      setTodos((prev) => sortTodos([...prev, data], localeTag, categoryLabel));
      setDialog(null);
    } catch (err) {
      console.error("add todo failed:", err);
      setError(t("dashboard.addTodoFailed"));
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  const handleToggle = async (todo: AdminTodo) => {
    const nextDone = !todo.isDone;
    setTodos((prev) =>
      sortTodos(
        prev.map((item) =>
          item.id === todo.id ? { ...item, isDone: nextDone } : item,
        ),
        localeTag,
        categoryLabel,
      ),
    );

    try {
      await setAdminTodoDone(todo.id, nextDone);
    } catch (err) {
      console.error("update todo failed:", err);
      setError(t("dashboard.updateTodoFailed"));
      void loadTodos();
    }
  };

  const handleDelete = async (todo: AdminTodo) => {
    setTodos((prev) => prev.filter((item) => item.id !== todo.id));
    try {
      await deleteAdminTodo(todo.id);
    } catch (err) {
      console.error("delete todo failed:", err);
      setError(t("dashboard.deleteTodoFailed"));
      void loadTodos();
    }
  };

  const handleTitleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void handleAdd();
    }
  };

  const closeDialog = () => setDialog(null);

  return (
    <>
      <div className={styles.todoRow}>
        <span className="admin-stat-icon is-blue">
          <ChecklistOutlined />
        </span>
        <span>{t("dashboard.todo")}</span>
        <button
          type="button"
          className={styles.todoCount}
          aria-label={t("dashboard.pendingCount", { count: pendingCount })}
          disabled={loading}
          onClick={() => {
            setError("");
            setDialog("list");
          }}
        >
          {loading ? "—" : pendingCount}
        </button>
        <button
          type="button"
          className={styles.todoAdd}
          aria-label={t("dashboard.addTodo")}
          onClick={() => {
            setError("");
            setDialog("add");
          }}
        >
          <Add />
        </button>
      </div>

      <Dialog
        open={dialog === "add"}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        aria-labelledby="todo-add-title"
      >
        <DialogTitle id="todo-add-title" className={styles.dialogTitle}>
          {t("dashboard.addTodo")}
          <IconButton aria-label={t("common.close")} onClick={closeDialog}>
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <form
            className="admin-dashboard-todo-add"
            onSubmit={(event) => {
              event.preventDefault();
              void handleAdd();
            }}
          >
            <Autocomplete
              freeSolo
              size="small"
              options={categoryOptions}
              value={newCategory}
              getOptionLabel={(option) =>
                typeof option === "string" ? option : option.label
              }
              isOptionEqualToValue={(option, value) => {
                if (typeof value === "string") {
                  return option.key === value || option.label === value;
                }
                return option.key === value.key;
              }}
              onChange={(_, value) => setNewCategory(value)}
              onInputChange={(_, value, reason) => {
                if (reason === "input") setNewCategory(value);
              }}
              disabled={saving}
              className="admin-dashboard-todo-add-category"
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={t("dashboard.category")}
                  placeholder={t("dashboard.categoryPlaceholder")}
                />
              )}
            />
            <TextField
              size="small"
              fullWidth
              className="admin-dashboard-todo-add-title"
              label={t("dashboard.todoContent")}
              placeholder={t("dashboard.todoContentExample")}
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              onKeyDown={handleTitleKeyDown}
              disabled={saving}
            />
            {error && (
              <p className="admin-dashboard-todo-error" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              variant="contained"
              size="small"
              disabled={!newTitle.trim() || saving}
            >
              {t("common.add")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialog === "list"}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        aria-labelledby="todo-list-title"
      >
        <DialogTitle id="todo-list-title" className={styles.dialogTitle}>
          {t("dashboard.todo")}
          <IconButton aria-label={t("common.close")} onClick={closeDialog}>
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <p className="admin-dashboard-todo-error" role="alert">
              {error}
            </p>
          )}
          {loading ? (
            <AdminLoading variant="inline" />
          ) : todos.length === 0 ? (
            <p className="admin-dashboard-todo-empty">
              {t("dashboard.emptyTodoHint")}
            </p>
          ) : (
            <ul className="admin-dashboard-todo-list">
              {todos.map((todo) => (
                <li
                  key={todo.id}
                  className={`admin-dashboard-todo-item${todo.isDone ? " is-done" : ""}`}
                >
                  <Checkbox
                    checked={todo.isDone === true}
                    onChange={() => void handleToggle(todo)}
                    size="small"
                    sx={{ p: 0.5 }}
                  />
                  <div className="admin-dashboard-todo-body">
                    <div className="admin-dashboard-todo-row">
                      {todo.category?.trim() && (
                        <span className="admin-dashboard-todo-category">
                          {categoryLabel(todo.category.trim())}
                        </span>
                      )}
                      <p className="admin-dashboard-todo-title">{todo.title}</p>
                    </div>
                    {todo.notes?.trim() && (
                      <p className="admin-dashboard-todo-desc">{todo.notes}</p>
                    )}
                  </div>
                  <IconButton
                    size="small"
                    aria-label={t("dashboard.deleteTodoAria")}
                    onClick={() => void handleDelete(todo)}
                    className="admin-dashboard-todo-delete"
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
