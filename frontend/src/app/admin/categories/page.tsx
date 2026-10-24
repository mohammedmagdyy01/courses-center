"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createCategory, deleteCategory, getAdminCategories, updateCategory } from "@/services/admin";
import { AdminCategory } from "@/types/admin";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getAdminCategories();
        setCategories(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load categories");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  async function handleCreate() {
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("Category name is required");
      return;
    }

    try {
      const category = await createCategory(trimmed);
      setCategories((current) => [category, ...current]);
      setNewName("");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create category");
    }
  }

  async function handleRename(category: AdminCategory) {
    const nextName = window.prompt("Update category name", category.name);
    if (!nextName || !nextName.trim()) return;

    try {
      const updated = await updateCategory(category.id, nextName.trim());
      setCategories((current) => current.map((item) => (item.id === category.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update category");
    }
  }

  async function handleDelete(category: AdminCategory) {
    if (!window.confirm(`Delete the category "${category.name}"?`)) return;

    try {
      await deleteCategory(category.id);
      setCategories((current) => current.filter((item) => item.id !== category.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete category");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-4xl">
          <div className="animate-pulse space-y-4">
            <div className="h-10 w-36 rounded bg-slate-200"></div>
            <div className="h-14 rounded bg-slate-200"></div>
            <div className="h-20 rounded bg-slate-200"></div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <Link href="/admin/dashboard" className="text-sm text-cyan-600 hover:text-cyan-700">← Back to dashboard</Link>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Categories</h1>
        </div>

        <div className="mb-8 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Add new category"
              className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 font-semibold text-white hover:bg-cyan-700"
            >
              Add Category
            </button>
          </div>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <div className="space-y-4">
          {categories.map((category) => (
            <div key={category.id} className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{category.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">{category._count?.courses ?? 0} courses</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRename(category)}
                    className="rounded px-4 py-2 text-sm font-medium text-cyan-700 hover:bg-cyan-50"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(category)}
                    className="rounded px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
