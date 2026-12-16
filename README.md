# Berlin fly-through

A 94-second Three.js flight along the Spree, between the towers of the Oberbaumbrücke, around Berliner Dom and past Rotes Rathaus. The camera climbs the Fernsehturm and finishes with a full turn above the antenna.

The buildings, trees, water and sky are generated in code. The route compresses distances and uses a stylized street layout.

## Watch offline

Download or clone the repository and open `index.html` in a WebGL-enabled browser. Keep the JavaScript files and the `vendor` folder next to it. Playback needs no server or package installation.

The player starts muted. Click the speaker or press **M** to enable the score. It takes a few seconds to synthesize on first use. Press **Space** to pause or resume, **←** and **→** to skip five seconds, **H** to hide or restore the controls and **F** for fullscreen. Click a dot on the timeline to jump to a chapter.

To save everything as one offline HTML file, run `npm run bundle` with Node.js. Open `renders/index.html` to play that edition.

## Light and music

The city changes from sunrise over the Spree to sunset at Rotes Rathaus and a moonlit panorama. The original instrumental score follows the same timeline.

| Time | Picture | Score |
| --- | --- | --- |
| 0:00–0:32 | Morning through daylight | Classical piano and strings in 3/4 at 90 BPM |
| 0:32–1:04 | Golden hour, sunset and twilight | Synth-pop at 120 BPM |
| 1:04–1:34 | Night above the tower | Hardcore techno with distorted kicks at 180 BPM |

All the sound is synthesized locally in JavaScript. No samples or streaming services are needed.

## Export the music

[score.json](score.json) contains the full arrangement of *Spree Variations*. It lists the tempo, meter and instruments for the flight, followed by one event per line in playback order. The [export script](export-score.cjs) runs on Node.js alone.

| Command | Result |
| --- | --- |
| `npm run score` | Regenerates and replaces `score.json` from the composition in `score.js`. |
| `npm run score:check` | Checks that the JSON is current and compares every sample of both stereo channels against the original synthesis. |
| `npm run score:wav` | Renders `score.json` to `renders/score.wav` as 44.1 kHz, 16-bit stereo audio. |

To try a variation, copy `score.json` to `my-score.json`, change a note such as `A4` to `C5`, then run `npm run score:wav -- my-score.json`. The output stays local. The browser and video renderer continue to use `score.js`.

Event start, duration and release use seconds. Pitch names use sharps and octave numbers. Pan runs from −1 (left) to 1 (right). The section tempos describe the original performance. To change the timing, edit the event times. Preserve `order` and `seed` to reproduce the original mixing order and synthesized noise.

## Render a video or GIF

The exporter uses Playwright to draw the scene at fixed time intervals and pipes frames to FFmpeg. The MP4 includes the stereo soundtrack. Clips use the matching part of the score, even if they start mid-phrase. GIFs are silent. Both formats omit the player controls and titles.

### 1. Install the tools

Use Node.js 22 or newer and FFmpeg with the `libx264` encoder. On macOS with Homebrew, run `brew install node ffmpeg` if needed.

Run these commands from the repository root.

```sh
npm install
npx playwright install chromium
```

If you already have Google Chrome, you can skip the Chromium download and set `export BROWSER_CHANNEL=chrome` in the same terminal before rendering.

### 2. Create an MP4

```sh
npm run mp4
```

The full flight renders to `renders/berlin-0-94.mp4` at 1600 × 900 and 30 frames per second, with 44.1 kHz AAC stereo audio.

### 3. Create a looping GIF

For a short loop of the opening approach, run the following command.

```sh
npm run gif -- 0 3
```

This writes `renders/berlin-0-3.gif` at 640 × 360 and 12 frames per second. Run `npm run gif` for all 94 seconds. The full GIF can be quite large.

### Choose a clip

Both commands accept a start time and a length in seconds after `--`. The second number is the duration of the clip. Omit it to render through the end of the flight.

| Scene | Command |
| --- | --- |
| Berliner Dom, two seconds | `npm run mp4 -- 24 2` |
| Rotes Rathaus, six seconds | `npm run gif -- 39 6` |
| TV tower climb | `npm run mp4 -- 49 25` |
| Full panorama | `npm run mp4 -- 74` |

Repeating the same command replaces that output. Git ignores the entire `renders/` directory.

## Edit the animation

- `flight.js` builds the city and animates the camera. The `keys` array sets camera position, yaw, pitch, field of view and roll over time.
- `index.html` contains the player layout and styles.
- `lighting.js` controls the sky palette, sun, moonlight and city lamps. The sky and water shaders live in `flight.js`.
- `score.js` defines the instruments and arrangement. `player.js` synchronizes the browser audio to playback and seeking.
- `render.cjs` sets the output dimensions, frame rates and encoding options.
- `vendor/three.min.js` contains Three.js r160 with its MIT license.
