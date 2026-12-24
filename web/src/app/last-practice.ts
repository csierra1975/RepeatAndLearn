/** Where someone was practising, to go on from there. Kept on this device only. */
export interface LastPractice {
  bookId: string;
  title: string;
  mode: 'repetir' | 'oido';
  page: number;
  pages: number;
  course?: string;
}

const key = (email: string) => `last-practice:${email}`;

export function rememberPractice(email: string, last: LastPractice) {
  try {
    localStorage.setItem(key(email), JSON.stringify(last));
  } catch {
    // Without storage there is nothing to go on from.
  }
}

export function lastPractice(email: string): LastPractice | null {
  try {
    return JSON.parse(localStorage.getItem(key(email)) ?? 'null') as LastPractice | null;
  } catch {
    return null;
  }
}
