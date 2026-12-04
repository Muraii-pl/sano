"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";

/** Po tylu ms przerwy wpisywane litery zaczynają nowe wyszukiwanie. */
const TYPEAHEAD_RESET_MS = 500;
/** Skok PageUp / PageDown. */
const PAGE_STEP = 10;
/** Największa wysokość listy (px); mniejsza, gdy po żadnej stronie pola nie ma tyle miejsca. */
const MAX_LIST_HEIGHT = 288;
/** Odstęp listy od pola (px), jak dawne `mt-1`. */
const GAP = 4;
/** Margines listy od krawędzi okna (px). */
const EDGE = 8;
/** Lista nie bywa niższa (px): przy mniejszym miejscu wystaje, ale da się w niej przewijać. */
const MIN_LIST_HEIGHT = 120;

/**
 * Wysokość obszaru, w którym liczy się `position: fixed` (layout viewport). Nie `innerHeight`:
 * ta przy przybliżeniu (Chrome Android) i przy klawiaturze ekranowej (iOS Safari) to wysokość
 * visual viewport, a prostokąt pola jest liczony względem layout viewport.
 */
function viewportHeight() {
  return document.documentElement.clientHeight;
}

/**
 * Położenie listy względem okna. Lista jest w top layer (Popover API) z `position: fixed`,
 * więc nie przycina jej żaden kontener z `overflow` i nie przykrywa żaden `z-index`. Otwiera się
 * w dół, chyba że pod polem brakuje miejsca, a nad nim jest go więcej; wysokość nie przekracza
 * miejsca po wybranej stronie, więc lista mieści się w oknie (np. telefon poziomo).
 */
function popupStyle(rect: DOMRect): CSSProperties {
  const height = viewportHeight();
  const spaceBelow = height - rect.bottom - GAP - EDGE;
  const spaceAbove = rect.top - GAP - EDGE;
  const above = spaceBelow < MAX_LIST_HEIGHT && spaceAbove > spaceBelow;
  const space = above ? spaceAbove : spaceBelow;
  // UA nadaje popoverowi `inset: 0` i `margin: auto`: ustawiamy wszystkie strony wprost.
  return {
    position: "fixed",
    margin: 0,
    left: rect.left,
    width: rect.width,
    right: "auto",
    top: above ? "auto" : rect.bottom + GAP,
    bottom: above ? height - rect.top + GAP : "auto",
    maxHeight: Math.max(MIN_LIST_HEIGHT, Math.min(MAX_LIST_HEIGHT, space)),
  };
}

/**
 * Pole całkiem schowane: poza oknem albo poza widocznym obszarem przewijanego przodka.
 * Lista w top layer wisiałaby wtedy oderwana od pola (np. nad nagłówkiem strony).
 */
function isHidden(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const outside = (clip: { top: number; bottom: number; left: number; right: number }) =>
    rect.bottom <= clip.top ||
    rect.top >= clip.bottom ||
    rect.right <= clip.left ||
    rect.left >= clip.right;
  if (
    outside({
      top: 0,
      left: 0,
      bottom: viewportHeight(),
      right: document.documentElement.clientWidth,
    })
  ) {
    return true;
  }
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (overflowX !== "visible" || overflowY !== "visible") {
      if (outside(parent.getBoundingClientRect())) return true;
    }
  }
  return false;
}

interface ListboxItem {
  label: string;
  disabled?: boolean;
}

interface UseListboxArgs {
  id: string;
  items: readonly ListboxItem[];
  disabled?: boolean;
  /** Indeks, od którego zaczyna się nawigacja po otwarciu (zaznaczona pozycja), albo -1. */
  initialIndex: () => number;
  /** Wybór pozycji: kliknięcie, Enter, Spacja (oraz Tab w liście jednokrotnego wyboru). */
  onPick: (index: number) => void;
  /** Wielokrotny wybór: lista zostaje otwarta po wyborze, a Tab niczego nie wybiera. */
  multiple?: boolean;
  /** Kontener pola i listy: kliknięcie poza nim zamyka listę, z niego liczymy miejsce na listę. */
  rootRef: RefObject<HTMLDivElement | null>;
  /** Rozwinięta lista (`<ul>`): przewijamy ją do aktywnej pozycji przy nawigacji klawiaturą. */
  listRef: RefObject<HTMLUListElement | null>;
  /**
   * Pole tekstowe (`Combobox`): znaki, Spacja i Home/End należą do pola, bez wyszukiwania po
   * pierwszych literach; zamknięta lista nie przechwytuje Enter (wysyła formularz), Tab niczego
   * nie wybiera, a lista otwiera się też bez pozycji (komunikat o braku wyników).
   */
  editable?: boolean;
  /**
   * Stały klucz pozycji do jej id (np. wartość). Domyślnie indeks: w liście, która się zawęża
   * (`Combobox`), ten sam id wskazywałby wtedy inną pozycję i czytnik nie ogłosiłby zmiany.
   */
  optionKey?: (index: number) => string | undefined;
}

/**
 * Stan i obsługa listy. Refy tworzy komponent i podaje w argumentach, a zwracany obiekt ich
 * nie zawiera: można go przekazywać w propsach bez czytania refów w trakcie renderu.
 */
export interface Listbox {
  /** Lista rozwinięta. Zablokowane pole nigdy nie ma rozwiniętej listy. */
  open: boolean;
  activeIndex: number;
  /** Położenie rozwiniętej listy (`style` dla `<ul popover>`). */
  popupStyle: CSSProperties | undefined;
  listId: string;
  labelId: string;
  optionId: (index: number) => string;
  /** Aktywna pozycja wskazana myszą: bez przewijania listy pod kursorem. */
  hover: (index: number) => void;
  /** Wybór pozycji (np. kliknięciem); jednokrotny wybór zamyka listę. */
  pick: (index: number) => void;
  close: () => void;
  toggle: () => void;
  /** Otwiera listę na wybranej pozycji (albo pierwszej wybieralnej), jak klawiatura. */
  openAtSelected: () => void;
  /** Otwiera listę na danej pozycji (np. po wpisaniu tekstu w `Combobox`). */
  openAt: (index: number) => void;
  /** Aktywna pozycja ustawiona z kodu (jak z klawiatury: lista przewija się do niej). */
  highlight: (index: number) => void;
  onTriggerKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onRootBlur: (event: FocusEvent<HTMLElement>) => void;
}

/**
 * Logika listy wyboru wg wzorców WAI-ARIA „select-only combobox” (`Select`, `MultiSelect`:
 * fokus na polu `role="combobox"`) i „combobox with list autocomplete” (`Combobox`, tryb
 * `editable`: fokus w polu tekstowym). Aktywną pozycję listy wskazuje `aria-activedescendant`.
 */
export function useListbox({
  id,
  items,
  disabled = false,
  initialIndex,
  onPick,
  multiple = false,
  rootRef,
  listRef,
  editable = false,
  optionKey,
}: UseListboxArgs): Listbox {
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<CSSProperties>();
  // Przewijamy listę tylko po zmianie z klawiatury albo po otwarciu, nie po ruchu myszy.
  const scrollToActive = useRef(false);
  const typeahead = useRef<{ buffer: string; timer?: ReturnType<typeof setTimeout> }>({
    buffer: "",
  });

  // Zablokowanie pola przy otwartej liście (np. `disabled={pending}`) zamyka ją od razu.
  const open = expanded && !disabled;

  const listId = `${id}-listbox`;
  const labelId = `${id}-label`;
  const optionId = useCallback(
    (index: number) => {
      const key = optionKey?.(index);
      // Id z klucza tylko z bezpiecznych znaków (wartość może być dowolnym tekstem).
      return key === undefined
        ? `${id}-option-${index}`
        : `${id}-option-${key.replace(/[^A-Za-z0-9_-]/g, "_")}`;
    },
    [id, optionKey],
  );

  const enabled = useCallback((index: number) => !items[index]?.disabled, [items]);

  /** Najbliższa wybieralna pozycja od `from` w kierunku `step` (bez zawijania), albo `fallback`. */
  const seek = useCallback(
    (from: number, step: 1 | -1, fallback: number) => {
      for (let i = from; i >= 0 && i < items.length; i += step) {
        if (enabled(i)) return i;
      }
      return fallback;
    },
    [items.length, enabled],
  );

  const first = useCallback(() => seek(0, 1, -1), [seek]);
  const last = useCallback(() => seek(items.length - 1, -1, -1), [seek, items.length]);

  /** Aktywna pozycja z klawiatury: lista przewija się tak, żeby była widoczna. */
  const navigate = useCallback((index: number) => {
    scrollToActive.current = true;
    setActiveIndex(index);
  }, []);

  const hover = useCallback((index: number) => {
    scrollToActive.current = false;
    setActiveIndex(index);
  }, []);

  const updatePlacement = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) setPosition(popupStyle(rect));
  }, [rootRef]);

  const openAt = useCallback(
    (index: number) => {
      // Pusta lista: nie ma czego rozwijać (pole pokazuje komunikat o braku pozycji). W polu
      // tekstowym rozwijamy też pustą: lista pokazuje wtedy „brak wyników”.
      if (disabled || (items.length === 0 && !editable)) return;
      updatePlacement();
      navigate(index);
      setExpanded(true);
    },
    [disabled, items.length, editable, updatePlacement, navigate],
  );

  const openAtSelected = useCallback(() => {
    const selected = initialIndex();
    openAt(selected >= 0 && enabled(selected) ? selected : first());
  }, [initialIndex, openAt, enabled, first]);

  const close = useCallback(() => {
    setExpanded(false);
    setActiveIndex(-1);
    const state = typeahead.current;
    clearTimeout(state.timer);
    state.buffer = "";
  }, []);

  const toggle = useCallback(() => {
    if (open) close();
    else openAtSelected();
  }, [open, close, openAtSelected]);

  const pick = useCallback(
    (index: number) => {
      if (disabled || index < 0 || !enabled(index)) return;
      onPick(index);
      if (!multiple) close();
    },
    [disabled, enabled, onPick, multiple, close],
  );

  /** Pierwsza pozycja zaczynająca się od wpisanych liter. Ta sama litera kilka razy = kolejne trafienia. */
  const findByTypeahead = useCallback(
    (char: string, from: number) => {
      const state = typeahead.current;
      clearTimeout(state.timer);
      state.buffer += char.toLocaleLowerCase("pl");
      state.timer = setTimeout(() => {
        state.buffer = "";
      }, TYPEAHEAD_RESET_MS);

      const repeated = [...state.buffer].every((c) => c === state.buffer[0]);
      const query = repeated ? char.toLocaleLowerCase("pl") : state.buffer;
      const start = repeated ? from + 1 : Math.max(from, 0);
      for (let k = 0; k < items.length; k += 1) {
        const index = (start + k) % items.length;
        const label = items[index]?.label.toLocaleLowerCase("pl") ?? "";
        if (enabled(index) && label.startsWith(query)) {
          return index;
        }
      }
      return -1;
    },
    [items, enabled],
  );

  useEffect(() => {
    const state = typeahead.current;
    return () => clearTimeout(state.timer);
  }, []);

  // Kliknięcie poza polem zamyka listę. Sam `blur` nie wystarcza: Safari nie daje fokusu
  // elementom po kliknięciu, więc kliknięcie obok nie zawsze go wywołuje.
  // Przewinięcie strony (także kontenera z polem) albo zmiana rozmiaru okna przesuwa listę za
  // polem i liczy na nowo, czy mieści się pod nim. Najwyżej raz na klatkę.
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const onViewportChange = (event: Event) => {
      // Przewijanie samej listy nie zmienia jej położenia względem okna.
      if (event.target === listRef.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // Pole schowane po przewinięciu (jak natywny `<select>` w Chrome): zamykamy listę.
        const root = rootRef.current;
        if (root && isHidden(root)) close();
        else updatePlacement();
      });
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    // Przybliżenie (pinch-zoom) i klawiatura ekranowa zmieniają tylko visual viewport.
    window.visualViewport?.addEventListener("resize", onViewportChange);
    window.visualViewport?.addEventListener("scroll", onViewportChange);
    return () => {
      window.visualViewport?.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("scroll", onViewportChange);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
      cancelAnimationFrame(frame);
    };
  }, [open, close, rootRef, listRef, updatePlacement]);

  // Lista ma `popover="manual"`: do top layer trafia dopiero po `showPopover()`. Przed malowaniem,
  // żeby nie mignęła. Bez Popover API (starsze przeglądarki) lista zostaje `fixed` z `z-index`.
  // Sprzątanie zdejmuje ją z top layer i zamyka listę: także wtedy, gdy Next ukrywa stronę
  // (`<Activity>` po nawigacji gestem wstecz albo Alt+←), a element zostaje w DOM.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!open || !list || typeof list.showPopover !== "function") return;
    if (!list.matches(":popover-open")) list.showPopover();
    return () => {
      if (list.matches(":popover-open")) list.hidePopover();
      close();
    };
  }, [open, listRef, close]);

  // Aktywna pozycja widoczna w przewijanej liście. Przewijamy tylko samą listę, nie stronę
  // (`scrollIntoView` przewinąłby też wszystkich przodków), i tylko po zmianie z klawiatury.
  useEffect(() => {
    if (!open || activeIndex < 0 || !scrollToActive.current) return;
    scrollToActive.current = false;
    const list = listRef.current;
    // Pozycja `index` to `index`-te dziecko listy (bez elementów pośrednich).
    const option = list?.children[activeIndex];
    if (!list || !(option instanceof HTMLElement)) return;
    // Z odstępem listy (`py-1`): pierwsza i ostatnia pozycja dociągają listę do samej krawędzi.
    const padding = parseFloat(getComputedStyle(list).paddingTop) || 0;
    const top = option.offsetTop - padding;
    const bottom = option.offsetTop + option.offsetHeight + padding;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [open, activeIndex, listRef]);

  const onTriggerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (disabled) return;
      const { key, altKey, ctrlKey, metaKey } = event;
      const printable = key.length === 1 && !ctrlKey && !metaKey && !altKey;

      if (editable) {
        // Pole tekstowe: lista obsługuje tylko nawigację i wybór, resztę pole.
        if (!open) {
          if (key === "ArrowDown" || key === "ArrowUp") {
            event.preventDefault();
            openAtSelected();
          }
          return;
        }
        if (key === "Home" || key === "End" || key === " " || printable) return;
        if (key === "Tab") {
          close();
          return;
        }
      }

      if (!open) {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) {
          event.preventDefault();
          openAtSelected();
        } else if (key === "Home" || key === "End") {
          event.preventDefault();
          openAt(key === "Home" ? first() : last());
        } else if (printable) {
          event.preventDefault();
          const found = findByTypeahead(key, initialIndex());
          if (found >= 0) openAt(found);
          else openAtSelected();
        }
        return;
      }

      switch (key) {
        case "ArrowDown":
          event.preventDefault();
          navigate(seek(activeIndex + 1, 1, activeIndex));
          return;
        case "ArrowUp":
          event.preventDefault();
          if (altKey) {
            if (!multiple) pick(activeIndex);
            close();
          } else {
            navigate(seek(activeIndex - 1, -1, activeIndex));
          }
          return;
        case "Home":
          event.preventDefault();
          navigate(first());
          return;
        case "End":
          event.preventDefault();
          navigate(last());
          return;
        case "PageDown":
          event.preventDefault();
          navigate(seek(Math.min(activeIndex + PAGE_STEP, items.length - 1), -1, activeIndex));
          return;
        case "PageUp":
          event.preventDefault();
          navigate(seek(Math.max(activeIndex - PAGE_STEP, 0), 1, activeIndex));
          return;
        case "Enter":
          event.preventDefault();
          if (activeIndex >= 0) pick(activeIndex);
          else close();
          return;
        case "Escape":
          // Zatrzymujemy, żeby Escape nie zamknął przy okazji okna dialogowego wokół pola.
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        case "Tab":
          // Bez preventDefault: fokus idzie dalej. Jednokrotny wybór zatwierdza aktywną pozycję.
          if (!multiple && activeIndex >= 0) pick(activeIndex);
          close();
          return;
      }

      if (key === " " && typeahead.current.buffer === "") {
        event.preventDefault();
        pick(activeIndex);
      } else if (printable) {
        event.preventDefault();
        const found = findByTypeahead(key, activeIndex);
        if (found >= 0) navigate(found);
      }
    },
    [
      disabled,
      open,
      openAtSelected,
      openAt,
      first,
      last,
      findByTypeahead,
      initialIndex,
      seek,
      activeIndex,
      multiple,
      pick,
      close,
      navigate,
      items.length,
      editable,
    ],
  );

  const onRootBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (!rootRef.current?.contains(event.relatedTarget as Node | null)) close();
    },
    [rootRef, close],
  );

  return {
    open,
    activeIndex: open ? activeIndex : -1,
    popupStyle: open ? position : undefined,
    listId,
    labelId,
    optionId,
    hover,
    pick,
    close,
    toggle,
    openAtSelected,
    openAt,
    highlight: navigate,
    onTriggerKeyDown,
    onRootBlur,
  };
}
