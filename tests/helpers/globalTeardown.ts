export default async function globalTeardown(): Promise<void> {
  await (globalThis as any).__MONGO__?.stop();
}
