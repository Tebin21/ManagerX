"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { useLocale } from "next-intl";
import { Container } from "@/components/ui/Container";

export function FaqSection() {
  const locale = useLocale();
  const isKu = locale === "ckb";
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const items = isKu
    ? [
        {
          q: "ئایا بەرنامەی فرۆشیار بەبێ ئینتەرنێت کاردەکات؟",
          a: "بەڵێ! بنکەی داتاکەی بە تەواوی لەسەر مۆبایلەکەت کاردەکات (Offline)، و هەر کاتێک ئینتەرنێتت هەبوو دەتوانیت بە Cloud Sync داتاکانت هاوکات بکەیت یان لە مۆبایلێکی تر بیکەیتەوە.",
        },
        {
          q: "ئەگەر مۆبایلەکەم تێکچوو یان گۆڕیم، داتاکانم دەفەوتێن؟",
          a: "نەخێر، بە هاوکاتکردنی هەوری (Cloud Sync) یان پاشەکەوتکردنی فایلی Backup (JSON) هەموو داتا، کاڵا و حساباتەکانت پارێزراو دەبن و دەگەڕێنەوە.",
        },
        {
          q: "ئایا لەسەر هەردوو سیستەمی iOS و Android کاردەکات؟",
          a: "بەڵێ، فرۆشیار لەسەر ئایفۆن، ئایپاد و هەموو مۆبایل و تابلێتەکانی ئەندرۆید بە خێرایی و ڕێکی کاردەکات.",
        },
        {
          q: "چەند جۆر وەسڵ هەیە و چۆن پرینت دەکرێن؟",
          a: "٣ قەبارەی سەرەکی هەیە (58mm، 80mm و A4) بۆ ٥ جۆر مامەڵە (فرۆشتن، کڕین، کۆگا، نرخنامە و قەرز). دەتوانیت بە پرینتەری بلوتوس و وایفای پرینتیان بکەیت یان بە PDF لە واتساپ بینێریت.",
        },
        {
          q: "ئایا وێبسایتی تایبەت بە خۆم هەیە بۆ پیشاندانی بەرهەمەکانم؟",
          a: "بەڵێ، هەر لەناو ئەپی فرۆشیارەوە دەتوانیت فرۆشگای ئۆنڵاینی تایبەت بە خۆت چالاک بکەیت؛ کاڵا و نرخەکانی ناو کۆگاکەت ڕاستەوخۆ لە وێبسایتەکەتدا دەردەکەون و کڕیاران دەتوانن داواکاری بنێرن.",
        },
        {
          q: "ئایا پشتگیریی هەردوو دراوی دۆلار و دینار دەکات؟",
          a: "بەڵێ، دەتوانیت بە دینار (IQD) و دۆلار (USD) فرۆشتن و کڕین بکەیت و نرخی گۆڕانکاریی ڕۆژ دیاری بکەیت.",
        },
        {
          q: "ئایا دەتوانم کارمەند زیاد بکەم و دەسەڵاتیان بۆ دیاری بکەم؟",
          a: "بەڵێ، دەتوانیت هەژمار بۆ کارمەندەکانت دروست بکەیت و دیاری بکەیت هەر کارمەندێک چ بەشێک ببینێت و چ کردارێک بتوانێت بکات.",
        },
      ]
    : [
        {
          q: "Does Froshiar work offline without internet?",
          a: "Yes! All POS, inventory, and accounting data runs locally offline on your device, and syncs to the cloud whenever you are connected.",
        },
        {
          q: "What happens if I change or lose my phone?",
          a: "With Cloud Sync and JSON Backup & Restore, all your products, sales, customers, and debts are safely preserved and can be restored anytime.",
        },
        {
          q: "Does it work on both iOS and Android?",
          a: "Yes, Froshiar runs smoothly on iPhone, iPad, Android phones, and Android tablets.",
        },
        {
          q: "What receipt sizes are supported?",
          a: "Froshiar supports 58mm, 80mm thermal receipts, and official A4 sheets across Sales, Purchases, Inventory, Quotations, and Debt statements, with Bluetooth/WiFi printing and PDF sharing.",
        },
        {
          q: "Do I get my own online store website?",
          a: "Yes! You can activate your own storefront directly from the app so customers can browse your inventory, prices, and place orders online.",
        },
        {
          q: "Does it support both USD and IQD currencies?",
          a: "Yes, full dual-currency support (IQD & USD) with configurable daily exchange rates.",
        },
        {
          q: "Can I add employees with custom permissions?",
          a: "Yes, you can create employee accounts and control exact access permissions for each staff member.",
        },
      ];

  return (
    <section id="faq" className="relative py-20 sm:py-28 overflow-hidden">
      <Container className="relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gold-400/30 bg-gold-500/10 dark:bg-gold-500/[0.08] backdrop-blur-xl text-xs sm:text-sm font-bold text-amber-600 dark:text-gold-300">
            <HelpCircle size={14} className="text-amber-500 dark:text-gold-400" />
            <span>{isKu ? "پرسیار و وەڵامی باو" : "Frequently Asked Questions"}</span>
          </div>

          <h2 className="mt-5 text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-ink dark:text-white leading-[1.25]">
            {isKu ? "پرسیارە باوەکان دەربارەی فرۆشیار" : "Everything You Need to Know"}
          </h2>

          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300">
            {isKu
              ? "وەڵامی ڕوون بۆ هەموو ئەو پرسیارانەی خاوەن کار و فرۆشیاران دەیکەن."
              : "Clear answers to the most common questions from store owners."}
          </p>
        </div>

        <div className="mt-10 sm:mt-12 max-w-3xl mx-auto space-y-3">
          {items.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-xl overflow-hidden transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-start cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-extrabold text-ink dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    size={18}
                    className={`shrink-0 text-amber-500 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/50 dark:border-slate-800/60 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
