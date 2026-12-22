/** Dạng dùng để so từ: chữ thường, không dấu (café thành cafe), nháy thẳng, một dấu cách. */
export const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
