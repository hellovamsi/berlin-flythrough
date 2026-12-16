const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { pipeline } = require('node:stream/promises');

const compose = require('./score.js');

// Slice after synthesis so an excerpt includes the same releases and delay tails as the full film.
function musicClip(start, length, rate) {
  const { left, right } = compose(rate);
  const from = Math.round(start * rate);
  const count = Math.round(length * rate);
  const pcm = Buffer.alloc(count * 4);
  for (let i = 0; i < count; i++) {
    pcm.writeInt16LE(Math.round(32767 * left[from+i]), i*4);
    pcm.writeInt16LE(Math.round(32767 * right[from+i]), i*4+2);
  }
  return pcm;
}

async function render() {
  const [format, startArg, lengthArg] = process.argv.slice(2);
  if (!['gif', 'mp4'].includes(format)) {
    throw new Error('Usage: node render.cjs mp4|gif [startSeconds] [lengthSeconds]');
  }
  const gif = format === 'gif';
  const fps = gif ? 12 : 30;
  const viewport = gif ? { width: 640, height: 360 } : { width: 1600, height: 900 };
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport, offline: true });
    let pageError;
    page.on('pageerror', error => { pageError = error; });
    const url = pathToFileURL(join(__dirname, 'index.html'));
    url.hash = 'test'; // Freeze the playback clock so the frame number drives the scene.
    await page.goto(url.href);
    if (pageError) throw pageError;

    const total = await page.evaluate(() => duration);
    const start = Number(startArg ?? 0);
    const length = Number(lengthArg ?? (total - start));
    if (!(start >= 0 && length > 0 && start + length <= total)) {
      throw new Error('Choose a positive clip within the first ' + total + ' seconds.');
    }
    const count = Math.ceil(length * fps);
    const folder = join(__dirname, 'renders');
    mkdirSync(folder, { recursive: true });
    const output = join(folder, 'berlin-' + start + '-' + length + '.' + format);
    const rate = 44100;
    const music = gif ? null : musicClip(start, length, rate);
    const encoding = gif ? [
      '-filter_complex', '[0:v]split[a][b];[a]palettegen=stats_mode=single[p];[b][p]paletteuse=new=1:dither=bayer:bayer_scale=3',
      '-loop', '0'
    ] : [
      '-f', 's16le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:3',
      '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '224k',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart'
    ];
    const ffmpeg = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe',
      '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0', ...encoding, output
    ], { stdio: ['pipe', 'ignore', 'inherit', gif ? 'ignore' : 'pipe'] });
    const finished = new Promise((resolve, reject) => {
      ffmpeg.on('error', reject);
      ffmpeg.on('close', code => code === 0 ? resolve() : reject(new Error('FFmpeg exited with ' + code)));
    });
    async function* frames() {
      for (let i = 0; i < count; i++) {
        const data = await page.evaluate(time => {
          draw(time);
          return document.querySelector('canvas').toDataURL('image/jpeg', 0.96).split(',')[1];
        }, start + i / fps);
        if (pageError) throw pageError;
        yield Buffer.from(data, 'base64');
        if ((i + 1) % (fps * 5) === 0) console.log(i + 1, 'of', count, 'frames');
      }
    }
    const tasks = [finished, pipeline(frames(), ffmpeg.stdin)];
    if (music) tasks.push(pipeline([music], ffmpeg.stdio[3]));
    await Promise.all(tasks);
    console.log('Saved', output);
  } finally {
    await browser.close();
  }
}

render().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
