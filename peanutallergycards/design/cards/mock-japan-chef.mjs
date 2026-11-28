/**
 * MOCKUP ONLY. Do not ship, sell or link to this text.
 *
 * Japan has no chef card in src/content/cards/japan.ts yet. To see the
 * design with Japanese on it, this is the owner's laminated card typed from
 * the ramen photo (src/images/ramen-with-card.webp). The bowl hides the end
 * of the last line, so the end of `question` is a guess.
 *
 * When the owner settles the Japanese wording it goes into
 * src/content/cards/japan.ts as a draft, and this file is deleted. Card
 * wording lives only in src/content/cards.
 */
export const japanChefFromPhoto = {
  headline: "重度のピーナッツ(落花生)アレルギー",
  intro:
    "これは非常に深刻な症状であり、もし食事が以下の場合、私は死ぬ可能性があります",
  risks: [
    "ピーナッツ(落花生)の成分が含まれている",
    "あらゆる形態のピーナッツで調理されている(ピーナッツオイルやソースを含む)",
    "ピーナッツに触れている",
  ],
  kitchenHeading: "厨房の方へ:",
  kitchen: [
    "清潔な中華鍋(フライパン)、鍋、ヘラ、そして新しい油を使用してください",
    "ピーナッツに一度でも使用したすり鉢とすりこぎは、絶対に使用しないでください",
  ],
  question:
    "100%安全な食事を作っていただけますか？(もし確信が持てない場合は、できないと教えてください。本当にありがとうございます)",
};
