/**
 * Cryptographically strong password generator for Password Archive.
 * Supports lengths 6, 8, 16, 32, 64; granular character-set toggles;
 * exclusive All-Small / All-Big modes; and custom keyword insertion
 * at the start ("first"), middle ("between"), or end ("last").
 */

export const PASSWORD_LENGTH_OPTIONS = [6, 8, 16, 32, 64];

const LOWERCASE_CHARS = "abcdefghijklmnopqrstuvwxyz";
const UPPERCASE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const NUMBER_CHARS = "0123456789";
const SPECIAL_CHARS = "!@#$%^&*()-_=+[]{}?";

export const DEFAULT_GENERATOR_CONFIG = {
  length: 16,
  includeNumbers: true,
  includeSpecial: true,
  includeLowercase: true,
  includeUppercase: true,
  onlyLowercase: false,
  onlyUppercase: false,
  customText: "",
  customPosition: "between", // "first" | "between" | "last"
};

function secureRandomIndex(max) {
  if (max <= 1) return 0;
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    let rand;
    do {
      window.crypto.getRandomValues(arr);
      rand = arr[0];
    } while (rand >= limit);
    return rand % max;
  }
  return Math.floor(Math.random() * max);
}

function pickChar(charset) {
  return charset[secureRandomIndex(charset.length)];
}

function shuffleChars(chars) {
  const arr = [...chars];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sanitizeCustomSeed(rawSeed, config) {
  let seed = (rawSeed || "").replace(/\s+/g, "");
  if (!seed) return "";

  if (config.onlyLowercase) {
    seed = seed.toLowerCase().replace(/[^a-z]/g, "");
  } else if (config.onlyUppercase) {
    seed = seed.toUpperCase().replace(/[^A-Z]/g, "");
  } else {
    if (!config.includeNumbers) seed = seed.replace(/[0-9]/g, "");
    if (!config.includeSpecial) seed = seed.replace(/[^a-zA-Z0-9]/g, "");
    if (!config.includeLowercase && config.includeUppercase) {
      seed = seed.replace(/[a-z]/g, (ch) => ch.toUpperCase());
    } else if (!config.includeUppercase && config.includeLowercase) {
      seed = seed.replace(/[A-Z]/g, (ch) => ch.toLowerCase());
    } else if (!config.includeLowercase && !config.includeUppercase) {
      seed = seed.replace(/[a-zA-Z]/g, "");
    }
  }

  return seed;
}

export function getActiveCharacterPools(config) {
  if (config.onlyLowercase) return [LOWERCASE_CHARS];
  if (config.onlyUppercase) return [UPPERCASE_CHARS];

  const pools = [];
  if (config.includeLowercase) pools.push(LOWERCASE_CHARS);
  if (config.includeUppercase) pools.push(UPPERCASE_CHARS);
  if (config.includeNumbers) pools.push(NUMBER_CHARS);
  if (config.includeSpecial) pools.push(SPECIAL_CHARS);

  return pools.length > 0 ? pools : [LOWERCASE_CHARS, UPPERCASE_CHARS, NUMBER_CHARS];
}

export function generateCustomPassword(rawConfig = {}) {
  const config = { ...DEFAULT_GENERATOR_CONFIG, ...rawConfig };
  const targetLength = Math.max(4, Number(config.length) || 16);
  const pools = getActiveCharacterPools(config);
  const combinedCharset = pools.join("");

  let seed = sanitizeCustomSeed(config.customText, config);
  if (seed.length > targetLength) {
    seed = seed.slice(0, targetLength);
  }

  const remainingCount = Math.max(0, targetLength - seed.length);
  const fillChars = [];

  // Guarantee at least one character from each enabled class when slots allow
  for (let i = 0; i < pools.length && fillChars.length < remainingCount; i++) {
    fillChars.push(pickChar(pools[i]));
  }
  while (fillChars.length < remainingCount) {
    fillChars.push(pickChar(combinedCharset));
  }

  const shuffledFill = shuffleChars(fillChars).join("");
  if (!seed) return shuffledFill;

  if (config.customPosition === "first") {
    return `${seed}${shuffledFill}`;
  }
  if (config.customPosition === "last") {
    return `${shuffledFill}${seed}`;
  }

  // "between" — place custom seed neatly inside the generated characters
  const mid = Math.floor(shuffledFill.length / 2);
  return `${shuffledFill.slice(0, mid)}${seed}${shuffledFill.slice(mid)}`;
}
