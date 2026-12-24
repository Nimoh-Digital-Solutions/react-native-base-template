#!/usr/bin/env node
/**
 * Check the settings of a build profile in eas.json, then run a command with them:
 *
 *   node scripts/check-env.js production
 *   node scripts/check-env.js production eas update --branch production --message "Fix"
 *
 * A version that people install must call a real https address. `eas update` does not
 * read the profiles itself: it would publish the address in your .env file.
 */
const { spawnSync } = require('child_process');

function findProblems(profile) {
  const url = profile.env?.EXPO_PUBLIC_API_URL;
  if (!url) return ['EXPO_PUBLIC_API_URL is missing.'];
  if (profile.developmentClient) return [];

  const problems = [];
  if (!url.startsWith('https://')) problems.push(`EXPO_PUBLIC_API_URL must start with https://, got ${url}`);
  if (/\.example(\/|:|$)/.test(url)) problems.push(`EXPO_PUBLIC_API_URL is still the placeholder ${url}`);
  const pins = profile.env.EXPO_PUBLIC_SSL_PINS;
  if (pins && !areUsablePins(pins)) {
    problems.push('EXPO_PUBLIC_SSL_PINS must be a JSON list with at least two public key hashes.');
  }
  return problems;
}

/** iOS needs two, and with one the app stops working when the certificate gets a new key. */
function areUsablePins(value) {
  try {
    const pins = JSON.parse(value);
    if (Array.isArray(pins) && pins.length === 0) return true;
    return new Set(pins).size >= 2 && pins.every((pin) => /^[A-Za-z0-9+/]{43}=$/.test(pin));
  } catch {
    return false;
  }
}

function main([name = 'production', ...command]) {
  const profile = require('../eas.json').build[name];
  const problems = profile ? findProblems(profile) : ['There is no such profile.'];
  if (problems.length > 0) {
    console.error(`The build profile "${name}" in eas.json is not ready:`);
    for (const problem of problems) console.error(`  - ${problem}`);
    return 1;
  }

  console.log(`✓ ${name} uses ${profile.env.EXPO_PUBLIC_API_URL}`);
  if (command.length === 0) return 0;
  const env = { ...process.env, ...profile.env };
  return spawnSync(command[0], command.slice(1), { stdio: 'inherit', env }).status ?? 1;
}

module.exports = { findProblems };
if (require.main === module) process.exit(main(process.argv.slice(2)));
