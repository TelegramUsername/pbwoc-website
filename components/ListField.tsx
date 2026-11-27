"use client";

import { useEffect, useRef, useState } from "react";

const MAX_ITEMS = 10;

type Props = {
  id: string;
  name: string;
  placeholder?: string;
  describedBy?: string;
  /** Singular noun for the buttons, e.g. "maintainer". */
  itemName: string;
};

/**
 * One box per entry, with add and remove. Submits as a single newline-separated value
 * under `name`, so the API and the admin see the same shape a textarea would send.
 */
export default function ListField({ id, name, placeholder, describedBy, itemName }: Props) {
  const [items, setItems] = useState([""]);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const focusNext = useRef<number | null>(null);

  // Move focus once React has rendered the added or removed row, so typing straight
  // after pressing Enter lands in the new box.
  useEffect(() => {
    if (focusNext.current === null) return;
    inputs.current[focusNext.current]?.focus();
    focusNext.current = null;
  }, [items.length]);

  function update(index: number, value: string) {
    setItems((prev) => prev.map((item, i) => (i === index ? value : item)));
  }

  function add() {
    focusNext.current = items.length;
    setItems((prev) => [...prev, ""]);
  }

  function remove(index: number) {
    focusNext.current = Math.max(0, index - 1);
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const joined = items
    .map((item) => item.trim())
    .filter(Boolean)
    .join("\n");

  return (
    <div className="list-field">
      <input type="hidden" name={name} value={joined} />
      {items.map((item, index) => (
        <div key={index} className="list-row">
          <input
            ref={(node) => {
              inputs.current[index] = node;
            }}
            id={index === 0 ? id : undefined}
            aria-label={index === 0 ? undefined : `${itemName} ${index + 1}`}
            aria-describedby={describedBy}
            type="url"
            className="input"
            placeholder={placeholder}
            value={item}
            onChange={(e) => update(index, e.target.value)}
            onKeyDown={(e) => {
              // Enter adds the next box instead of submitting a half-filled form.
              if (e.key === "Enter") {
                e.preventDefault();
                if (item.trim() && items.length < MAX_ITEMS) add();
              }
            }}
          />
          {items.length > 1 && (
            <button
              type="button"
              className="list-remove"
              onClick={() => remove(index)}
              aria-label={`Remove ${itemName} ${index + 1}`}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {items.length < MAX_ITEMS && (
        <button type="button" className="list-add" onClick={add}>
          + Add another {itemName}
        </button>
      )}
    </div>
  );
}
