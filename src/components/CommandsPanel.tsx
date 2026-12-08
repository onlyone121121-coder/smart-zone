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
