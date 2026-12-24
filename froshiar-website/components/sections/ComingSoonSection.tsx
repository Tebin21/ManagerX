import { Rocket, Bot, Sparkles, Clock, CheckCircle2 } from "lucide-react";
import { useLocale } from "next-intl";
import { Container } from "@/components/ui/Container";

export function ComingSoonSection() {
  const locale = useLocale();
  const isKu = locale === "ckb";

  const cards = [
    {
      icon: Rocket,
      accent: "amber",
      badge: isKu ? "بەم نزیکانە" : "Coming Soon",
      title: isKu ? "بەشی سپۆنسەر و ڕیکلام (Sponsor Ads)" : "Sponsor & Ads Hub",
      desc: isKu
        ? "بەڕێوەبردن و ناردنی سپۆنسەری پڕۆفیشناڵ بۆ تیکتۆک، ئینستاگرام، فەیسبووک و یوتیوب ڕاستەوخۆ لەناو ئەپی فرۆشیارەوە."
        : "Launch and manage targeted ad campaigns for TikTok, Instagram, Facebook, and YouTube directly inside Froshiar.",
      points: isKu
        ? [
            "دیاریکردنی شار، تەمەن، ڕەگەز و بودجە بە ئاسانی",
            "پێشبینیی ئەنجامەکان پێش ناردنی سپۆنسەر",
            "چاودێریی ڕاستەوخۆی (LIVE) بینەر، گەیشتن، کرتە و نامە",
          ]
        : [
            "Target cities, age, gender, and budget effortlessly",
            "Estimated reach & results forecast before launch",
            "Real-time LIVE views, reach, clicks & DM tracking",
          ],
    },
    {
      icon: Bot,
      accent: "purple",
      badge: isKu ? "بەم نزیکانە" : "Coming Soon",
      title: isKu ? "بۆتەکەم — یاریدەدەری زیرەک (My Bot)" : "My Bot — AI Assistant",
      desc: isKu
        ? "سیستەمی زیرەکی دەستکرد بۆ وەڵامدانەوەی ئۆتۆماتیکی نامە و کۆمێنتەکان و بڵاوکردنەوەی پۆست لە تۆڕە کۆمەڵایەتییەکان."
        : "AI-powered automation for instant DM & comment replies, smart social posting, and AI assistant integration.",
      points: isKu
        ? [
            "وەڵامدانەوەی خۆکاری نامە و کۆمێنتەکانی کڕیاران",
            "ئامادەکردنی کاپشن و بڵاوکردنەوەی پۆست بە زیرەکی دەستکرد",
            "بەستنەوە بە ئەکاونتی پلاتفۆرمەکان و ChatGPT / Claude",
          ]
        : [
            "Automated customer DM and comment replies",
            "AI-assisted captioning and social publishing",
            "Connect social accounts and AI assistants seamlessly",
          ],
    },
  ];

  return (
    <section id="coming-soon" className="relative py-20 sm:py-28 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[340px] bg-amber-400/[0.05] dark:bg-amber-400/[0.03] rounded-full blur-3xl pointer-events-none"
      />

      <Container className="relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-300">
            <Clock size={14} className="text-amber-500 dark:text-amber-400" />
            <span>{isKu ? "بەم نزیکانە • نوێکاری داهاتوو" : "Coming Soon • Next Release"}</span>
          </div>

          <h2 className="mt-5 text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-ink dark:text-white leading-[1.25]">
            {isKu ? "تایبەتمەندییە نوێیەکان — بەم نزیکانە" : "New Smart Modules — Coming Soon"}
          </h2>

          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {isKu
              ? "ئەم دوو تایبەتمەندییە پێشکەوتووە بەم نزیکانە بۆ هەموو بەکارهێنەرانی فرۆشیار بەردەست دەبن:"
              : "These two powerful new capabilities are launching soon for all Froshiar users:"}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {cards.map((card) => {
            const Icon = card.icon;
            const isAmber = card.accent === "amber";
            return (
              <div
                key={card.title}
                className="p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-[#111827]/85 backdrop-blur-xl shadow-sm hover:border-amber-400/50 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                        isAmber
                          ? "bg-amber-500/15 text-amber-500"
                          : "bg-purple-500/15 text-purple-400"
                      }`}
                    >
                      <Icon size={24} />
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                      <Sparkles size={12} />
                      <span>{card.badge}</span>
                    </span>
                  </div>

                  <h3 className="mt-5 text-xl font-black text-ink dark:text-white">{card.title}</h3>
                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {card.desc}
                  </p>
                </div>

                <ul className="mt-5 pt-4 border-t border-slate-200/60 dark:border-slate-800/80 space-y-2.5">
                  {card.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
