"use client";

// Wejście `@sano/ui/select`: własne listy wyboru (bez natywnego `<select>`). Mają stan, więc są
// komponentami klienckimi i nie mogą być w `@sano/ui` (tam tylko komponenty bez stanu).
export { Select, type SelectProps } from "./select/select";
export { MultiSelect, type MultiSelectProps } from "./select/multi-select";
export type { SelectOption } from "./select/types";
