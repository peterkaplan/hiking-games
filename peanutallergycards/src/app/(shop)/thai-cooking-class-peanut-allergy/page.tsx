import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Photo } from "@/components/photo";
import { buttonPrimary, CheckIcon, Eyebrow } from "@/components/shop/bits";
import { RecipeCard } from "@/components/shop/recipe";
import { ShopFaq } from "@/components/shop/sections";
import { classPhotos } from "@/components/shop/thai-class-photos";
import { cardsName, findDestination } from "@/content/cards";
import { productPath } from "@/content/catalogue";
import { guideAuthor, PEANUT_ALLERGY_TOPIC } from "@/content/peanut-guides";
import {
  articleData,
  breadcrumbData,
  faqData,
  pageMetadata,
  THAI_CLASS_SHARE_IMAGE,
} from "@/content/seo";
import type { ClassMoment } from "@/content/thai-cooking-class";
import {
  CLASS_PATH,
  CLASS_WHEN,
  classCardResult,
  classDescription,
  classFaq,
  classMoments,
  classOpening,
  classPlace,
  classQuestions,
  classTitle,
  PUBLISHED,
  recipes,
  UPDATED,
} from "@/content/thai-cooking-class";

export const metadata: Metadata = pageMetadata({
  title: "A Thai Cooking Class in Krabi With a Peanut Allergy",
  titleIsComplete: true,
  description: classDescription,
  path: CLASS_PATH,
  shareTitle: classTitle,
  shareDescription:
    "The chef read both sides of the card and took the peanuts out of everything. Pad thai and pandan chicken, with both recipes.",
  shareImage: THAI_CLASS_SHARE_IMAGE,
});

const thailand = findDestination("thailand");

const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${classPlace.name} ${classPlace.town}`)}`;

const textLink = "font-semibold underline decoration-2 underline-offset-4";

const longDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

const Moment = ({
  eager = false,
  label,
  moment,
}: {
  /** The first photo on the page: load it straight away. */
  eager?: boolean;
  /** "01", "02", ... */
  label: string;
  moment: ClassMoment;
}) => (
  <article
    className="border-shop-ink grid scroll-mt-28 items-start gap-6 border-t pt-10 sm:grid-cols-2 sm:gap-10"
    id={moment.id}
  >
    <figure>
      <Photo
        alt={moment.photo.alt}
        className="border-shop-ink aspect-[4/5] w-full rounded-[28px] border-2 object-cover"
        priority={eager}
        sizes="(min-width: 1024px) 480px, (min-width: 640px) 50vw, calc(100vw - 2rem)"
        src={classPhotos[moment.photo.id]}
      />
      <figcaption className="mt-2 font-mono text-xs tracking-widest uppercase">
        {moment.photo.caption}
      </figcaption>
    </figure>
    <div className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <h2 className="mt-2 font-serif text-4xl tracking-tight sm:text-5xl">
        {moment.heading}
      </h2>
      <div className="mt-5 space-y-4">
        {moment.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {moment.link ? (
        <p className="mt-5">
          <Link className={textLink} href={moment.link.href}>
            {moment.link.label} <span aria-hidden="true">→</span>
          </Link>
        </p>
      ) : null}
    </div>
  </article>
);

const ThaiCookingClassPage = () => (
  <main className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 lg:pt-14">
    <JsonLd
      data={[
        articleData({
          title: classTitle,
          description: classDescription,
          path: CLASS_PATH,
          published: PUBLISHED,
          updated: UPDATED,
          author: guideAuthor,
          image: THAI_CLASS_SHARE_IMAGE.url,
          about: [
            PEANUT_ALLERGY_TOPIC,
            {
              name: "Thai cuisine",
              sameAs: "https://en.wikipedia.org/wiki/Thai_cuisine",
            },
          ],
        }),
        breadcrumbData([
          { name: "Home", path: "/" },
          {
            name: "Peanut allergy in Thailand",
            path: "/peanut-allergy-thailand",
          },
          { name: classTitle, path: CLASS_PATH },
        ]),
        faqData(classFaq),
      ]}
    />
    <Eyebrow>
      A food journal · {classPlace.town}, {classPlace.country}, {CLASS_WHEN}
    </Eyebrow>
    <h1 className="mt-3 max-w-4xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-7xl">
      {classTitle}
    </h1>
    <div className="mt-6 max-w-2xl space-y-4 text-xl">
      {classOpening.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
    <p className="mt-5 flex max-w-2xl items-start gap-2 font-semibold">
      <CheckIcon className="mt-1 size-5 shrink-0" />
      {classCardResult}
    </p>
    <p className="mt-5 max-w-2xl text-base">
      By{" "}
      <Link className={textLink} href={guideAuthor.path} rel="author">
        {guideAuthor.name}
      </Link>
      , {guideAuthor.about}. Updated{" "}
      <time dateTime={UPDATED}>{longDate.format(new Date(UPDATED))}</time>.
    </p>
    <p className="mt-3 max-w-2xl text-base">
      {classPlace.name}, {classPlace.town}.{" "}
      <a
        className={textLink}
        href={mapLink}
        rel="noopener noreferrer"
        target="_blank"
      >
        Find it on a map
        <span className="sr-only">
          : {classPlace.name} (opens in a new tab)
        </span>
      </a>
    </p>

    <div className="mt-14 space-y-12">
      {classMoments.map((moment, index) => (
        <Moment
          eager={index === 0}
          key={moment.id}
          label={String(index + 1).padStart(2, "0")}
          moment={moment}
        />
      ))}
    </div>

    <section aria-labelledby="recipes-heading" className="mt-24">
      <h2
        className="font-serif text-4xl tracking-tight sm:text-5xl"
        id="recipes-heading"
      >
        Cook them at home
      </h2>
      <p className="mt-4 max-w-2xl">
        Our versions of the two dishes, with no peanuts in either. They are our
        recipes, not the hotel&apos;s.
      </p>
      <ul className="mt-8 grid gap-6 md:grid-cols-2">
        {recipes.map((recipe) => (
          <li key={recipe.path}>
            <RecipeCard recipe={recipe} />
          </li>
        ))}
      </ul>
    </section>

    <section aria-labelledby="questions-heading" className="mt-24 max-w-3xl">
      <h2
        className="font-serif text-4xl tracking-tight sm:text-5xl"
        id="questions-heading"
      >
        {classQuestions.heading}
      </h2>
      <p className="mt-4">{classQuestions.intro}</p>
      <ol className="mt-6 list-decimal space-y-3 pl-6">
        {classQuestions.questions.map((question) => (
          <li key={question}>{question}</li>
        ))}
      </ol>
      <p className="mt-6">
        <Link className={textLink} href="/how-to-use-a-chef-card">
          How to use a chef card, and what to do when the answer is no{" "}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
      <p className="mt-3">
        <Link className={textLink} href="/thai-dishes-with-peanuts">
          Thai dishes that usually contain peanuts{" "}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>

    <section aria-labelledby="class-faq-heading" className="mt-24">
      <h2
        className="font-serif text-4xl tracking-tight sm:text-5xl"
        id="class-faq-heading"
      >
        Cooking classes and peanuts: your questions
      </h2>
      <div className="mt-8">
        <ShopFaq items={classFaq} />
      </div>
    </section>

    {thailand ? (
      <section
        aria-labelledby="card-heading"
        className="bg-shop-panel border-shop-ink mt-24 rounded-[28px] border-2 p-8 sm:p-12"
      >
        <h2
          className="font-serif text-4xl tracking-tight sm:text-5xl"
          id="card-heading"
        >
          The card we showed.
        </h2>
        <p className="mt-4 max-w-2xl">
          We gave Julia&apos;s chef card to the chef, and they read both sides:
          Thai on the front, English on the back. It tells the kitchen what she
          can&apos;t eat and asks if they can cook for her. Our Thailand set has
          it, with an emergency card that gives the ambulance number.
        </p>
        <Link
          className={`${buttonPrimary} mt-8`}
          href={productPath(thailand.slug)}
        >
          See the {cardsName(thailand)} <span aria-hidden="true">→</span>
        </Link>
      </section>
    ) : null}
  </main>
);

export default ThaiCookingClassPage;
