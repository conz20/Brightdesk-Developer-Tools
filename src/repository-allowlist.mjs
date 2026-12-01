const APPLICATION_REPOSITORIES = new Map([
  ['Pages', 'Brightdesk-Pages'],
  ['Sheets', 'Brightdesk-Sheets'],
  ['Decks', 'Brightdesk-Decks'],
  ['Notes', 'Brightdesk-Notes'],
  ['Database', 'Brightdesk-Database'],
  ['Forms', 'Brightdesk-Forms'],
  ['Lists', 'Brightdesk-Lists'],
  ['Planner', 'Brightdesk-Planner'],
  ['To Do', 'Brightdesk-To-Do'],
  ['Workspace', 'Brightdesk-Workspace']
]);
const APPROVED_PRODUCTS = new Set(APPLICATION_REPOSITORIES.keys());

const REPOSITORY_NAME = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ROLES = new Set(['suite', 'application', 'ai', 'engineering']);

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function canonicalDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validate and normalize the current owner-approved Brightdesk repository inventory.
 *
 * The repository count is intentionally not fixed in code. The inventory file is
 * the maintained source of truth; the ten customer-facing product identities,
 * however, are a fixed product contract.
 */
export function validateRepositoryAllowlist(value, { expectedOwner = 'conz20' } = {}) {
  if (!isRecord(value)) {
    throw new TypeError('repository allowlist must be an object.');
  }
  if (value.schemaVersion !== 1) {
    throw new TypeError('repository allowlist schemaVersion must be 1.');
  }
  if (typeof value.owner !== 'string' || value.owner !== expectedOwner
      || !/^[A-Za-z0-9-]+$/.test(value.owner)) {
    throw new Error('repository allowlist owner does not match the approved owner.');
  }
  if (!canonicalDate(value.generatedAt)) {
    throw new TypeError('repository allowlist generatedAt must be a valid YYYY-MM-DD date.');
  }
  if (!Array.isArray(value.repositories) || value.repositories.length === 0) {
    throw new TypeError('repository allowlist repositories must be a non-empty array.');
  }

  const seen = new Set();
  const applications = new Set();
  let suites = 0;
  let aiRepositories = 0;
  const repositories = [];

  for (const [index, item] of value.repositories.entries()) {
    if (!isRecord(item)) {
      throw new TypeError('repository allowlist entry ' + index + ' must be an object.');
    }
    const fullName = item.fullName;
    if (typeof fullName !== 'string' || !REPOSITORY_NAME.test(fullName)) {
      throw new TypeError('repository allowlist entry ' + index + ' has an invalid fullName.');
    }

    const separator = fullName.indexOf('/');
    const owner = fullName.slice(0, separator);
    if (owner.toLowerCase() !== value.owner.toLowerCase()) {
      throw new Error('repository ' + fullName + ' is outside the approved owner namespace.');
    }

    const key = fullName.toLowerCase();
    if (seen.has(key)) {
      throw new Error('duplicate repository in the allowlist: ' + fullName + '.');
    }
    seen.add(key);

    if (!ROLES.has(item.role)) {
      throw new Error('repository ' + fullName + ' has an unsupported repository role.');
    }
    if (item.visibility !== 'public' && item.visibility !== 'private') {
      throw new Error('repository ' + fullName + ' must declare public or private visibility.');
    }

    const productName = item.productName ?? null;
    if (item.role === 'application') {
      if (!APPROVED_PRODUCTS.has(productName)) {
        throw new Error('repository allowlist must contain exactly the ten approved customer products; ' + fullName + ' is not one of them.');
      }
      if (fullName !== value.owner + '/' + APPLICATION_REPOSITORIES.get(productName)) {
        throw new Error('repository ' + fullName + ' does not match the approved ' + productName + ' product repository.');
      }
      if (applications.has(productName)) {
        throw new Error('duplicate customer product in the allowlist: ' + productName + '.');
      }
      applications.add(productName);
    } else if (productName !== null) {
      throw new Error('only approved application repositories may declare a productName.');
    }

    if (item.role === 'suite') {
      suites += 1;
      if (fullName !== value.owner + '/Brightdesk-suite') {
        throw new Error('the Suite role must identify Brightdesk-suite.');
      }
    }
    if (item.role === 'ai') {
      aiRepositories += 1;
      if (fullName !== value.owner + '/Brightdesk-AI') {
        throw new Error('the AI role must identify Brightdesk-AI.');
      }
    }

    repositories.push({
      fullName,
      role: item.role,
      productName,
      visibility: item.visibility
    });
  }

  if (suites !== 1) {
    throw new Error('repository allowlist must contain exactly one Suite repository.');
  }
  if (aiRepositories !== 1) {
    throw new Error('repository allowlist must contain exactly one Brightdesk-AI repository.');
  }
  if (applications.size !== APPROVED_PRODUCTS.size
      || [...APPROVED_PRODUCTS].some(product => !applications.has(product))) {
    throw new Error('repository allowlist must contain exactly the ten approved customer products.');
  }

  return {
    schemaVersion: 1,
    owner: value.owner,
    generatedAt: value.generatedAt,
    repositories
  };
}

export function parseRepositoryAllowlist(source, options) {
  if (typeof source !== 'string') {
    throw new TypeError('repository allowlist source must be JSON text.');
  }

  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new Error('repository allowlist must contain valid JSON.');
  }

  return validateRepositoryAllowlist(parsed, options);
}

export function getAllowedRepositoryNames(allowlist) {
  const validated = validateRepositoryAllowlist(allowlist);
  return validated.repositories.map(repository => repository.fullName);
}
