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
          <li>কোন কক্ষে কখন ঢুকলেন ও কতক্ষণ ছিলেন — সাইট কতটা কাজে লাগছে বোঝার জন্য।</li>
          <li>আপনার করা বা আপনার বিরুদ্ধে করা রিপোর্ট।</li>
        </ul>
        <h2>আমরা কী সংগ্রহ করি না</h2>
        <p>ইমেইল, ফোন নম্বর, আসল নাম, ছবি, ভিডিও, অডিও, অবস্থান বা আইপি ঠিকানা আমরা সংরক্ষণ করি না। কোনো বিজ্ঞাপন বা তৃতীয় পক্ষের ট্র্যাকার নেই। ক্যামেরা ও মাইক্রোফোন ব্যবহার সম্পূর্ণ বন্ধ।</p>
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
          <li>Which room you entered, when, and for how long — to understand whether the site helps.</li>
          <li>Reports you file, or that are filed about you.</li>
        </ul>
        <h2>What we do not collect</h2>
        <p>We do not store email, phone number, real name, photos, video, audio, location or IP address. No ads and no third-party trackers. Camera and microphone access is disabled.</p>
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
