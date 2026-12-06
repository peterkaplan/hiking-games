"use client";

import { useEffect, useRef } from "react";
import type { Episode, RenderMode, Shot } from "../engine/types";
import { drawFrame } from "../render";

type BoardProps = {
  episode: Episode;
  shot: Shot;
  mode: RenderMode;
  active: boolean;
  fontsReady: boolean;
  onPick: (shot: Shot) => void;
  onEdit: (shot: Shot) => void;
};

/** The moment of a shot that best represents it: most lines are up by then. */
const keyTime = (shot: Shot) =>
  shot.start + Math.min(shot.duration * 0.62, shot.duration - 0.05);

const Board = ({
  episode,
  shot,
  mode,
  active,
  fontsReady,
  onPick,
  onEdit,
}: BoardProps) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx && fontsReady) {
      drawFrame(ctx, episode, keyTime(shot), { mode, guides: false });
    }
  }, [episode, shot, mode, fontsReady]);
  const words = shot.lines.map((l) => l.text).join(" / ");
  return (
    <li className={`st-board${active ? " st-board-active" : ""}`}>
      <button
        className="st-board-pick"
        onClick={() => onPick(shot)}
        type="button"
      >
        <canvas height={384} ref={ref} width={216} />
        <span className="st-board-meta">
          <b>{String(shot.index + 1).padStart(2, "0")}</b>
          <span>{shot.framing}</span>
          <span>{shot.duration.toFixed(1)}s</span>
        </span>
        <span className="st-board-words">{words || "(no words)"}</span>
      </button>
      <button
        className="st-board-edit"
        onClick={() => onEdit(shot)}
        type="button"
      >
        Edit line {shot.src}
      </button>
    </li>
  );
};

type StoryboardProps = {
  episode: Episode;
  mode: RenderMode;
  activeShot: number;
  fontsReady: boolean;
  onPick: (shot: Shot) => void;
  onEdit: (shot: Shot) => void;
};

export const Storyboard = ({
  episode,
  mode,
  activeShot,
  fontsReady,
  onPick,
  onEdit,
}: StoryboardProps) => {
  const groups: { beat: string; shots: Shot[] }[] = [];
  for (const shot of episode.shots) {
    const last = groups.at(-1);
    if (last && last.beat === shot.beat) {
      last.shots.push(shot);
    } else {
      groups.push({ beat: shot.beat, shots: [shot] });
    }
  }
  return (
    <div className="st-boards">
      {groups.map((group) => (
        <section key={`${group.beat}-${group.shots[0]?.index}`}>
          <h3>
            {group.beat || "Opening"}
            <span>
              {group.shots.reduce((n, s) => n + s.duration, 0).toFixed(1)}s
            </span>
          </h3>
          <ul>
            {group.shots.map((shot) => (
              <Board
                active={shot.index === activeShot}
                episode={episode}
                fontsReady={fontsReady}
                key={shot.index}
                mode={mode}
                onEdit={onEdit}
                onPick={onPick}
                shot={shot}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
