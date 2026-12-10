"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export function FilterSelect({
  id,
  value,
  options,
  onValueChange,
  disabled = false,
  loading = false,
  ariaLabel,
  className,
  minMenuWidth = 0,
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const listboxId = `${selectId}-options`;
  const triggerRef = useRef(null);
  const listboxRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState(null);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selectedOption = options[selectedIndex];
  const activeOption = options[activeIndex];

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const listbox = listboxRef.current;
      if (!trigger || !listbox) return;

      const triggerRect = trigger.getBoundingClientRect();
      const listboxRect = listbox.getBoundingClientRect();
      const margin = 8;
      const gap = 4;
      const spaceBelow = window.innerHeight - triggerRect.bottom - margin;
      const openAbove =
        spaceBelow < listboxRect.height &&
        triggerRect.top > spaceBelow;
      const top = openAbove
        ? Math.max(margin, triggerRect.top - listboxRect.height - gap)
        : Math.min(
            window.innerHeight - listboxRect.height - margin,
            triggerRect.bottom + gap,
          );
      const width = Math.min(
        Math.max(triggerRect.width, minMenuWidth),
        window.innerWidth - margin * 2,
      );
      const left = Math.max(
        margin,
        Math.min(window.innerWidth - width - margin, triggerRect.left),
      );

      setPosition({ top, left, width });
    };

    const frameId = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, options.length, minMenuWidth]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        listboxRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  const openListbox = () => {
    setActiveIndex(selectedIndex);
    setOpen(true);
  };

  const selectOption = (option) => {
    onValueChange(option.value);
    setOpen(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openListbox();
        return;
      }
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) => (index + direction + options.length) % options.length);
      return;
    }

    if (event.key === "Home" || event.key === "End") {
      if (!open) return;
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        openListbox();
      } else if (activeOption) {
        selectOption(activeOption);
      }
      return;
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        disabled={disabled || loading}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-busy={loading || undefined}
        aria-activedescendant={
          open ? `${listboxId}-option-${activeIndex}` : undefined
        }
        onClick={() => (open ? setOpen(false) : openListbox())}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-10.5 w-full items-center justify-between gap-2 rounded-xl border border-[#EAE6D8] bg-white px-3.5 text-left text-xs font-medium text-[#292D22]",
          "transition-colors hover:border-[#858E69] focus-visible:border-[#606B45] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#606B45]/12",
          "disabled:cursor-not-allowed disabled:opacity-60",
          open && "border-[#606B45] ring-3 ring-[#606B45]/12",
          selectedOption?.triggerClassName,
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selectedOption?.indicatorClassName && (
            <span
              aria-hidden="true"
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                selectedOption.indicatorClassName,
              )}
            />
          )}
          <span className="truncate">{selectedOption?.label}</span>
        </span>
        {loading ? (
          <LoaderCircle
            aria-hidden="true"
            className="h-4 w-4 shrink-0 animate-spin text-[#606B45]"
          />
        ) : (
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "h-4 w-4 shrink-0 text-[#77796D] transition-transform",
              open && "rotate-180",
            )}
          />
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={selectId}
            style={{
              top: position?.top ?? 0,
              left: position?.left ?? 0,
              width: position?.width ?? "auto",
              visibility: position ? "visible" : "hidden",
            }}
            className="fixed z-[9999] max-h-[min(280px,calc(100dvh-16px))] overflow-y-auto rounded-xl border border-[#EAE6D8] bg-white p-1.5 shadow-xl shadow-[#292D22]/12 animate-fade-in"
          >
            {options.map((option, index) => {
              const selected = option.value === value;
              const active = index === activeIndex;

              return (
                <div
                  key={option.value}
                  id={`${listboxId}-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  onPointerMove={() => setActiveIndex(index)}
                  onClick={() => selectOption(option)}
                  className={cn(
                    "flex min-h-8 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                    active || selected
                      ? "bg-[#F3F4EC] text-[#414B30]"
                      : "text-[#55584D] hover:bg-[#F7F5EC] hover:text-[#292D22]",
                    selected && "font-semibold",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {option.indicatorClassName && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          option.indicatorClassName,
                        )}
                      />
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{option.label}</span>
                      {option.description && (
                        <span className="mt-0.5 text-[10px] font-normal leading-4 text-[#77796D]">
                          {option.description}
                        </span>
                      )}
                    </span>
                  </span>
                  {selected && (
                    <Check
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-[#606B45]"
                    />
                  )}
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

export default FilterSelect;
