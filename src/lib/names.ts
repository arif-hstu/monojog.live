// Auto-generated anonymous identities. Users never choose a name or picture.
import { randomInt } from "node:crypto";

const ADJ: [string, string][] = [
  ["শান্ত", "Calm"], ["ধীর", "Steady"], ["মনোযোগী", "Focused"], ["নিরব", "Quiet"], ["সাহসী", "Brave"],
  ["উজ্জ্বল", "Bright"], ["ধৈর্যশীল", "Patient"], ["আশাবাদী", "Hopeful"], ["স্থির", "Still"], ["অদম্য", "Unstoppable"],
  ["নিষ্ঠাবান", "Diligent"], ["কৌতূহলী", "Curious"], ["সতেজ", "Fresh"], ["দৃঢ়", "Firm"], ["নম্র", "Gentle"],
];

// Birds, flowers, rivers and trees of Bangladesh.
const NOUN: [string, string, string][] = [
  ["দোয়েল", "Doyel", "🐦"], ["শালিক", "Shalik", "🐦"], ["মাছরাঙা", "Kingfisher", "🐦"], ["টিয়া", "Parrot", "🦜"],
  ["কোকিল", "Koel", "🐦"], ["বক", "Heron", "🪶"], ["ময়না", "Myna", "🐦"], ["প্যাঁচা", "Owl", "🦉"],
  ["শাপলা", "Shapla", "🪷"], ["কৃষ্ণচূড়া", "Krishnachura", "🌺"], ["শিউলি", "Shiuli", "🌼"], ["বকুল", "Bokul", "🌸"],
  ["কদম", "Kadam", "🌼"], ["পদ্মা", "Padma", "🌊"], ["মেঘনা", "Meghna", "🌊"], ["যমুনা", "Jamuna", "🌊"],
  ["তিস্তা", "Teesta", "🌊"], ["বটগাছ", "Banyan", "🌳"], ["সুন্দরী", "Sundari", "🌳"], ["হিজল", "Hijal", "🌳"],
];

const COLORS = ["#2f6f62", "#8a5a2b", "#3b5b92", "#7a3e6d", "#4f7a28", "#a0452e", "#226b8a", "#6b5ca5"];

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const toBn = (n: number) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

export function generateIdentity() {
  const [adjBn, adjEn] = ADJ[randomInt(ADJ.length)];
  const [nounBn, nounEn, avatar] = NOUN[randomInt(NOUN.length)];
  const num = randomInt(10, 100);
  return {
    nameBn: `${adjBn} ${nounBn} ${toBn(num)}`,
    nameEn: `${adjEn} ${nounEn} ${num}`,
    avatar,
    color: COLORS[randomInt(COLORS.length)],
  };
}
