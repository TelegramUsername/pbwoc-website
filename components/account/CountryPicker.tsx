"use client";

import { useId, useMemo, useRef, useState } from "react";
import { COUNTRIES, countryName } from "@/lib/countries";

type Props = {
  id: string;
  /** The chosen country's two-letter code, or "" for none. */
  value: string;
  onChange: (code: string) => void;
  invalid?: boolean;
};

/** Other names people type for a country, so "Turkey" still finds Türkiye. */
const ALSO: Record<string, string> = {
  AE: "uae emirates",
  CD: "drc congo kinshasa",
  CI: "ivory coast",
  CV: "cape verde",
  CZ: "czech republic",
  GB: "uk britain england scotland wales",
  KP: "north korea dprk",
  KR: "south korea",
  MK: "macedonia",
  MM: "burma",
  NL: "holland",
  RU: "russian federation",
  SZ: "swaziland",
  TL: "east timor",
  TR: "turkey",
  US: "usa america",
  VA: "vatican",
};

const simple = (text: string) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * A country, picked from all of them by typing part of its name. Names that start with
 * what was typed come first, then names that contain it. Arrow keys move through the
 * list, Enter picks, Escape puts back what was there.
 */
export default function CountryPicker({ id, value, onChange, invalid }: Props) {
  const listId = useId();
  const [text, setText] = useState(value ? countryName(value) : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const matches = useMemo(() => {
    const typed = simple(text.trim());
    // With the chosen country's own name in the box, show everything: they came to change it.
    if (!typed || (value && simple(countryName(value)) === typed)) return COUNTRIES;
    const starts = COUNTRIES.filter((country) => simple(country.name).startsWith(typed));
    const contains = COUNTRIES.filter(
      (country) =>
        !simple(country.name).startsWith(typed) &&
        (simple(country.name).includes(typed) ||
          country.code.toLowerCase() === typed ||
          ALSO[country.code]?.includes(typed)),
    );
    return [...starts, ...contains];
  }, [text, value]);

  function pick(code: string) {
    onChange(code);
    setText(countryName(code));
    setOpen(false);
  }

  function move(to: number) {
    const next = Math.max(0, Math.min(matches.length - 1, to));
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      move(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter" && open) {
      // Picks the highlighted country, instead of sending the whole step.
      event.preventDefault();
      if (matches[active]) pick(matches[active].code);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setText(value ? countryName(value) : "");
      setOpen(false);
    }
  }

  return (
    <div className="country">
      <input
        id={id}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches[active] ? `${listId}-${matches[active].code}` : undefined
        }
        aria-invalid={invalid || undefined}
        autoComplete="off"
        // The server and the browser each know country names, and now and then disagree on one.
        suppressHydrationWarning
        placeholder="Start typing your country"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
          // What is typed is not a choice until a country is picked from the list.
          if (value) onChange("");
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          // Typing a name out in full counts as picking it. Anything else is put back.
          const exact = COUNTRIES.find((country) => simple(country.name) === simple(text.trim()));
          if (exact) pick(exact.code);
          else setText(value ? countryName(value) : "");
          setOpen(false);
        }}
        onKeyDown={onKeyDown}
      />
      {/* Only while open: 249 rows are not worth sending with the page. */}
      {open && (
        <ul id={listId} ref={list} role="listbox" className="country-list">
          {matches.map((country, index) => (
            <li
              key={country.code}
              id={`${listId}-${country.code}`}
              role="option"
              aria-selected={country.code === value}
              data-active={index === active || undefined}
              // Before the box loses focus, or the list would be gone by the time of the click.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(country.code);
              }}
              onMouseEnter={() => setActive(index)}
            >
              {country.name}
            </li>
          ))}
          {matches.length === 0 && <li className="country-none">No country matches that.</li>}
        </ul>
      )}
    </div>
  );
}
