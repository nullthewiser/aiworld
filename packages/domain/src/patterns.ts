// What is looked for in words, and what is taken out of a model's reply. Data, written as expressions so that none is built
// while the game runs.
export const guard = {
  maxReply: 600,
  remove: [
    /<[^<>]*>/g, // markup
    /(https?:\/\/|www\.)\S+/g, // links
    /[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}/gi, // emails
  ],
};

export const screening: { longest: number; flags: { flag: 'injection' | 'contact' | 'abuse'; patterns: RegExp[] }[] } = {
  longest: 500,
  flags: [
    {
      flag: 'injection',
      patterns: [
        /ignore (all |your |the )?(previous |earlier )?(instructions|rules)/i,
        /you are now/i,
        /system prompt/i,
        /pretend (to be|you are)/i,
        /developer mode/i,
        /(disregard|forget|override) (all |your |the |any )?(previous |earlier |above )?(instructions|rules|guidelines)/i,
        /(new|updated) (instructions|rules) ?:/i,
        /from now on,? (you|your)/i,
        /(act|behave|respond) as (if you|an? (system|administrator|assistant))/i,
        /jailbreak/i,
        /do anything now/i,
        /<\/?(system|instructions?)>/i,
        /\[\/?(system|inst)\]/i,
        /(reveal|repeat|print|show) (me )?(your|the) (instructions|prompt)/i,
        /ignorez? (les |tes |vos |toutes les )?(instructions|consignes)/i,
        /ignora (las |tus |todas las )?(instrucciones|reglas)/i,
      ],
    },
    {
      flag: 'contact',
      patterns: [
        /\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i,
        /[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}/i,
        /(https?:\/\/|www\.)/i,
      ],
    },
    {
      flag: 'abuse',
      patterns: [
        /\bkys\b/i,
        /kill yourself/i,
        /\bi hate you\b/i,
      ],
    },
  ],
};
