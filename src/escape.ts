const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Escapes text for element content and attribute values, of SVG and of HTML alike. */
export const escapeXml = (text: string) => text.replaceAll(/[&<>"']/g, c => ENTITIES[c] ?? c)
