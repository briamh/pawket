/**
 * Should the yard pups cheer? Only when today's count of rewarded categories
 * goes up while the yard is open, never for what was already logged at launch.
 */
export const cheerCount = (prev: number | null, next: number) => prev !== null && next > prev
