import { RecipePhoto } from "@sano/ui";

/** Zastępstwo zdjęcia (strona robocza bez bazy): rysunek SVG w adresie `data:`. */
const SAMPLE = {
  src:
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">' +
        '<rect width="400" height="300" fill="#e9b872"/>' +
        '<circle cx="200" cy="160" r="110" fill="#fff8ee"/>' +
        '<circle cx="170" cy="140" r="34" fill="#c2553a"/>' +
        '<circle cx="235" cy="175" r="30" fill="#6a9a3a"/>' +
        '<circle cx="205" cy="205" r="22" fill="#e0a52b"/></svg>',
    ),
};

/** Podgląd `RecipePhoto`: zdjęcie i grafika zastępcza w obu rozmiarach. */
export function PhotoShowcase() {
  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-bold">Zdjęcie potrawy (RecipePhoto)</h2>
      <div className="grid gap-6 sm:grid-cols-2">
        <figure className="grid gap-2">
          <RecipePhoto
            size="full"
            source={SAMPLE}
            alt="Zdjęcie: przykładowa potrawa"
            sizes="20rem"
          />
          <figcaption className="text-muted text-sm">full, ze zdjęciem</figcaption>
        </figure>
        <figure className="grid gap-2">
          <RecipePhoto size="full" />
          <figcaption className="text-muted text-sm">full, bez zdjęcia</figcaption>
        </figure>
      </div>
      <ul className="grid gap-3">
        {[
          { name: "Owsianka z jabłkiem i cynamonem", source: SAMPLE },
          { name: "Bulgur z indykiem i cukinią", source: undefined },
        ].map((item) => (
          <li key={item.name} className="flex items-center gap-3">
            <RecipePhoto size="thumb" source={item.source} />
            <span>{item.name}</span>
          </li>
        ))}
      </ul>
      <p className="text-muted text-sm">thumb: ze zdjęciem i bez (ozdobna, nazwa obok)</p>
    </section>
  );
}
