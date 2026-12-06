"use client";

import { useEffect, useRef } from "react";
import { shotAt } from "../engine/parse";
import type { Episode, RenderMode } from "../engine/types";
import { formatTime } from "../engine/util";
import { drawFrame } from "../render";

type PlayerProps = {
  episode: Episode;
  mode: RenderMode;
  time: number;
  playing: boolean;
  guides: boolean;
  fontsReady: boolean;
  onTime: (t: number) => void;
  onPlaying: (p: boolean) => void;
  onGuides: (g: boolean) => void;
};

export const Player = ({
  episode,
  mode,
  time,
  playing,
  guides,
  fontsReady,
  onTime,
  onPlaying,
  onGuides,
}: PlayerProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(time);
  timeRef.current = time;

  // redraw whenever anything that affects the picture changes
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && fontsReady) {
      drawFrame(ctx, episode, time, { mode, guides });
    }
  }, [episode, mode, time, guides, fontsReady]);

  // the clock
  useEffect(() => {
    if (!playing) {
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = timeRef.current + (now - last) / 1000;
      last = now;
      if (next >= episode.duration) {
        onTime(0);
      } else {
        onTime(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, episode.duration, onTime]);

  const shot = shotAt(episode, time);
  const step = (dir: number) => {
    if (!shot) {
      return;
    }
    const target = episode.shots[shot.index + dir];
    onPlaying(false);
    if (dir < 0 && time - shot.start > 0.4) {
      onTime(shot.start);
    } else if (target) {
      onTime(target.start);
    }
  };

  return (
    <div className="st-player">
      <div className="st-phone">
        <canvas
          aria-label={`${mode === "wire" ? "Wireframe" : "Final"} preview of the episode`}
          height={mode === "wire" ? 960 : 1280}
          ref={canvasRef}
          width={mode === "wire" ? 540 : 720}
        />
        <span className={`st-mode st-mode-${mode}`}>
          {mode === "wire" ? "Wireframe" : "Final art"}
        </span>
      </div>
      <input
        aria-label="Scrub through the episode"
        className="st-scrub"
        id="st-scrub"
        max={Math.max(episode.duration - 0.03, 0)}
        min={0}
        onChange={(e) => {
          onPlaying(false);
          onTime(Number(e.target.value));
        }}
        step={0.01}
        type="range"
        value={time}
      />
      <div className="st-transport">
        <button onClick={() => step(-1)} title="Previous shot" type="button">
          ◀◀
        </button>
        <button
          className="st-play"
          onClick={() => onPlaying(!playing)}
          type="button"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button onClick={() => step(1)} title="Next shot" type="button">
          ▶▶
        </button>
        <span className="st-clock">
          {formatTime(time)} / {formatTime(episode.duration)}
        </span>
        <label className="st-check" htmlFor="st-guides">
          <input
            checked={guides}
            id="st-guides"
            onChange={(e) => onGuides(e.target.checked)}
            type="checkbox"
          />
          Safe area
        </label>
      </div>
      {shot ? (
        <p className="st-nowshot">
          Shot {shot.index + 1} of {episode.shots.length} · {shot.framing} ·{" "}
          {shot.location}
          {shot.beat ? ` · ${shot.beat.toLowerCase()}` : ""}
        </p>
      ) : null}
    </div>
  );
};
