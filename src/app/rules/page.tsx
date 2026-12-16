import type { Metadata } from "next";

export const metadata: Metadata = { title: "নিয়মাবলি · Rules — মনোযোগ" };

export default function Rules() {
  return (
    <article className="prose card">
      <section lang="bn">
        <h1>নিয়মাবলি</h1>
        <ol>
          <li>এটি একটি নীরব পাঠাগার। এখানে চ্যাট, মেসেজ বা ব্যক্তিগত যোগাযোগের কোনো ব্যবস্থা নেই — এবং থাকবেও না।</li>
          <li>শুধু নির্ধারিত উৎসাহ-ইমোজি পাঠানো যায়। বারবার পাঠিয়ে কাউকে বিরক্ত করবেন না।</li>
          <li>কারও আচরণ অস্বস্তিকর লাগলে তার ছবিতে চাপ দিয়ে এক ক্লিকে রিপোর্ট করুন। একাধিক রিপোর্টে অ্যাকাউন্ট সঙ্গে সঙ্গে বন্ধ হয়ে যায়।</li>
          <li>বট, স্ক্রিপ্ট বা একাধিক অ্যাকাউন্ট দিয়ে গণনা বাড়ানো নিষেধ।</li>
          <li>নিজের প্রতি সদয় থাকুন। ঘণ্টা গোনা নয়, প্রতিদিন আসাটাই আসল।</li>
        </ol>
      </section>
      <section lang="en">
        <h1>Rules</h1>
        <ol>
          <li>This is a silent library. There is no chat, messaging or private contact — and there never will be.</li>
          <li>You can only send the preset cheer emoji. Don&apos;t spam them at people.</li>
          <li>If someone makes you uncomfortable, tap their avatar and report them in one click. Several reports suspend an account immediately.</li>
          <li>No bots, scripts or multiple accounts to inflate the counter.</li>
          <li>Be kind to yourself. It&apos;s not about hours — showing up every day is what counts.</li>
        </ol>
      </section>
    </article>
  );
}
