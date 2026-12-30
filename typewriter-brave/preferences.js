// Isolated content script. Keep the panel's persistent settings separate from lesson data.
globalThis.TWPreferences = (() => {
  'use strict';
  const storageKey = 'twPacerPreferences';
  const options = {
    layout: ['de', 'ch', 'us'],
    mode: ['auto', 'keyboard', 'input'],
    source: ['auto', 'manual']
  };
  const switches = ['background', 'autoNext', 'mistakes', 'named'];

  function validated(config) {
    const clean = {};
    if (!config || typeof config !== 'object' || Array.isArray(config)) return clean;
    for (const field of switches) {
      if (Object.hasOwn(config, field) && typeof config[field] === 'boolean') clean[field] = config[field];
    }
    for (const [field, choices] of Object.entries(options)) {
      if (Object.hasOwn(config, field) && choices.includes(config[field])) clean[field] = config[field];
    }
    const {min, max, errorRate} = config;
    if (Object.hasOwn(config, 'min') && Object.hasOwn(config, 'max') &&
        Number.isInteger(min) && Number.isInteger(max) && 29 <= min && min <= max && max <= 120) {
      clean.min = min;
      clean.max = max;
    }
    if (Object.hasOwn(config, 'errorRate') && Number.isInteger(errorRate) && errorRate >= 1 && errorRate <= 10) {
      clean.errorRate = errorRate;
    }
    return clean;
  }

  async function load() {
    const saved = await chrome.storage.local.get(storageKey);
    return validated(saved[storageKey]);
  }

  let latest = Promise.resolve();
  function save(config) {
    const snapshot = validated(config);
    // Each caller sees its own result. A failed write never blocks a subsequent save.
    const write = async () => { await chrome.storage.local.set({[storageKey]: snapshot}); };
    latest = latest.then(write, write);
    return latest;
  }

  return Object.freeze({load, save, flush: () => latest});
})();
