"use client";

import "../fonts.css";
import "./studio.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { beatSpans, lintEpisode } from "../engine/lint";
import { parseScript, shotAt } from "../engine/parse";
import type { Diagnostic, Shot } from "../engine/types";
import { hash } from "../engine/util";
import {
  EXPRESSIONS,
  FRAMING_LABEL,
  FX,
  LOCATIONS,
  LOOKS,
  POSES,
} from "../engine/vocab";
import { EP01 } from "../episodes/ep01";
import { loadFonts } from "../render";
import { Player } from "./Player";
import { Storyboard } from "./Storyboard";

type Step = 1 | 2 | 3;

const STORE = "anime-studio-v1";

type Saved = { script: string; okScript: string; okWire: string };

const load = (): Saved | null => {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
};

const save = (value: Saved) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(value));
  } catch {
    // storage can be unavailable; the studio still works for this visit
  }
};

const BEAT_COLORS = [
  "#ff4d7d",
  "#ffb84d",
  "#7fd6a8",
  "#6fb7ff",
  "#c79bff",
  "#ffd24d",
  "#ff8f6b",
];

const STEPS: { id: Step; name: string; blurb: string }[] = [
  { id: 1, name: "Script", blurb: "Write the beats and lines" },
  { id: 2, name: "Wireframe", blurb: "Check framing and timing" },
  { id: 3, name: "Render", blurb: "Final art, then export" },
];

const Chips = ({ title, items }: { title: string; items: string[] }) => (
  <div className="st-chips">
    <h4>{title}</h4>
    <p>
      {items.map((item) => (
        <code key={item}>{item}</code>
      ))}
    </p>
  </div>
);

export const Studio = () => {
  const [script, setScript] = useState(EP01);
  const [okScript, setOkScript] = useState("");
  const [okWire, setOkWire] = useState("");
  const [step, setStep] = useState<Step>(1);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [guides, setGuides] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [copied, setCopied] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = load();
    if (saved) {
      setScript(saved.script);
      setOkScript(saved.okScript);
      setOkWire(saved.okWire);
    }
    setHydrated(true);
    loadFonts().finally(() => setFontsReady(true));
  }, []);

  useEffect(() => {
    if (hydrated) {
      save({ script, okScript, okWire });
    }
  }, [script, okScript, okWire, hydrated]);

  const episode = useMemo(() => parseScript(script), [script]);
  const lint = useMemo(() => lintEpisode(episode), [episode]);
  const spans = useMemo(() => beatSpans(episode), [episode]);
  const version = useMemo(() => String(hash(script)), [script]);
  const scriptOk = okScript === version;
  const wireOk = okWire === version;
  const problems: Diagnostic[] = [...episode.diagnostics, ...lint];
  const errors = problems.filter((d) => d.level === "error").length;
  const warnings = problems.filter((d) => d.level === "warn").length;
  const current = shotAt(episode, time);
  const safeTime = Math.min(time, Math.max(0, episode.duration - 0.03));

  const jumpToLine = useCallback(
    (line: number) => {
      setStep(1);
      requestAnimationFrame(() => {
        const el = editorRef.current;
        if (!el) {
          return;
        }
        const rows = script.split("\n");
        const start = rows.slice(0, line - 1).join("\n").length + (line > 1 ? 1 : 0);
        el.focus();
        el.setSelectionRange(start, start + (rows[line - 1]?.length ?? 0));
        el.scrollTop = Math.max(0, (line - 6) * 22);
      });
    },
    [script]
  );

  const followCursor = () => {
    const el = editorRef.current;
    if (!el || playing) {
      return;
    }
    const line = script.slice(0, el.selectionStart).split("\n").length;
    let target: Shot | null = null;
    for (const shot of episode.shots) {
      if (shot.src <= line) {
        target = shot;
      }
    }
    if (target && target.index !== current?.index) {
      setTime(target.start + Math.min(target.duration * 0.62, target.duration - 0.05));
    }
  };

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`${what} copied`);
    } catch {
      setCopied("Copy was blocked. Select the text and copy it by hand.");
    }
    setTimeout(() => setCopied(""), 2600);
  };

  const pick = (shot: Shot) => {
    setPlaying(false);
    setTime(shot.start + Math.min(shot.duration * 0.62, shot.duration - 0.05));
  };

  const stepDone = (id: Step) => (id === 1 ? scriptOk : id === 2 && wireOk);

  return (
    <div className="st-root">
      <header className="st-top">
        <div className="st-brand">
          <strong>Shoujo Reel Studio</strong>
          <span>
            EP {episode.episode} · {episode.title}
          </span>
        </div>
        <nav aria-label="Production steps" className="st-steps">
          {STEPS.map((s) => (
            <button
              aria-current={step === s.id ? "step" : undefined}
              className={step === s.id ? "st-step st-step-on" : "st-step"}
              key={s.id}
              onClick={() => setStep(s.id)}
              type="button"
            >
              <span className="st-step-n">{stepDone(s.id) ? "✓" : s.id}</span>
              <span>
                <b>{s.name}</b>
                <small>{s.blurb}</small>
              </span>
            </button>
          ))}
        </nav>
      </header>

      <main className="st-main">
        <section className="st-work">
          <div className="st-stats">
            <span>
              <b>{episode.duration.toFixed(1)}s</b> runtime
            </span>
            <span>
              <b>{episode.shots.length}</b> shots
            </span>
            <span>
              <b>
                {(episode.duration / Math.max(1, episode.shots.length)).toFixed(1)}s
              </b>{" "}
              average cut
            </span>
            <span className={errors ? "st-bad" : warnings ? "st-warn" : "st-good"}>
              <b>{errors + warnings}</b> to fix
            </span>
          </div>
          <div aria-label="Beat map" className="st-beatmap" role="img">
            {spans.map((span, i) => (
              <button
                key={`${span.beat}-${span.start}`}
                onClick={() => {
                  setPlaying(false);
                  setTime(span.start);
                }}
                style={{
                  flexGrow: span.duration,
                  background: BEAT_COLORS[i % BEAT_COLORS.length],
                }}
                title={`${span.beat || "opening"}: ${span.duration.toFixed(1)}s`}
                type="button"
              >
                {span.beat.toLowerCase() || "opening"}
              </button>
            ))}
            <i
              style={{
                left: `${(safeTime / Math.max(episode.duration, 0.01)) * 100}%`,
              }}
            />
          </div>

          {step === 1 ? (
            <div className="st-script">
              <div className="st-editor">
                <label htmlFor="st-script">Script</label>
                <textarea
                  id="st-script"
                  onChange={(e) => setScript(e.target.value)}
                  onClick={followCursor}
                  onKeyUp={followCursor}
                  ref={editorRef}
                  spellCheck={false}
                  value={script}
                />
              </div>
              <aside className="st-side">
                <h3>Retention check</h3>
                <ul className="st-lint">
                  {problems.map((d) => (
                    <li className={`st-lint-${d.level}`} key={`${d.level}${d.line}${d.message}`}>
                      {d.line ? (
                        <button onClick={() => jumpToLine(d.line ?? 1)} type="button">
                          <em>line {d.line}</em>
                          {d.message}
                        </button>
                      ) : (
                        <span>{d.message}</span>
                      )}
                    </li>
                  ))}
                </ul>
                <details className="st-help">
                  <summary>How to write a script</summary>
                  <pre>{`TITLE: ...        HOOKLINE: pinned on screen
CAST sera = Seraphina, villainess

## REVERSAL                  a beat
> ballroom | CU sera(smirk) | snap-zoom
SERA: Annulment? ACCEPTED.   speech
SERA (thought): ...          inner voice
TAG: Name. Gossip line.      character card
SYSTEM: ROW ONE / ROW TWO    game window
BIG: FACE SLAP               slam text
SFX: BOOM                    sound word`}</pre>
                  <p>
                    A shot is <code>&gt; place | framing who(expression, pose) | effects | seconds</code>.
                    Leave the seconds off and the shot is timed from its words. Words in
                    CAPITALS are highlighted.
                  </p>
                  <Chips
                    items={Object.entries(FRAMING_LABEL).map(([k, v]) => `${k} ${v}`)}
                    title="Framing"
                  />
                  <Chips items={Object.keys(LOCATIONS)} title="Places" />
                  <Chips items={Object.keys(EXPRESSIONS)} title="Expressions" />
                  <Chips items={Object.keys(POSES)} title="Poses" />
                  <Chips items={Object.keys(FX)} title="Effects" />
                  <Chips items={LOOKS} title="Looks for CAST" />
                </details>
                <div className="st-actions">
                  <button
                    className="st-primary"
                    disabled={errors > 0}
                    onClick={() => {
                      setOkScript(version);
                      setStep(2);
                    }}
                    type="button"
                  >
                    {scriptOk ? "Script approved ✓" : "Approve script"}
                  </button>
                  <button onClick={() => copy(script, "Script")} type="button">
                    Copy script
                  </button>
                  <button
                    onClick={() => {
                      setScript(EP01);
                      setTime(0);
                    }}
                    type="button"
                  >
                    Reset to episode 1
                  </button>
                </div>
              </aside>
            </div>
          ) : null}

          {step === 2 ? (
            <>
              <div className="st-bar">
                <p>
                  Every shot at its key moment. Click a board to see it in the player,
                  or jump to its line to change it.
                </p>
                <button
                  className="st-primary"
                  disabled={!scriptOk}
                  onClick={() => {
                    setOkWire(version);
                    setStep(3);
                  }}
                  title={scriptOk ? "" : "Approve the script first"}
                  type="button"
                >
                  {wireOk ? "Wireframe approved ✓" : "Approve wireframe"}
                </button>
              </div>
              <Storyboard
                activeShot={current?.index ?? -1}
                episode={episode}
                fontsReady={fontsReady}
                mode="wire"
                onEdit={(shot) => jumpToLine(shot.src)}
                onPick={pick}
              />
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="st-render">
                <ul className="st-gates">
                  <li className={scriptOk ? "st-good" : "st-warn"}>
                    {scriptOk ? "✓ Script approved" : "Script changed since approval"}
                  </li>
                  <li className={wireOk ? "st-good" : "st-warn"}>
                    {wireOk ? "✓ Wireframe approved" : "Wireframe not approved for this script"}
                  </li>
                  <li className={errors + warnings ? "st-warn" : "st-good"}>
                    {errors + warnings
                      ? `${errors + warnings} retention notes open`
                      : "✓ Retention check clean"}
                  </li>
                </ul>
                <div className="st-export">
                  <p>
                    The player on the right is the final art, frame for frame. The MP4
                    (1080 × 1920, 30 fps, H.264) is rendered from the same code by the
                    command below.
                  </p>
                  <code>npm run render</code>
                  <div className="st-actions">
                    <button
                      className="st-primary"
                      onClick={() => copy("npm run render", "Command")}
                      type="button"
                    >
                      Copy command
                    </button>
                    <button onClick={() => copy(script, "Script")} type="button">
                      Copy script
                    </button>
                  </div>
                </div>
              </div>
              <Storyboard
                activeShot={current?.index ?? -1}
                episode={episode}
                fontsReady={fontsReady}
                mode="final"
                onEdit={(shot) => jumpToLine(shot.src)}
                onPick={pick}
              />
            </>
          ) : null}
        </section>

        <Player
          episode={episode}
          fontsReady={fontsReady}
          guides={guides}
          mode={step === 3 ? "final" : "wire"}
          onGuides={setGuides}
          onPlaying={setPlaying}
          onTime={setTime}
          playing={playing}
          time={safeTime}
        />
      </main>
      <output aria-live="polite" className={copied ? "st-toast st-toast-on" : "st-toast"}>
        {copied}
      </output>
    </div>
  );
};
