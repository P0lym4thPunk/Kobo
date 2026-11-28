export async function withRpcRetry<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch {
    await new Promise<void>((resolve) => setTimeout(resolve, 500));
    return request();
  }
}