import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Photo } from "@/components/photo";
import { Eyebrow } from "@/components/shop/bits";
import { ShopFaq } from "@/components/shop/sections";
import { cardsName, findDestination } from "@/content/cards";
import { productPath } from "@/content/catalogue";
import { breadcrumbData, faqData, recipeData } from "@/content/seo";
import type { Recipe } from "@/content/thai-cooking-class";
import {
  CLASS_PATH,
  CLASS_WHEN,
  classPlace,
  PUBLISHED,
  recipeNote,
  UPDATED,
} from "@/content/thai-cooking-class";
import { classPhotos } from "./thai-class-photos";

/**
 * One recipe from the Thai cooking class (src/content/thai-cooking-class.ts):
 * the photo, what goes in, what to do, and what leaving the peanuts out
 * means. One recipe to a page, which is what search engines show as a recipe.
 */

const longDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

const thailand = findDestination("thailand");

const textLink = "font-semibold underline decoration-2 underline-offset-4";

const Ingredients = ({ recipe }: { recipe: Recipe }) => (
  <section aria-labelledby="ingredients-heading">
    <h2
      className="font-serif text-3xl leading-tight sm:text-4xl"
      id="ingredients-heading"
    >
      Ingredients
    </h2>
    {recipe.ingredients.map((group) => (
      <div className="mt-6" key={group.heading}>
        <h3 className="font-mono text-xs tracking-widest uppercase">
          {group.heading}
        </h3>
        <ul className="border-shop-ink/25 mt-2 border-t">
          {group.items.map((item) => (
            <li className="border-shop-ink/25 border-b py-2" key={item}>
              {item}
            </li>
          ))}
        </ul>
      </div>
    ))}
  </section>
);

const Method = ({ recipe }: { recipe: Recipe }) => (
  <section aria-labelledby="method-heading">
    <h2
      className="font-serif text-3xl leading-tight sm:text-4xl"
      id="method-heading"
    >
      Method
    </h2>
    <ol className="mt-6 space-y-6">
      {recipe.steps.map((step, index) => (
        <li
          className="grid scroll-mt-28 grid-cols-[2.5rem_1fr] gap-3"
          id={`step-${index + 1}`}
          key={step.name}
        >
          <span
            aria-hidden="true"
            className="bg-shop-ink text-shop-bg flex size-9 items-center justify-center rounded-full font-mono text-sm"
          >
            {index + 1}
          </span>
          <div>
            <h3 className="font-semibold">{step.name}</h3>
            <p className="mt-1">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);

const Notes = ({ recipe }: { recipe: Recipe }) => (
  <div className="mt-16 grid gap-12 md:grid-cols-2">
    <section aria-labelledby="notes-heading">
      <h2
        className="font-serif text-3xl leading-tight sm:text-4xl"
        id="notes-heading"
      >
        {recipe.notes.heading}
      </h2>
      <ul className="mt-4 list-disc space-y-3 pl-6">
        {recipe.notes.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {recipe.notes.link ? (
        <p className="mt-5">
          <Link className={textLink} href={recipe.notes.link.href}>
            {recipe.notes.link.label} <span aria-hidden="true">→</span>
          </Link>
        </p>
      ) : null}
    </section>
    <section aria-labelledby="tips-heading">
      <h2
        className="font-serif text-3xl leading-tight sm:text-4xl"
        id="tips-heading"
      >
        Tips
      </h2>
      <ul className="mt-4 list-disc space-y-3 pl-6">
        {recipe.tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  </div>
);

/** A link to the other recipe, as a card with its photo. */
export const RecipeCard = ({ recipe }: { recipe: Recipe }) => (
  <Link
    className="border-shop-ink bg-shop-panel hover:bg-shop-highlight focus-visible:outline-shop-ink group grid grid-cols-[7rem_1fr] items-center gap-5 rounded-[24px] border-2 p-4 transition focus-visible:outline-3 focus-visible:outline-offset-4 sm:grid-cols-[9rem_1fr]"
    href={recipe.path}
  >
    <Photo
      alt=""
      className="border-shop-ink aspect-square w-full rounded-[16px] border-2 object-cover"
      sizes="9rem"
      src={classPhotos[recipe.photo.id]}
    />
    <span>
      <span className="block font-mono text-xs tracking-widest uppercase">
        Recipe · {recipe.cardLine}
      </span>
      <span className="mt-1 block font-serif text-2xl leading-tight">
        {recipe.title}
      </span>
      <span aria-hidden="true" className="mt-3 block font-mono text-sm">
        COOK IT →
      </span>
    </span>
  </Link>
);

export const RecipePage = ({
  other,
  recipe,
}: {
  /** The other recipe from the class, linked at the bottom. */
  other: Recipe;
  recipe: Recipe;
}) => (
  <main className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 lg:pt-14">
    <JsonLd
      data={[
        recipeData({
          title: recipe.title,
          description: recipe.metaDescription,
          path: recipe.path,
          published: PUBLISHED,
          updated: UPDATED,
          images: recipe.images,
          category: recipe.category,
          keywords: recipe.keywords,
          yield: recipe.yield,
          times: recipe.times,
          ingredients: recipe.ingredients.flatMap((group) => group.items),
          steps: recipe.steps,
        }),
        breadcrumbData([
          { name: "Home", path: "/" },
          { name: "Thai cooking class", path: CLASS_PATH },
          { name: recipe.title, path: recipe.path },
        ]),
        faqData(recipe.faq),
      ]}
    />
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0">
        <Eyebrow>Recipe · Thai · no peanuts</Eyebrow>
        <h1 className="mt-3 font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
          {recipe.title}
        </h1>
        <p className="mt-6 text-xl">{recipe.intro}</p>
        <p className="mt-5 text-base">
          From{" "}
          <Link className={textLink} href={CLASS_PATH}>
            our Thai cooking class
          </Link>{" "}
          in {classPlace.town}, {CLASS_WHEN}. The recipe is ours, not the
          hotel&apos;s. Updated{" "}
          <time dateTime={UPDATED}>{longDate.format(new Date(UPDATED))}</time>.
        </p>
        <dl className="border-shop-ink bg-shop-panel mt-8 grid grid-cols-2 gap-x-8 gap-y-4 rounded-[24px] border-2 p-6 sm:grid-cols-4">
          {recipe.quickFacts.map((fact) => (
            <div key={fact.label}>
              <dt className="font-mono text-xs tracking-widest uppercase">
                {fact.label}
              </dt>
              <dd className="mt-1 font-serif text-2xl leading-tight">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <figure>
        <Photo
          alt={recipe.photo.alt}
          className="border-shop-ink aspect-[4/5] w-full rounded-[28px] border-2 object-cover"
          priority
          sizes="(min-width: 1024px) 22rem, calc(100vw - 2rem)"
          src={classPhotos[recipe.photo.id]}
        />
        <figcaption className="mt-2 font-mono text-xs tracking-widest uppercase">
          {recipe.photo.caption}
        </figcaption>
      </figure>
    </div>

    <p className="bg-shop-highlight text-shop-on-highlight mt-8 max-w-3xl rounded-2xl px-5 py-4">
      <strong>Read this first.</strong> {recipeNote}
    </p>

    <div className="border-shop-ink mt-12 grid gap-12 border-t pt-8 md:grid-cols-[20rem_1fr]">
      <Ingredients recipe={recipe} />
      <Method recipe={recipe} />
    </div>

    <Notes recipe={recipe} />

    <section aria-labelledby="recipe-faq-heading" className="mt-16 max-w-3xl">
      <h2
        className="font-serif text-3xl leading-tight sm:text-4xl"
        id="recipe-faq-heading"
      >
        {recipe.faqHeading}
      </h2>
      <div className="mt-6">
        <ShopFaq items={recipe.faq} />
      </div>
    </section>

    <section aria-labelledby="more-heading" className="mt-16 max-w-3xl">
      <h2
        className="font-serif text-3xl leading-tight sm:text-4xl"
        id="more-heading"
      >
        The other dish from the class
      </h2>
      <div className="mt-6">
        <RecipeCard recipe={other} />
      </div>
      <p className="mt-5">
        <Link className={textLink} href={CLASS_PATH}>
          The class itself, and what to ask a cooking school{" "}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>

    {thailand ? (
      <section
        aria-labelledby="recipe-cta-heading"
        className="bg-shop-band text-shop-on-band mt-16 rounded-[28px] p-8 sm:p-10"
      >
        <h2
          className="font-serif text-3xl leading-tight sm:text-4xl"
          id="recipe-cta-heading"
        >
          Eating it in Thailand instead?
        </h2>
        <p className="mt-4 max-w-2xl">
          Our Thailand set has a chef card that asks the kitchen for a clear yes
          or no, and an emergency card with the local ambulance number. English
          is on the back of both.
        </p>
        <Link
          className="bg-shop-bg text-shop-ink hover:bg-shop-panel focus-visible:outline-shop-on-band mt-6 inline-flex gap-2 rounded-full px-7 py-4 font-semibold focus-visible:outline-3 focus-visible:outline-offset-4"
          href={productPath(thailand.slug)}
        >
          See the {cardsName(thailand)} <span aria-hidden="true">→</span>
        </Link>
      </section>
    ) : null}
  </main>
);
