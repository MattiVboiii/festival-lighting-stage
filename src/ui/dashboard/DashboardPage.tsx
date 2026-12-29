"use client";

import type { ProjectSummary } from "@/core/project/types";
import {
  DEFAULT_CREATE_TEMPLATE_ID,
  getStageTemplate,
  STAGE_TEMPLATES,
} from "@/stage/templates";
import { toErrorMessage } from "@/storage/errors";
import {
  createAndSaveProject,
  deleteProject,
  listProjects,
  renameStoredProject,
} from "@/storage/projectRepository";
import { BrandLockup, SiteFooter } from "@/ui/brand/Brand";
import { ConfirmDialog } from "@/ui/dashboard/ConfirmDialog";
import { DashboardIntro } from "@/ui/dashboard/DashboardIntro";
import { formatDateTime } from "@/ui/shared/formatDate";
import { FolderOpen, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [templateId, setTemplateId] = useState(DEFAULT_CREATE_TEMPLATE_ID);
  const [newName, setNewName] = useState(
    () => getStageTemplate(DEFAULT_CREATE_TEMPLATE_ID).defaultProjectName,
  );
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const next = await listProjects();
      setProjects(next);
      setError(null);
    } catch (caught) {
      setError(toErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    void listProjects()
      .then((next) => {
        if (!cancelled) {
          setProjects(next);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(toErrorMessage(caught));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const project = await createAndSaveProject(newName, templateId);
      router.push(`/editor/${project.id}`);
    } catch (caught) {
      setError(toErrorMessage(caught));
      setCreating(false);
    }
  };

  const handleRename = async () => {
    if (!renameId) {
      return;
    }
    try {
      await renameStoredProject(renameId, renameValue);
      setRenameId(null);
      await refresh();
    } catch (caught) {
      setError(toErrorMessage(caught));
    }
  };

  const handleDelete = async () => {
    if (!deleteId) {
      return;
    }
    try {
      await deleteProject(deleteId);
      setDeleteId(null);
      await refresh();
    } catch (caught) {
      setError(toErrorMessage(caught));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0d0f13] text-zinc-200">
      <header className="flex h-12 items-center justify-between border-b border-zinc-800 bg-[#12151a] px-4">
        <BrandLockup subtitle="Project Dashboard" />
        <nav className="flex items-center gap-3 text-[11px] text-zinc-400">
          <Link href="/about" className="hover:text-zinc-200">
            About
          </Link>
          <Link href="/privacy" className="hover:text-zinc-200">
            Privacy
          </Link>
          <Link href="/legal" className="hover:text-zinc-200">
            Legal
          </Link>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 p-4">
        <DashboardIntro />

        <section className="rounded-sm border border-zinc-800 bg-[#14171c] p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
            New Project
          </div>
          <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {STAGE_TEMPLATES.map((template) => {
              const selected = template.id === templateId;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => {
                    setTemplateId(template.id);
                    setNewName((current) => {
                      const previousDefault =
                        getStageTemplate(templateId).defaultProjectName;
                      return current === previousDefault ||
                        current.trim().length === 0
                        ? template.defaultProjectName
                        : current;
                    });
                  }}
                  className={`rounded-sm border px-3 py-2 text-left ${
                    selected
                      ? "border-amber-500/80 bg-amber-500/10"
                      : "border-zinc-700 bg-[#101318] hover:border-zinc-500"
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-400">
                    {template.label}
                  </div>
                  <div className="text-sm font-medium text-zinc-100">
                    {template.name}
                  </div>
                  <p className="mt-1 text-[11px] leading-4 text-zinc-500">
                    {template.description}
                  </p>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              className="h-8 flex-1 rounded-sm border border-zinc-700 bg-[#0f1217] px-2 text-sm outline-none focus:border-amber-500/70"
              placeholder="Project name"
            />
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-sm bg-amber-500 px-3 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-60"
            >
              <Plus size={14} />
              Create Project
            </button>
          </div>
        </section>

        {error ? (
          <div className="rounded-sm border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        ) : null}

        <section className="flex-1 rounded-sm border border-zinc-800 bg-[#14171c]">
          <div className="flex h-8 items-center border-b border-zinc-800 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
            Saved Projects
          </div>

          {loading ? (
            <div className="p-6 text-xs text-zinc-500">Loading projects…</div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <FolderOpen className="text-zinc-600" size={28} />
              <div className="text-sm text-zinc-300">No projects yet</div>
              <p className="max-w-sm text-xs leading-5 text-zinc-500">
                Create a project from the EDM mainstage, warehouse rave hall, or
                Rotterdam dock hall. Projects and songs stay in this browser.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    {renameId === project.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={renameValue}
                          onChange={(event) =>
                            setRenameValue(event.target.value)
                          }
                          className="h-7 rounded-sm border border-zinc-700 bg-[#0f1217] px-2 text-sm outline-none"
                        />
                        <button
                          type="button"
                          className="h-7 rounded-sm bg-zinc-700 px-2 text-xs"
                          onClick={() => void handleRename()}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          className="h-7 rounded-sm px-2 text-xs text-zinc-400"
                          onClick={() => setRenameId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="text-sm font-medium text-zinc-100">
                          {project.name}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {project.fixtureCount} fixtures · Modified{" "}
                          {formatDateTime(project.updatedAt)}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="inline-flex h-7 items-center gap-1 rounded-sm border border-zinc-700 px-2 text-xs hover:bg-zinc-800"
                      onClick={() => router.push(`/editor/${project.id}`)}
                    >
                      <FolderOpen size={13} />
                      Open
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-7 items-center gap-1 rounded-sm border border-zinc-700 px-2 text-xs hover:bg-zinc-800"
                      onClick={() => {
                        setRenameId(project.id);
                        setRenameValue(project.name);
                      }}
                    >
                      <Pencil size={13} />
                      Rename
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-7 items-center gap-1 rounded-sm border border-zinc-700 px-2 text-xs text-red-300 hover:bg-zinc-800"
                      onClick={() => setDeleteId(project.id)}
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />

      {deleteId ? (
        <ConfirmDialog
          title="Delete project"
          message="This permanently removes the project from local storage. This action cannot be undone."
          confirmLabel="Delete"
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteId(null)}
        />
      ) : null}
    </div>
  );
}
