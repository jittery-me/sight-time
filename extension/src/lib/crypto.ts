export function generateSalt(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}
export async function hashPin(pin: string, salt: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function verifyPin(pin: string, salt: string, hash: string): Promise<boolean> {
  const actual = await hashPin(pin, salt);
  let difference = actual.length ^ hash.length;
  for (let i = 0; i < actual.length; i++)
    difference |= actual.charCodeAt(i) ^ (hash.charCodeAt(i) || 0);
  return difference === 0;
}
