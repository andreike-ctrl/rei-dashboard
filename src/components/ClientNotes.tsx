import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MessageSquare, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";

interface Note {
  id: string;
  body: string;
  author_email: string;
  created_at: string;
}

const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const fields = "id, body, author_email, created_at";

export function ClientNotes({ clientId }: { clientId: number }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);

  const load = useCallback(async (offset = 0, signal?: AbortSignal) => {
    const { data, error } = await supabase.from("client_notes").select(fields)
      .eq("client_id", clientId).order("created_at", { ascending: false })
      .order("id").range(offset, offset + 10);
    if (signal?.aborted) return;
    if (error) {
      setError("Couldn’t load team notes. Try refreshing.");
    } else {
      setNotes(previous => [...(offset ? previous : []), ...data.slice(0, 10)]);
      setMore(data.length > 10);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadInitialNotes() {
      await load(0, controller.signal);
    }
    void loadInitialNotes();
    return () => controller.abort();
  }, [load]);

  function refresh(offset = 0) {
    setLoading(true);
    setError("");
    void load(offset);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || saving || loading) return;
    setSaving(true);
    setError("");
    const { data, error } = await supabase.from("client_notes")
      .insert({ client_id: clientId, body }).select(fields).single();
    if (error) {
      setError("Couldn’t confirm the note was saved. Refresh the notes before retrying.");
    } else {
      setNotes(previous => [data, ...previous]);
      setDraft("");
    }
    setSaving(false);
  }

  return (
    <Card className="p-5 print:hidden">
      <div className="flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-primary" />
        <h2 className="font-semibold">Team Notes</h2>
        <span className="text-xs text-muted-foreground">Internal only</span>
        <button type="button" className="ml-auto p-1 text-muted-foreground hover:text-primary"
          aria-label="Refresh team notes" disabled={loading || saving} onClick={() => refresh()}>
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>
      <form onSubmit={save} className="mt-3 flex flex-wrap items-end gap-2">
        <textarea aria-label="New team note" rows={2} maxLength={4000}
          className="min-w-0 flex-auto rounded-md border border-border bg-background p-2 text-sm focus:ring-2 focus:ring-ring"
          placeholder="Add a client update or follow-up…" disabled={saving}
          value={draft} onChange={event => setDraft(event.target.value)} />
        <button type="submit" disabled={loading || saving || !draft.trim()}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
          {saving ? "Saving…" : "Add note"}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-3 max-h-60 overflow-y-auto text-sm" aria-live="polite">
        {!notes.length && !error && <p className="text-muted-foreground">{loading ? "Loading notes…" : "No notes yet."}</p>}
        <ol className="divide-y divide-border">
          {notes.map(note => (
            <li key={note.id} className="py-2 break-words">
              <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                <span className="font-medium text-primary">{note.author_email}</span>
                <time dateTime={note.created_at}>{timestamp.format(new Date(note.created_at))}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap">{note.body}</p>
            </li>
          ))}
        </ol>
        {more && <button type="button" disabled={loading || saving} onClick={() => refresh(notes.length)}
          className="text-primary hover:underline">Show older notes</button>}
      </div>
    </Card>
  );
}
