#!/usr/bin/env node
'use strict';

// Local preview with phone access. No Sepolia deployment or chain reset.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const http = require('node:http');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const FRONTEND = path.join(ROOT, 'frontend');
const IPFS_SERVER = path.join(ROOT, 'ipfs-server');

const RPC_URL = 'http://127.0.0.1:8545';
const IPFS_PORT = 8787;
const IPFS_URL = `http://127.0.0.1:${IPFS_PORT}`;
const LAUNCHER_VERSION = 2;

function frontendAddresses(port, interfaces = os.networkInterfaces()) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid frontend port.');
  }

  const candidates = [];
  const virtualInterface = /vethernet|hyper-v|wsl|docker|veth|vmnet|virtualbox|vbox|loopback|tailscale|zerotier|vpn|utun|^tun\d*|^tap\d*|^br-/i;

  for (const [name, entries] of Object.entries(interfaces)) {
    if (virtualInterface.test(name)) continue;

    for (const entry of entries || []) {
      if (
        entry.internal ||
        !['IPv4', 4].includes(entry.family) ||
        net.isIP(entry.address) !== 4
      ) continue;

      const [first, second] = entry.address.split('.').map(Number);
      const isPrivate = first === 10 ||
        (first === 172 && second >= 16 && second <= 31) ||
        (first === 192 && second === 168);

      if (!isPrivate) continue;

      const priority = /wi-?fi|wireless|wlan|airport|^en0$/i.test(name)
        ? 0 : 1;
      candidates.push({ address: entry.address, priority });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  const networkUrls = [...new Set(candidates.map(
    ({ address }) => `http://${address}:${port}`
  ))];
  const localUrl = `http://localhost:${port}`;

  return {
    url: networkUrls[0] || localUrl,
    localUrl,
    networkUrls,
  };
}

const PROJECT_ID = crypto
  .createHash('sha256')
  .update(process.platform === 'win32' ? ROOT.toLowerCase() : ROOT)
  .digest('hex')
  .slice(0, 20);

const LOCK = path.join(
  os.tmpdir(),
  `honeytrace-launcher-${PROJECT_ID}.json`
);

const NO_OPEN = process.argv.includes('--no-open');
const owned = new Set();

let ownsLock = false;
let stopping = false;
let signalReceived = false;

const log = (message) => console.log(`[HoneyTrace] ${message}`);

const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const localManifest = path.join(
  FRONTEND,
  'src',
  'contracts',
  'HoneyTrace.local.json'
);

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function readLock() {
  try {
    return JSON.parse(fs.readFileSync(LOCK, 'utf8'));
  } catch {
    return null;
  }
}

function acquireLock() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const fd = fs.openSync(LOCK, 'wx');

      fs.writeFileSync(
        fd,
        JSON.stringify({
          pid: process.pid,
          projectId: PROJECT_ID,
          launcherVersion: LAUNCHER_VERSION,
        })
      );

      fs.closeSync(fd);
      ownsLock = true;
      return true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;

      const prior = readLock();

      if (!prior || !Number.isInteger(prior.pid)) {
        throw new Error(
          'Another launch may be starting. Try again in a moment.'
        );
      }

      if (alive(prior.pid)) return false;

      try {
        fs.unlinkSync(LOCK);
      } catch (removeError) {
        if (removeError.code !== 'ENOENT') throw removeError;
      }
    }
  }

  throw new Error(
    'Another launcher is starting. Try again in a moment.'
  );
}

function updateLock(url) {
  if (!ownsLock) return;

  fs.writeFileSync(
    LOCK,
    JSON.stringify({
      pid: process.pid,
      projectId: PROJECT_ID,
      launcherVersion: LAUNCHER_VERSION,
      url,
    })
  );
}

function removeLock() {
  if (ownsLock && readLock()?.pid === process.pid) {
    try {
      fs.unlinkSync(LOCK);
    } catch {
      // Already removed.
    }
  }

  ownsLock = false;
}

function httpRequest(
  url,
  payload,
  timeout = 3000,
  extraHeaders = {}
) {
  return new Promise((resolve, reject) => {
    const body = payload ? JSON.stringify(payload) : null;

    const headers = {
      ...extraHeaders,
      ...(body
        ? {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
          }
        : {}),
    };

    const req = http.request(
      url,
      {
        method: body ? 'POST' : 'GET',
        headers,
      },
      (res) => {
        const chunks = [];
        let length = 0;

        res.on('data', (chunk) => {
          length += chunk.length;

          if (length > 1024 * 1024) {
            req.destroy(
              new Error('Unexpectedly large local server response.')
            );
          } else {
            chunks.push(chunk);
          }
        });

        res.on('end', () => {
          try {
            if (res.statusCode !== 200) {
              throw new Error(
                `Local server returned HTTP ${res.statusCode}.`
              );
            }

            resolve(
              JSON.parse(Buffer.concat(chunks).toString('utf8'))
            );
          } catch (error) {
            reject(error);
          }
        });

        res.on('error', reject);
      }
    );

    req.setTimeout(timeout, () => {
      req.destroy(new Error('Local server request timed out.'));
    });

    req.on('error', reject);
    req.end(body);
  });
}

async function rpc(method, params = []) {
  const data = await httpRequest(RPC_URL, {
    jsonrpc: '2.0',
    id: 1,
    method,
    params,
  });

  if (data.error) {
    throw new Error(
      `${method}: ${data.error.message || 'RPC request failed'}`
    );
  }

  return data.result;
}

function listening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    let done = false;

    const finish = (value) => {
      if (done) return;

      done = true;
      socket.destroy();
      resolve(value);
    };

    socket.setTimeout(500);
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}

function resolveFrom(name, folder) {
  return require.resolve(name, { paths: [folder] });
}

function child(
  command,
  args,
  cwd,
  label,
  longRunning = false,
  extraEnv = {}
) {
  if (signalReceived) {
    throw new Error('Startup cancelled.');
  }

  const processChild = spawn(command, args, {
    cwd,
    env: {
      ...process.env,
      HARDHAT_DISABLE_TELEMETRY_PROMPT: 'true',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
    windowsHide: true,
  });

  processChild.label = label;
  processChild.longRunning = longRunning;
  owned.add(processChild);

  processChild.stdout.on('data', (data) => {
    process.stdout.write(data);
  });

  processChild.stderr.on('data', (data) => {
    process.stderr.write(data);
  });

  processChild.result = new Promise((resolve) => {
    processChild.once('error', (error) => {
      resolve({ code: -1, error });
    });

    processChild.once('close', (code, signal) => {
      owned.delete(processChild);
      resolve({ code, signal });
    });
  });

  return processChild;
}

async function command(commandName, args, cwd, label) {
  const result = await child(
    commandName,
    args,
    cwd,
    label
  ).result;

  if (result.code !== 0) {
    throw new Error(
      `${label} failed${
        result.error
          ? `: ${result.error.message}`
          : ` (exit ${result.code})`
      }. Read the output above.`
    );
  }
}

async function installIfNeeded(folder, packages) {
  let installed = true;

  for (const name of packages) {
    try {
      resolveFrom(name, folder);
    } catch {
      const packageFile = path.join(
        folder,
        'node_modules',
        name,
        'package.json'
      );

      if (!fs.existsSync(packageFile)) {
        installed = false;
      }
    }
  }

  if (installed) return;

  const folderLabel =
    path.relative(ROOT, folder) || 'the project root';

  log(
    `Installing dependencies in ${folderLabel} ` +
    '(first run; internet required)...'
  );

  if (process.platform === 'win32') {
    await command(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', 'npm.cmd ci'],
      folder,
      `npm ci: ${folderLabel}`
    );
  } else {
    await command(
      'npm',
      ['ci'],
      folder,
      `npm ci: ${folderLabel}`
    );
  }
}

async function assertHardhat() {
  const chain = await rpc('eth_chainId');

  if (BigInt(chain) !== 31337n) {
    throw new Error(
      `Port 8545 is on chain ${BigInt(chain)}, ` +
      'not Hardhat Local 31337. ' +
      'The existing service was left running.'
    );
  }

  const client = await rpc('web3_clientVersion');

  if (
    typeof client !== 'string' ||
    !client.toLowerCase().includes('hardhat')
  ) {
    throw new Error(
      'Port 8545 is used by another RPC service. ' +
      'It was left running. Use the intended Hardhat node.'
    );
  }
}

async function untilReady(
  check,
  processChild,
  label,
  timeout = 45000
) {
  const start = Date.now();

  while (Date.now() - start < timeout) {
    if (signalReceived) {
      throw new Error('Startup cancelled.');
    }

    if (
      processChild &&
      (
        processChild.exitCode !== null ||
        processChild.signalCode !== null
      )
    ) {
      throw new Error(
        `${label} exited before it was ready. ` +
        'Read the output above.'
      );
    }

    try {
      if (await check()) return;
    } catch {
      // Wait for startup.
    }

    await wait(300);
  }

  throw new Error(
    `${label} did not become ready within ` +
    `${timeout / 1000} seconds.`
  );
}

async function deploymentState() {
  if (!fs.existsSync(localManifest)) {
    return { exists: false };
  }

  let manifest;

  try {
    manifest = JSON.parse(
      fs.readFileSync(localManifest, 'utf8')
    );
  } catch {
    throw new Error(
      'HoneyTrace.local.json is invalid JSON. ' +
      'Check that local file before starting.'
    );
  }

  if (
    manifest.chainId !== 31337 ||
    !/^0x[0-9a-f]{40}$/i.test(manifest.address) ||
    !Array.isArray(manifest.abi)
  ) {
    throw new Error(
      'HoneyTrace.local.json has invalid local deployment details. ' +
      'Check it before starting.'
    );
  }

  const bytecode = await rpc('eth_getCode', [
    manifest.address,
    'latest',
  ]);

  if (bytecode === '0x' || bytecode === '0x0') {
    return { exists: false };
  }

  const { Interface } = require(
    resolveFrom('ethers', ROOT)
  );

  const abi = new Interface(manifest.abi);

  try {
    const admin = abi.decodeFunctionResult(
      'admin',
      await rpc('eth_call', [
        {
          to: manifest.address,
          data: abi.encodeFunctionData('admin'),
        },
        'latest',
      ])
    )[0];

    const count = abi.decodeFunctionResult(
      'batchCount',
      await rpc('eth_call', [
        {
          to: manifest.address,
          data: abi.encodeFunctionData('batchCount'),
        },
        'latest',
      ])
    )[0];

    return {
      exists: true,
      manifest,
      admin,
      count,
    };
  } catch {
    throw new Error(
      'Code exists at the saved local address, ' +
      'but HoneyTrace reads failed. ' +
      'The existing deployment was left unchanged.'
    );
  }
}

async function rolesReady(manifest) {
  const accounts = await rpc('eth_accounts');

  if (!Array.isArray(accounts) || accounts.length < 6) {
    return false;
  }

  const { Interface } = require(
    resolveFrom('ethers', ROOT)
  );

  const iface = new Interface(manifest.abi);

  for (let index = 0; index < 6; index++) {
    const raw = await rpc('eth_call', [
      {
        to: manifest.address,
        data: iface.encodeFunctionData(
          'roles',
          [accounts[index]]
        ),
      },
      'latest',
    ]);

    const role = Number(
      iface.decodeFunctionResult('roles', raw)[0]
    );

    if (role !== index + 1) {
      return false;
    }
  }

  return true;
}

async function runHardhatTask(cli, script, verify) {
  log(`Running ${script}...`);

  const result = await child(
    process.execPath,
    [cli, 'run', script, '--network', 'localhost'],
    ROOT,
    script
  ).result;

  if (result.code === 0) return;

  // Some Windows Node versions abort during shutdown
  // after a successful script. Verify the chain result.
  if (!signalReceived && await verify()) {
    log(
      `${script} exited abnormally, but its completed ` +
      'chain state was verified. Continuing; review your ' +
      'Node.js version if this repeats.'
    );
    return;
  }

  throw new Error(
    `${script} did not complete successfully. ` +
    'Read the output above; the chain was not reset.'
  );
}

function openBrowser(url) {
  if (NO_OPEN) return;

  let opener;

  if (process.platform === 'win32') {
    opener = spawn(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', `start "" "${url}"`],
      {
        stdio: 'ignore',
        windowsHide: true,
      }
    );
  } else {
    opener = spawn(
      process.platform === 'darwin' ? 'open' : 'xdg-open',
      [url],
      { stdio: 'ignore' }
    );
  }

  opener.on('error', () => {
    log(`Open this URL in your browser: ${url}`);
  });

  opener.unref();
}

async function startFrontend() {
  for (let port = 4173; port <= 4193; port++) {
    const addresses = frontendAddresses(port);
    const { url, localUrl } = addresses;

    try {
      const info = await httpRequest(
        `${localUrl}/__honeytrace_launcher`
      );

      if (
        info.projectId === PROJECT_ID &&
        info.app === 'HoneyTraceLauncher' &&
        info.launcherVersion === LAUNCHER_VERSION
      ) {
        log(
          `Reusing this project's running frontend at ${url}`
        );
        return addresses;
      }
    } catch {
      // No matching frontend on this port.
    }

    if (
      await listening(port, '127.0.0.1') ||
      await listening(port, '::1')
    ) {
      continue;
    }

    log(`Building the current frontend and starting preview on port ${port}...`);

    const worker = child(
      process.execPath,
      [__filename, '--frontend-worker', String(port)],
      ROOT,
      'Vite',
      true,
      {
        VITE_DEFAULT_NETWORK: 'sepolia',
        VITE_LOCAL_RPC_URL: RPC_URL,
        VITE_IPFS_API_URL: IPFS_URL,
      }
    );

    await untilReady(
      async () => {
        const info = await httpRequest(
          `${localUrl}/__honeytrace_launcher`
        );
        return info.projectId === PROJECT_ID &&
          info.launcherVersion === LAUNCHER_VERSION;
      },
      worker,
      'Vite preview',
      180000
    );

    return { ...addresses, worker };
  }

  throw new Error(
    'Ports 4173-4193 are occupied. ' +
    'Close an unused development server and try again.'
  );
}

async function frontendWorker() {
  const port = Number(process.argv[3]);

  if (
    !Number.isInteger(port) ||
    port < 4173 ||
    port > 4193
  ) {
    throw new Error('Invalid frontend port.');
  }

  const { build, preview } = await import(
    pathToFileURL(resolveFrom('vite', FRONTEND)).href
  );

  // Rebuild on every new launch so preview includes the latest saved edits.
  await build({ root: FRONTEND, clearScreen: false });

  const server = await preview({
    root: FRONTEND,
    clearScreen: false,

    preview: {
      host: '0.0.0.0',
      port,
      strictPort: true,
    },

    plugins: [
      {
        name: 'honeytrace-local-launcher',

        configurePreviewServer(vite) {
          vite.middlewares.use((req, res, next) => {
            if (req.url !== '/__honeytrace_launcher') {
              return next();
            }

            res.setHeader(
              'Content-Type',
              'application/json'
            );

            res.end(
              JSON.stringify({
                app: 'HoneyTraceLauncher',
                projectId: PROJECT_ID,
                launcherVersion: LAUNCHER_VERSION,
                listenAddress: vite.httpServer.address()?.address,
              })
            );
          });
        },
      },
    ],
  });

  server.printUrls();

  let closing = false;

  const close = async () => {
    if (closing) return;
    closing = true;
    await new Promise((resolve, reject) => {
      server.httpServer.close((error) => error ? reject(error) : resolve());
      server.httpServer.closeAllConnections?.();
    });
  };

  process.once('SIGINT', close);
  process.once('SIGTERM', close);
}

async function checkIpfs(frontendUrl) {
  // Sending Origin also checks the server's allowed frontend address.
  const info = await httpRequest(
    `${IPFS_URL}/api/health`,
    null,
    3000,
    { Origin: frontendUrl }
  );

  return (
    info.status === 'ok' &&
    info.service === 'honeytrace-ipfs'
  );
}

async function startIpfs(frontendUrl) {
  if (await listening(IPFS_PORT)) {
    let compatible = false;

    try {
      compatible = await checkIpfs(frontendUrl);
    } catch {
      // Wrong service, unavailable health endpoint, or rejected origin.
    }

    if (!compatible) {
      throw new Error(
        `Port ${IPFS_PORT} is already occupied, but its service ` +
        `is not a compatible HoneyTrace IPFS server for ${frontendUrl}. ` +
        'It was left running. Stop that service yourself, ' +
        'then restart this launcher.'
      );
    }

    log(`Reusing the running IPFS server at ${IPFS_URL}`);
    return;
  }

  log(`Starting IPFS upload server at ${IPFS_URL}...`);

  const worker = child(
    process.execPath,
    [path.join(IPFS_SERVER, 'server.js')],
    IPFS_SERVER,
    'IPFS upload server',
    true,
    {
      PORT: String(IPFS_PORT),
      FRONTEND_ORIGIN: frontendUrl,
    }
  );

  await untilReady(
    () => checkIpfs(frontendUrl),
    worker,
    'IPFS upload server'
  );

  log(`IPFS upload server ready: ${IPFS_URL}`);
}

async function terminateOwned() {
  if (stopping) return;

  stopping = true;

  const processes = [...owned];

  for (const item of processes) {
    if (
      item.exitCode !== null ||
      item.signalCode !== null ||
      !item.pid
    ) {
      continue;
    }

    if (process.platform === 'win32') {
      await new Promise((resolve) => {
        const killer = spawn(
          'taskkill.exe',
          ['/PID', String(item.pid), '/T', '/F'],
          {
            stdio: 'ignore',
            windowsHide: true,
          }
        );

        killer.once('error', resolve);
        killer.once('close', resolve);
      });
    } else {
      try {
        process.kill(-item.pid, 'SIGTERM');
      } catch {
        // Already stopped.
      }
    }
  }

  await Promise.race([
    Promise.all(processes.map((item) => item.result)),
    wait(4000),
  ]);

  if (process.platform !== 'win32') {
    for (const item of processes) {
      if (
        item.pid &&
        item.exitCode === null &&
        item.signalCode === null
      ) {
        try {
          process.kill(-item.pid, 'SIGKILL');
        } catch {
          // Already stopped.
        }
      }
    }
  }

  removeLock();
}

async function main() {
  log('Starting HoneyTrace with phone QR access and IPFS uploads...');

  const requiredFiles = [
    'hardhat.config.js',
    'package-lock.json',
    'frontend/package-lock.json',
    'scripts/deploy-local.js',
    'scripts/setup-local-roles.js',
    'ipfs-server/package.json',
    'ipfs-server/package-lock.json',
    'ipfs-server/server.js',
  ];

  for (const file of requiredFiles) {
    if (!fs.existsSync(path.join(ROOT, file))) {
      throw new Error(
        `Missing ${file}. ` +
        'Check the project files before starting.'
      );
    }
  }

  const [major, minor] = process.versions.node
    .split('.')
    .map(Number);

  if (major < 22 || (major === 22 && minor < 12)) {
    throw new Error(
      'Install a supported Node.js LTS version ' +
      '(22.12+ or a newer compatible LTS), ' +
      'then reopen your terminal.'
    );
  }

  if (major % 2) {
    log(
      'An odd-numbered Node.js release is in use. ' +
      'Prefer a compatible LTS if runtime errors occur.'
    );
  }

  if (!acquireLock()) {
    const prior = readLock();

    if (prior?.launcherVersion !== LAUNCHER_VERSION) {
      throw new Error(
        'The previous launcher is still running. Close its window, ' +
        'then double-click Start-HoneyTrace again to enable phone access.'
      );
    }

    log(
      'A launcher for this project is already running. ' +
      'Keep its window open.'
    );

    if (prior?.url) {
      const addresses = frontendAddresses(new URL(prior.url).port * 1);
      log(`OPEN: ${addresses.url}`);
      for (const url of addresses.networkUrls) log(`PHONE: ${url}`);
      openBrowser(addresses.url);
    }

    return;
  }

  let finish;

  const stopped = new Promise((resolve) => {
    finish = resolve;
  });

  const onSignal = () => {
    signalReceived = true;
    void terminateOwned().finally(finish);
  };

  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  process.once('SIGHUP', onSignal);

  try {
    await installIfNeeded(ROOT, [
      'hardhat',
      'ethers',
    ]);

    await installIfNeeded(FRONTEND, [
      'vite',
      'react',
      'ethers',
      'multiformats',
      'qrcode.react',
    ]);

    await installIfNeeded(IPFS_SERVER, [
      'express',
      'dotenv',
      'pinata',
      'cors',
    ]);

    const cli = resolveFrom(
      'hardhat/internal/cli/bootstrap.js',
      ROOT
    );

    if (await listening(8545)) {
      await assertHardhat();

      log(
        'Reusing the running Hardhat node. ' +
        'Existing chain data will be kept.'
      );
    } else {
      log('Starting Hardhat on 127.0.0.1:8545...');

      const node = child(
        process.execPath,
        [
          cli,
          'node',
          '--hostname',
          '127.0.0.1',
          '--port',
          '8545',
        ],
        ROOT,
        'Hardhat',
        true
      );

      await untilReady(
        async () => {
          await assertHardhat();
          return true;
        },
        node,
        'Hardhat'
      );
    }

    let current = await deploymentState();

    if (!current.exists) {
      await runHardhatTask(
        cli,
        'scripts/deploy-local.js',
        async () => (await deploymentState()).exists
      );

      current = await deploymentState();

      if (!current.exists) {
        throw new Error(
          'The local contract was not found after deployment.'
        );
      }

      await runHardhatTask(
        cli,
        'scripts/setup-local-roles.js',
        () => rolesReady(current.manifest)
      );

      if (!await rolesReady(current.manifest)) {
        throw new Error(
          'The initial local roles are incomplete. ' +
          'Check setup-local-roles.js output.'
        );
      }
    } else {
      log(
        `Reusing contract ${current.manifest.address}, ` +
        `${current.count} existing batches. ` +
        'Existing role changes are preserved.'
      );
    }

    const frontend = await startFrontend();

    // Use the actual frontend port selected above for CORS.
    await startIpfs(frontend.url);

    updateLock(frontend.url);

    log(`READY: ${frontend.url}`);
    log(`LOCAL: ${frontend.localUrl}`);
    for (const url of frontend.networkUrls) log(`PHONE: ${url}`);

    if (!frontend.networkUrls.length) {
      log(
        'No Wi-Fi or Ethernet IPv4 address was found. ' +
        'Connect to the same Wi-Fi as the phone, then restart this launcher.'
      );
    }
    log(`IPFS: ${IPFS_URL}/api/health`);

    log(
      'Use the PHONE address on the computer before scanning a batch QR. ' +
      'Keep the phone and computer on the same Wi-Fi.'
    );

    log(
      'Sepolia is the default network. Hardhat Local is also available ' +
      'from the Network menu.'
    );

    log(
      'Keep this window open. Press Ctrl+C to stop ' +
      'services started by this launcher.'
    );

    log(
      'Stopping a Hardhat node started here clears ' +
      'its in-memory local chain. Separately started ' +
      'services will be left running.'
    );

    openBrowser(frontend.url);

    const keepAlive = setInterval(() => {}, 1000);

    for (const service of owned) {
      if (!service.longRunning) continue;

      service.result.then(() => {
        if (!signalReceived && !stopping) {
          process.exitCode = 1;

          log(
            `${service.label} stopped. ` +
            'Read its output above.'
          );

          finish();
        }
      });
    }

    await stopped;
    clearInterval(keepAlive);
  } finally {
    log('Stopping only services started by this launcher...');
    await terminateOwned();

    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    process.removeListener('SIGHUP', onSignal);
  }
}

module.exports = { frontendAddresses };

if (require.main === module && process.argv[2] === '--frontend-worker') {
  frontendWorker().catch((error) => {
    console.error(`[HoneyTrace] ${error.message}`);
    process.exitCode = 1;
  });
} else if (require.main === module) {
  main().catch(async (error) => {
    console.error(`\n[HoneyTrace] ERROR: ${error.message}`);
    process.exitCode = 1;
    await terminateOwned();
  });
}
