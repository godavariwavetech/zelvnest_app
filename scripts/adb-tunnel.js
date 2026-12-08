// Keeps the USB tunnel from the phone to the local backend alive.
//
// The app (src/api/config.js) calls http://localhost:2409 on the device, which
// only reaches this PC while `adb reverse tcp:2409 tcp:2409` is active. That
// mapping is lost whenever adb restarts (replugging the phone, run-android,
// etc.), and run-android only restores Metro's 8081. This re-applies both every
// few seconds so you never have to think about it.
//
// Usage: npm run tunnel   (leave it running; Ctrl+C to stop)
const { execFile } = require('child_process');

const PORTS = [2409, 8081];
const INTERVAL_MS = 3000;
let lastState = '';

function log(state, msg) {
  if (state !== lastState) {
    console.log(`[tunnel] ${new Date().toLocaleTimeString()} ${msg}`);
    lastState = state;
  }
}

function tick() {
  execFile('adb', ['reverse', '--list'], (err, stdout) => {
    if (err) return log('noadb', `adb not available: ${err.message}`);
    const missing = PORTS.filter(p => !stdout.includes(`tcp:${p} tcp:${p}`));
    if (missing.length === 0) return log('ok', `active: ${PORTS.join(', ')}`);
    missing.forEach(p =>
      execFile('adb', ['reverse', `tcp:${p}`, `tcp:${p}`], e =>
        e
          ? log('nodevice', 'waiting for device (is the phone plugged in with USB debugging?)')
          : console.log(`[tunnel] ${new Date().toLocaleTimeString()} restored tcp:${p}`),
      ),
    );
  });
}

tick();
setInterval(tick, INTERVAL_MS);
