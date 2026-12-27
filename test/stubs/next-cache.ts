export const calls: Array<[string, unknown]> = [];
export function revalidateTag(tag: string, profile?: unknown): void {
  calls.push([tag, profile]);
}
