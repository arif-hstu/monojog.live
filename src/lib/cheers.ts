// The ONLY things users can send each other. No free text, ever.
export const CHEERS: { emoji: string; bn: string; en: string }[] = [
  { emoji: "👏", bn: "সাবাশ", en: "Well done" },
  { emoji: "💪", bn: "চালিয়ে যাও", en: "Keep going" },
  { emoji: "🔥", bn: "দারুণ মনোযোগ", en: "Great focus" },
  { emoji: "🌱", bn: "একটু একটু করে", en: "Step by step" },
  { emoji: "☕", bn: "বিরতি নাও", en: "Take a break" },
  { emoji: "🤲", bn: "শুভকামনা", en: "Best wishes" },
];

export const REPORT_REASONS: { key: string; bn: string; en: string }[] = [
  { key: "spam", bn: "বারবার রিঅ্যাকশন দিয়ে বিরক্ত করছে", en: "Spamming reactions" },
  { key: "harassment", bn: "হয়রানি বা অস্বস্তিকর আচরণ", en: "Harassment or making me uncomfortable" },
  { key: "suspicious", bn: "সন্দেহজনক / বট মনে হচ্ছে", en: "Suspicious / looks like a bot" },
  { key: "other", bn: "অন্য কারণ", en: "Something else" },
];
export const REPORT_REASON_KEYS = new Set(REPORT_REASONS.map((r) => r.key));

export const GOAL_PRESETS: { bn: string; en: string }[] = [
  { bn: "৩টি চাকরিতে আবেদন", en: "Apply to 3 jobs" },
  { bn: "১টি অধ্যায় শেষ করা", en: "Finish 1 chapter" },
  { bn: "৫০টি MCQ অনুশীলন", en: "Practise 50 MCQs" },
  { bn: "পত্রিকা পড়া (৩০ মিনিট)", en: "Read the newspaper (30 min)" },
  { bn: "২০টি নতুন ইংরেজি শব্দ", en: "20 new English words" },
  { bn: "১টি মডেল টেস্ট", en: "1 model test" },
  { bn: "সাধারণ জ্ঞান রিভিশন", en: "General knowledge revision" },
  { bn: "সিভি / কভার লেটার আপডেট", en: "Update CV / cover letter" },
];

// Fixed room-wide lines (never to one person). Clients send only the index; the server
// rejects anything else, so no free text can ever be sent — even from a modified app.
export const PHRASES: { bn: string; en: string }[] = [
  { bn: "সবাইকে শুভকামনা 🤲", en: "Best wishes, everyone 🤲" },
  { bn: "আজ পড়া শুরু করলাম 📖", en: "Just started studying 📖" },
  { bn: "১ ঘণ্টা হয়ে গেল! ⏱️", en: "One hour done! ⏱️" },
  { bn: "আজ ৩ ঘণ্টা পূর্ণ 🎯", en: "Three hours today 🎯" },
  { bn: "চা বিরতি ☕", en: "Tea break ☕" },
  { bn: "নামাজের বিরতি 🕌", en: "Prayer break 🕌" },
  { bn: "ফিরে এসেছি, আবার শুরু 💪", en: "Back, starting again 💪" },
  { bn: "আজকের লক্ষ্য শেষ ✅", en: "Today's goals done ✅" },
  { bn: "একটা অধ্যায় শেষ হলো 📘", en: "Finished a chapter 📘" },
  { bn: "মডেল টেস্ট দিলাম 📝", en: "Took a model test 📝" },
  { bn: "আজ একটু ক্লান্ত, তবু আছি 🌧️", en: "A bit tired today, but here 🌧️" },
  { bn: "কঠিন টপিক, ধৈর্য ধরছি 🧩", en: "Tough topic, staying patient 🧩" },
  { bn: "সবাই মিলে পড়লে ভালো লাগে 🌱", en: "Studying together feels good 🌱" },
  { bn: "হাল ছেড়ো না, চাকরি হবে 🌅", en: "Don't give up, the job will come 🌅" },
  { bn: "আজ আবেদন জমা দিলাম 📨", en: "Submitted an application today 📨" },
  { bn: "পরীক্ষা কাছে, দোয়া করবেন 🙏", en: "Exam is near, wish me luck 🙏" },
  { bn: "আজকের মতো শেষ, কাল দেখা হবে 🌙", en: "Done for today, see you tomorrow 🌙" },
  { bn: "শুভ সকাল, মনোযোগীরা ☀️", en: "Good morning, Monojogis ☀️" },
];
