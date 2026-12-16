import type { Metadata } from "next";

export const metadata: Metadata = { title: "গোপনীয়তা নীতি · Privacy policy — মনোযোগ" };
export const dynamic = "force-dynamic";

// Bangla first, English second — both always shown, as required.
export default function Privacy() {
  const contact = process.env.CONTACT_EMAIL || "—";
  return (
    <article className="prose card">
      <section lang="bn">
        <h1>গোপনীয়তা নীতি</h1>
        <p className="muted small">সংস্করণ: ১৬ ডিসেম্বর ২০২৬ · বাংলাদেশের ব্যক্তিগত উপাত্ত সুরক্ষা অধ্যাদেশ, ২০২৫ অনুসারে</p>
        <h2>আমরা কী সংগ্রহ করি</h2>
        <ul>
          <li>একটি বেনামি র‍্যান্ডম কুকি (আপনার ব্রাউজারে)। সার্ভারে শুধু এর হ্যাশ থাকে।</li>
          <li>স্বয়ংক্রিয়ভাবে তৈরি নাম ও ছবি (যেমন “শান্ত দোয়েল ৪২”)।</li>
          <li>আপনার দৈনিক লক্ষ্য (শুধু আপনি দেখেন), হাজিরা ও স্ট্রিক।</li>
          <li>কোন কক্ষে কখন ঢুকলেন ও কতক্ষণ পড়লেন — আপনার পড়ার হিসাব দেখানো ও সাইট কতটা কাজে লাগছে বোঝার জন্য।</li>
          <li>নোটিফিকেশন চালু করলে আপনার ব্রাউজারের পুশ-ঠিকানা (শুধু “আছেন তো?” পাঠাতে)।</li>
          <li>আপনার করা বা আপনার বিরুদ্ধে করা রিপোর্ট।</li>
          <li>ঝাপসা ছবি মোডে আপনার সম্মতির তারিখ (যদি চালু করেন)।</li>
        </ul>
        <h2>ঝাপসা ছবি মোড (ঐচ্ছিক)</h2>
        <p>আপনি আলাদাভাবে সম্মতি দিলে তবেই চালু হয়। প্রতি ৪৫ সেকেন্ডে ক্যামেরা থেকে একটি ছোট ছবি সার্ভারে আসে; সার্ভার সেটি সঙ্গে সঙ্গে ৯৬×৭২ পিক্সেলের খুব ঝাপসা, পাঁচ রঙের সবুজ ছাপচিত্রে পরিণত করে (চেহারা বা ত্বক বোঝা যায় না) এবং শুধু সেটিই একই কক্ষের অন্যদের দেখায়। আসল ছবি ডিস্ক বা ডেটাবেসে কখনো লেখা হয় না; ঝাপসা ছবিটিও শুধু মেমোরিতে থাকে এবং আপনি বের হলে বা আড়াই মিনিট নতুন ছবি না এলে মুছে যায়। ভিডিও বা অডিও কখনো নেওয়া হয় না।</p>
        <h2>উপস্থিতি যাচাই</h2>
        <p>অন্য অ্যাপে গেলে বা স্ক্রিন বন্ধ করলেও আপনি কক্ষে থাকেন। প্রায় ২৫ মিনিটে একবার, এলোমেলো সময়ে (বিরতির সময় নয়) “আছেন তো?” জিজ্ঞেস করা হয় — পাতায়, আর নোটিফিকেশন চালু থাকলে ফোনেও। ১০ মিনিটে সাড়া না দিলে আপনাকে ‘দূরে’ দেখানো হয় ও সেই সময় পড়ার সময়ে যোগ হয় না; আরও ১৫ মিনিট পর কক্ষ থেকে বের করা হয়। আপনার টাইমারের অবস্থা (মনোযোগ/বিরতি) কক্ষের অন্যরা দেখে; এটি শুধু মেমোরিতে থাকে।</p>
        <h2>পড়ার হিসাব</h2>
        <p>কক্ষের অন্যরা আপনার নামে চাপ দিলে দেখতে পান: আজ, ৭ দিনে, ৩০ দিনে ও মোট কত সময় পড়েছেন, গত ৩০ দিনের দৈনিক মোট, পড়ার দিন, সেশনের সংখ্যা ও কোন মাসে যোগ দিয়েছেন। কখন (দিনের কোন সময়) পড়েছেন বা কোন কক্ষে — তা কাউকে দেখানো হয় না। কোনো র‍্যাংকিং বা লিডারবোর্ড নেই।</p>
        <h2>আমরা কী সংগ্রহ করি না</h2>
        <p>ইমেইল, ফোন নম্বর, আসল নাম, লিঙ্গ, ছবি, ভিডিও, অডিও, অবস্থান বা আইপি ঠিকানা আমরা সংরক্ষণ করি না। কোনো বিজ্ঞাপন বা তৃতীয় পক্ষের ট্র্যাকার নেই। মাইক্রোফোন কখনো ব্যবহার হয় না; ক্যামেরা শুধু ঐচ্ছিক ঝাপসা ছবি মোডে।</p>
        <h2>কেন ও কোন ভিত্তিতে</h2>
        <p>আপনার স্পষ্ট সম্মতির ভিত্তিতে, শুধু এই সেবা চালানোর জন্য: লাইভ উপস্থিতি দেখানো, টাইমার, লক্ষ্য, স্ট্রিক এবং অপব্যবহার ঠেকানো। আমরা কোনো তথ্য বিক্রি বা শেয়ার করি না।</p>
        <h2>কত দিন রাখি</h2>
        <p>আপনি মুছে না ফেলা পর্যন্ত। ১২ মাস কোনো কার্যক্রম না থাকলে অ্যাকাউন্ট ও সব তথ্য স্বয়ংক্রিয়ভাবে মুছে যায়। ব্যাকআপ ১৪ দিন পর মুছে যায়।</p>
        <h2>আপনার অধিকার</h2>
        <p>“আমি” পাতা থেকে যেকোনো সময় আপনার সব তথ্য ডাউনলোড বা স্থায়ীভাবে মুছে ফেলতে পারেন। সম্মতি প্রত্যাহার মানে তথ্য মুছে ফেলা। অভিযোগ বা প্রশ্ন: {contact}</p>
        <h2>বয়স</h2>
        <p>এই সেবা ১৮ বছর বা তার বেশি বয়সীদের জন্য।</p>
        <h2>সংরক্ষণ ও নিরাপত্তা</h2>
        <p>তথ্য আমাদের নিজস্ব সার্ভারে এনক্রিপ্টেড সংযোগের মাধ্যমে রাখা হয়। নীতি পরিবর্তন হলে আবার আপনার সম্মতি নেওয়া হবে।</p>
      </section>
      <section lang="en">
        <h1>Privacy policy</h1>
        <p className="muted small">Version: 16 December 2026 · under the Bangladesh Personal Data Protection Ordinance 2025</p>
        <h2>What we collect</h2>
        <ul>
          <li>One anonymous random cookie in your browser. The server stores only its hash.</li>
          <li>An automatically generated name and avatar (e.g. “Calm Doyel 42”).</li>
          <li>Your daily goals (visible only to you), attendance and streak.</li>
          <li>Which room you entered, when, and how long you studied — to show your study record and to understand whether the site helps.</li>
          <li>If you turn on notifications, your browser's push address (only to send “Still there?”).</li>
          <li>Reports you file, or that are filed about you.</li>
          <li>The date you consented to blurred photo mode (if you turn it on).</li>
        </ul>
        <h2>Blurred photo mode (optional)</h2>
        <p>Only on with your separate consent. Every 45 seconds one small camera photo reaches the server, which immediately reduces it to a 96×72-pixel, heavily blurred, five-tone green print-style image (no face or skin can be made out) and shows only that to others in the same room. The original is never written to disk or the database; the blurred image is kept in memory only and is dropped when you leave or after 2.5 minutes without a new photo. No video or audio is ever captured.</p>
        <h2>Presence check</h2>
        <p>You stay in the room if you switch to another app or turn the screen off. About once every 25 minutes, at a random moment (never during your break), we ask “Still there?” — on the page and, if you turned notifications on, on your phone. If you don't respond within 10 minutes you're shown as ‘away’ and that time isn't counted as study time; 15 minutes later you leave the room. Others in the room see your timer status (focusing/break); it is kept in memory only.</p>
        <h2>Study record</h2>
        <p>When someone in a room taps your name they see how long you studied today, in 7 days, in 30 days and in total, your daily totals for the last 30 days, the number of study days and sessions, and the month you joined. Nobody is shown what time of day you studied or in which room. There is no ranking or leaderboard.</p>
        <h2>What we do not collect</h2>
        <p>We do not store email, phone number, real name, gender, photos, video, audio, location or IP address. No ads and no third-party trackers. The microphone is never used; the camera only in optional blurred photo mode.</p>
        <h2>Why, and on what basis</h2>
        <p>On the basis of your explicit consent, only to run this service: live presence, the timer, goals, streaks and preventing abuse. We never sell or share data.</p>
        <h2>How long we keep it</h2>
        <p>Until you delete it. Accounts inactive for 12 months are deleted automatically with all their data. Backups are deleted after 14 days.</p>
        <h2>Your rights</h2>
        <p>From the “Me” page you can download or permanently delete all your data at any time. Withdrawing consent means deleting your data. Questions or complaints: {contact}</p>
        <h2>Age</h2>
        <p>This service is for people aged 18 or over.</p>
        <h2>Storage and security</h2>
        <p>Data is kept on our own server and reached only over encrypted connections. If this policy changes we will ask for your consent again.</p>
      </section>
    </article>
  );
}
