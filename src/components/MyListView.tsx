"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addMyItemAction, deleteMyItemAction, moveMyItemAction, updateMyItemAction } from "@/server/actions";
import type { OwnerItem } from "@/server/owner";
import { ItemForm } from "./ItemForm";
import { ItemLink, ItemNotes, PriceStamp } from "./ItemDetails";
import { buttonStyles, SubmitButton } from "./ui";

type PendingMove = { itemId: string; top: number };
type BeforeMove = (itemId: string, event: FormEvent<HTMLFormElement>) => void;

export function MyListView({ items }: { items: OwnerItem[] }) {
  const [adding, setAdding] = useState(items.length === 0);
  // Where the wish being moved sat on screen when its arrow was pressed. After the list re-renders in
  // the new order we scroll by however far it moved, so it stays under the finger or cursor.
  const pendingMove = useRef<PendingMove | null>(null);

  const rememberPosition: BeforeMove = (itemId, event) => {
    const li = event.currentTarget.closest("li");
    pendingMove.current = li ? { itemId, top: li.getBoundingClientRect().top } : null;
  };

  // Layout effect: runs after the reordered list is in the DOM but before it is painted, so there's no jump.
  useLayoutEffect(() => {
    const pending = pendingMove.current;
    if (!pending) return;
    const li = document.querySelector<HTMLElement>(`li[data-item-id="${CSS.escape(pending.itemId)}"]`);
    if (!li) return; // not re-rendered yet (or removed); keep waiting / ignore
    pendingMove.current = null;
    const shift = li.getBoundingClientRect().top - pending.top;
    if (shift !== 0) window.scrollBy({ top: shift, behavior: "instant" });
  }, [items]);

  return (
    <div className="space-y-5">
      {adding ? (
        <section className="gift-tag" aria-labelledby="add-wish">
          <h2 id="add-wish" className="mb-3 text-2xl font-bold">
            Add a wish
          </h2>
          <ItemForm
            action={addMyItemAction}
            submitLabel="Add to my list"
            onDone={() => setAdding(false)}
            onCancel={items.length ? () => setAdding(false) : undefined}
          />
        </section>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={`${buttonStyles.red} w-full text-lg sm:w-auto`}>
          <span aria-hidden="true">＋</span> {items.length ? "Add another wish" : "Add a wish"}
        </button>
      )}

      {items.length === 0 ? (
        <p className="py-6 text-center font-script text-2xl text-ink-soft">
          Your list is empty. What&apos;s Santa bringing you this year?
        </p>
      ) : (
        // overflow-anchor: none stops the browser's own scroll anchoring from fighting the correction above
        <ol className="space-y-4 [overflow-anchor:none]">
          {items.map((item, index) => (
            <MyListItem
              key={item.id}
              item={item}
              rank={index + 1}
              isFirst={index === 0}
              isLast={index === items.length - 1}
              onBeforeMove={rememberPosition}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function MyListItem({
  item,
  rank,
  isFirst,
  isLast,
  onBeforeMove,
}: {
  item: OwnerItem;
  rank: number;
  isFirst: boolean;
  isLast: boolean;
  onBeforeMove: BeforeMove;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (editing) {
    return (
      <li className="gift-tag" data-item-id={item.id}>
        <h3 className="mb-3 text-xl font-bold">Edit wish #{rank}</h3>
        <ItemForm
          action={updateMyItemAction}
          hidden={{ itemId: item.id }}
          initial={item}
          submitLabel="Save changes"
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="gift-tag" data-item-id={item.id}>
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cranberry font-display text-lg font-bold text-snow"
          aria-label={`Number ${rank}`}
        >
          {rank}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-xl font-bold break-words">{item.title}</h3>
            <PriceStamp price={item.price} />
          </div>
          <ItemNotes notes={item.notes} />
          <ItemLink url={item.url} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-parchment pt-3">
        <div className="flex gap-2">
          <MoveButton itemId={item.id} move="up" disabled={isFirst} label="Move up" symbol="↑" onBeforeMove={onBeforeMove} />
          <MoveButton itemId={item.id} move="down" disabled={isLast} label="Move down" symbol="↓" onBeforeMove={onBeforeMove} />
          <MoveButton itemId={item.id} move="top" disabled={isFirst} label="Move to top" symbol="⤒" onBeforeMove={onBeforeMove} />
        </div>
        <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setEditing(true)} className={buttonStyles.ghost}>
          Edit
        </button>
        {confirmingDelete ? (
          <form action={deleteMyItemAction} className="flex items-center gap-2">
            <input type="hidden" name="itemId" value={item.id} />
            <SubmitButton variant="red" pendingText="Removing…">
              Yes, remove it
            </SubmitButton>
            <button type="button" onClick={() => setConfirmingDelete(false)} className={buttonStyles.quiet}>
              Keep it
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setConfirmingDelete(true)} className={buttonStyles.ghost}>
            Remove
          </button>
        )}
        </div>
      </div>
    </li>
  );
}

function MoveButton({
  itemId,
  move,
  disabled,
  label,
  symbol,
  showLabel,
  onBeforeMove,
}: {
  itemId: string;
  move: "up" | "down" | "top";
  disabled?: boolean;
  label: string;
  symbol: string;
  showLabel?: boolean;
  onBeforeMove: BeforeMove;
}) {
  return (
    // onSubmit runs before the server action (no preventDefault, so the move still happens)
    <form action={moveMyItemAction} onSubmit={(event) => onBeforeMove(itemId, event)}>
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="move" value={move} />
      <SubmitButton
        variant="ghost"
        disabled={disabled}
        aria-label={showLabel ? undefined : label}
        title={label}
        className="min-w-12 px-3 text-lg"
      >
        <span aria-hidden="true">{symbol}</span>
        {showLabel && <span className="text-base">{label}</span>}
      </SubmitButton>
    </form>
  );
}
