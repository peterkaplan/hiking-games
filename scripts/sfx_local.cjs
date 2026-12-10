#!/usr/bin/env node
"use strict";

/**
 * Sound effects made on this machine with ffmpeg, for cues the sound service
 * has not been asked for (or cannot be, when the account is out of credits).
 * Each is a few seconds of synthesis: noise bursts, decaying tones, sweeps.
 * They are placeholders with the right length and envelope, not recordings.
 *
 *   node scripts/sfx_local.cjs            make every cue that has no file yet
 *   node scripts/sfx_local.cjs slap buzz  make (or remake) only these
 *
 * Files go to out/sound/<name>.mp3, where scripts/voice.cjs looks for them.
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const dir = path.join(root, "out/sound");

const NOISE = "(random(0)*2-1)";

/** name -> [seconds, aevalsrc expression, filter chain] */
const RECIPES = {
  // an open hand on a cheek: a bright crack over a short body
  slap: [0.35, `${NOISE}*exp(-34*t)+0.5*sin(2*PI*190*t)*exp(-40*t)`, "highpass=f=500,lowpass=f=8000"],
  // a phone on a table: two bursts of a low rattle
  buzz: [1.15, `0.8*sin(2*PI*168*t)*(0.55+0.45*sin(2*PI*31*t))*lt(mod(t\\,0.58)\\,0.36)`, "lowpass=f=1200"],
  // knuckles on wood from inside a box: three, a breath, three more
  knock: [2.3, `(sin(2*PI*104*t)+0.3*${NOISE})*exp(-26*mod(mod(t\\,1.3)\\,0.3))*lt(mod(t\\,1.3)\\,0.9)`, "lowpass=f=1500"],
  // papers or a palm brought down on a desk
  slam: [0.8, `sin(2*PI*72*t)*exp(-10*t)+0.7*${NOISE}*exp(-38*t)`, "lowpass=f=3200"],
  // a nib across paper: three quick scratches
  pen: [0.9, `${NOISE}*(0.5+0.5*sin(2*PI*7*t))*lt(mod(t\\,0.3)\\,0.2)*0.6`, "highpass=f=2200,lowpass=f=7000"],
  // a fixture straining: a rising, rough tone
  creak: [1.3, `sin(2*PI*(260*t+70*t*t))*(0.5+0.5*sin(2*PI*43*t))*sin(PI*t/1.3)`, "bandpass=f=700:w=600"],
  // a body pushed: a rush of air and a soft hit
  // one small bright bell note: the academy bell catching a lie
  // a game's status window popping up: two quick bright notes, the second a fifth up
  ding: [0.9, `(0.6*sin(2*PI*1319*t)*lt(t\\,0.09)+(0.55*sin(2*PI*1976*t)+0.2*sin(2*PI*3951*t))*gte(t\\,0.07))*exp(-5.5*max(t-0.07\\,0))`, "highpass=f=600"],
  chime: [1.5, `(0.55*sin(2*PI*1568*t)+0.3*sin(2*PI*2349*t)+0.18*sin(2*PI*3136*t)+0.1*sin(2*PI*4186*t))*exp(-3.8*t)`, "highpass=f=500"],
  shove: [0.5, `${NOISE}*sin(PI*min(t/0.3\\,1))*exp(-6*max(t-0.3\\,0))*0.7+0.8*sin(2*PI*85*t)*exp(-16*max(t-0.22\\,0))*gt(t\\,0.22)`, "lowpass=f=1600"],
  // something heavy and glass coming down
  crash: [2.0, `${NOISE}*exp(-3.2*t)+0.8*sin(2*PI*58*t)*exp(-7*t)+0.25*sin(2*PI*3100*t)*exp(-5*t)`, "highpass=f=40"],
  // cloth or a tag torn away
  rip: [0.45, `${NOISE}*(0.6+0.4*sin(2*PI*55*t))*sin(PI*t/0.45)`, "highpass=f=1500,lowpass=f=9000"],
  // "My Skill Is Only [Repair]?!" episode 1
  // a truck's air horn: two detuned saws, a hard start
  horn: [1.2, "(0.5*(2*mod(220*t\\,1)-1)+0.5*(2*mod(277*t\\,1)-1))*min(t/0.03\\,1)", "lowpass=f=2400"],
  // brakes: a wavering high screech over hiss
  brakes: [1.4, `(0.6*sin(2*PI*(2300*t+40*sin(2*PI*9*t)))+0.3*${NOISE})*sin(PI*t/1.4)`, "bandpass=f=2500:w=1600"],
  // a page flipped: two quick dry flicks
  flip: [0.45, `${NOISE}*(exp(-30*t)+0.8*exp(-30*max(t-0.15\\,0))*gt(t\\,0.15))`, "highpass=f=2200,lowpass=f=9000"],
  // a gulp: a low tone that drops and closes
  gulp: [0.5, "sin(2*PI*(300*t-180*t*t))*exp(-9*t)", "lowpass=f=900"],
  // a whoosh: a swell of air
  whoosh: [0.8, `${NOISE}*sin(PI*t/0.8)^2`, "bandpass=f=900:w=1200"],
  // a room murmuring: low noise that rises and falls like voices
  murmur: [3.0, `${NOISE}*(0.6+0.4*sin(2*PI*3.1*t)*sin(2*PI*1.7*t+1))*sin(PI*t/3)`, "bandpass=f=500:w=600"],
  // a shine: high bells shimmering upward
  shine: [1.2, "(0.4*sin(2*PI*2637*t)+0.3*sin(2*PI*3520*t)*gt(t\\,0.15)+0.25*sin(2*PI*4186*t)*gt(t\\,0.3))*(0.7+0.3*sin(2*PI*14*t))*exp(-2*t)", "highpass=f=1500"],
  // a flat small blip: the F-rank window
  blip: [0.35, "sin(2*PI*520*t)*exp(-10*t)", "highpass=f=200"],
  // coins: a pouch of small clinks
  coins: [1.0, "(sin(2*PI*3400*t)+0.6*sin(2*PI*5100*t))*exp(-30*mod(t\\,0.18))*lt(t\\,0.9)", "highpass=f=1800"],
  // armor clanks: struck metal plates
  clank: [1.0, `(sin(2*PI*420*t)+0.7*sin(2*PI*1130*t)+0.5*sin(2*PI*2210*t))*exp(-9*t)+0.4*${NOISE}*exp(-40*t)`, "highpass=f=120"],
  // rain: a steady hiss, laid as a bed
  rain: [12, `${NOISE}*0.5`, "highpass=f=400,lowpass=f=6000"],
  // a stomach rumbling
  stomach: [1.5, "sin(2*PI*(90*t+20*sin(2*PI*3*t)))*(0.5+0.5*sin(2*PI*5*t))*sin(PI*t/1.5)", "lowpass=f=400"],
  // a sword clattering onto junk: metal bouncing to rest
  clatter: [1.2, `(sin(2*PI*1800*t)+0.6*sin(2*PI*2700*t)+0.4*${NOISE})*exp(-14*mod(t\\,0.22))*exp(-1.5*t)`, "highpass=f=300"],
  // a fingertip tapping metal
  tap: [0.3, `sin(2*PI*2900*t)*exp(-40*t)+0.3*${NOISE}*exp(-80*t)`, "highpass=f=800"],
  // power swelling up: a low rising drone
  vwoom: [1.6, "(sin(2*PI*(80*t+40*t*t))+0.5*sin(2*PI*(160*t+80*t*t)))*sin(PI*t/1.6)", "lowpass=f=1200"],
  // a tiny bright tink
  tink: [0.6, "sin(2*PI*4186*t)*exp(-12*t)", "highpass=f=1500"],
};

const make = (name) => {
  const recipe = RECIPES[name];
  if (!recipe) {
    process.stderr.write(`No recipe for "${name}". Known: ${Object.keys(RECIPES).join(", ")}\n`);
    return false;
  }
  const [seconds, expr, filters] = recipe;
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${name}.mp3`);
  const fade = `afade=t=out:st=${Math.max(0, seconds - 0.06).toFixed(2)}:d=0.06`;
  const run = spawnSync(
    "ffmpeg",
    ["-y", "-v", "error", "-f", "lavfi", "-i", `aevalsrc=${expr}:d=${seconds}:s=44100`, "-af", `${filters},${fade},loudnorm=I=-18:TP=-2`, "-ac", "2", "-b:a", "160k", out],
    { stdio: ["ignore", "ignore", "inherit"] }
  );
  if (run.status !== 0) {
    process.stderr.write(`ffmpeg failed on "${name}"\n`);
    return false;
  }
  process.stdout.write(`${name}  ${seconds}s  ${out}\n`);
  return true;
};

const asked = process.argv.slice(2);
const names = asked.length > 0 ? asked : Object.keys(RECIPES).filter((name) => !fs.existsSync(path.join(dir, `${name}.mp3`)));
const failed = names.filter((name) => !make(name));
process.exitCode = failed.length > 0 ? 1 : 0;
