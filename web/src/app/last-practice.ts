/** Where someone was practising, to go on from there. Kept on this device only. */
export interface LastPractice {
  bookId: string;
  title: string;
  mode: 'repetir' | 'oido';
  page: number;
  pages: number;
  course?: string;
}

const key = (userId: string) => `last-practice:${userId}`;

export function rememberPractice(userId: string, last: LastPractice) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(last));
  } catch {
    // Without storage there is nothing to go on from.
  }
}

export function lastPractice(userId: string): LastPractice | null {
  try {
    return JSON.parse(localStorage.getItem(key(userId)) ?? 'null') as LastPractice | null;
  } catch {
    return null;
  }
}
