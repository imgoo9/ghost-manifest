import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';

export interface FixtureScenario {
  hosts: string[];
  pages: { path: string; content: string }[];
  probes: { url: string; name: string }[];
}

export interface FixtureServer {
  proxyPort: number;
  hits: string[];
  close: () => void;
}

export function loadRecordedOracle(scenarioName: string, recordedPath?: string): string[] {
  const oraclePath = recordedPath || getOraclePath(scenarioName);
  if (!fs.existsSync(oraclePath)) {
    throw new Error(`No recorded oracle found at ${oraclePath}`);
  }
  try {
    const content = fs.readFileSync(oraclePath, 'utf-8');
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) {
      throw new Error(`Invalid format in ${oraclePath}: expected array`);
    }
    return parsed as string[];
  } catch (e) {
    throw new Error(`Failed to load recorded oracle from ${oraclePath}: ${(e as Error).message}`);
  }
}

function getOraclePath(scenarioName: string): string {
  const fixturesDir = path.join(path.dirname(import.meta.url.replace('file://', '')), '..', 'fixtures');
  return path.join(fixturesDir, `${scenarioName}.mv2-oracle.json`);
}

export function writeOracle(scenarioName: string, hits: string[], fixturesDir?: string): string {
  if (!fixturesDir) {
    fixturesDir = path.join(path.dirname(import.meta.url.replace('file://', '')), '..', 'fixtures');
  }
  const oraclePath = path.join(fixturesDir, `${scenarioName}.mv2-oracle.json`);
  const cleanHits = hits
    .map((h) => h.replace(/ ref=.*$/, ''))
    .filter((h) => h.length > 0)
    .sort();
  fs.writeFileSync(oraclePath, JSON.stringify(cleanHits, null, 2));
  return oraclePath;
}

export async function startFixtureServer(scenario: FixtureScenario): Promise<FixtureServer> {
  const hits: string[] = [];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seance-cert-'));
  const certPath = path.join(tmpDir, 'cert.pem');
  const keyPath = path.join(tmpDir, 'key.pem');

  // Generate self-signed cert with SAN for all scenario hosts
  const san = scenario.hosts.map(h => `DNS:${h}`).join(',');
  execSync(
    `openssl req -x509 -newkey rsa:2048 -keyout ${keyPath} -out ${certPath} -days 1 -nodes -subj "/CN=localhost" -addext "subjectAltName=${san}" 2>/dev/null`
  );

  const tlsApp = (_req: http.IncomingMessage, res: http.ServerResponse) => {
    // Only record hits for hosts in scenario
    const host = _req.headers.host;
    if (host && scenario.hosts.includes(host)) {
      hits.push(`${host}${_req.url || ''} ref=${_req.headers.referer || ''}`);
    }
    
    // Serve probes (images) from /proxy/ path
    if (_req.url?.startsWith('/proxy/')) {
      res.writeHead(200, { 'content-type': 'image/gif' });
      return res.end(Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'));
    }

    // Serve scenario pages
    const page = scenario.pages.find(p => p.path === _req.url);
    if (page) {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(page.content);
    }

    // 404 for anything else
    res.writeHead(404);
    return res.end('Not Found');
  };

  const tlsServer = https.createServer(
    { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) },
    tlsApp
  ).listen(0, '127.0.0.1');

  const tlsServerReady = new Promise<void>((resolve, reject) => {
    tlsServer.on('listening', () => resolve());
    tlsServer.on('error', (err) => reject(err));
  });

  const proxyApp = (_req: http.IncomingMessage, res: http.ServerResponse) => {
    // Only record hits for hosts in scenario
    const host = _req.headers.host;
    if (host && scenario.hosts.includes(host)) {
      hits.push(`${host}${_req.url || ''} ref=${_req.headers.referer || ''}`);
    }

    // Serve probes (images) from /proxy/ path
    if (_req.url?.startsWith('/proxy/')) {
      res.writeHead(200, { 'content-type': 'image/gif' });
      return res.end(Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'));
    }

    // Serve scenario pages
    const page = scenario.pages.find(p => p.path === _req.url);
    if (page) {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(page.content);
    }

    // 404 for anything else
    res.writeHead(404);
    return res.end('Not Found');
  };

  const proxyServer = http.createServer(proxyApp);
  
  proxyServer.on('connect', (_req: http.IncomingMessage, sock: net.Socket, head: Buffer) => {
    const addr = tlsServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('TLS server not listening');
    }
    const up = net.connect(addr.port, '127.0.0.1', () => {
      sock.write('HTTP/1.1 200 OK\r\n\r\n');
      up.write(head);
      sock.pipe(up);
      up.pipe(sock);
    });
    up.on('error', () => sock.destroy());
    sock.on('error', () => up.destroy());
  });

  proxyServer.listen(0, '127.0.0.1');

  const proxyServerReady = new Promise<void>((resolve, reject) => {
    proxyServer.on('listening', () => resolve());
    proxyServer.on('error', (err) => reject(err));
  });

  await Promise.all([tlsServerReady, proxyServerReady]);

  const tlsAddr = tlsServer.address();
  const proxyAddr = proxyServer.address();

  if (!tlsAddr || typeof tlsAddr === 'string' || !proxyAddr || typeof proxyAddr === 'string') {
    throw new Error('Servers not listening');
  }

  return {
    proxyPort: proxyAddr.port,
    hits,
    close: () => {
      proxyServer.close();
      tlsServer.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}
