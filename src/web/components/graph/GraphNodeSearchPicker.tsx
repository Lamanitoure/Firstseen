import React, { useEffect, useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { t } from "../../i18n";

export interface GraphNodeSearchOption {
  key: string;
  label: string;
}

interface GraphNodeSearchPickerProps {
  label: string;
  strings: Record<string, string>;
  options: GraphNodeSearchOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
}

/** Accessible, keyboard-operable search instead of a long graph node select. */
export const GraphNodeSearchPicker: React.FC<GraphNodeSearchPickerProps> = ({
  label,
  strings,
  options,
  selectedKey,
  onSelect,
}) => {
  const inputId = useId();
  const listboxId = `${inputId}-options`;
  const selected = options.find((option) => option.key === selectedKey);
  const [query, setQuery] = useState(selected?.label ?? "");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setQuery(selected?.label ?? "");
  }, [selected?.label]);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return options;
    return options.filter((option) =>
      option.label.toLocaleLowerCase().includes(normalizedQuery)
    );
  }, [options, query]);
  const visibleOptions = filteredOptions.slice(0, 40);

  const choose = (option: GraphNodeSearchOption) => {
    onSelect(option.key);
    setQuery(option.label);
    setActiveIndex(0);
    setIsOpen(false);
  };

  return (
    <div className="relative min-w-0">
      <label
        htmlFor={inputId}
        className="mb-1 block font-mono-tabular text-[11px] text-stage-muted"
      >
        {label}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stage-muted"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="search"
          value={query}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={
            isOpen && visibleOptions[activeIndex]
              ? `${inputId}-option-${activeIndex}`
              : undefined
          }
          aria-haspopup="listbox"
          placeholder={t(strings, "global_graph.path_search")}
          className="fs-stage-control w-full min-w-0 bg-stage py-2 pe-3 ps-8 text-xs text-stage-ink"
          onFocus={(event) => {
            setQuery("");
            setActiveIndex(0);
            setIsOpen(true);
            event.currentTarget.select();
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setIsOpen(false);
              setQuery(selected?.label ?? "");
            }, 120);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setIsOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((index) =>
                Math.min(index + 1, Math.max(visibleOptions.length - 1, 0))
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && visibleOptions[activeIndex]) {
              event.preventDefault();
              choose(visibleOptions[activeIndex]);
            } else if (event.key === "Escape") {
              event.preventDefault();
              setQuery(selected?.label ?? "");
              setIsOpen(false);
            }
          }}
        />
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto border border-stage-border bg-stage shadow-lg"
        >
          {visibleOptions.length > 0 ? (
            visibleOptions.map((option, index) => (
              <button
                id={`${inputId}-option-${index}`}
                key={option.key}
                type="button"
                role="option"
                aria-selected={option.key === selectedKey}
                className={`block w-full cursor-pointer px-3 py-2 text-start font-mono-tabular text-xs ${
                  index === activeIndex
                    ? "bg-lapis text-white"
                    : "text-stage-ink hover:bg-stage-surface"
                }`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(option);
                }}
              >
                {option.label}
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-xs text-stage-muted">
              {t(strings, "global_graph.path_no_matches")}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
