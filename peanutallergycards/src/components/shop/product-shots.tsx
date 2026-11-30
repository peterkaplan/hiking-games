import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { Photo } from "@/components/photo";
import type { Destination } from "@/content/cards";
import type { CatalogueCountry } from "@/content/catalogue";
import { cardPictures } from "./card-pictures";
import { Flag } from "./flags";

/*
 * The cards as the shop shows them. Each card is a picture drawn from the
 * wording in src/content/cards by `npm run cards` (see design/cards): the
 * same design as the printed card, and wording that can't be selected and
 * copied off the page.
 */

/** The widest a card is shown: the main picture in a product gallery. */
const cardSizes = "(min-width: 640px) 36rem, 92vw";

const CardPicture = ({
  alt,
  className = "",
  src,
}: {
  alt: string;
  className?: string;
  src: StaticImageData;
}) => (
  <Photo
    alt={alt}
    className={`h-auto w-full drop-shadow-[0_14px_18px_rgba(0,0,0,0.28)] ${className}`}
    sizes={cardSizes}
    src={src}
  />
);

interface ShotProps {
  className?: string;
  destination: Destination;
}

export const ChefFrontCard = ({ className, destination }: ShotProps) => {
  const { front } = destination.chefCard;
  const picture = cardPictures(destination.slug)?.chefFront;
  if (!(front && picture)) {
    return null;
  }
  return (
    <CardPicture
      alt={`${destination.country} chef card, ${front.language.name} side: the allergy warning beside a no-peanut sign, what the kitchen must do, and the question for the restaurant`}
      className={className}
      src={picture}
    />
  );
};

export const ChefBackCard = ({ className, destination }: ShotProps) => {
  const picture = cardPictures(destination.slug)?.chefBack;
  if (!picture) {
    return null;
  }
  return (
    <CardPicture
      alt={`${destination.country} chef card, English side: the same warning, kitchen instructions and question, in English`}
      className={className}
      src={picture}
    />
  );
};

export const EmergencyFrontCard = ({ className, destination }: ShotProps) => {
  const { front } = destination.emergencyCard;
  const picture = cardPictures(destination.slug)?.emergencyFront;
  if (!(front && picture)) {
    return null;
  }
  return (
    <CardPicture
      alt={`${destination.country} emergency card, ${front.language.name} side: a call for urgent help and the ambulance number, ${destination.emergencyNumber}`}
      className={className}
      src={picture}
    />
  );
};

export const EmergencyBackCard = ({ className, destination }: ShotProps) => {
  const picture = cardPictures(destination.slug)?.emergencyBack;
  if (!picture) {
    return null;
  }
  return (
    <CardPicture
      alt={`${destination.country} emergency card, English side: a call for urgent help and the ambulance number, ${destination.emergencyNumber}`}
      className={className}
      src={picture}
    />
  );
};

/**
 * Both cards laid out together. Each shows its translated side; a card
 * that isn't translated yet shows its English side.
 */
export const CardSetShot = ({ destination }: { destination: Destination }) => (
  <div className="relative mx-auto aspect-square w-full">
    <div className="absolute top-0 left-0 w-[82%] -rotate-2">
      {destination.chefCard.front ? (
        <ChefFrontCard destination={destination} />
      ) : (
        <ChefBackCard destination={destination} />
      )}
    </div>
    <div className="absolute right-0 bottom-0 w-[76%] rotate-2">
      {destination.emergencyCard.front ? (
        <EmergencyFrontCard destination={destination} />
      ) : (
        <EmergencyBackCard destination={destination} />
      )}
    </div>
  </div>
);

/** The digital version: a card filling a phone screen. */
export const PhoneShot = ({ destination }: { destination: Destination }) => {
  const picture = cardPictures(destination.slug)?.phone;
  if (!picture) {
    return null;
  }
  const card = destination.chefCard.front ? "chef card" : "emergency card";
  return (
    <div className="bg-shop-ink mx-auto w-[230px] max-w-full rounded-[2.4rem] p-2 shadow-[0_24px_50px_-18px_rgba(0,0,0,0.6)]">
      <Photo
        alt={`${destination.country} ${card} filling a phone screen`}
        className="h-auto w-full rounded-[1.95rem]"
        sizes="230px"
        src={picture}
      />
    </div>
  );
};

/*
 * Destinations without cards yet show a sample card built in HTML. It is
 * drawn at a real, landscape design width and shrunk with CSS `zoom`, so it
 * keeps its proportions. The shrink factor comes from `--shot-zoom`, which
 * each context (tile, gallery, thumbnail) sets for its own size.
 */
const shotZoom = "[zoom:var(--shot-zoom,0.4)]";

/** A laminated card: rounded corners, a soft shadow and a sheen. */
const PhotoCard = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={`text-shop-ink @container relative overflow-hidden rounded-[14px] bg-white p-4 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)] ring-1 ring-black/5 sm:p-5 ${className}`}
  >
    {children}
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.6)_0%,rgba(255,255,255,0)_32%)]"
    />
  </div>
);

const sampleLines = ["w-11/12", "w-4/5", "w-full", "w-3/4", "w-5/6"];

/**
 * A card with its wording held back: the flag, what the card is, and bars
 * where the text goes. Used where we show a set without giving its text away.
 */
export const SampleCard = ({
  className = "",
  country,
  kind,
}: {
  className?: string;
  country: CatalogueCountry;
  kind: "chef" | "emergency";
}) => (
  <PhotoCard className={className}>
    <div className="flex items-center gap-4">
      <Flag
        className="h-12 w-auto rounded-md ring-1 ring-black/15"
        code={country.code}
      />
      <div>
        <p className="font-serif text-[28px] leading-tight">
          {kind === "chef" ? "Chef card" : "Emergency card"}
        </p>
        <p className="font-mono text-[15px] tracking-widest uppercase">
          Peanut allergy · {country.language}
        </p>
      </div>
    </div>
    <div aria-hidden="true" className="mt-5 space-y-3">
      {sampleLines.slice(0, kind === "chef" ? 5 : 3).map((width) => (
        <div
          className={`h-3.5 rounded-full bg-black/15 ${width}`}
          key={width}
        />
      ))}
    </div>
  </PhotoCard>
);

/** Both sample cards, fanned like the real set. */
export const SampleSetShot = ({ country }: { country: CatalogueCountry }) => (
  <div className="mx-auto flex w-fit flex-col">
    <SampleCard
      className={`w-[760px] -rotate-2 ${shotZoom}`}
      country={country}
      kind="chef"
    />
    <SampleCard
      className={`relative z-10 -mt-16 mr-2 ml-auto w-[520px] rotate-3 ${shotZoom}`}
      country={country}
      kind="emergency"
    />
  </div>
);

/** A coloured "studio" backdrop for product shots. */
export const Backdrop = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={`flex items-center justify-center rounded-[28px] p-6 sm:p-10 ${className}`}
  >
    <div className="w-full">{children}</div>
  </div>
);

/** Backdrop colour per destination. */
export const destinationTint = (slug: string): string => {
  if (slug === "japan") {
    return "bg-shop-backdrop-2";
  }
  if (slug === "thailand") {
    return "bg-shop-backdrop-1";
  }
  return "bg-shop-backdrop-3";
};
