'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appPath = path.join(__dirname, '..', 'assets', 'js', 'app.js');
const source = fs.readFileSync(appPath, 'utf8');

function section(start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(startIndex, -1, `Missing section start: ${start}`);
  assert.notEqual(endIndex, -1, `Missing section end: ${end}`);
  return source.slice(startIndex, endIndex);
}

test('security rendering contains only the six scored browser-visible checks', () => {
  const security = section('function renderSecurityAssessment()', 'function renderServices(');
  const checkLines = security.split(/\r?\n/).filter(line => line.trim().startsWith('add('));
  const weights = checkLines.map(line => Number(line.match(/,(\d+),[^,]+\);\s*$/)?.[1]));
  assert.equal(checkLines.length, 6);
  assert.deepEqual(weights, [30, 20, 15, 15, 10, 10]);
  assert.equal(weights.reduce((total, weight) => total + weight, 0), 100);
  for (const removed of ['Wi-Fi encryption', 'Router security', 'DNS integrity', 'Open ports / LAN threats', 'UNKNOWN']) {
    assert.equal(security.includes(removed), false);
  }
});

test('quality probing and service reachability are isolated and ordered', () => {
  const quality = section('async function runNetworkQualityProbe(', 'async function runServiceChecks(');
  const services = section('async function runServiceChecks(', 'function latencyStatus(');
  const checks = section('async function runChecks(', 'function drawChart(');
  assert.match(quality, /runProbeSequence/);
  assert.match(quality, /latencyProbe/);
  assert.doesNotMatch(quality, /state\.settings\.services|serviceProbe/);
  assert.match(services, /Promise\.all\(settings\.services\.map\(service\s*=>\s*serviceProbe/);
  assert.ok(checks.indexOf('runNetworkQualityProbe') < checks.indexOf('runServiceChecks'));
  assert.ok(checks.indexOf('runServiceChecks') < checks.indexOf('runSpeedTests'));
  assert.match(checks, /hasInternetAccess\(browserOnline,probe\.successes,services\.reachable\)/);
});

test('latency probe is same-origin, cache-busted, no-store, and rejects non-OK HTTP', () => {
  const probe = section('async function latencyProbe(', 'async function runNetworkQualityProbe(');
  assert.match(probe, /\/ping\.txt\?_=/);
  assert.match(probe, /cache:'no-store'/);
  assert.match(probe, /PROBE_PROFILE\.timeoutMs/);
  assert.match(probe, /if\(!response\.ok\)throw new Error/);
  assert.match(probe, /\(await response\.text\(\)\)\.trim\(\)/);
  assert.match(probe, /if\(body!=='ok'\)throw new Error\('Unexpected probe response'\)/);
});

test('latency samples prefer Resource Timing RTT with wall-clock fallback', () => {
  const probe = section('function resourceTimingRtt(', 'async function runNetworkQualityProbe(');
  assert.match(probe, /getEntriesByName/);
  assert.match(probe, /responseStart-last\.requestStart/);
  assert.match(probe, /source:'timing'/);
  assert.match(probe, /source:'clock'/);
  assert.match(source, /setResourceTimingBufferSize/);
});

test('speed tests use fixed-duration steady-state Cloudflare windows with discarded warm-ups', () => {
  const download = section('async function timedDownload(', 'async function timedUpload(');
  const upload = section('async function timedUpload(', 'async function runCloudflareSpeedTests(');
  const cloudflare = section('async function runCloudflareSpeedTests(', 'function renderFastSpeed(');
  const runner = section('async function runSpeedTests(', 'function qualityScore(');
  assert.match(download, /speed\.cloudflare\.com\/__down/);
  assert.match(download, /getReader\(\)/);
  assert.match(download, /medianThroughput\(chunks,\{rampDiscardMs:rampMs\}\)/);
  assert.match(download, /SPEED_PROFILE\.(fullDurationMs|quickDurationMs)/);
  assert.match(download, /SPEED_PROFILE\.downloadStreams/);
  assert.match(download, /Promise\.all\(/);
  assert.doesNotMatch(download, /adaptiveDownloadBytes|arrayBuffer\(\)/);
  assert.match(upload, /speed\.cloudflare\.com\/__up/);
  assert.match(upload, /XMLHttpRequest\(\)/);
  assert.match(upload, /upload\.onprogress/);
  assert.match(upload, /medianThroughput\(chunks,\{rampDiscardMs:rampMs\}\)/);
  assert.match(upload, /aggregateThroughput\(transfers\)/);
  assert.match(cloudflare, /SPEED_PROFILE\.settleMs/);
  assert.match(cloudflare, /median sustained rate across/);
  assert.match(runner, /fast\?\.runFastTest/);
  assert.match(runner, /fast\.isCredible/);
  assert.match(runner, /runCloudflareSpeedTests/);
  assert.match(runner, /FAST\/Netflix primary/);
  assert.match(runner, /Cloudflare fallback/);
  assert.match(source, /sameSpeedProvider/);
  assert.match(source, /rampMs=Number\.isFinite\(latency\)\?clamp\(latency\*2/);
  assert.match(source, /medianThroughput,aggregateThroughput/);
  assert.doesNotMatch(source, /adaptiveDownloadBytes|adaptiveUploadBytes/);
});

test('generated report uses the revised measurement and security wording', () => {
  const reportSource = section('function buildReport()', 'async function shareReport(');
  const text = value => ({ textContent: value });
  const els = {
    overallStatus: text('Connection healthy'),
    internetMetric: text('Online'),
    latencyMetric: text('18 ms'),
    jitterMetric: text('2.1 ms'),
    lossMetric: text('0%'),
    downloadMetric: text('100 Mbps'),
    uploadMetric: text('20 Mbps'),
    batteryMetric: text('Unavailable'),
    deviceMetric: text('Desktop'),
    gamingVerdict: text('GOOD'),
    callsVerdict: text('GOOD'),
    streamVerdict: text('EXCELLENT'),
    browseVerdict: text('EXCELLENT')
  };
  const state = {
    lastResult: { score: 90, speedProvider: 'FAST/Netflix primary' },
    securityResult: { score: 100, label: 'Low visible risk' },
    settings: { services: [{ name: 'Example', url: 'https://example.com/private?ref=demo#fragment' }] },
    results: [{ ok: true, ms: 25 }]
  };
  const navigator = { connection: null, mozConnection: null, webkitConnection: null };
  const build = new Function('els', 'state', 'navigator', 'nowLabel', `${section('function serviceResultLabel(', 'function classForStatus(')}; ${reportSource}; return buildReport();`);
  const report = build(els, state, navigator, () => 'now');
  assert.match(report, /Browsing: EXCELLENT/);
  assert.match(report, /Example: Healthy · 25 ms/);
  assert.doesNotMatch(report, /example\.com|ref=demo|#fragment/);
  assert.match(report, /Speed provider: FAST\/Netflix primary/);
  assert.match(report, /Latency is a median browser HTTP RTT approximation\./);
  assert.match(report, /Request loss is an application-layer approximation\./);
  assert.match(report, /Security scoring covers browser-visible signals only\./);
  assert.doesNotMatch(report, /Wi-Fi encryption|Router security|DNS integrity|Open ports \/ LAN threats/);
});

function uploadFixture({ fail = false } = {}) {
  const metrics = require('../assets/js/metrics.js');
  const payloads = [];
  let clock = 0;
  class MockRequest {
    upload = {};
    status = 200;
    open() {}
    send(body) {
      payloads.push(body.size);
      if (fail && payloads.length > 1) {
        for (let i = 1; i <= 6; i++) {
          clock += 400;
          this.upload.onprogress({ lengthComputable: true, loaded: i * 1000 });
        }
        this.status = 500;
      } else {
        clock += 400;
      }
      this.onload();
    }
  }
  const uploadSource = section('async function timedUpload(', 'async function runCloudflareSpeedTests(');
  const createUpload = new Function(
    'XMLHttpRequest', 'performance', 'SPEED_PROFILE', 'medianThroughput', 'aggregateThroughput',
    `${uploadSource}; return timedUpload;`
  );
  const upload = createUpload(
    MockRequest, { now: () => clock }, { ...metrics.SPEED_PROFILE, uploadChunkBytes: 8000 },
    metrics.medianThroughput, metrics.aggregateThroughput
  );
  return { payloads, upload };
}

test('upload reserves payload sizes including warmup when progress events are missing', async () => {
  const { payloads, upload } = uploadFixture();
  const result = await upload(false, 500, 25000);
  assert.deepEqual(payloads, [12500, 8000, 4500]);
  assert.equal(result.bytes, 12500);
  assert.ok(result.mbps > 0);
});

test('failed measured upload cannot produce a speed from progress events', async () => {
  const { upload } = uploadFixture({ fail: true });
  await assert.rejects(upload(false, 500, 25000), /Upload request failed/);
});

test('opaque service response is reported separately and cache busting precedes the fragment', async () => {
  const probeSource = section('async function serviceProbe(', 'performance.setResourceTimingBufferSize');
  let requested;
  const createProbe = new Function('fetch', 'location', `${probeSource}; return serviceProbe;`);
  const probe = createProbe(async url => {
    requested = url;
    return { ok: false, type: 'opaque' };
  }, { origin: 'https://netvitals.net' });
  const result = await probe('https://example.com/path?existing=1#fragment', 1000);
  assert.equal(result.ok, false);
  assert.equal(result.responded, true);
  assert.ok(requested.searchParams.get('_status_check'));
  assert.equal(requested.searchParams.get('existing'), '1');
});


test('service worker leaves diagnostic GETs to the network when the app shell is cached', async () => {
  const listeners = new Map();
  const origin = 'https://netvitals.net';
  const offlineError = new Error('offline');
  const workerPath = path.join(__dirname, '..', 'service-worker.js');
  vm.runInNewContext(fs.readFileSync(workerPath, 'utf8'), {
    URL,
    location: { origin },
    self: { addEventListener: (name, listener) => listeners.set(name, listener) },
    fetch: async () => { throw offlineError; },
    caches: {
      match: async key => key === '/' ? { status: 200 } : undefined
    }
  });

  const dispatch = pathname => {
    let response;
    listeners.get('fetch')({
      request: { url: origin + pathname, method: 'GET' },
      respondWith: promise => { response = promise; }
    });
    return response;
  };

  assert.equal((await dispatch('/about/')).status, 200);
  assert.equal(dispatch('/check?private=synthetic&_status_check=123'), undefined);
  assert.equal(dispatch('/ping.txt?t=123'), undefined);
});
