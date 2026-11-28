import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  parseRepositoryAllowlist,
  validateRepositoryAllowlist,
  getAllowedRepositoryNames
} from '../src/repository-allowlist.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const inventoryPath = path.join(root, '..', 'config', 'repository-allowlist.json');
const rawInventory = fs.readFileSync(inventoryPath, 'utf8');
const currentInventory = parseRepositoryAllowlist(rawInventory);

test('records all 28 owner-approved Brightdesk repositories with verified visibility', () => {
  assert.equal(currentInventory.repositories.length, 28);
  assert.equal(getAllowedRepositoryNames(currentInventory).length, 28);
  assert.equal(currentInventory.repositories.filter(item => item.visibility === 'public').length, 13);
  assert.equal(currentInventory.repositories.filter(item => item.visibility === 'private').length, 15);
  assert.ok(currentInventory.repositories.some(item => item.fullName === 'conz20/Brightdesk-Archives' && item.role === 'engineering' && item.visibility === 'private'));
});

test('keeps exactly the ten approved customer products separate from engineering repositories', () => {
  const products = currentInventory.repositories
    .filter(item => item.role === 'application')
    .map(item => item.productName)
    .sort();
  assert.deepEqual(products, [
    'Database', 'Decks', 'Forms', 'Lists', 'Notes',
    'Pages', 'Planner', 'Sheets', 'To Do', 'Workspace'
  ]);
  assert.equal(currentInventory.repositories.filter(item => item.role === 'suite').length, 1);
  assert.equal(currentInventory.repositories.filter(item => item.role === 'ai').length, 1);
  assert.equal(currentInventory.repositories.filter(item => item.role === 'engineering').length, 16);
  assert.ok(currentInventory.repositories.some(item => item.fullName === 'conz20/Brightdesk-Voice' && item.role === 'engineering'));
});

test('rejects repositories outside the approved owner namespace', () => {
  const altered = structuredClone(currentInventory);
  altered.repositories[0].fullName = 'someone/Brightdesk-suite';
  assert.throws(() => validateRepositoryAllowlist(altered), /approved owner/);
});

test('rejects duplicate repository names regardless of case', () => {
  const altered = structuredClone(currentInventory);
  altered.repositories.push({ ...altered.repositories[0], fullName: altered.repositories[0].fullName.toUpperCase() });
  assert.throws(() => validateRepositoryAllowlist(altered), /duplicate repository/);
});

test('rejects a product set that is missing one of the ten approved applications', () => {
  const altered = structuredClone(currentInventory);
  altered.repositories = altered.repositories.filter(item => item.productName !== 'To Do');
  assert.throws(() => validateRepositoryAllowlist(altered), /exactly the ten approved customer products/);
});

test('rejects extra customer products', () => {
  const altered = structuredClone(currentInventory);
  altered.repositories.push({
    fullName: 'conz20/Brightdesk-Mail',
    role: 'application',
    productName: 'Mail',
    visibility: 'private'
  });
  assert.throws(() => validateRepositoryAllowlist(altered), /exactly the ten approved customer products/);
});

test('accepts verified public and private repositories but rejects invalid visibility or unclassified repositories', () => {
  const invalidVisibility = structuredClone(currentInventory);
  invalidVisibility.repositories[0].visibility = 'internal';
  assert.throws(() => validateRepositoryAllowlist(invalidVisibility), /must declare public or private visibility/);

  const unclassified = structuredClone(currentInventory);
  unclassified.repositories[0].role = 'misc';
  assert.throws(() => validateRepositoryAllowlist(unclassified), /unsupported repository role/);
});

test('rejects malformed inventory JSON with a useful error', () => {
  assert.throws(() => parseRepositoryAllowlist('{broken'), /valid JSON/);
});
