import type { StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/json-ld";
import { Photo } from "@/components/photo";
import { palette } from "@/components/pixel/pixel";
import {
  AnswerVignette,
  ArrivalVignette,
  EatVignette,
  HelpVignette,
  HuntVignette,
  LabelVignette,
  ShowVignette,
} from "@/components/pixel/vignettes";
import { Eyebrow } from "@/components/shop/bits";
import { ShopFaq } from "@/components/shop/sections";
import { cardsName, findDestination } from "@/content/cards";
import { productPath } from "@/content/catalogue";
import type {
  CountryGuide,
  GuideLink,
  GuidePhoto,
  GuideScene,
  GuideSection,
  GuideTable,
} from "@/content/peanut-guides";
import { guideAuthor, guideWarning } from "@/content/peanut-guides";
import {
  articleData,
  breadcrumbData,
  faqData,
  itemListData,
} from "@/content/seo";
import ramenWithCard from "@/images/ramen-with-card.webp";
import thaiClassPadThai from "@/images/thai-class-pad-thai.webp";
import tokyoKyushuJangara from "@/images/tokyo-kyushu-jangara.webp";

/** The owners' own photos a section can show. */
const photos: Record<GuidePhoto["id"], StaticImageData> = {
  "ramen-with-card": ramenWithCard,
  "thai-class-pad-thai": thaiClassPadThai,
  "tokyo-kyushu-jangara": tokyoKyushuJangara,
};

/**
 * A country's peanut guide (src/content/peanut-guides.ts) or a page about
 * one question (src/content/question-pages.ts), with a small pixel scene
 * beside each section, like the homepage's "how it works".
 */

const sceneFor = (scene: GuideScene, guide: CountryGuide): ReactNode => {
  switch (scene) {
    case "arrival":
      return <ArrivalVignette country={guide.country} />;
    case "hunt":
      return <HuntVignette />;
    case "label":
      return <LabelVignette />;
    case "show":
      return <ShowVignette tint="var(--color-shop-panel)" />;
    case "answer":
      return <AnswerVignette />;
    case "eat":
      return <EatVignette />;
    case "help":
      return <HelpVignette />;
    default:
      return null;
  }
};

const SceneFrame = ({ children }: { children: ReactNode }) => (
  <div className="border-shop-ink overflow-hidden rounded-[20px] border-2 shadow-[0_4px_0_0_var(--color-shop-ink)]">
    {children}
  </div>
);

/** The words on the button to the country's cards. */
const cardsLinkText = (guide: CountryGuide): string => {
  const destination = findDestination(guide.country);
  return destination ? cardsName(destination) : `${guide.countryName} cards`;
};

/** The last cell of a table row: a link to where the row's facts come from. */
const SourceCell = ({ source }: { source: GuideLink | undefined }) =>
  source ? (
    <td className="py-3 text-base">
      <a
        className="underline decoration-1 underline-offset-4"
        href={source.href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {source.label}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </td>
  ) : null;

/*
 * The wrapper is `relative` so the hidden "opens in a new tab" labels, which
 * are absolutely positioned, scroll with the table instead of widening the
 * whole page on a phone.
 */
const GuideTableView = ({ table }: { table: GuideTable }) => (
  <div className="relative mt-6 overflow-x-auto">
    <table className="w-full min-w-[34rem] border-collapse text-left">
      <caption className="sr-only">{table.caption}</caption>
      <thead>
        <tr className="border-shop-ink border-b-2">
          {table.columns.map((column) => (
            <th
              className="py-2 pr-5 font-mono text-xs tracking-widest uppercase"
              key={column}
              scope="col"
            >
              {column}
            </th>
          ))}
          {table.sources ? (
            <th
              className="py-2 font-mono text-xs tracking-widest uppercase"
              scope="col"
            >
              Source
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, rowIndex) => (
          <tr className="border-shop-ink/25 border-b align-top" key={row.at(0)}>
            {row.map((cell, index) =>
              index === 0 ? (
                <th className="py-3 pr-5 font-semibold" key={cell} scope="row">
                  {cell}
                </th>
              ) : (
                <td className="py-3 pr-5" key={table.columns.at(index)}>
                  {cell}
                </td>
              )
            )}
            <SourceCell source={table.sources?.at(rowIndex)} />
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** A section's words: heading, paragraphs, then any table, list and link. */
const SectionText = ({ section }: { section: GuideSection }) => (
  <>
    <h2
      className="font-serif text-3xl leading-tight sm:text-4xl"
      id={`${section.id}-heading`}
    >
      {section.heading}
    </h2>
    {section.paragraphs.map((paragraph) => (
      <p className="mt-4 max-w-3xl" key={paragraph}>
        {paragraph}
      </p>
    ))}
    {section.table ? <GuideTableView table={section.table} /> : null}
    {section.list ? (
      <ul className="mt-4 max-w-3xl list-disc space-y-3 pl-6">
        {section.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    ) : null}
    {section.link ? (
      <p className="mt-5">
        <Link
          className="font-semibold underline decoration-2 underline-offset-4"
          href={section.link.href}
        >
          {section.link.label} <span aria-hidden="true">→</span>
        </Link>
      </p>
    ) : null}
  </>
);

/** A section with no scene uses the full width, which a table needs. */
const sectionColumns = (section: GuideSection, index: number): string => {
  if (section.photo) {
    return index % 2 === 1
      ? "md:grid-cols-[20rem_1fr]"
      : "md:grid-cols-[1fr_20rem]";
  }
  if (!section.scene) {
    return "";
  }
  return index % 2 === 1
    ? "md:grid-cols-[15rem_1fr]"
    : "md:grid-cols-[1fr_15rem]";
};

/** What sits beside a section's words: a real photo, or a pixel scene. */
const SectionPicture = ({
  guide,
  section,
}: {
  guide: CountryGuide;
  section: GuideSection;
}) => {
  if (section.photo) {
    return (
      <figure>
        <Photo
          alt={section.photo.alt}
          className="border-shop-ink h-auto w-full rounded-[20px] border-2"
          sizes="(min-width: 768px) 20rem, calc(100vw - 2rem)"
          src={photos[section.photo.id]}
        />
        <figcaption className="mt-2 font-mono text-xs tracking-widest uppercase">
          {section.photo.caption}
        </figcaption>
      </figure>
    );
  }
  return section.scene ? (
    <SceneFrame>{sceneFor(section.scene, guide)}</SceneFrame>
  ) : null;
};

const trail = (guide: CountryGuide) => [
  { name: "Home", path: "/" },
  ...(guide.parent
    ? [
        { name: guide.parent.label, path: guide.parent.href },
        { name: guide.title, path: guide.path },
      ]
    : [{ name: `Peanut allergy in ${guide.countryName}`, path: guide.path }]),
];

/** A table's sources line up with its rows; stop the build if they don't. */
const checkSources = (guide: CountryGuide): void => {
  for (const { table, id } of guide.sections) {
    if (table?.sources && table.sources.length !== table.rows.length) {
      throw new Error(
        `${guide.path}, section "${id}": ${table.rows.length} rows but ${table.sources.length} sources`
      );
    }
  }
};

/** Each table on the page as a named list, for search engines. */
const listsIn = (guide: CountryGuide) =>
  guide.sections.flatMap((section) =>
    section.table
      ? [
          itemListData(
            section.table.caption,
            section.table.rows.map((row) => row.at(0) ?? "")
          ),
        ]
      : []
  );

const longDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

export const PeanutGuidePage = ({ guide }: { guide: CountryGuide }) => {
  checkSources(guide);
  return <GuideBody guide={guide} />;
};

const GuideBody = ({ guide }: { guide: CountryGuide }) => (
  <main className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 lg:pt-14">
    <JsonLd
      data={[
        articleData({
          title: guide.title,
          description: guide.metaDescription,
          path: guide.path,
          published: guide.published,
          updated: guide.updated,
          about: guide.topics,
          author: guideAuthor,
        }),
        breadcrumbData(trail(guide)),
        faqData(guide.faq),
        ...listsIn(guide),
      ]}
    />
    <Eyebrow>Guide · {guide.countryName} · peanut allergy</Eyebrow>
    <h1 className="mt-3 max-w-4xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
      {guide.title}
    </h1>
    <p className="mt-6 max-w-3xl text-xl">{guide.intro}</p>
    <p className="mt-5 max-w-3xl text-base">
      By{" "}
      <Link
        className="font-semibold underline decoration-2 underline-offset-4"
        href={guideAuthor.path}
        rel="author"
      >
        {guideAuthor.name}
      </Link>
      , {guideAuthor.about}. Updated{" "}
      <time dateTime={guide.updated}>
        {longDate.format(new Date(guide.updated))}
      </time>
      , with sources linked on the page.
    </p>

    <dl className="border-shop-ink bg-shop-panel mt-8 grid gap-x-8 gap-y-4 rounded-[24px] border-2 p-6 sm:grid-cols-2">
      {guide.quickFacts.map((fact) => (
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

    <p className="bg-shop-highlight text-shop-on-highlight mt-6 max-w-3xl rounded-2xl px-5 py-4">
      <strong>Read this first.</strong> {guideWarning}
    </p>

    {guide.sections.map((section, index) => (
      <section
        aria-labelledby={`${section.id}-heading`}
        className={`border-shop-ink mt-12 grid scroll-mt-28 items-start gap-8 border-t pt-8 ${sectionColumns(section, index)}`}
        id={section.id}
        key={section.id}
      >
        <div className={`min-w-0 ${index % 2 === 1 ? "md:order-2" : ""}`}>
          <SectionText section={section} />
        </div>
        {section.photo || section.scene ? (
          <div
            className={`mx-auto w-full md:mt-2 ${section.photo ? "max-w-80" : "max-w-60"} ${index % 2 === 1 ? "md:order-1" : ""}`}
          >
            <SectionPicture guide={guide} section={section} />
          </div>
        ) : null}
      </section>
    ))}

    <section aria-labelledby="guide-faq-heading" className="mt-16 max-w-3xl">
      <h2
        className="font-serif text-3xl leading-tight sm:text-4xl"
        id="guide-faq-heading"
      >
        {guide.faqHeading ??
          `Questions travellers ask about ${guide.countryName}`}
      </h2>
      <div className="mt-6">
        <ShopFaq items={guide.faq} />
      </div>
    </section>

    <section
      aria-labelledby="guide-cta-heading"
      className="bg-shop-band text-shop-on-band mt-16 grid items-center gap-8 rounded-[28px] p-8 sm:p-10 md:grid-cols-[1fr_13rem]"
    >
      <div>
        <h2
          className="font-serif text-3xl leading-tight sm:text-4xl"
          id="guide-cta-heading"
        >
          Take the card that asks for you.
        </h2>
        <p className="mt-4">
          Our {guide.countryName} set has a chef card that asks the kitchen for
          a clear yes or no, and an emergency card with the local ambulance
          number. English is on the back of both.
        </p>
        <Link
          className="bg-shop-bg text-shop-ink hover:bg-shop-panel focus-visible:outline-shop-on-band mt-6 inline-flex gap-2 rounded-full px-7 py-4 font-semibold focus-visible:outline-3 focus-visible:outline-offset-4"
          href={productPath(guide.country)}
        >
          See the {cardsLinkText(guide)} <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="mx-auto w-full max-w-52">
        <SceneFrame>
          <AnswerVignette tint={palette.m} />
        </SceneFrame>
      </div>
    </section>

    <section
      aria-labelledby="guide-sources-heading"
      className="mt-16 max-w-3xl"
    >
      <h2 className="font-serif text-2xl" id="guide-sources-heading">
        Sources
      </h2>
      <p className="mt-2 text-base">
        Checked on {guide.sourcesChecked ?? guide.updated}.{" "}
        {guide.parent
          ? "Recipes and menus change: ask every time."
          : "Rules change: the official pages have the final word."}
      </p>
      <ul className="mt-4 space-y-2 text-base">
        {guide.sources.map((source) => (
          <li key={source.href}>
            <a
              className="underline decoration-1 underline-offset-4"
              href={source.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              {source.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  </main>
);
