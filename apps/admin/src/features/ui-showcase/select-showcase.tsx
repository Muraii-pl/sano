"use client";

import { Button } from "@sano/ui";
import { Combobox, MultiSelect, Select, type SelectOption } from "@sano/ui/select";
import { submitWithoutReset } from "@sano/ui/form-hooks";
import { useActionState, useState, type FormEvent } from "react";

const PRODUCTS: SelectOption[] = [
  "Awokado",
  "Banan",
  "Borówki",
  "Brokuł",
  "Brzoskwinia",
  "Cebula",
  "Ciecierzyca",
  "Cukinia",
  "Czosnek",
  "Dynia",
  "Fasola czerwona",
  "Jabłko",
  "Jajko",
  "Jogurt naturalny",
  "Kasza gryczana",
  "Kasza jaglana",
  "Łosoś",
  "Makaron pełnoziarnisty",
  "Marchew",
  "Masło orzechowe",
  "Mleko 2%",
  "Oliwa z oliwek",
  "Owsianka",
  "Papryka czerwona",
  "Pierś z kurczaka",
  "Pomidor",
  "Ryż basmati",
  "Ser twarogowy",
  "Szpinak",
  "Ziemniaki",
].map((label, index) => ({ value: `p${index}`, label }));

const MEASURES: SelectOption[] = [
  { value: "szt", label: "sztuka" },
  { value: "lyz", label: "łyżka" },
  { value: "lyzc", label: "łyżeczka" },
  { value: "szkl", label: "szklanka", disabled: true },
  { value: "gar", label: "garść" },
];

const GROUPS: SelectOption[] = [
  { value: "g1", label: "Śniadania" },
  { value: "g2", label: "Obiady" },
  { value: "g3", label: "Kolacje" },
  { value: "g4", label: "Przekąski" },
  { value: "g5", label: "Do 400 kcal" },
  { value: "g6", label: "Wegetariańskie" },
];

/** Akcja formularza z listą z wyszukiwaniem: zwraca wysłany produkt. */
function comboboxDemoAction(_previous: string, data: FormData): string {
  return JSON.stringify({ product: data.getAll("product") });
}

/** Akcja jak w formularzach z Server Actions: dostaje FormData po walidacji pól wymaganych. */
function requiredDemoAction(_previous: string, data: FormData): string {
  return JSON.stringify({ meal: data.get("meal"), groupId: data.getAll("groupId") });
}

/** Przykłady obu list: tryb kontrolowany, niekontrolowany w formularzu, błąd, blokada. */
export function SelectShowcase() {
  const [product, setProduct] = useState("");
  const [groups, setGroups] = useState<string[]>(["g2"]);
  const [submitted, setSubmitted] = useState<string>("");
  const [edgeSubmitted, setEdgeSubmitted] = useState<string>("");
  const [blocked, setBlocked] = useState(false);
  const [requiredSent, requiredAction] = useActionState(requiredDemoAction, "");
  const [comboSent, comboAction] = useActionState(comboboxDemoAction, "");
  const [comboProduct, setComboProduct] = useState("p16");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSubmitted(JSON.stringify({ measure: data.get("measure"), groupId: data.getAll("groupId") }));
  }

  function onEdgeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setEdgeSubmitted(
      JSON.stringify({
        staleMeasure: data.getAll("staleMeasure"),
        staleGroups: data.getAll("staleGroups"),
        empty: data.getAll("empty"),
        duplicated: data.getAll("duplicated"),
      }),
    );
  }

  return (
    <div className="grid max-w-3xl gap-10">
      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Kontrolowane</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            id="demo-product"
            label="Produkt"
            placeholder="Wybierz produkt…"
            hint="30 pozycji: przewijanie i wpisywanie pierwszych liter."
            options={PRODUCTS}
            value={product}
            onValueChange={setProduct}
          />
          <MultiSelect
            id="demo-groups"
            label="Grupy przepisu"
            placeholder="Wybierz grupy…"
            options={GROUPS}
            value={groups}
            onValueChange={setGroups}
          />
        </div>
        <p className="text-muted text-sm" aria-live="polite">
          Stan: produkt = <code>{product || "(pusty)"}</code>, grupy ={" "}
          <code>{groups.join(", ") || "(brak)"}</code>
        </p>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">W formularzu (FormData)</h2>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="demo-measure"
              name="measure"
              label="Miara domowa"
              placeholder="Bez miary (same gramy)"
              options={MEASURES}
              defaultValue="lyz"
            />
            <MultiSelect
              id="demo-form-groups"
              name="groupId"
              label="Grupy"
              options={GROUPS}
              defaultValue={["g1", "g5"]}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">Wyślij</Button>
            <Button type="reset" variant="secondary">
              Reset
            </Button>
          </div>
          <p className="text-muted text-sm" aria-live="polite">
            FormData: <code>{submitted || "(nie wysłano)"}</code>
          </p>
        </form>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Błąd i blokada</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            id="demo-error"
            label="Pora"
            placeholder="Wybierz porę…"
            options={[
              { value: "AT", label: "O godzinie" },
              { value: "AFTER", label: "Po poprzednim posiłku" },
            ]}
            error="Wybierz porę posiłku"
          />
          <MultiSelect
            id="demo-error-groups"
            label="Grupy"
            options={GROUPS}
            error="Przepis musi mieć co najmniej jedną grupę"
          />
          <Select
            id="demo-disabled"
            label="Miara (zablokowana)"
            placeholder="Najpierw produkt"
            options={MEASURES}
            disabled
          />
          <MultiSelect
            id="demo-disabled-groups"
            label="Grupy (zablokowane)"
            options={GROUPS}
            defaultValue={["g1"]}
            disabled
          />
        </div>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Przypadki brzegowe</h2>
        <p className="text-muted text-sm">
          Wartość spoza opcji (np. usunięta miara lub grupa) nie trafia do formularza. Pusta lista
          się nie rozwija. Powtórzona wartość liczy się raz.
        </p>
        <form onSubmit={onEdgeSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="demo-stale-measure"
              name="staleMeasure"
              label="Miara usuniętego produktu"
              placeholder="Bez miary (same gramy)"
              options={MEASURES}
              defaultValue="usunieta"
            />
            <MultiSelect
              id="demo-stale-groups"
              name="staleGroups"
              label="Grupy z usuniętą grupą"
              options={GROUPS}
              defaultValue={["g2", "usunieta"]}
            />
            <Select id="demo-empty" name="empty" label="Pusta lista" options={[]} />
            <MultiSelect
              id="demo-duplicated"
              name="duplicated"
              label="Powtórzona wartość"
              options={[...GROUPS.slice(0, 2), { value: "g1", label: "Śniadania (kopia)" }]}
              disabled={blocked}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">Wyślij</Button>
            <Button type="button" variant="secondary" onClick={() => setBlocked((b) => !b)}>
              {blocked ? "Odblokuj" : "Zablokuj"} „Powtórzona wartość”
            </Button>
          </div>
          <p className="text-muted text-sm" aria-live="polite">
            FormData: <code>{edgeSubmitted || "(nie wysłano)"}</code>
          </p>
        </form>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Lista z wyszukiwaniem (Combobox)</h2>
        <p className="text-muted text-sm">
          Wpisany tekst zawęża listę po fragmencie nazwy, bez polskich znaków i wielkości liter
          („lo” znajdzie „Łosoś”, „nat” znajdzie „Jogurt naturalny”). Escape i wyjście z pola bez
          wyboru przywracają nazwę wybranej pozycji; wyczyszczony tekst czyści wybór.
        </p>
        <form
          action={comboAction}
          onSubmit={submitWithoutReset(comboAction)}
          noValidate
          className="grid gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Combobox
              id="demo-combo"
              name="product"
              label="Produkt (w formularzu, wymagany)"
              placeholder="Wpisz nazwę produktu…"
              options={PRODUCTS}
              required
              requiredMessage="Wybierz produkt"
            />
            <Combobox
              id="demo-combo-controlled"
              label="Produkt (kontrolowany)"
              options={PRODUCTS}
              value={comboProduct}
              onValueChange={setComboProduct}
              hint={`Wartość: ${comboProduct || "(pusta)"}`}
            />
            <div className="flex items-end">
              {/* Zmiana wartości z zewnątrz w trakcie pisania: pole wraca do nazwy nowej wartości. */}
              <Button type="button" variant="secondary" onClick={() => setComboProduct("p1")}>
                Ustaw z zewnątrz: Banan
              </Button>
            </div>
            <Combobox
              id="demo-combo-disabled"
              label="Produkt (zablokowany)"
              options={PRODUCTS}
              defaultValue="p1"
              disabled
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">Wyślij</Button>
            <Button type="reset" variant="secondary">
              Reset
            </Button>
          </div>
          <p className="text-muted text-sm" aria-live="polite">
            Wysłano: <code>{comboSent || "(nie wysłano)"}</code>
          </p>
        </form>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Pole wymagane</h2>
        <p className="text-muted text-sm">
          Wysyłka bez wyboru zatrzymuje formularz, pokazuje komunikat i przenosi fokus na pierwsze
          puste pole. Formularz jak w aplikacji: <code>useActionState</code> i{" "}
          <code>submitWithoutReset</code>.
        </p>
        <form
          action={requiredAction}
          onSubmit={submitWithoutReset(requiredAction)}
          noValidate
          className="grid gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="demo-required-meal"
              name="meal"
              label="Posiłek"
              placeholder="Wybierz posiłek…"
              options={[
                { value: "sniadanie", label: "Śniadanie" },
                { value: "obiad", label: "Obiad" },
                { value: "kolacja", label: "Kolacja" },
              ]}
              required
            />
            <MultiSelect
              id="demo-required-groups"
              name="groupId"
              label="Grupy"
              options={GROUPS}
              required
              requiredMessage="Wybierz co najmniej jedną grupę"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">Zapisz</Button>
            <Button type="reset" variant="secondary">
              Reset
            </Button>
          </div>
          <p className="text-muted text-sm" aria-live="polite">
            Wysłano: <code>{requiredSent || "(nie wysłano)"}</code>
          </p>
        </form>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">W kontenerze z overflow</h2>
        <p className="text-muted text-sm">
          Lista jest w top layer (Popover API): kontener z <code>overflow: hidden</code> i
          przewijaniem jej nie przycina, a przy przewinięciu kontenera idzie za polem.
        </p>
        <div
          id="demo-overflow-box"
          className="border-line rounded-control h-40 overflow-auto border p-4"
        >
          <div className="grid h-72 content-start gap-4">
            <MultiSelect
              id="demo-overflow-groups"
              label="Grupy w przewijanym kontenerze"
              options={GROUPS}
              defaultValue={["g1"]}
            />
          </div>
        </div>
      </section>

      <section className="grid gap-4 pb-8">
        <h2 className="text-xl font-bold">Na dole strony</h2>
        <p className="text-muted text-sm">
          Gdy pod polem brakuje miejsca, lista otwiera się w górę.
        </p>
        <Select id="demo-bottom" label="Produkt" options={PRODUCTS} />
      </section>
    </div>
  );
}
