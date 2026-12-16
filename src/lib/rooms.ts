export type Room = { slug: string; bn: string; en: string; icon: string };

export const ROOMS: Room[] = [
  { slug: "bcs", bn: "বিসিএস", en: "BCS", icon: "🏛️" },
  { slug: "bank", bn: "ব্যাংক", en: "Bank", icon: "🏦" },
  { slug: "primary", bn: "প্রাইমারি শিক্ষক", en: "Primary teacher", icon: "🏫" },
  { slug: "private", bn: "প্রাইভেট চাকরি", en: "Private jobs", icon: "💼" },
  { slug: "general", bn: "সাধারণ পাঠকক্ষ", en: "General reading room", icon: "📚" },
];

export const ROOM_SLUGS = new Set(ROOMS.map((r) => r.slug));

export function getRoom(slug: string): Room | undefined {
  return ROOMS.find((r) => r.slug === slug);
}
