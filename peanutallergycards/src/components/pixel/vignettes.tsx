import type { ReactNode } from "react";
import { palette, Sprite } from "./pixel";
import type { FlagId } from "./sprites";
import {
  bowl,
  bubbleBlankRight,
  bubbleQuestion,
  bubbleYesRight,
  card,
  chef,
  chefMouthNeutral,
  chefMouthSmile,
  flag,
  heart,
  lantern,
  medicBadge,
  noPeanut,
  packet,
  peanut,
  steam,
  traveller,
} from "./sprites";

/**
 * Small looping scenes, 48 × 32, one per step of a meal. `tint` sets the
 * background, so each design variant can use its own palette.
 */

const Stage = ({
  background,
  children,
}: {
  background: string;
  children: ReactNode;
}) => (
  <svg
    aria-hidden="true"
    className="block h-auto w-full"
    shapeRendering="crispEdges"
    viewBox="0 0 48 32"
  >
    <rect height={32} style={{ fill: background }} width={48} />
    {children}
  </svg>
);

export const ShowVignette = ({ tint = palette.u }: { tint?: string }) => (
  <Stage background={tint}>
    <rect fill={palette.m} height={2} width={48} y={30} />
    <Sprite rows={traveller} x={8} y={8} />
    <Sprite className="px-bob" rows={card} x={24} y={15} />
  </Stage>
);

export const ReadVignette = ({ tint = palette.c }: { tint?: string }) => (
  <Stage background={tint}>
    <Sprite rows={chef} x={24} y={10} />
    <Sprite rows={chefMouthNeutral} x={29} y={19} />
    <Sprite rows={card} x={16} y={22} />
    <Sprite rows={bubbleBlankRight} x={10} y={0} />
    <rect
      className="px-dot-1"
      fill={palette.k}
      height={1}
      width={1}
      x={14}
      y={5}
    />
    <rect
      className="px-dot-2"
      fill={palette.k}
      height={1}
      width={1}
      x={17}
      y={5}
    />
    <rect
      className="px-dot-3"
      fill={palette.k}
      height={1}
      width={1}
      x={20}
      y={5}
    />
  </Stage>
);

export const AnswerVignette = ({ tint = palette.m }: { tint?: string }) => (
  <Stage background={tint}>
    <Sprite rows={chef} x={24} y={10} />
    <Sprite rows={chefMouthSmile} x={29} y={19} />
    <Sprite rows={card} x={16} y={22} />
    <Sprite className="px-bob" rows={bubbleYesRight} x={10} y={0} />
  </Stage>
);

export const EatVignette = ({ tint = palette.Y }: { tint?: string }) => (
  <Stage background={tint}>
    <rect fill={palette.O} height={4} width={48} y={28} />
    <Sprite rows={bowl} x={17} y={20} />
    <Sprite className="px-steam" rows={steam} x={20} y={13} />
    <Sprite className="px-steam px-delay-half" rows={steam} x={25} y={12} />
    <Sprite className="px-rise" rows={heart} x={33} y={6} />
  </Stage>
);

/* Country guides (src/components/shop/peanut-guide.tsx). ---------------- */

/** A traveller with a card under the country's flag. */
export const ArrivalVignette = ({
  country,
  tint = palette.u,
}: {
  country: FlagId;
  tint?: string;
}) => (
  <Stage background={tint}>
    <rect fill={palette.m} height={2} width={48} y={30} />
    <Sprite className="px-wave" rows={flag(country)} x={27} y={1} />
    <Sprite rows={traveller} x={4} y={8} />
    <Sprite className="px-bob" rows={card} x={20} y={15} />
    {country === "japan" ? (
      <>
        <rect fill={palette.k} height={3} width={1} x={41} y={15} />
        <Sprite className="px-bob" rows={lantern} x={39} y={17} />
      </>
    ) : (
      <>
        <rect fill={palette.O} height={2} width={16} x={31} y={28} />
        <Sprite rows={bowl} x={32} y={20} />
        <Sprite className="px-steam" rows={steam} x={36} y={14} />
      </>
    )}
  </Stage>
);

/** Peanuts hiding: the "no peanuts" sign, a question, a peanut popping up. */
export const HuntVignette = ({ tint = palette.c }: { tint?: string }) => (
  <Stage background={tint}>
    <Sprite className="px-bob" rows={noPeanut} x={8} y={10} />
    <Sprite rows={bubbleQuestion} x={26} y={2} />
    <Sprite className="px-rise" rows={peanut} x={34} y={19} />
  </Stage>
);

/** A snack packet and a question: read the label. */
export const LabelVignette = ({ tint = palette.Y }: { tint?: string }) => (
  <Stage background={tint}>
    <rect fill={palette.O} height={4} width={48} y={28} />
    <Sprite className="px-bob" rows={packet} x={14} y={13} />
    <Sprite rows={bubbleQuestion} x={28} y={4} />
  </Stage>
);

/** A traveller calling for help: a first-aid badge and the line ringing. */
export const HelpVignette = ({ tint = palette.m }: { tint?: string }) => (
  <Stage background={tint}>
    <rect fill={palette.W} height={2} width={48} y={30} />
    <Sprite rows={traveller} x={6} y={8} />
    <Sprite className="px-bob" rows={medicBadge} x={33} y={5} />
    <rect
      className="px-dot-1"
      fill={palette.r}
      height={1}
      width={1}
      x={27}
      y={18}
    />
    <rect
      className="px-dot-2"
      fill={palette.r}
      height={1}
      width={1}
      x={30}
      y={16}
    />
    <rect
      className="px-dot-3"
      fill={palette.r}
      height={1}
      width={1}
      x={33}
      y={18}
    />
    <Sprite className="px-rise" rows={heart} x={38} y={20} />
  </Stage>
);
