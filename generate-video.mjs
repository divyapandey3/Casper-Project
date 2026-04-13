import puppeteer from 'puppeteer';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = path.join(
  process.env.LOCALAPPDATA || '',
  'Microsoft', 'WinGet', 'Packages',
  'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
  'ffmpeg-8.1-full_build', 'bin', 'ffmpeg.exe'
);

const SLIDE_COUNT = 11;
const SECONDS_PER_SLIDE = 5;     // hold each slide
const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;
const FRAMES_DIR = path.join(__dirname, 'video-frames');
const OUTPUT = path.join(__dirname, 'casper-marketing-video.mp4');

async function main() {
  // Clean / create frames dir
  if (fs.existsSync(FRAMES_DIR)) fs.rmSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR);

  console.log('🚀 Launching browser...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: [`--window-size=${WIDTH},${HEIGHT}`],
    defaultViewport: { width: WIDTH, height: HEIGHT },
  });

  const page = await browser.newPage();
  const htmlPath = path.join(__dirname, 'casper-marketing-deck.html');
  await page.goto(`file:///${htmlPath.replace(/\\/g, '/')}`, { waitUntil: 'networkidle0' });
  await sleep(1000);

  let frameNum = 0;

  for (let slide = 0; slide < SLIDE_COUNT; slide++) {
    console.log(`📸 Capturing slide ${slide + 1}/${SLIDE_COUNT}...`);

    // Navigate to slide
    await page.evaluate((s) => goToSlide(s), slide);
    await sleep(800); // let transition finish

    // Capture hold frames (slide is static)
    const holdFrames = SECONDS_PER_SLIDE * FPS;

    // Take one screenshot and duplicate it for the hold duration
    const screenshotPath = path.join(FRAMES_DIR, `slide_${slide}.png`);
    await page.screenshot({ path: screenshotPath, type: 'png' });

    for (let f = 0; f < holdFrames; f++) {
      const framePath = path.join(FRAMES_DIR, `frame_${String(frameNum).padStart(5, '0')}.png`);
      fs.copyFileSync(screenshotPath, framePath);
      frameNum++;
    }

    // Capture transition frames (fade out current, fade in next)
    if (slide < SLIDE_COUNT - 1) {
      const transitionFrames = Math.floor(0.6 * FPS); // 0.6s transition
      for (let t = 0; t < transitionFrames; t++) {
        const progress = t / transitionFrames;
        // Smoothly transition: set opacity on both slides
        await page.evaluate((cur, next, p) => {
          const slides = document.querySelectorAll('.slide');
          // Override transition for manual control
          slides[cur].style.transition = 'none';
          slides[cur].style.opacity = 1 - p;
          slides[cur].style.transform = `translateX(${-40 * p}px)`;
          slides[cur].style.pointerEvents = 'auto';

          slides[next].style.transition = 'none';
          slides[next].style.opacity = p;
          slides[next].style.transform = `translateX(${40 * (1 - p)}px)`;
          slides[next].style.pointerEvents = 'auto';
        }, slide, slide + 1, progress);

        // Update progress bar
        const progressValue = ((slide + 1 + progress) / SLIDE_COUNT) * 100;
        await page.evaluate((pv) => {
          document.getElementById('progressBar').style.transition = 'none';
          document.getElementById('progressBar').style.width = pv + '%';
        }, progressValue);

        const framePath = path.join(FRAMES_DIR, `frame_${String(frameNum).padStart(5, '0')}.png`);
        await page.screenshot({ path: framePath, type: 'png' });
        frameNum++;
      }

      // Reset to clean state for next slide
      await page.evaluate((cur, next) => {
        const slides = document.querySelectorAll('.slide');
        slides[cur].style.transition = '';
        slides[cur].style.opacity = '';
        slides[cur].style.transform = '';
        slides[cur].style.pointerEvents = '';
        slides[cur].classList.remove('active');

        slides[next].style.transition = '';
        slides[next].style.opacity = '';
        slides[next].style.transform = '';
        slides[next].style.pointerEvents = '';
        slides[next].classList.add('active');
      }, slide, slide + 1);

      // Update counter
      await page.evaluate((s, total) => {
        document.getElementById('slideCounter').textContent = `${s + 2} / ${total}`;
        document.getElementById('progressBar').style.transition = '';
        document.getElementById('progressBar').style.width = `${((s + 2) / total) * 100}%`;
      }, slide, SLIDE_COUNT);
    }
  }

  await browser.close();
  console.log(`✅ ${frameNum} frames captured`);

  // Assemble video with ffmpeg
  console.log('🎬 Encoding video with ffmpeg...');
  const cmd = [
    `"${FFMPEG}"`,
    '-y',
    `-framerate ${FPS}`,
    `-i "${path.join(FRAMES_DIR, 'frame_%05d.png')}"`,
    '-c:v libx264',
    '-preset slow',
    '-crf 18',
    '-pix_fmt yuv420p',
    '-movflags +faststart',
    `-vf "scale=${WIDTH}:${HEIGHT}"`,
    `"${OUTPUT}"`
  ].join(' ');

  console.log('Running:', cmd);
  execSync(cmd, { stdio: 'inherit', timeout: 300000 });

  // Cleanup frames
  console.log('🧹 Cleaning up frames...');
  fs.rmSync(FRAMES_DIR, { recursive: true });

  console.log(`\n🎉 Video created: ${OUTPUT}`);
  console.log(`   Duration: ~${SLIDE_COUNT * SECONDS_PER_SLIDE + (SLIDE_COUNT - 1) * 0.6}s`);
  console.log(`   Resolution: ${WIDTH}x${HEIGHT}`);
}

main().catch(console.error);
