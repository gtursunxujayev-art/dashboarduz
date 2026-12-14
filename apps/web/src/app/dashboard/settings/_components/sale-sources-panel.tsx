'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  IconArchive,
  IconArrowBackUp,
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconMapPin,
  IconPencil,
  IconPlus,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { trpc } from '@/lib/trpc';

/**
 * Settings section for the "Qayerdan" list: the channels a customer can come from, picked on every new sale.
 * Admins add, rename, reorder, archive and delete; everyone else sees the list read-only.
 */
export function SaleSourcesPanel({ id, canEdit }: { id: string; canEdit: boolean }) {
  const utils = trpc.useUtils();
  const sourcesQuery = trpc.saleSources.list.useQuery({ includeArchived: true }, { retry: false, refetchOnWindowFocus: false });
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const refresh = () => utils.saleSources.list.invalidate();
  const onError = (error: { message?: string }) => setMessage({ tone: 'error', text: error?.message || "Saqlab bo'lmadi." });

  const createMutation = trpc.saleSources.create.useMutation({
    onSuccess: async () => {
      setNewName('');
      setMessage({ tone: 'success', text: "Manba qo'shildi." });
      await refresh();
    },
    onError,
  });
  const updateMutation = trpc.saleSources.update.useMutation({
    onSuccess: async () => {
      setEditingId(null);
      setMessage(null);
      await refresh();
    },
    onError,
  });
  const moveMutation = trpc.saleSources.move.useMutation({ onSuccess: refresh, onError });
  const removeMutation = trpc.saleSources.remove.useMutation({
    onSuccess: async (result) => {
      setMessage({
        tone: 'success',
        text: result.archived
          ? "Bu manba sotuvlarda ishlatilgan, shuning uchun o'chirilmadi: arxivlandi va formadan olib tashlandi."
          : "Manba o'chirildi.",
      });
      await refresh();
    },
    onError,
  });

  const sources = sourcesQuery.data || [];
  const busy = createMutation.isLoading || updateMutation.isLoading || moveMutation.isLoading || removeMutation.isLoading;

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setMessage(null);
    createMutation.mutate({ name });
  };

  const saveRename = (sourceId: string) => {
    const name = editingName.trim();
    if (!name) return;
    updateMutation.mutate({ id: sourceId, name });
  };

  return (
    <section id={id} className="panel scroll-mt-24 overflow-hidden">
      <div className="flex items-start gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <IconMapPin className="h-5 w-5" stroke={1.6} />
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 className="section-title">Qayerdan</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Mijoz qaysi manbadan kelgani. Yangi sotuv kiritilganda shu ro&apos;yxatdan tanlanadi.
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5 sm:px-6">
        {message ? (
          <p className={`alert ${message.tone === 'error' ? 'alert-error' : 'alert-success'}`} role={message.tone === 'error' ? 'alert' : 'status'}>
            {message.text}
          </p>
        ) : null}

        {canEdit ? (
          <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="sale-source-new" className="sr-only">Yangi manba nomi</label>
            <input
              id="sale-source-new"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={80}
              placeholder="Masalan: Instagram, Tavsiya, Telegram kanal"
              className="field flex-1"
            />
            <button type="submit" disabled={!newName.trim() || busy} className="btn btn-primary">
              <IconPlus className="h-4 w-4" stroke={1.8} />
              Qo&apos;shish
            </button>
          </form>
        ) : null}

        {sourcesQuery.isLoading ? (
          <p className="py-6 text-center text-sm text-gray-500">Yuklanmoqda...</p>
        ) : sourcesQuery.error ? (
          <p className="alert alert-error">{sourcesQuery.error.message || "Manbalarni yuklab bo'lmadi."}</p>
        ) : sources.length === 0 ? (
          <div className="rounded-[16px] border border-dashed border-gray-200 px-6 py-8 text-center">
            <p className="text-sm font-medium text-gray-900">Hali manba qo&apos;shilmagan.</p>
            <p className="mt-1 text-sm text-gray-500">
              Ro&apos;yxat bo&apos;sh bo&apos;lsa, sotuv formasida &quot;Qayerdan&quot; majburiy emas.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-[16px] border border-gray-200">
            {sources.map((source, index) => {
              const editing = editingId === source.id;
              return (
                <li key={source.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${source.isActive ? '' : 'bg-gray-50'}`}>
                  {editing ? (
                    <form
                      className="flex min-w-0 flex-1 items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        saveRename(source.id);
                      }}
                    >
                      <label htmlFor={`sale-source-${source.id}`} className="sr-only">Manba nomi</label>
                      <input
                        id={`sale-source-${source.id}`}
                        value={editingName}
                        onChange={(event) => setEditingName(event.target.value)}
                        maxLength={80}
                        autoFocus
                        className="field h-9 flex-1"
                      />
                      <button type="submit" disabled={!editingName.trim() || busy} className="btn btn-sm btn-primary" aria-label="Saqlash">
                        <IconCheck className="h-4 w-4" stroke={1.8} />
                      </button>
                      <button type="button" onClick={() => setEditingId(null)} className="btn btn-sm btn-ghost" aria-label="Bekor qilish">
                        <IconX className="h-4 w-4" stroke={1.8} />
                      </button>
                    </form>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${source.isActive ? 'text-gray-900' : 'text-gray-500'}`}>{source.name}</p>
                      <p className="tabular text-xs text-gray-500">
                        {source.saleCount} ta sotuv
                        {source.isActive ? null : <span className="badge badge-neutral ml-2">Arxivda</span>}
                      </p>
                    </div>
                  )}

                  {canEdit && !editing ? (
                    <div className="flex flex-shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveMutation.mutate({ id: source.id, direction: 'up' })}
                        disabled={index === 0 || busy}
                        className="btn btn-sm btn-ghost btn-icon w-8"
                        aria-label="Yuqoriga"
                        title="Yuqoriga"
                      >
                        <IconArrowUp className="h-4 w-4" stroke={1.8} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMutation.mutate({ id: source.id, direction: 'down' })}
                        disabled={index === sources.length - 1 || busy}
                        className="btn btn-sm btn-ghost btn-icon w-8"
                        aria-label="Pastga"
                        title="Pastga"
                      >
                        <IconArrowDown className="h-4 w-4" stroke={1.8} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(source.id);
                          setEditingName(source.name);
                          setMessage(null);
                        }}
                        disabled={busy}
                        className="btn btn-sm btn-ghost btn-icon w-8"
                        aria-label="Nomini o'zgartirish"
                        title="Nomini o'zgartirish"
                      >
                        <IconPencil className="h-4 w-4" stroke={1.8} />
                      </button>
                      {source.isActive ? (
                        <button
                          type="button"
                          onClick={() => updateMutation.mutate({ id: source.id, isActive: false })}
                          disabled={busy}
                          className="btn btn-sm btn-ghost btn-icon w-8"
                          aria-label="Arxivlash"
                          title="Arxivlash: formadan olib tashlanadi"
                        >
                          <IconArchive className="h-4 w-4" stroke={1.8} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateMutation.mutate({ id: source.id, isActive: true })}
                          disabled={busy}
                          className="btn btn-sm btn-ghost btn-icon w-8"
                          aria-label="Qaytarish"
                          title="Arxivdan qaytarish"
                        >
                          <IconArrowBackUp className="h-4 w-4" stroke={1.8} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`"${source.name}" manbasini o'chirasizmi?`)) {
                            setMessage(null);
                            removeMutation.mutate({ id: source.id });
                          }
                        }}
                        disabled={busy}
                        className="btn btn-sm btn-ghost btn-icon w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                        aria-label="O'chirish"
                        title="O'chirish"
                      >
                        <IconTrash className="h-4 w-4" stroke={1.8} />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
