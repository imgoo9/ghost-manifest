import * as fs from 'fs';
import * as path from 'path';
import type { ManifestData } from '../types';

/**
 * Parse manifest.json and extract key fields
 */
export function parseManifest(extensionRoot: string): ManifestData {
  const manifestPath = path.join(extensionRoot, 'manifest.json');

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`manifest.json not found in ${extensionRoot}`);
  }

  let manifestJson: any;
  try {
    const content = fs.readFileSync(manifestPath, 'utf-8');
    manifestJson = JSON.parse(content);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error';
    throw new Error(`Failed to parse manifest.json: ${message}`);
  }

  if (!manifestJson.manifest_version) {
    throw new Error('manifest.json missing required field: manifest_version');
  }

  const data: ManifestData = {
    manifestVersion: manifestJson.manifest_version,
    name: manifestJson.name || 'Unnamed Extension',
    version: manifestJson.version || '0.0.0',
    permissions: Array.isArray(manifestJson.permissions) ? manifestJson.permissions : [],
  };

  // Background
  if (manifestJson.background) {
    data.background = {};
    if (Array.isArray(manifestJson.background.scripts)) {
      data.background.scripts = manifestJson.background.scripts;
    }
    if (typeof manifestJson.background.page === 'string') {
      data.background.page = manifestJson.background.page;
    }
    if (typeof manifestJson.background.persistent === 'boolean') {
      data.background.persistent = manifestJson.background.persistent;
    }
    if (typeof manifestJson.background.service_worker === 'string') {
      data.background.serviceWorker = manifestJson.background.service_worker;
    }
    if (manifestJson.background.type === 'module') {
      data.background.type = manifestJson.background.type;
    }
  }

  // Actions
  if (manifestJson.browser_action || manifestJson.browserAction) {
    data.browserAction = manifestJson.browser_action || manifestJson.browserAction;
  }
  if (manifestJson.page_action || manifestJson.pageAction) {
    data.pageAction = manifestJson.page_action || manifestJson.pageAction;
  }
  if (manifestJson.action) {
    data.action = manifestJson.action;
  }

  // CSP
  if (manifestJson.content_security_policy) {
    data.contentSecurityPolicy = manifestJson.content_security_policy;
  }

  // Web accessible resources
  if (manifestJson.web_accessible_resources) {
    data.webAccessibleResources = manifestJson.web_accessible_resources;
  }

  // Content scripts
  if (Array.isArray(manifestJson.content_scripts)) {
    data.contentScripts = manifestJson.content_scripts;
  }

  // Host permissions (MV3)
  if (Array.isArray(manifestJson.host_permissions)) {
    data.hostPermissions = manifestJson.host_permissions;
  }

  return data;
}