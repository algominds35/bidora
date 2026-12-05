"use client";

import { useActionState } from "react";
import {
  addOpportunityComment,
  addOpportunityTask,
  assignOpportunityOwner,
  toggleTaskDone,
  type ActionState,
} from "@/lib/collaboration/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = {};

export function CollabPanel({
  opportunityId,
  members,
  ownerMemberId,
  tasks,
  comments,
  activity,
}: {
  opportunityId: string;
  members: Array<{ id: string; fullName: string; email: string }>;
  ownerMemberId: string | null;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    dueAt: string | null;
    assigneeMemberId: string | null;
  }>;
  comments: Array<{
    id: string;
    body: string;
    authorName: string;
    createdAt: string;
  }>;
  activity: Array<{
    id: string;
    action: string;
    createdAt: string;
    actorName: string | null;
  }>;
}) {
  const [assignState, assignAction, assignPending] = useActionState(
    assignOpportunityOwner,
    initial,
  );
  const [taskState, taskAction, taskPending] = useActionState(
    addOpportunityTask,
    initial,
  );
  const [commentState, commentAction, commentPending] = useActionState(
    addOpportunityComment,
    initial,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <form action={assignAction} className="space-y-2 rounded-lg border border-[var(--forest)]/10 p-4">
          <input type="hidden" name="opportunityId" value={opportunityId} />
          <Label htmlFor="memberId">Owner assignment</Label>
          <select
            id="memberId"
            name="memberId"
            defaultValue={ownerMemberId || ""}
            className="h-10 w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 text-sm"
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.email})
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" disabled={assignPending}>
            {assignPending ? "Saving…" : "Save owner"}
          </Button>
          {assignState.message ? (
            <p className="text-xs text-[var(--forest)]">{assignState.message}</p>
          ) : null}
          {assignState.error ? (
            <p className="text-xs text-red-700">{assignState.error}</p>
          ) : null}
        </form>

        <div className="space-y-3 rounded-lg border border-[var(--forest)]/10 p-4">
          <h3 className="text-sm font-medium text-[var(--forest)]">Tasks</h3>
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li
                key={t.id}
                className="flex items-start justify-between gap-2 text-sm"
              >
                <span className={t.status === "done" ? "line-through opacity-60" : ""}>
                  {t.title}
                  {t.dueAt ? (
                    <span className="block text-xs text-[var(--charcoal)]/50">
                      Due{" "}
                      {new Date(t.dueAt).toLocaleDateString("en-US", {
                        timeZone: "Europe/Paris",
                      })}
                    </span>
                  ) : null}
                </span>
                <form action={toggleTaskDone}>
                  <input type="hidden" name="taskId" value={t.id} />
                  <input type="hidden" name="opportunityId" value={opportunityId} />
                  <Button type="submit" size="sm" variant="ghost">
                    {t.status === "done" ? "Reopen" : "Done"}
                  </Button>
                </form>
              </li>
            ))}
            {tasks.length === 0 ? (
              <li className="text-xs text-[var(--charcoal)]/50">No tasks yet.</li>
            ) : null}
          </ul>
          <form action={taskAction} className="space-y-2 border-t border-[var(--forest)]/10 pt-3">
            <input type="hidden" name="opportunityId" value={opportunityId} />
            <Input name="title" placeholder="New task" required />
            <select
              name="assigneeMemberId"
              className="h-9 w-full rounded-md border border-[var(--forest)]/15 bg-white px-2 text-sm"
              defaultValue=""
            >
              <option value="">Assignee (optional)</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" disabled={taskPending}>
              Add task
            </Button>
            {taskState.error ? (
              <p className="text-xs text-red-700">{taskState.error}</p>
            ) : null}
          </form>
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-3 rounded-lg border border-[var(--forest)]/10 p-4">
          <h3 className="text-sm font-medium text-[var(--forest)]">Comments</h3>
          <ul className="max-h-56 space-y-3 overflow-y-auto">
            {comments.map((c) => (
              <li key={c.id} className="text-sm">
                <p className="font-medium">{c.authorName}</p>
                <p className="text-[var(--charcoal)]/75">{c.body}</p>
                <p className="text-xs text-[var(--charcoal)]/45">
                  {new Date(c.createdAt).toLocaleString("en-US", {
                    timeZone: "Europe/Paris",
                  })}{" "}
                  Europe/Paris
                </p>
              </li>
            ))}
            {comments.length === 0 ? (
              <li className="text-xs text-[var(--charcoal)]/50">No comments yet.</li>
            ) : null}
          </ul>
          <form action={commentAction} className="space-y-2 border-t border-[var(--forest)]/10 pt-3">
            <input type="hidden" name="opportunityId" value={opportunityId} />
            <textarea
              name="body"
              rows={3}
              required
              placeholder="Add a comment…"
              className="w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
            />
            <Button type="submit" size="sm" disabled={commentPending}>
              Post
            </Button>
            {commentState.error ? (
              <p className="text-xs text-red-700">{commentState.error}</p>
            ) : null}
          </form>
        </div>

        <div className="space-y-2 rounded-lg border border-[var(--forest)]/10 p-4">
          <h3 className="text-sm font-medium text-[var(--forest)]">Activity</h3>
          <ul className="max-h-48 space-y-2 overflow-y-auto text-xs text-[var(--charcoal)]/70">
            {activity.map((a) => (
              <li key={a.id}>
                <span className="font-medium">{a.actorName || "System"}</span>{" "}
                {a.action} ·{" "}
                {new Date(a.createdAt).toLocaleString("en-US", {
                  timeZone: "Europe/Paris",
                })}
              </li>
            ))}
            {activity.length === 0 ? (
              <li>No activity recorded yet.</li>
            ) : null}
          </ul>
        </div>
      </section>
    </div>
  );
}
