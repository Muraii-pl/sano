"use client";

import { Button, IDLE, RecipePhoto, fieldError, type FormState } from "@sano/ui";
import { submitWithoutReset } from "@sano/ui/form-hooks";
import { formatMegabytes, recipeImageSources } from "@sano/core/format";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Confirm, StatusMessage } from "@/features/status/status-controls";
import { changeRecipeImageAction } from "./actions";

/** Limity pliku z domeny (klient nie importuje `@sano/core`), podawane przez stronę. */
export interface RecipeImageLimits {
  maxBytes: number;
  types: readonly string[];
}

interface RecipeImageFormProps {
  recipeId: string;
  recipeName: string;
  imageUrl?: string;
  limits: RecipeImageLimits;
}

const PREVIEW_SIZES = "20rem";
const FIELD_ID = "recipe-image";

/**
 * Osobny formularz zdjęcia na stronie przepisu: zapis od razu zmienia zdjęcie, bez zapisu
 * pozostałych pól. Podgląd wybranego pliku przed wysłaniem pokazuje kadr 4:3, jaki zobaczy web.
 */
export function RecipeImageForm({ recipeId, recipeName, imageUrl, limits }: RecipeImageFormProps) {
  const [state, action, pending] = useActionState(
    changeRecipeImageAction.bind(null, recipeId),
    IDLE,
  );
  // Po udanym zapisie nowy klucz czyści wybór pliku i podgląd.
  const savedAt = state.status === "saved" ? state.at : 0;

  return (
    <section aria-labelledby="recipe-image-heading" className="flex flex-col gap-3">
      <h2 id="recipe-image-heading" className="text-lg font-bold">
        Zdjęcie
      </h2>
      {state.status === "saved" ? <StatusMessage>{state.message}</StatusMessage> : null}
      {state.status === "error" && !fieldError(state, "image") ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      <ImageUpload
        key={savedAt}
        state={state}
        action={action}
        pending={pending}
        recipeName={recipeName}
        imageUrl={imageUrl}
        limits={limits}
      />
      {imageUrl ? (
        <Confirm label="Usuń zdjęcie…" variant="quiet">
          <p>Zdjęcie zniknie z przepisu w aplikacji. Zostanie grafika „Brak zdjęcia”.</p>
          <form action={action}>
            <input type="hidden" name="op" value="remove" />
            <Button type="submit" variant="danger" size="sm" disabled={pending}>
              {pending ? "Zapisywanie…" : "Tak, usuń zdjęcie"}
            </Button>
          </form>
        </Confirm>
      ) : null}
    </section>
  );
}

interface ImageUploadProps extends Omit<RecipeImageFormProps, "recipeId"> {
  state: FormState;
  action: (formData: FormData) => void;
  pending: boolean;
}

interface Chosen {
  url: string;
  name: string;
  /** Kiedy wybrano plik: błąd z serwera sprzed wyboru już go nie dotyczy. */
  at: number;
}

function ImageUpload({ state, action, pending, recipeName, imageUrl, limits }: ImageUploadProps) {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const chosenUrl = useRef<string | null>(null);
  const maxSize = formatMegabytes(limits.maxBytes);

  // Adres podglądu żyje do następnego wyboru albo do odmontowania (po zapisie).
  useEffect(() => () => revoke(chosenUrl.current), []);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    revoke(chosenUrl.current);
    chosenUrl.current = null;
    const file = event.currentTarget.files?.[0];
    const error = file ? checkFile(file, limits, maxSize) : null;
    setClientError(error);
    if (!file || error) {
      setChosen(null);
      return;
    }
    chosenUrl.current = URL.createObjectURL(file);
    setChosen({ url: chosenUrl.current, name: file.name, at: Date.now() });
  }

  const submit = submitWithoutReset(action);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const file = new FormData(event.currentTarget).get("image");
    const error =
      file instanceof File && file.size > 0
        ? checkFile(file, limits, maxSize)
        : "Wybierz plik ze zdjęciem";
    if (error) {
      event.preventDefault();
      setClientError(error);
      return;
    }
    submit(event);
  }

  const serverError =
    state.status === "error" && state.at > (chosen?.at ?? 0)
      ? fieldError(state, "image")
      : undefined;
  const error = clientError ?? serverError;
  const source = chosen
    ? { src: chosen.url }
    : imageUrl
      ? recipeImageSources(imageUrl, "full")
      : undefined;

  return (
    <form
      action={action}
      onSubmit={onSubmit}
      className="grid items-start gap-4 sm:grid-cols-[20rem_1fr]"
    >
      <input type="hidden" name="op" value="save" />
      <figure className="flex flex-col gap-1">
        <RecipePhoto
          source={source}
          size="full"
          alt={chosen ? `Podgląd wybranego zdjęcia: ${recipeName}` : `Zdjęcie: ${recipeName}`}
          sizes={PREVIEW_SIZES}
        />
        <figcaption className="text-muted text-sm">
          {chosen ? (
            <>
              Podgląd, <strong>jeszcze niezapisane</strong>: {chosen.name}
            </>
          ) : imageUrl ? (
            "Obecne zdjęcie (kadr 4:3 jak w aplikacji)"
          ) : null}
        </figcaption>
      </figure>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={FIELD_ID} className="text-sm font-bold">
            {imageUrl ? "Nowe zdjęcie" : "Plik ze zdjęciem"}
          </label>
          <input
            id={FIELD_ID}
            name="image"
            type="file"
            accept={limits.types.join(",")}
            onChange={onChange}
            disabled={pending}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${FIELD_ID}-hint${error ? ` ${FIELD_ID}-error` : ""}`}
            className="file:border-line file:bg-sheet file:rounded-control text-sm file:mr-3 file:min-h-9 file:cursor-pointer file:border file:px-3 file:font-bold"
          />
          <p id={`${FIELD_ID}-hint`} className="text-muted text-sm">
            JPEG, PNG lub WebP, najwyżej {maxSize}. W aplikacji zdjęcie jest pokazywane w kadrze
            4:3, więc brzegi mogą być obcięte.
          </p>
          {error ? (
            <p id={`${FIELD_ID}-error`} role="alert" className="text-margin text-sm font-bold">
              {error}
            </p>
          ) : null}
        </div>
        <div>
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Wysyłanie…" : imageUrl ? "Zmień zdjęcie" : "Zapisz zdjęcie"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Szybka kontrola w przeglądarce; ostatecznie sprawdza use case (i prawdziwy format pliku). */
function checkFile(file: File, limits: RecipeImageLimits, maxSize: string): string | null {
  if (!limits.types.includes(file.type)) return "Obsługiwane formaty: JPEG, PNG, WebP";
  if (file.size > limits.maxBytes) return `Zdjęcie może mieć najwyżej ${maxSize}`;
  return null;
}

function revoke(url: string | null) {
  if (url) URL.revokeObjectURL(url);
}
