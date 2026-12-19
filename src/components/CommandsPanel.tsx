import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface CommandsPanelProps {
  onRunCommand: (command: string, autoSend?: boolean) => void;
}

interface CommandGroup {
  number: string;
  title: string;
  description: string;
  examples: { label: string; command: string; autoSend: boolean }[];
}

const COMMAND_GROUPS: CommandGroup[] = [
  {
    number: '01.',
    title: 'Smart AI Chat aur Likhna',
    description: 'Kuch bhi poocho ya karwao — Hindi, Hinglish ya English mein. Pichli baatein yaad rakhta hai.',
    examples: [
      { label: 'Aasan bhasha mein samjhao: Photosynthesis kya hai?', command: 'Aasan bhasha mein samjhao: Photosynthesis kya hai?', autoSend: true },
      { label: 'Ek email likho: Sick leave ke liye', command: 'Ek email likho: Office se 2 din ki sick leave ke liye', autoSend: true },
      { label: 'Code likho: Python mein prime number check', command: 'Code likho: Python mein prime number check karne ka program', autoSend: true },
      { label: 'Article likho: Artificial Intelligence ka bhavishya', command: 'Article likho: Artificial Intelligence ka bhavishya', autoSend: true },
    ],
  },
  {
    number: '02.',
    title: 'Websites aur Apps Kholna',
    description: '35+ popular websites aur koi bhi domain seedhe bolkar ya likhkar kholein.',
    examples: [
      { label: 'youtube on karo', command: 'youtube on karo', autoSend: true },
      { label: 'whatsapp kholo', command: 'whatsapp kholo', autoSend: true },
      { label: 'flipkart open', command: 'flipkart open', autoSend: true },
      { label: 'github.com kholo', command: 'github.com kholo', autoSend: true },
    ],
  },
  {
    number: '03.',
    title: 'Duniya ke Saare Gane & Smart Search',
    description: 'Hindi, Punjabi, Urdu, English, purane ya naye — koi bhi gana naam, singer ya lyrics se turant search aur play karein.',
    examples: [
      { label: 'arijit singh ka kesariya gana bajao', command: 'arijit singh ka kesariya gana bajao', autoSend: true },
      { label: 'pasoori song sunao', command: 'pasoori song sunao', autoSend: true },
      { label: 'play shape of you', command: 'play shape of you', autoSend: true },
      { label: 'amazon par running shoes search karo', command: 'amazon par running shoes search karo', autoSend: true },
      { label: 'Aaj ki khabar cricket', command: 'Aaj ki khabar cricket', autoSend: true },
    ],
  },
  {
    number: '04.',
    title: 'Yaadein, Download (PC/Mobile) & Photo Studio',
    description: 'App PC/Mobile par install karein, reminders save karein, folder dekhein, ya AI se photo edit karein.',
    examples: [
      { label: 'app download karo (PC / Mobile)', command: 'app download karo', autoSend: true },
      { label: 'chat history download karo', command: 'chat history download karo', autoSend: true },
      { label: 'yaad rakho kal 5 baje padhai', command: 'yaad rakho kal 5 baje padhai', autoSend: true },
      { label: 'kya yaad hai', command: 'kya yaad hai', autoSend: true },
      { label: 'time batao', command: 'time batao', autoSend: true },
      { label: 'folder kholo', command: 'folder kholo', autoSend: true },
      { label: 'photo edit karo', command: 'photo edit karo', autoSend: true },
    ],
  },
  {
    number: '05.',
    title: 'Machine Learning Lab (Full ML Suite)',
    description: 'Neural Networks, Regression, Clustering (K-Means), CSV AutoML, Q-Learning RL, Computer Vision aur NLP.',
    examples: [
      { label: 'ML Lab kholo', command: 'ml lab kholo', autoSend: true },
      { label: 'Machine learning tools start karo', command: 'machine learning tools start karo', autoSend: true },
      { label: 'Neural network aur backpropagation samjhao', command: 'Neural network aur backpropagation aasan bhasha mein samjhao', autoSend: true },
      { label: 'Python Scikit-learn Random Forest code likho', command: 'Code likho: Python scikit-learn Random Forest classifier pipeline', autoSend: true },
    ],
  },
  {
    number: '06.',
    title: 'Paper, Thesis, Project & Book Studio',
    description: 'Exam Question Papers (Answer Key ke saath), Research Thesis, Project Analysis/Viva Q&A, Poori Books, Notes aur PPT Outline.',
    examples: [
      { label: 'Class 10 Science ka Question Paper banao', command: 'Class 10 Science ka question paper banao', autoSend: true },
      { label: 'AI in Healthcare par Thesis likho', command: 'AI in Healthcare par thesis likho', autoSend: true },
      { label: 'Project Analyze & Viva Review kholo', command: 'project analyze studio kholo', autoSend: true },
      { label: 'Python Zero to Hero Book banao', command: 'Python Zero to Hero book banao', autoSend: true },
    ],
  },
  {
    number: '07.',
    title: 'Islamic Khutbah Studio (Arabic + Harakat)',
    description: 'Jumu’ah, Eid-ul-Fitr, Eid-ul-Adha, Nikah aur Hijri mahino/dino ke hisaab se Quran Ayat aur Sahih Hadith ke saath Arabic Khutbah.',
    examples: [
      { label: 'Jumma ka Arabic khutba banao', command: 'Jumma ka Arabic khutba banao', autoSend: true },
      { label: 'Eid-ul-Fitr ka khutba banao', command: 'Eid-ul-Fitr ka khutba banao', autoSend: true },
      { label: 'Eid-ul-Adha Qurbani par khutba banao', command: 'Eid-ul-Adha Qurbani par khutba banao', autoSend: true },
      { label: 'Taqwa aur Sabr par Arabic khutba likho', command: 'Taqwa aur Sabr par Arabic khutba likho', autoSend: true },
    ],
  },
  {
    number: '08.',
    title: 'AI Song & Tune Maker (Suno Style)',
    description: 'Kisi bhi pasandida gane ki tune & music style par apne topic ke lyrics, vocals aur beats ke saath naya gana banayein aur Offline Save karein.',
    examples: [
      { label: 'Kesariya ki tune me Dosti par gana banao', command: 'Kesariya ki tune me Dosti par gana banao', autoSend: true },
      { label: 'Pasoori ki tune me Eid Mubarak gana banao', command: 'Pasoori ki tune me Eid Mubarak gana banao', autoSend: true },
      { label: 'Tum Hi Ho ki dhun me Maa par song banao', command: 'Tum Hi Ho ki tune me Maa ki dua par gana banao', autoSend: true },
    ],
  },
  {
    number: '09.',
    title: 'Fort Conquest War Game (200 Kills)',
    description: 'Animated 2-team Fort war game — Talwar, Teer-Kaman, Haath aur Ghode (Horse) se lado, har shaheed warrior gate se dubara zinda hota hai jab tak pehle 200 Kills na ho jayein!',
    examples: [
      { label: 'Fort Conquest War Game kholo', command: 'war game kholo', autoSend: true },
      { label: '200 Kills wali Fort Jang start karo', command: '200 kill fort jang game chalao', autoSend: true },
      { label: 'Talwar, Teer aur Horse wala time-pass game', command: 'talwar teer horse wala game khelna hai', autoSend: true },
    ],
  },
  {
    number: '10.',
    title: 'Alfiyyah Exam Ustad (Sharh Ibn ‘Aqil 1–4)',
    description: 'Sharh Ibn ‘Aqil ki chaaron Jildon (Part 1–4) se koi bhi She’r, Shahid ya Page dein — Lafzi Tarjama, Tarkib, Basri/Kufi Ikhtilafat, Minhat al-Jalil hawale aur Doubt Clearing ke saath exam preparation.',
    examples: [
      { label: 'Alfiyyah Exam Ustad kholo', command: 'alfiyyah kitab kholo', autoSend: true },
      { label: 'Kalamuna Lafzun Mufidun padhao (Jild 1 Page 13)', command: 'alfiyyah jild 1 page 13 kalamuna lafzun mufidun padhao', autoSend: true },
      { label: 'Kana Sayyidan Umar ki Tarkib & Ikhtilaf (Jild 1 Page 261)', command: 'alfiyyah jild 1 page 261 kana sayyidan umar padhao', autoSend: true },
    ],
  },
  {
    number: '11.',
    title: 'Animated Film & Live Camera Studio',
    description: 'Kisi bhi kahani par characters, scenes, voice acting aur music ke saath poori animated film banayein (.webm download), ya Live Camera FX chalayein.',
    examples: [
      { label: 'Sher aur Khargosh ki Kahani par Animated Film banao', command: 'Ek sher aur chhote khargosh ki dosti ki kahani par animated video film banao', autoSend: true },
      { label: 'Space Robot ki Story par Cartoon Film banao', command: 'Chhote scientist aur AI robot ke space adventure ki kahani par animated film banao', autoSend: true },
      { label: 'Live Camera & Photo FX Studio kholo', command: 'live camera kholo', autoSend: true },
    ],
  },
  {
    number: '12.',
    title: 'Pro Video Editor (Full NLE)',
    description: 'Multi-track timeline, Trim/Split/Reverse/Freeze, Keyframes, Color LUTs & RGB Scope, Chroma Key Green Screen, Subtitles/Stickers, Audio EQ/Voiceover aur full .webm Export.',
    examples: [
      { label: 'Video Editor Pro Studio kholo', command: 'video editor kholo', autoSend: true },
      { label: 'Reels / Shorts Video Edit karo', command: 'reels edit karne ke liye video editor chalao', autoSend: true },
      { label: 'Green Screen & Color Grading Editor', command: 'green screen chroma key video editing karni hai', autoSend: true },
    ],
  },
  {
    number: '13.',
    title: 'Slideshow & PPT Maker',
    description: 'Apne command aur exact instructions ke mutabiq poori PPT banayein — 10 layouts, 8 themes, speaker notes, full-screen slideshow, command se live edit aur asli .PPTX / Print PDF export.',
    examples: [
      { label: 'AI in Education par 8 slide ki PPT banao', command: 'Artificial Intelligence in Education par 8 slides ki PPT banao, benefits, stats, comparison aur roadmap ke saath', autoSend: true },
      { label: 'Solar System par 6 slide PPT (Hindi)', command: 'Solar System par 6 slides ki PPT Hindi mein banao, grahon ki table aur rochak tathya ke saath', autoSend: true },
      { label: 'Startup Pitch Deck 10 slides (English)', command: 'Create a 10 slide pitch deck in English for a solar cold storage startup for farmers in dark theme', autoSend: true },
    ],
  },
];

export function CommandsPanel({ onRunCommand }: CommandsPanelProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
          Smart Zone Ye Sab Kar Sakta Hai
        </h1>
        <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
          Kisi bhi command par click karein — Smart Zone turant chala dega. Chrome ya Edge mein voice recognition best chalta hai.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {COMMAND_GROUPS.map((group) => (
          <section
            key={group.number}
            className="flex flex-col justify-between rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                <span className="mr-1.5 font-mono text-sm font-medium text-[#4338CA] dark:text-[#818CF8]">
                  {group.number}
                </span>
                {group.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
                {group.description}
              </p>
            </div>

            <div className="mt-4 divide-y divide-[#E5E8F0] border-t border-[#E5E8F0] dark:divide-[#232A3E] dark:border-[#232A3E]">
              {group.examples.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => onRunCommand(ex.command, ex.autoSend)}
                  className="group flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left text-sm text-[#111827] transition-colors hover:text-[#4338CA] dark:text-[#E2E8F0] dark:hover:text-[#A5B4FC]"
                >
                  <span className="truncate">{ex.label}</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#4338CA] dark:group-hover:text-[#A5B4FC]" />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
        Browser security ki wajah se koi bhi website seedha computer ka folder bina permission ke nahi khol sakti; &ldquo;folder kholo&rdquo; bolne par aap khud folder chun sakte hain aur Smart Zone uski files dikha dega. Nayi shuruaat ke liye &ldquo;nayi chat&rdquo; bolein.
      </p>
    </div>
  );
}
