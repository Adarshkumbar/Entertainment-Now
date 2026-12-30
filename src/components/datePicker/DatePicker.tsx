import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import dayjs from "dayjs";
import {
  FaCalendarAlt,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
} from "react-icons/fa";

import "./style.scss";
import { useI18n } from "../../i18n";

type DatePickerProps = {
  id?: string;
  value?: string | null;
  onChange?: (value: string) => void;
  max?: string | null;
  min?: string | null;
  ariaLabel?: string;
};

type PopoverPosition = {
  top: number;
  left: number;
  width: number;
};

const POPOVER_HEIGHT = 356;
const MARGIN = 8;

const pad = (value: number): string => String(value).padStart(2, "0");

const toISO = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const fromISO = (value?: string | null): Date | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
};

const startOfMonth = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), 1, 12);

const addDays = (date: Date, days: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);

const addMonths = (date: Date, months: number): Date =>
  new Date(date.getFullYear(), date.getMonth() + months, 1, 12);

const monthKey = (date: Date): number =>
  date.getFullYear() * 12 + date.getMonth();

export default function DatePicker({
  id,
  value,
  onChange,
  max,
  min,
  ariaLabel,
}: DatePickerProps) {
  const { locale, t } = useI18n();
  const resolvedAriaLabel = ariaLabel ?? t("datePicker.chooseDate");
  const weekdayFormatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
  });
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    weekdayFormatter.format(new Date(2024, 0, 1 + index))
  );
  const today = new Date();
  const todayISO = toISO(today);
  const maxISO = max || todayISO;
  const selectedDate = fromISO(value);
  const baseDate = selectedDate || today;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(startOfMonth(baseDate));
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  useEffect(() => {
    const next = fromISO(value);
    if (next) setViewMonth(startOfMonth(next));
  }, [value]);

  useEffect(() => {
    if (!open || !pendingFocus.current) return;
    const target = pendingFocus.current;
    pendingFocus.current = null;
    popoverRef.current
      ?.querySelector<HTMLElement>(`[data-date="${target}"]`)
      ?.focus();
  }, [open, viewMonth]);

  useEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const viewportWidth =
        window.visualViewport?.width ?? document.documentElement.clientWidth;
      const viewportHeight =
        window.visualViewport?.height ?? window.innerHeight;
      const width = Math.min(
        Math.max(rect.width, 284),
        viewportWidth - MARGIN * 2
      );

      let left = rect.left;
      left = Math.min(
        Math.max(MARGIN, left),
        viewportWidth - MARGIN - width
      );

      let top = rect.bottom + MARGIN;
      if (top + POPOVER_HEIGHT > viewportHeight - MARGIN) {
        const above = rect.top - MARGIN - POPOVER_HEIGHT;
        top =
          above >= MARGIN
            ? above
            : Math.max(MARGIN, viewportHeight - MARGIN - POPOVER_HEIGHT);
      }

      setPosition({ top, left, width });
    };

    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.visualViewport?.addEventListener("resize", updatePosition);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);

    const focusFrame = requestAnimationFrame(() => popoverRef.current?.focus());

    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const minDate = fromISO(min);
  const maxDate = fromISO(maxISO);
  const canGoPrev = !minDate || monthKey(viewMonth) > monthKey(minDate);
  const canGoNext = !maxDate || monthKey(viewMonth) < monthKey(maxDate);

  const shiftMonth = (delta: number) => {
    if (delta < 0 && !canGoPrev) return;
    if (delta > 0 && !canGoNext) return;
    setViewMonth((current) => addMonths(current, delta));
  };

  const pick = (date: Date) => {
    onChange?.(toISO(date));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const base = fromISO(value) || today;
    setViewMonth(startOfMonth(base));
    setOpen(true);
  };

  const clampToRange = (date: Date): Date => {
    const iso = toISO(date);
    if (min && iso < min) return fromISO(min) || date;
    if (maxISO && iso > maxISO) return fromISO(maxISO) || date;
    return date;
  };

  const focusDate = (date: Date) => {
    const target = clampToRange(date);
    const iso = toISO(target);
    if (monthKey(target) !== monthKey(viewMonth)) {
      pendingFocus.current = iso;
      setViewMonth(startOfMonth(target));
      return;
    }
    requestAnimationFrame(() => {
      popoverRef.current
        ?.querySelector<HTMLElement>(`[data-date="${iso}"]`)
        ?.focus();
    });
  };

  const moveFocus = (
    days: number,
    months = 0,
    edge: "start" | "end" | "" = ""
  ) => {
    const focused = document.activeElement;
    const active =
      focused instanceof HTMLElement ? fromISO(focused.dataset.date) : null;
    let base = active || selectedDate || today;

    if (edge === "start" || edge === "end") {
      const weekday = (base.getDay() + 6) % 7;
      base = addDays(base, edge === "start" ? -weekday : 6 - weekday);
    }

    focusDate(addDays(addMonths(base, months), days));
  };

  const onGridKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    if (
      key !== "ArrowLeft" &&
      key !== "ArrowRight" &&
      key !== "ArrowUp" &&
      key !== "ArrowDown" &&
      key !== "Home" &&
      key !== "End" &&
      key !== "PageUp" &&
      key !== "PageDown"
    ) {
      return;
    }

    event.preventDefault();
    if (key === "ArrowLeft") moveFocus(-1);
    else if (key === "ArrowRight") moveFocus(1);
    else if (key === "ArrowUp") moveFocus(-7);
    else if (key === "ArrowDown") moveFocus(7);
    else if (key === "Home") moveFocus(0, 0, "start");
    else if (key === "End") moveFocus(0, 0, "end");
    else if (key === "PageUp") moveFocus(0, -1);
    else if (key === "PageDown") moveFocus(0, 1);
  };

  const monthStart = startOfMonth(viewMonth);
  const leading = (monthStart.getDay() + 6) % 7;
  const gridStart = addDays(monthStart, -leading);
  const days = Array.from({ length: 42 }, (_, index) =>
    addDays(gridStart, index)
  );

  const todayDisabled = todayISO < (min || "") || todayISO > maxISO;

  return (
    <div className="datePickerField">
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className={`datePickerTrigger ${open ? "isOpen" : ""}`}
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          selectedDate
            ? `${resolvedAriaLabel}: ${dayjs(selectedDate).format(
                "MMMM D, YYYY"
              )}`
            : resolvedAriaLabel
        }
      >
        <FaCalendarAlt aria-hidden="true" />
        <span className={selectedDate ? "" : "placeholder"}>
          {selectedDate
            ? dayjs(selectedDate).format("MMM D, YYYY")
            : t("datePicker.selectDate")}
        </span>
        <FaChevronDown className="chevron" aria-hidden="true" />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={popoverRef}
            className="datePickerPopover"
            role="dialog"
            aria-label={resolvedAriaLabel}
            tabIndex={-1}
            style={{
              top: `${position.top}px`,
              left: `${position.left}px`,
              width: `${position.width}px`,
            }}
            onKeyDown={onGridKeyDown}
          >
            <div className="dpHead">
              <button
                type="button"
                className="dpNav"
                onClick={() => shiftMonth(-1)}
                disabled={!canGoPrev}
                aria-label={t("datePicker.previousMonth")}
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              <span className="dpMonth" aria-live="polite">
                {dayjs(viewMonth).format("MMMM YYYY")}
              </span>
              <button
                type="button"
                className="dpNav"
                onClick={() => shiftMonth(1)}
                disabled={!canGoNext}
                aria-label={t("datePicker.nextMonth")}
              >
                <FaChevronRight aria-hidden="true" />
              </button>
            </div>

            <div className="dpWeekdays" aria-hidden="true">
              {weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div
              className="dpGrid"
              role="group"
              aria-label={t("datePicker.calendarDays")}
            >
              {days.map((date) => {
                const iso = toISO(date);
                const outside = date.getMonth() !== viewMonth.getMonth();
                const disabled = iso < (min || "") || iso > maxISO;
                const selected = iso === value;
                const isToday = iso === todayISO;

                return (
                  <button
                    key={iso}
                    type="button"
                    data-date={iso}
                    className={[
                      "dpDay",
                      outside ? "isOutside" : "",
                      selected ? "isSelected" : "",
                      isToday ? "isToday" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => pick(date)}
                    disabled={disabled}
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={dayjs(date).format("dddd, MMMM D, YYYY")}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="dpFoot">
              <span>{dayjs(viewMonth).format("MMMM YYYY")}</span>
              <button
                type="button"
                className="dpToday"
                onClick={() => pick(today)}
                disabled={todayDisabled}
              >
                {t("common.today")}
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
