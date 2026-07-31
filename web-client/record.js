import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/coyof/.gemini/antigravity/brain/9e967a6c-b64d-4580-a03e-d89ac6e9a525';
const PORT = 8080;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log("Starting Vite preview server...");
  const server = spawn('npx', ['vite', 'preview', '--port', PORT.toString()], {
    shell: true,
    cwd: process.cwd()
  });

  server.stdout.on('data', (data) => {
    console.log(`Server: ${data}`);
  });

  server.stderr.on('data', (data) => {
    console.error(`Server Error: ${data}`);
  });

  // Wait for the server to spin up
  await sleep(4000);

  // Launch browser with video recording enabled
  const browser = await chromium.launch({
    headless: false, // Must be non-headless sometimes to allow WebGL, but Playwright supports headless WebGL too. Let's try headless first, or regular. Headless: true is cleaner.
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox']
  });

  try {
    // ----------------------------------------------------
    // Scenario 1: Idle State Recording (Riven)
    // ----------------------------------------------------
    console.log("Recording Scenario 1: Idle state (30 seconds)...");
    const context1 = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: {
        dir: './recordings/idle',
        size: { width: 1280, height: 720 }
      }
    });
    await context1.addInitScript(() => {
      localStorage.setItem('active_api_key', 'dummy-key-for-qa-recording');
    });
    
    const page1 = await context1.newPage();
    await page1.goto(`http://localhost:${PORT}`);
    await page1.waitForSelector('canvas');
    
    // Switch to Riven (should be default, but let's make sure)
    await page1.evaluate(() => {
      window.cephalonAutomation.setCompanionType('riven');
      window.cephalonAutomation.setCompanionState('idle');
    });

    // Hold position for 30s to record natural movement, particles, and idle animations
    await sleep(30000);
    await context1.close();
    console.log("Finished Scenario 1.");

    // ----------------------------------------------------
    // Scenario 2: Responding/Thinking State Recording (Vesper)
    // ----------------------------------------------------
    console.log("Recording Scenario 2: Responding state (30 seconds)...");
    const context2 = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: {
        dir: './recordings/responding',
        size: { width: 1280, height: 720 }
      }
    });
    await context2.addInitScript(() => {
      localStorage.setItem('active_api_key', 'dummy-key-for-qa-recording');
    });

    const page2 = await context2.newPage();
    await page2.goto(`http://localhost:${PORT}`);
    await page2.waitForSelector('canvas');

    // Switch to Vesper and trigger a long streaming response
    await page2.evaluate(() => {
      window.cephalonAutomation.setCompanionType('vesper');
      window.cephalonAutomation.triggerStreamingResponse(
        "A fascinating query, Hunter. Synthesizing data dimensions... The archives contain millions of data points on this target. I will continue to process the neural networks to map out the entire structural model for your inspection. Do not falter, Hunter. Synthesizing complete."
      );
    });

    // Hold for 30s to capture the responding state and text streaming
    await sleep(30000);
    await context2.close();
    console.log("Finished Scenario 2.");

    // ----------------------------------------------------
    // Scenario 3: User Interaction Recording (Model switching, text input, mouse tracking)
    // ----------------------------------------------------
    console.log("Recording Scenario 3: User Interaction (30 seconds)...");
    const context3 = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: {
        dir: './recordings/interaction',
        size: { width: 1280, height: 720 }
      }
    });
    await context3.addInitScript(() => {
      localStorage.setItem('active_api_key', 'dummy-key-for-qa-recording');
    });

    const page3 = await context3.newPage();
    await page3.goto(`http://localhost:${PORT}`);
    await page3.waitForSelector('canvas');

    // Move cursor around in circles to demonstrate smooth mouse tracking / pointer look-at
    // Let's do this for 10 seconds
    const centerX = 1280 / 2;
    const centerY = 720 / 2;
    for (let angle = 0; angle < Math.PI * 4; angle += 0.2) {
      const x = centerX + Math.cos(angle) * 300;
      const y = centerY + Math.sin(angle) * 200;
      await page3.mouse.move(x, y);
      await sleep(150);
    }

    // Toggle settings panel close and open
    console.log("Toggling settings...");
    await page3.click('button[title="Toggle Configuration Panel"]');
    await sleep(1000);
    await page3.click('button[title="Toggle Configuration Panel"]');
    await sleep(1000);

    // Switch model companion type
    console.log("Switching companion...");
    await page3.evaluate(() => {
      window.cephalonAutomation.setCompanionType('vesper');
    });
    await sleep(2000);

    // Simulate typing a user message in the input bar
    console.log("Simulating user input...");
    const inputSelector = 'input[placeholder="Formulate inquiry..."]';
    await page3.fill(inputSelector, "What is the status of the Sanctuary target?");
    await sleep(2000);
    await page3.press(inputSelector, 'Enter');
    await sleep(5000);

    // Continue moving mouse
    for (let angle = 0; angle < Math.PI * 2; angle += 0.4) {
      const x = centerX + Math.cos(angle) * 200;
      const y = centerY + Math.sin(angle) * 150;
      await page3.mouse.move(x, y);
      await sleep(200);
    }

    await sleep(5000);
    await context3.close();
    console.log("Finished Scenario 3.");

  } catch (err) {
    console.error("Recording error occurred:", err);
  } finally {
    await browser.close();
    console.log("Stopping server...");
    server.kill();
    await sleep(1000);

    // Move the created video files to the artifacts directory
    copyRecordingsToArtifacts();
  }
}

function copyRecordingsToArtifacts() {
  console.log("Copying recordings to artifacts directory...");
  if (!fs.existsSync(ARTIFACT_DIR)) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  }

  const dirs = {
    idle: 'idle_state.webm',
    responding: 'responding_state.webm',
    interaction: 'interaction_state.webm'
  };

  Object.entries(dirs).forEach(([dirName, finalName]) => {
    const searchPath = path.join(process.cwd(), 'recordings', dirName);
    if (fs.existsSync(searchPath)) {
      const files = fs.readdirSync(searchPath);
      // Playwright creates .webm files
      const webmFile = files.find(f => f.endsWith('.webm'));
      if (webmFile) {
        const src = path.join(searchPath, webmFile);
        const dest = path.join(ARTIFACT_DIR, finalName);
        fs.copyFileSync(src, dest);
        console.log(`Successfully saved ${finalName} to artifacts.`);
      } else {
        console.error(`No video file found in recordings/${dirName}`);
      }
    } else {
      console.error(`Recording directory recordings/${dirName} does not exist.`);
    }
  });
}

run();
