import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Moon,
  Presentation,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppMode, KhutbahConfig, SavedStudioDoc, StudioToolType } from '../types';
import { MessageContent } from './MessageContent';
import { GuideCharacterStatus, SearchGuideCharacter } from './SearchGuideCharacter';

const STUDIO_DRAFTS_STORAGE_KEY = 'smart-zone-studio-docs-v1';

export interface StudioPrefillRequest {
  id: number;
  tool: StudioToolType;
  topic: string;
  autoGenerate?: boolean;
  khutbahType?: KhutbahConfig['khutbahType'];
}

interface DocumentStudioProps {
  programMode: AppMode;
  isOnline: boolean;
  prefillRequest?: StudioPrefillRequest | null;
  onOpenPptStudio?: () => void;
}

interface ToolConfig {
  id: StudioToolType;
  label: string;
  shortLabel: string;
  description: string;
  topicLabel: string;
  topicPlaceholder: string;
  levelLabel: string;
  levelPlaceholder: string;
  lengthLabel: string;
  lengthPlaceholder: string;
  detailsPlaceholder: string;
  quickExamples: {
    topic: string;
    level: string;
    length: string;
    details?: string;
    khutbahType?: KhutbahConfig['khutbahType'];
    islamicMonth?: string;
    islamicDay?: string;
  }[];
}

const ISLAMIC_MONTHS = [
  { id: 'auto', label: 'Auto (Aaj ka Hijri Mahina)' },
  { id: 'Muharram', label: '1. Muharram (Hijri New Year & Ashura)' },
  { id: 'Safar', label: '2. Safar (Tawakkul & Sunnah)' },
  { id: 'Rabi-ul-Awwal', label: '3. Rabi-ul-Awwal (Seerat-un-Nabi ﷺ)' },
  { id: 'Rabi-us-Sani', label: '4. Rabi-us-Sani (Deen & Akhlaq)' },
  { id: 'Jumada-al-Ula', label: '5. Jumada-al-Ula' },
  { id: 'Jumada-al-Akhirah', label: '6. Jumada-al-Akhirah' },
  { id: 'Rajab', label: '7. Rajab (Sacred Month & Isra-Mi’raj)' },
  { id: 'Shaban', label: '8. Sha’ban (15th Night & Ramadan Prep)' },
  { id: 'Ramadan', label: '9. Ramadan (Roza, Quran & Shab-e-Qadr)' },
  { id: 'Shawwal', label: '10. Shawwal (Eid-ul-Fitr & 6 Roze)' },
  { id: 'Dhul-Qadah', label: '11. Dhul-Qa’dah (Sacred Month & Hajj Prep)' },
  { id: 'Dhul-Hijjah', label: '12. Dhul-Hijjah (10 Blessed Days, Arafah & Eid-ul-Adha)' },
];

const ISLAMIC_DAYS = [
  { id: 'auto', label: 'Auto (Aaj ki Hijri Tarikh aur Din)' },
  { id: 'Yawm-ul-Jumuah (Friday)', label: 'Yawm-ul-Jumu’ah (Friday)' },
  { id: '1st Muharram (New Hijri Year)', label: '1st Muharram (Naya Hijri Saal)' },
  { id: '10th Muharram (Yawm-e-Ashura)', label: '10th Muharram (Yawm-e-Ashura)' },
  { id: '12th Rabi-ul-Awwal (Seerah Remembrance)', label: '12th Rabi-ul-Awwal (Seerat-un-Nabi ﷺ)' },
  { id: '27th Rajab (Al-Isra wal-Miraj)', label: '27th Rajab (Shab-e-Mi’raj Reflections)' },
  { id: '15th Shaban (Shab-e-Baraat / Prep)', label: '15th Sha’ban (Taubah & Prep)' },
  { id: '1st Ashra of Ramadan (Rehmat)', label: 'Ramadan 1st Ashra (Rehmat)' },
  { id: '2nd Ashra of Ramadan (Maghfirat)', label: 'Ramadan 2nd Ashra (Maghfirat)' },
  { id: '3rd Ashra & Laylatul Qadr (Odd Nights 21-29)', label: 'Ramadan 3rd Ashra / Laylatul Qadr' },
  { id: '1st Shawwal (Eid-ul-Fitr Day)', label: '1st Shawwal (Eid-ul-Fitr)' },
  { id: '1st-9th Dhul-Hijjah & Yawm-e-Arafah (9th)', label: '9th Dhul-Hijjah (Yawm-e-Arafah)' },
  { id: '10th Dhul-Hijjah (Eid-ul-Adha Day)', label: '10th Dhul-Hijjah (Eid-ul-Adha)' },
];

const KHUTBAH_TYPES: { id: KhutbahConfig['khutbahType']; label: string }[] = [
  { id: 'jumuah', label: 'Jumu’ah (Friday)' },
  { id: 'eid_fitr', label: 'Eid-ul-Fitr' },
  { id: 'eid_adha', label: 'Eid-ul-Adha' },
  { id: 'nikah', label: 'Nikah Khutbah' },
  { id: 'ramadan', label: 'Ramadan / Taraweeh' },
  { id: 'special', label: 'Mahine / Din Khas' },
];

const KHUTBAH_STYLES: { id: KhutbahConfig['arabicStyle']; label: string }[] = [
  { id: 'pure_arabic', label: 'Pure Arabic Only (Full Harakat / Fusha)' },
  { id: 'arabic_urdu', label: 'Arabic (Full Harakat) + Urdu Explanation' },
  { id: 'arabic_hinglish', label: 'Arabic (Full Harakat) + Hindi/Hinglish Explanation' },
  { id: 'arabic_english', label: 'Arabic (Full Harakat) + English Translation' },
];

function getTodayHijriSummary(): string {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}

const TOOL_CONFIGS: ToolConfig[] = [
  {
    id: 'khutbah',
    label: 'Islamic Khutbah',
    shortLabel: 'Khutbah',
    description:
      'Jumu’ah, Eid-ul-Fitr, Eid-ul-Adha, Nikah aur Hijri Mahine/Din ke hisaab se Arabic Fusha (Full Harakat) + verified Quran Ayat aur Sahih Hadith ke saath mukammal Khutbah.',
    topicLabel: 'Khutbah Topic (Optional agar Mahina/Din chuna hai)',
    topicPlaceholder: 'Jaise: Taqwa aur Sabr, Walidain ke Huqooq, Halal Rizq, Namaz ki Ahmiyat',
    levelLabel: 'Congregation / Audience',
    levelPlaceholder: 'Jaise: Masjid Jumu’ah, Youth, Family',
    lengthLabel: 'Mimbar Duration',
    lengthPlaceholder: 'Standard (12–15 mins)',
    detailsPlaceholder: 'Koi khas Ayat, Hadith ya ilaqe/mauke ki baat shamil karni ho to likhein...',
    quickExamples: [
      {
        topic: 'Taqwa, Husn-e-Akhlaq aur Halal Rizq',
        level: 'Jumu’ah Congregation',
        length: 'Standard (12–15 mins)',
        khutbahType: 'jumuah',
        islamicMonth: 'auto',
        islamicDay: 'Yawm-ul-Jumuah (Friday)',
      },
      {
        topic: 'Shukr-e-Ramadan, Zakat-ul-Fitr aur Musalmanon ka Ittehad',
        level: 'Eidgah Congregation',
        length: 'Standard (12–15 mins)',
        khutbahType: 'eid_fitr',
        islamicMonth: 'Shawwal',
        islamicDay: '1st Shawwal (Eid-ul-Fitr Day)',
      },
      {
        topic: 'Sunnat-e-Ibrahimi, Qurbani ki Rooh aur Taqwa',
        level: 'Eidgah Congregation',
        length: 'Standard (12–15 mins)',
        khutbahType: 'eid_adha',
        islamicMonth: 'Dhul-Hijjah',
        islamicDay: '10th Dhul-Hijjah (Eid-ul-Adha Day)',
      },
      {
        topic: 'Shab-e-Qadr, Quran se Taluq aur Taubah',
        level: 'Ramadan Congregation',
        length: 'Detailed (18–20 mins)',
        khutbahType: 'ramadan',
        islamicMonth: 'Ramadan',
        islamicDay: '3rd Ashra & Laylatul Qadr (Odd Nights 21-29)',
      },
      {
        topic: 'Yawm-e-Ashura aur Sabr-o-Istiqamat',
        level: 'Masjid Congregation',
        length: 'Standard (12–15 mins)',
        khutbahType: 'special',
        islamicMonth: 'Muharram',
        islamicDay: '10th Muharram (Yawm-e-Ashura)',
      },
      {
        topic: 'Nikah mein Barkat, Mohabbat aur Huqooq-e-Zaujain',
        level: 'Nikah Gathering',
        length: 'Concise Mimbar (8–10 mins)',
        khutbahType: 'nikah',
        islamicMonth: 'auto',
        islamicDay: 'auto',
      },
    ],
  },
  {
    id: 'question_paper',
    label: 'Question Paper',
    shortLabel: 'Question Paper',
    description: 'MCQ, Short, Long & Case-Study sections + Answer Key ke saath print-ready exam paper.',
    topicLabel: 'Subject / Exam Topic',
    topicPlaceholder: 'Jaise: Class 10 Science (Electricity & Magnetism) ya DBMS',
    levelLabel: 'Class / Board / Degree',
    levelPlaceholder: 'Jaise: CBSE Class 10, B.Tech Sem 4, UPSC Prelims',
    lengthLabel: 'Marks & Time',
    lengthPlaceholder: 'Jaise: 80 Marks · 3 Hours',
    detailsPlaceholder: 'Chapters ya special focus likhein (optional)...',
    quickExamples: [
      {
        topic: 'Science (Light, Electricity & Chemical Reactions)',
        level: 'Class 10 CBSE',
        length: '80 Marks · 3 Hours',
      },
      {
        topic: 'Data Structures & Algorithms',
        level: 'B.Tech CSE Sem 3',
        length: '70 Marks · 3 Hours',
      },
      {
        topic: 'English Grammar & Comprehension',
        level: 'Class 12 Board',
        length: '50 Marks · 2 Hours',
      },
    ],
  },
  {
    id: 'thesis',
    label: 'Thesis Writer',
    shortLabel: 'Thesis',
    description: 'Abstract, Literature Review, Methodology, Analysis, Conclusion & Citations draft.',
    topicLabel: 'Thesis / Research Title',
    topicPlaceholder: 'Jaise: AI-Driven Early Detection of Crop Diseases Using Edge Vision',
    levelLabel: 'Degree / Research Level',
    levelPlaceholder: 'Jaise: M.Tech Thesis, PhD Proposal, B.Tech Final Project',
    lengthLabel: 'Structure / Scope',
    lengthPlaceholder: 'Jaise: 5-Chapter Academic Thesis Draft',
    detailsPlaceholder: 'Research gap, dataset, hypothesis ya methodology notes likhein...',
    quickExamples: [
      {
        topic: 'Machine Learning Approaches for Rural Healthcare Triage in India',
        level: 'M.Tech / Research Paper',
        length: '5-Chapter Academic Thesis',
      },
      {
        topic: 'Impact of Digital UPI Payments on Small Retail Growth',
        level: 'MBA / M.Com Dissertation',
        length: '5-Chapter Thesis Draft',
      },
    ],
  },
  {
    id: 'project_analyze',
    label: 'Project Analyzer',
    shortLabel: 'Project Analyze',
    description: 'Apna code, README ya project report paste/upload karein — strengths, gaps aur Viva Q&A paayein.',
    topicLabel: 'Project Name',
    topicPlaceholder: 'Jaise: Smart Attendance System using Face Recognition',
    levelLabel: 'Tech Stack / Domain',
    levelPlaceholder: 'Jaise: React + Node.js, Python Flask + OpenCV, Civil/IoT',
    lengthLabel: 'Review Focus',
    lengthPlaceholder: 'Jaise: Architecture, Bugs & Viva Preparation',
    detailsPlaceholder: 'Koi specific doubt ho to likhein (e.g. scalability ya security check karo)...',
    quickExamples: [
      {
        topic: 'E-Commerce Full-Stack Web App (React + Express + SQL)',
        level: 'B.Tech Major Project',
        length: 'Code Architecture, Security & Viva Audit',
        details: 'Analyze cart checkout flow, auth handling, and prepare viva questions.',
      },
    ],
  },
  {
    id: 'book',
    label: 'Book Creator',
    shortLabel: 'Book',
    description: 'Title Page, Table of Contents, Preface aur poore numbered chapters ke saath book banayein.',
    topicLabel: 'Book Title / Subject',
    topicPlaceholder: 'Jaise: Zero to Hero in Python Programming ya Gaon se Startup Tak',
    levelLabel: 'Author / Genre / Readers',
    levelPlaceholder: 'Jaise: Author: Hassaan · Beginners Tech Guide',
    lengthLabel: 'Chapters Count',
    lengthPlaceholder: 'Jaise: 6 Detailed Chapters',
    detailsPlaceholder: 'Har chapter ka tone, story style ya audience preferences likhein...',
    quickExamples: [
      {
        topic: 'Practical Artificial Intelligence for Students',
        level: 'Beginners & College Students · Educational Non-Fiction',
        length: '5 Detailed Chapters',
      },
      {
        topic: 'Safalta ki Chabi: Daily Habits & Focus',
        level: 'Self-Help · General Readers',
        length: '5 Chapters',
      },
    ],
  },
  {
    id: 'study_extra',
    label: 'Notes & Extras',
    shortLabel: 'Extras',
    description: 'Assignment / Lab Report, Revision Notes, Study Timetable aur PPT Slide Outline.',
    topicLabel: 'Subject / Task Topic',
    topicPlaceholder: 'Jaise: Operating System Deadlocks ya DBMS Normalization',
    levelLabel: 'Class / Semester',
    levelPlaceholder: 'Jaise: BCA Sem 4, Class 11 Physics, Interview Prep',
    lengthLabel: 'Target Size / Duration',
    lengthPlaceholder: 'Jaise: 10 Slides / 7-Day Plan / Complete Report',
    detailsPlaceholder: 'Syllabus points, deadlines ya formatting requirement likhein...',
    quickExamples: [
      {
        topic: 'DBMS Normalization (1NF, 2NF, 3NF, BCNF)',
        level: 'B.Tech / BCA',
        length: 'Complete Revision Cheat Sheet',
      },
      {
        topic: 'Binary Search Tree Implementation & Complexity',
        level: 'DSA Lab Assignment',
        length: 'Full Lab Report with Algorithm',
      },
    ],
  },
];

const EXTRA_MODES = [
  { id: 'assignment', label: 'Assignment / Lab Report' },
  { id: 'notes_summary', label: 'Revision Notes' },
  { id: 'lesson_plan', label: 'Study Timetable' },
  { id: 'ppt_outline', label: 'PPT Slide Outline' },
] as const;

function loadStudioDrafts(): SavedStudioDoc[] {
  try {
    const raw = localStorage.getItem(STUDIO_DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is SavedStudioDoc =>
        Boolean(d && typeof d.id === 'string' && typeof d.title === 'string' && typeof d.content === 'string')
    );
  } catch {
    return [];
  }
}

function saveStudioDrafts(docs: SavedStudioDoc[]): void {
  try {
    localStorage.setItem(STUDIO_DRAFTS_STORAGE_KEY, JSON.stringify(docs.slice(0, 40)));
  } catch {
    // Storage quota full
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasArabicScript(line: string): boolean {
  const arabicMatches = line.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g);
  if (!arabicMatches) return false;
  const latinMatches = line.match(/[a-zA-Z]/g);
  return arabicMatches.length >= 6 && arabicMatches.length >= (latinMatches ? latinMatches.length : 0);
}

function markdownToSafeWordHtml(title: string, markdown: string): string {
  const lines = markdown.split('\n');
  const htmlParts: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      htmlParts.push('<p style="margin:6px 0;"></p>');
      continue;
    }
    if (trimmed === '---') {
      htmlParts.push('<hr style="border:none;border-top:1px solid #cbd5e1;margin:14px 0;"/>');
      continue;
    }
    const isRtl = hasArabicScript(trimmed);
    const dirAttr = isRtl ? ' dir="rtl"' : '';
    const fontCss = isRtl
      ? "font-family:'Amiri','Traditional Arabic',serif;font-size:14pt;line-height:1.9;text-align:right;"
      : 'line-height:1.55;';
    const escaped = escapeHtml(trimmed).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    if (trimmed.startsWith('### ')) {
      htmlParts.push(`<h3${dirAttr} style="font-size:${isRtl ? '15pt' : '13pt'};margin:12px 0 4px;${fontCss}">${escaped.slice(4)}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      htmlParts.push(`<h2${dirAttr} style="font-size:${isRtl ? '17pt' : '15pt'};margin:16px 0 6px;border-bottom:1px solid #e2e8f0;padding-bottom:3px;${fontCss}">${escaped.slice(3)}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      htmlParts.push(`<h1${dirAttr} style="font-size:${isRtl ? '20pt' : '18pt'};margin:0 0 10px;text-align:center;${fontCss}">${escaped.slice(2)}</h1>`);
    } else if (/^[-*•]\s+/.test(trimmed)) {
      htmlParts.push(`<p${dirAttr} style="margin:3px 0 3px 18px;${fontCss}">• ${escaped.replace(/^[-*•]\s+/, '')}</p>`);
    } else {
      htmlParts.push(`<p${dirAttr} style="margin:5px 0;${fontCss}">${escaped}</p>`);
    }
  }

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#111827;max-width:740px;margin:24px auto;">
${htmlParts.join('\n')}
</body>
</html>`;
}

function buildOfflineTemplate(
  toolType: StudioToolType,
  topic: string,
  level: string,
  marksOrLength: string,
  language: string,
  extraMode: string
): { title: string; content: string } {
  const cleanTopic = topic.trim() || 'Subject / Project Title';
  const cleanLevel = level.trim() || 'Academic Level';
  const cleanLen = marksOrLength.trim() || 'Standard Pattern';

  if (toolType === 'question_paper') {
    return {
      title: `${cleanTopic} — Examination Paper`,
      content: `# ${cleanTopic} Examination Paper
**Class / Level:** ${cleanLevel} · **Pattern:** ${cleanLen} · **Language:** ${language}

## General Instructions
1. All questions are compulsory unless internal choices are mentioned.
2. Read each question carefully before writing your answer.
3. Marks are indicated in brackets against each question.

## Section A — Multiple Choice Questions [1 × 5 = 5 Marks]
1. [Insert core concept MCQ 1 for ${cleanTopic}] [1]
   a) Option A   b) Option B   c) Option C   d) Option D
2. [Insert application MCQ 2 for ${cleanTopic}] [1]
   a) Option A   b) Option B   c) Option C   d) Option D

## Section B — Short Answer Questions [3 × 5 = 15 Marks]
3. Define key principles of ${cleanTopic} with one clear example. [3]
4. Differentiate between two primary concepts in ${cleanTopic}. [3]

## Section C — Long / Analytical Questions [10 × 2 = 20 Marks]
5. Explain the architecture, workflow, and practical real-world use cases of ${cleanTopic} in detail. [10]

---
## Answer Key & Marking Scheme
- Q1–Q2: 1 mark each for the correct option.
- Q3–Q4: 1.5 marks definition + 1.5 marks example/comparison.
- Q5: 3 marks theory + 4 marks diagram/steps + 3 marks practical application.`,
    };
  }

  if (toolType === 'thesis') {
    return {
      title: `${cleanTopic} — Thesis Outline`,
      content: `# ${cleanTopic}
**Program:** ${cleanLevel} · **Scope:** ${cleanLen} · **Language:** ${language}

## Abstract
Summarize the core research problem, proposed methodology, experimental evaluation, and principal findings for **${cleanTopic}**.

**Keywords:** ${cleanTopic}, Methodology, Empirical Analysis, System Design

## Chapter 1: Introduction
- **Background & Context:** Introduce the domain landscape.
- **Problem Statement:** Define the specific challenge being solved.
- **Research Objectives:** List 3–4 measurable goals.

## Chapter 2: Literature Review
- Synthesize foundational papers, highlight benchmark techniques, and state the exact research gap.

## Chapter 3: Research Methodology & Design
- Dataset/Sampling Strategy, System Architecture, Evaluation Metrics (Accuracy, F1, Latency, or Qualitative Rubric).

## Chapter 4: Implementation, Results & Discussion
- Present tables, comparative performance against baselines, and interpretation of findings.

## Chapter 5: Conclusion & Future Scope
- Summarize contributions, limitations, and next steps.

## References
- [1] Author, A. (Year). Title of scholarly paper. Journal/Conference.`,
    };
  }

  if (toolType === 'project_analyze') {
    return {
      title: `Project Analysis Checklist: ${cleanTopic}`,
      content: `# Project Analysis & Review Worksheet: ${cleanTopic}
**Domain / Stack:** ${cleanLevel} · **Focus:** ${cleanLen}

## 1. Executive Summary
Describe what problem **${cleanTopic}** solves and who uses it.

## 2. Architecture & Code Quality Check
- Input validation and error handling verified?
- Separation of UI, business logic, and API/data layers clean?
- Edge cases (offline state, empty input, invalid files) handled?

## 3. Critical Risks & Fixes Needed
- Check hardcoded secrets or credentials (keep in environment variables).
- Check responsive layout across mobile and desktop viewports.

## 4. Top Viva / Review Questions
1. Why did you choose ${cleanLevel} over alternative architectures?
2. What was the hardest technical bug you solved while building ${cleanTopic}?
3. How does your project scale under 10x heavier data or users?`,
    };
  }

  if (toolType === 'book') {
    return {
      title: `${cleanTopic} — Book Manuscript Outline`,
      content: `# ${cleanTopic}
**Edition / Audience:** ${cleanLevel} · **Length:** ${cleanLen} · **Language:** ${language}

## Table of Contents
- Preface & Author's Note
- Chapter 1: Foundations & Why It Matters
- Chapter 2: Core Principles in Practice
- Chapter 3: Real-World Examples & Stories
- Chapter 4: Overcoming Common Mistakes
- Chapter 5: Action Plan & Future Horizon

## Preface
Welcome to **${cleanTopic}**. This book turns complex ideas into clear, everyday steps you can apply right away.

## Chapter 1: Foundations & Why It Matters
Begin your opening narrative here with a compelling hook and real-life scenario.

**Chapter Key Takeaways**
- Clear mindset foundation
- Core terminology demystified

## Chapter 2: Core Principles in Practice
Expand with step-by-step explanations and practical exercises.`,
    };
  }

  if (toolType === 'khutbah') {
    const khutbahLabel = cleanTopic || 'التَّقْوَى وَحُسْنُ الْخُلُقِ (Taqwa & Noble Character)';
    return {
      title: `Khutbah (${language}) — ${khutbahLabel}`,
      content: `# خُطْبَةٌ إِسْلَامِيَّةٌ مُبَارَكَةٌ (${khutbahLabel})
**Offline Sunnah Template** · Verified Quranic Verses & Sahih Hadith with Full Tashkeel (Online Program mein kisi bhi naye topic par poora bespoke Arabic Khutbah generate hota hai).

## الْخُطْبَةُ الْأُولَى

إِنَّ الْحَمْدَ لِلَّهِ، نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ، وَنَعُوذُ بِاللَّهِ مِنْ شُرُورِ أَنْفُسِنَا وَمِنْ سَيِّئَاتِ أَعْمَالِنَا، مَنْ يَهْدِهِ اللَّهُ فَلَا مُضِلَّ لَهُ، وَمَنْ يُضْلِلْ فَلَا هَادِيَ لَهُ، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ.

أَمَّا بَعْدُ، فَيَا عِبَادَ اللَّهِ! أُوصِيكُمْ وَنَفْسِي بِتَقْوَى اللَّهِ عَزَّ وَجَلَّ، قَالَ اللَّهُ تَعَالَى فِي كِتَابِهِ الْكَرِيمِ:

﴿يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ حَقَّ تُقَاتِهِ وَلَا تَمُوتُنَّ إِلَّا وَأَنْتُمْ مُسْلِمُونَ﴾ [سورة آل عمران: ١٠٢]

وَقَالَ تَعَالَى: ﴿يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ وَقُولُوا قَوْلًا سَدِيدًا ۝ يُصْلِحْ لَكُمْ أَعْمَالَكُمْ وَيَغْفِرْ لَكُمْ ذُنُوبَكُمْ ۗ وَمَنْ يُطِعِ اللَّهَ وَرَسُولَهُ فَقَدْ فَازَ فَوْزًا عَظِيمًا﴾ [سورة الأحزاب: ٧٠-٧١]

وَعَنْ أَبِي ذَرٍّ وَمُعَاذِ بْنِ جَبَلٍ رَضِيَ اللَّهُ عَنْهُمَا، عَنِ النَّبِيِّ ﷺ قَالَ: «اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ، وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ» [رَوَاهُ التِّرْمِذِيُّ وَقَالَ: حَدِيثٌ حَسَنٌ صَحِيحٌ].

(موضوع الخطبة: **${khutbahLabel}** — Offline template mein aap yahan apna khas bayan shamil kar sakte hain, ya Online Program chalu karke automatic topic, mahine aur din ke hisaab se poora Arabic Khutbah banwa sakte hain.)

أَقُولُ قَوْلِي هَذَا، وَأَسْتَغْفِرُ اللَّهَ الْعَظِيمَ لِي وَلَكُمْ وَلِسَائِرِ الْمُسْلِمِينَ مِنْ كُلِّ ذَنْبٍ، فَاسْتَغْفِرُوهُ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ.

---
**[جَلْسَةٌ خَفِيفَةٌ بَيْنَ الْخُطْبَتَيْنِ — Short Sitting Pause]**
---

## الْخُطْبَةُ الثَّانِيَةُ

الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى أَشْرَفِ الْأَنْبِيَاءِ وَالْمُرْسَلِينَ، نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ.

اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ.

اللَّهُمَّ اغْفِرْ لِلْمُؤْمِنِينَ وَالْمُؤْمِنَاتِ، وَالْمُسْلِمِينَ وَالْمُسْلِمَاتِ، الْأَحْيَاءِ مِنْهُمْ وَالْأَمْوَاتِ، اللَّهُمَّ أَصْلِحْ أَحْوَالَنَا، وَبَارِكْ لَنَا فِي أَيَّامِنَا وَشُهُورِنَا، وَتَقَبَّلْ طَاعَاتِنَا.

عِبَادَ اللَّهِ! ﴿إِنَّ اللَّهَ يَأْمُرُ بِالْعَدْلِ وَالْإِحْسَانِ وَإِيتَاءِ ذِي الْقُرْبَى وَيَنْهَى عَنِ الْفَحْشَاءِ وَالْمُنْكَرِ وَالْبَغْيِ ۚ يَعِظُكُمْ لَعَلَّكُمْ تَذَكَّرُونَ﴾ [سورة النحل: ٩٠]

فَاذْكُرُوا اللَّهَ الْعَظِيمَ يَذْكُرْكُمْ، وَاشْكُرُوهُ عَلَى نِعَمِهِ يَزِدْكُمْ، وَلَذِكْرُ اللَّهِ أَكْبَرُ، وَاللَّهُ يَعْلَمُ مَا تَصْنَعُونَ. وَأَقِمِ الصَّلَاةَ.`,
    };
  }

  return {
    title: `${cleanTopic} (${extraMode})`,
    content: `# ${cleanTopic}
**Level:** ${cleanLevel} · **Format:** ${extraMode} · **Language:** ${language}

## 1. Core Overview
Structured offline workspace template for **${cleanTopic}**. Edit directly here, save to Offline Drafts, download as Word (.doc), or Print/Save as PDF!

## 2. Key Points & Sections
- Point 1: Main concept / Aim
- Point 2: Step-by-step breakdown / Procedure
- Point 3: Important formulas, examples, or slide notes
- Point 4: Summary & Practice check`,
  };
}

function getToolIcon(tool: StudioToolType) {
  switch (tool) {
    case 'khutbah':
      return Moon;
    case 'question_paper':
      return FileCheck2;
    case 'thesis':
      return GraduationCap;
    case 'project_analyze':
      return FileSearch;
    case 'book':
      return BookOpen;
    case 'study_extra':
      return Layers;
  }
}

export function DocumentStudio({
  programMode,
  isOnline,
  prefillRequest,
  onOpenPptStudio,
}: DocumentStudioProps) {
  const [activeTool, setActiveTool] = useState<StudioToolType>('question_paper');
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('');
  const [marksOrLength, setMarksOrLength] = useState('');
  const [language, setLanguage] = useState('English');
  const [details, setDetails] = useState('');
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [extraMode, setExtraMode] = useState<string>('assignment');
  const [sourceContent, setSourceContent] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');

  // Islamic Khutbah Studio State
  const [khutbahType, setKhutbahType] = useState<KhutbahConfig['khutbahType']>('jumuah');
  const [islamicMonth, setIslamicMonth] = useState<string>('auto');
  const [islamicDay, setIslamicDay] = useState<string>('auto');
  const [arabicStyle, setArabicStyle] = useState<KhutbahConfig['arabicStyle']>('arabic_hinglish');
  const [khutbahDuration, setKhutbahDuration] = useState<string>('Standard Mimbar (12–15 mins)');
  const todayHijriSummary = useMemo(() => getTodayHijriSummary(), []);

  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [isEditingRaw, setIsEditingRaw] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [copied, setCopied] = useState(false);

  const [savedDrafts, setSavedDrafts] = useState<SavedStudioDoc[]>(() => loadStudioDrafts());
  const [guideStatus, setGuideStatus] = useState<GuideCharacterStatus>('idle');
  const [guideMsg, setGuideMsg] = useState<string | undefined>(undefined);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledPrefillIdRef = useRef<number>(0);

  const currentConfig = useMemo(
    () => TOOL_CONFIGS.find((c) => c.id === activeTool) || TOOL_CONFIGS[0],
    [activeTool]
  );

  const wordCount = useMemo(
    () => (docContent.trim() ? docContent.trim().split(/\s+/).filter(Boolean).length : 0),
    [docContent]
  );

  const canUseOnlineAi = programMode === 'online' && isOnline;

  const runGenerate = useCallback(
    async (overrides?: {
      tool?: StudioToolType;
      topicVal?: string;
      levelVal?: string;
      lengthVal?: string;
      detailsVal?: string;
      khutbahTypeVal?: KhutbahConfig['khutbahType'];
    }) => {
      const targetTool = overrides?.tool || activeTool;
      const targetTopic = (overrides?.topicVal ?? topic).trim();
      const targetLevel = (overrides?.levelVal ?? level).trim();
      const targetLength = (overrides?.lengthVal ?? marksOrLength).trim();
      const targetDetails = (overrides?.detailsVal ?? details).trim();
      const targetSource = sourceContent.trim();
      const effectiveKhutbahType = overrides?.khutbahTypeVal || khutbahType;

      if (!targetTopic && !targetSource && targetTool !== 'khutbah') {
        setErrorMsg('Pehle Topic, Subject, ya Project details likhein (ya file upload karein).');
        setGuideStatus('sorry');
        setGuideMsg('Sorry, pehle topic ya project detail likho tabhi bana paunga!');
        return;
      }

      if (!canUseOnlineAi) {
        // Smart offline template fallback
        const offline = buildOfflineTemplate(
          targetTool,
          targetTopic,
          targetLevel,
          targetLength,
          language,
          extraMode
        );
        setDocTitle(offline.title);
        setDocContent(offline.content);
        setIsEditingRaw(targetTool !== 'khutbah');
        setErrorMsg('');
        setStatusNotice(
          'Offline Mode mein structured template banaya gaya hai — aap ise edit, save, ya print kar sakte hain. AI generation ke liye Online Program chunein.'
        );
        setGuideStatus('found');
        setGuideMsg('Offline template taiyaar hai! Aap seedha edit ya print kar sakte hain.');
        return;
      }

      setIsGenerating(true);
      setErrorMsg('');
      setStatusNotice('');
      setGuideStatus('loading');
      setGuideMsg(
        targetTool === 'khutbah'
          ? 'Quran Ayat aur Sahih Hadith ke saath Arabic Khutbah likh raha hu... thoda ruko!'
          : 'Aapka document taiyaar kar raha hu... thoda ruko!'
      );

      try {
        const res = await fetch('/api/studio/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            toolType: targetTool,
            topic: targetTopic,
            details: targetDetails,
            language,
            level: targetLevel,
            marksOrLength: targetLength,
            includeAnswerKey,
            extraMode,
            sourceContent: targetSource,
            ...(targetTool === 'khutbah'
              ? {
                  khutbahConfig: {
                    khutbahType: effectiveKhutbahType,
                    islamicMonth: islamicMonth === 'auto' ? todayHijriSummary : islamicMonth,
                    islamicDay: islamicDay === 'auto' ? todayHijriSummary : islamicDay,
                    arabicStyle,
                    durationTone: khutbahDuration,
                  },
                }
              : {}),
          }),
        });
        const data = (await res.json()) as {
          title?: string;
          content?: string;
          error?: string;
        };

        if (!res.ok || !data.content) {
          throw new Error(data.error || 'Document generate nahi ho paya.');
        }

        setDocTitle(data.title || targetTopic || 'Generated Document');
        setDocContent(data.content);
        setIsEditingRaw(false);
        setGuideStatus('found');
        setGuideMsg(
          targetTool === 'khutbah'
            ? 'Alhamdulillah, aapka Arabic Khutbah verified Ayat aur Hadith ke saath taiyaar hai!'
            : 'Haan, yeh lo aapka document poori tarah taiyaar hai!'
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Document generate karne mein error aa gaya.';
        setErrorMsg(msg);
        setGuideStatus('sorry');
        setGuideMsg('Sorry, abhi generate nahi ho paya — ek baar dobara try karo!');
      } finally {
        setIsGenerating(false);
      }
    },
    [
      activeTool,
      topic,
      level,
      marksOrLength,
      details,
      sourceContent,
      canUseOnlineAi,
      language,
      extraMode,
      includeAnswerKey,
      khutbahType,
      islamicMonth,
      islamicDay,
      arabicStyle,
      khutbahDuration,
      todayHijriSummary,
    ]
  );

  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastHandledPrefillIdRef.current) return;
    lastHandledPrefillIdRef.current = prefillRequest.id;
    setActiveTool(prefillRequest.tool);
    setTopic(prefillRequest.topic);
    if (prefillRequest.khutbahType) {
      setKhutbahType(prefillRequest.khutbahType);
    }
    setErrorMsg('');
    if (prefillRequest.autoGenerate && (prefillRequest.topic.trim() || prefillRequest.tool === 'khutbah')) {
      void runGenerate({
        tool: prefillRequest.tool,
        topicVal: prefillRequest.topic,
        khutbahTypeVal: prefillRequest.khutbahType,
      });
    }
  }, [prefillRequest, runGenerate]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400 * 1024) {
      setErrorMsg('File 400 KB se chhoti rakhein (txt, md, json, csv, py, js, ts, html).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setSourceContent(text.slice(0, 40000));
      setUploadedFileName(file.name);
      if (!topic.trim()) {
        setTopic(file.name.replace(/\.[^.]+$/, ''));
      }
      setErrorMsg('');
      setStatusNotice(`"${file.name}" upload ho gayi hai. Ab "Generate / Analyze" dabayein.`);
    };
    reader.onerror = () => {
      setErrorMsg('File read karne mein error aa gaya.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveDraft = () => {
    if (!docContent.trim()) return;
    const draft: SavedStudioDoc = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      toolType: activeTool,
      title: docTitle.trim() || topic.trim() || 'Untitled Document',
      content: docContent,
      wordCount,
      language,
      createdAt: new Date().toLocaleDateString('hi-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setSavedDrafts((prev) => {
      const next = [draft, ...prev];
      saveStudioDrafts(next);
      return next;
    });
    setStatusNotice('Offline Drafts mein save ho gaya! Bina network ke bhi khol sakte hain.');
  };

  const handleDeleteDraft = (id: string) => {
    setSavedDrafts((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveStudioDrafts(next);
      return next;
    });
  };

  const handleLoadDraft = (draft: SavedStudioDoc) => {
    setActiveTool(draft.toolType);
    setDocTitle(draft.title);
    setDocContent(draft.content);
    setLanguage(draft.language || 'English');
    setIsEditingRaw(false);
    setErrorMsg('');
    setStatusNotice(`Saved draft "${draft.title}" load ho gaya.`);
    setGuideStatus('found');
    setGuideMsg('Saved draft khol diya hai — edit, copy ya print karein!');
  };

  const handleCopy = async () => {
    if (!docContent.trim()) return;
    try {
      await navigator.clipboard.writeText(docContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadTxt = () => {
    if (!docContent.trim()) return;
    const slug = (docTitle || 'smart-zone-doc')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const blob = new Blob([docContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'smart-zone-document'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadWord = () => {
    if (!docContent.trim()) return;
    const slug = (docTitle || 'smart-zone-doc')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const htmlDoc = markdownToSafeWordHtml(docTitle || 'Smart Zone Document', docContent);
    const blob = new Blob([htmlDoc], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'smart-zone-document'}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    if (!docContent.trim()) return;
    if (isEditingRaw) {
      setIsEditingRaw(false);
      requestAnimationFrame(() => window.print());
    } else {
      window.print();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Studio Guide Banner */}
      <div className="sz-no-print">
        <SearchGuideCharacter
          variant="guide-banner"
          status={guideStatus}
          message={guideMsg}
          idleHints={[
            'Islamic Khutbah & Document Studio: Jumu’ah/Eid/Nikah Arabic Khutbah, Question Paper, Thesis, Project Analyze aur Poori Book seconds mein banayein!',
            'Tip: Islamic mahine aur din ke hisaab se verified Ayat & Sahih Hadith ke saath Arabic Khutbah banakar Word (.doc) ya PDF print karein.',
          ]}
        />
      </div>

      {/* Studio Header + Tool Tabs */}
      <div className="sz-no-print space-y-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
              {activeTool === 'khutbah'
                ? 'Islamic Khutbah Studio (Arabic & Hijri)'
                : 'Paper, Thesis & Book Studio'}
            </h1>
            <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
              {currentConfig.description}
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
            {canUseOnlineAi ? 'AI Mode Active' : 'Offline Template & Drafts'} · {savedDrafts.length} Saved
          </p>
        </div>

        {/* Clean 5-Tool Segmented Bar */}
        <div
          role="tablist"
          aria-label="Academic and Book Studio Tools"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        >
          {TOOL_CONFIGS.map((tool) => {
            const Icon = getToolIcon(tool.id);
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTool(tool.id);
                  setErrorMsg('');
                  setStatusNotice('');
                }}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#4338CA] bg-[#4338CA] text-white dark:border-[#6366F1] dark:bg-[#6366F1]'
                    : 'border-[#E5E8F0] bg-white text-[#334155] hover:border-[#4338CA] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tool.label}</span>
              </button>
            );
          })}
          {onOpenPptStudio && (
            <button
              type="button"
              onClick={onOpenPptStudio}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#4338CA]/30 bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#3730A3] transition-colors hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#6366F1]/40 dark:bg-[#6366F1]/15 dark:text-[#C7D2FE]"
            >
              <Presentation className="h-4 w-4 shrink-0" />
              <span>PPT / Slides</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Workbench */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr]">
        {/* Left Column: Builder Controls & Saved Offline Drafts */}
        <div className="sz-no-print space-y-5">
          <section className="rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
            <div className="space-y-4">
              {activeTool === 'study_extra' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                    Study Tool Type
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {EXTRA_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setExtraMode(m.id)}
                        className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                          extraMode === m.id
                            ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                            : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#525B6D] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTool === 'khutbah' && (
                <div className="space-y-3.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-3.5 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E8F0] pb-2 dark:border-[#232A3E]">
                    <span className="text-xs font-semibold text-[#111827] dark:text-white">
                      Aaj ki Hijri Tarikh
                    </span>
                    <span className="font-mono text-[11px] text-[#4338CA] dark:text-[#A5B4FC]">
                      {todayHijriSummary}
                    </span>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Khutbah Type (Har Mauke ka)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {KHUTBAH_TYPES.map((kt) => (
                        <button
                          key={kt.id}
                          type="button"
                          onClick={() => setKhutbahType(kt.id)}
                          className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-left text-xs font-medium transition-colors ${
                            khutbahType === kt.id
                              ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                              : 'border-[#E5E8F0] bg-white text-[#525B6D] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#94A3B8]'
                          }`}
                        >
                          {kt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="khutbah-month"
                      className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Islamic Mahina (Hijri Month ke Hisaab se)
                    </label>
                    <select
                      id="khutbah-month"
                      value={islamicMonth}
                      onChange={(e) => setIslamicMonth(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-white px-3 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                    >
                      {ISLAMIC_MONTHS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="khutbah-day"
                      className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Din / Khas Mauka (Days ke Hisaab se)
                    </label>
                    <select
                      id="khutbah-day"
                      value={islamicDay}
                      onChange={(e) => setIslamicDay(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-white px-3 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                    >
                      {ISLAMIC_DAYS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="khutbah-style"
                      className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Arabic Language &amp; Explanation Style
                    </label>
                    <select
                      id="khutbah-style"
                      value={arabicStyle}
                      onChange={(e) => setArabicStyle(e.target.value as KhutbahConfig['arabicStyle'])}
                      className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-white px-3 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                    >
                      {KHUTBAH_STYLES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="khutbah-duration"
                      className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Khutbah Length
                    </label>
                    <select
                      id="khutbah-duration"
                      value={khutbahDuration}
                      onChange={(e) => setKhutbahDuration(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-white px-3 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                    >
                      <option value="Concise Mimbar (8–10 mins)">Concise Mimbar (8–10 mins)</option>
                      <option value="Standard Mimbar (12–15 mins)">Standard Jumu’ah (12–15 mins)</option>
                      <option value="Detailed Bayan & Khutbah (18–22 mins)">Detailed Bayan (18–22 mins)</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="studio-topic"
                  className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                >
                  {currentConfig.topicLabel}
                </label>
                <input
                  id="studio-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={currentConfig.topicPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1] dark:focus:bg-[#131724]"
                />
              </div>

              {activeTool !== 'khutbah' && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <div>
                      <label
                        htmlFor="studio-level"
                        className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                      >
                        {currentConfig.levelLabel}
                      </label>
                      <input
                        id="studio-level"
                        type="text"
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        placeholder={currentConfig.levelPlaceholder}
                        className="min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="studio-length"
                        className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                      >
                        {currentConfig.lengthLabel}
                      </label>
                      <input
                        id="studio-length"
                        type="text"
                        value={marksOrLength}
                        onChange={(e) => setMarksOrLength(e.target.value)}
                        placeholder={currentConfig.lengthPlaceholder}
                        className="min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="studio-lang"
                      className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Output Language
                    </label>
                    <select
                      id="studio-lang"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi (Devanagari)</option>
                      <option value="Hinglish">Hinglish (Easy Mix)</option>
                      <option value="Urdu">Urdu (Roman / Script)</option>
                    </select>
                  </div>
                </>
              )}

              {activeTool === 'question_paper' && (
                <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={includeAnswerKey}
                    onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#4338CA]"
                  />
                  <span>Saath mein Answer Key &amp; Marking Scheme bhi banayein</span>
                </label>
              )}

              {(activeTool === 'project_analyze' ||
                activeTool === 'thesis' ||
                activeTool === 'study_extra') && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="studio-source"
                      className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      {activeTool === 'project_analyze'
                        ? 'Project Code / Report / README Paste Karein'
                        : 'Reference Material / Notes (Optional)'}
                    </label>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] hover:underline dark:text-[#818CF8]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>File Upload</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.md,.json,.csv,.py,.js,.ts,.tsx,.jsx,.html,.css,.java,.cpp,.c,.sql"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </div>
                  {uploadedFileName && (
                    <p className="mb-1 text-[11px] font-medium text-[#059669] dark:text-emerald-400">
                      Loaded file: {uploadedFileName}
                    </p>
                  )}
                  <textarea
                    id="studio-source"
                    rows={activeTool === 'project_analyze' ? 5 : 3}
                    value={sourceContent}
                    onChange={(e) => setSourceContent(e.target.value)}
                    placeholder={
                      activeTool === 'project_analyze'
                        ? 'Yahan apna project abstract, code snippets, file structure ya report text paste karein ya upar se File Upload karein...'
                        : 'Apne rough notes ya reference paragraph paste karein...'
                    }
                    className="w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-3 font-mono text-xs text-[#111827] placeholder:font-sans placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="studio-details"
                  className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                >
                  Extra Instructions (Optional)
                </label>
                <textarea
                  id="studio-details"
                  rows={2}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder={currentConfig.detailsPlaceholder}
                  className="w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
                  {errorMsg}
                </p>
              )}

              {statusNotice && !errorMsg && (
                <p className="rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs text-[#334155] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]">
                  {statusNotice}
                </p>
              )}

              <button
                type="button"
                disabled={isGenerating}
                onClick={() => runGenerate()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-55 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Taiyaar ho raha hai...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {canUseOnlineAi
                        ? activeTool === 'project_analyze'
                          ? 'Project Analyze Karein'
                          : `${currentConfig.shortLabel} Banayein`
                        : `Offline ${currentConfig.shortLabel} Template`}
                    </span>
                  </>
                )}
              </button>

              {/* Quick One-Tap Sample Fillers */}
              {currentConfig.quickExamples.length > 0 && (
                <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                  <p className="mb-2 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Sample try karein:
                  </p>
                  <div className="space-y-1.5">
                    {currentConfig.quickExamples.map((ex) => (
                      <button
                        key={ex.topic}
                        type="button"
                        onClick={() => {
                          setTopic(ex.topic);
                          setLevel(ex.level);
                          setMarksOrLength(ex.length);
                          if (ex.details) setDetails(ex.details);
                          if (ex.khutbahType) setKhutbahType(ex.khutbahType);
                          if (ex.islamicMonth) setIslamicMonth(ex.islamicMonth);
                          if (ex.islamicDay) setIslamicDay(ex.islamicDay);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-2 text-left text-xs text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1]"
                      >
                        <span className="truncate font-medium">{ex.topic}</span>
                        <span className="shrink-0 text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                          Fill
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Offline Saved Drafts Library */}
          <section className="rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                Saved Offline Drafts
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                {savedDrafts.length}
              </span>
            </div>
            {savedDrafts.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                Jo bhi Question Paper, Thesis, Project Report ya Book banayein, use &ldquo;Save&rdquo; dabakar yahan bina internet hamesha ke liye rakh sakte hain.
              </p>
            ) : (
              <div className="mt-3 max-h-64 divide-y divide-[#E5E8F0] overflow-y-auto dark:divide-[#232A3E]">
                {savedDrafts.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleLoadDraft(d)}
                      className="min-w-0 flex-1 text-left transition-colors hover:text-[#4338CA] dark:hover:text-[#A5B4FC]"
                    >
                      <p className="truncate text-xs font-semibold text-[#111827] dark:text-white">
                        {d.title}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        {d.wordCount} words · {d.createdAt}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(d.id)}
                      aria-label={`Delete ${d.title}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-red-50 hover:text-[#DC2626] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Live Document Reader, Editor & Export Workbench */}
        <section className="flex min-h-[480px] flex-col rounded-2xl border border-[#E5E8F0] bg-white dark:border-[#232A3E] dark:bg-[#131724]">
          {/* Toolbar */}
          <div className="sz-no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E8F0] px-5 py-3.5 dark:border-[#232A3E]">
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-[#111827] dark:text-white">
                {docTitle || `${currentConfig.label} Preview`}
              </p>
              <p className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                {docContent ? `${wordCount} words · Ready to edit or export` : 'Generate karne par yahan clean format mein dikhega'}
              </p>
            </div>

            {docContent && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditingRaw((v) => !v)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                >
                  {isEditingRaw ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>.TXT</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadWord}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Document Body */}
          <div id="sz-printable-doc" className="flex-1 p-5 sm:p-7">
            {isGenerating ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#4338CA] dark:text-[#818CF8]" />
                <p className="text-sm font-medium text-[#111827] dark:text-white">
                  {currentConfig.label} likha ja raha hai...
                </p>
                <p className="max-w-sm text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Ismein poora structured format, headings aur detailed points taiyaar ho rahe hain.
                </p>
              </div>
            ) : !docContent ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5E8F0] bg-[#F6F7FB] text-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#818CF8]">
                  {React.createElement(getToolIcon(activeTool), { className: 'h-6 w-6' })}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                  {currentConfig.label} Workspace Taiyaar Hai
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
                  Baayein taraf apna topic ya project details dalein aur Generate dabayein. Output ko aap direct edit, Word (.doc), .TXT, Print/PDF aur Offline Drafts mein save kar sakte hain.
                </p>
              </div>
            ) : isEditingRaw ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document Title"
                  className="min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 font-display text-base font-semibold text-[#111827] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
                <textarea
                  rows={22}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-4 font-mono text-xs leading-relaxed text-[#111827] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                />
              </div>
            ) : (
              <article className="mx-auto max-w-3xl text-[#111827] dark:text-[#F1F5F9]">
                <MessageContent text={docContent} />
              </article>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
