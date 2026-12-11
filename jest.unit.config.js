/** Unit tests only: no MongoDB, so the in-memory server isn't started. */
const base = require('./jest.config');

/** @type {import('jest').Config} */
module.exports = {
  ...base,
  roots: ['<rootDir>/tests/unit'],
  globalSetup: undefined,
  globalTeardown: undefined,
};
