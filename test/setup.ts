import { afterEach, beforeAll } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// Workaround for undici issue with Node 20 in Docker
// https://github.com/nodejs/undici/issues/1593
beforeAll(() => {
  if (typeof globalThis.ReadableStream === "undefined") {
    // @ts-expect-error - polyfill for undici
    globalThis.ReadableStream = class ReadableStream {};
  }
});

// Cleanup after each test
afterEach(() => {
  cleanup();
});

