/**
 * Base64 and bytes, both ways — the page sends a reference image as text and the disk keeps it as the image it is
 * (CARTO-730). `atob` and `btoa`, so it runs in the dev server without a Node type, as the rest of `devServer/`.
 */

/** How many bytes are turned into characters at a time: under the engines' limit on a call's arguments. */
const CHUNK = 0x8000

/**
 * The bytes a base64 text stands for.
 * @param text - base64, already checked for its alphabet
 * @returns the bytes
 * @throws a `DOMException` when the text is not base64 after all (a length no encoder writes)
 */
export function bytesOfBase64(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

/**
 * The base64 text of some bytes.
 * @param bytes - the bytes
 * @returns their base64
 */
export function base64OfBytes(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK))
  }
  return btoa(binary)
}
