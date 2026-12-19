export interface AlfiyyahVolumeMeta {
  part: 1 | 2 | 3 | 4;
  title: string;
  arabicTitle: string;
  subtitle: string;
  filename: string;
  pdfUrl: string;
  totalPdfPages: number;
  pageOffsetHint: number;
  summaryTopics: string;
}

export interface AlfiyyahChapterEntry {
  id: string;
  part: 1 | 2 | 3 | 4;
  bookPage: number;
  endPage: number;
  title: string;
  arabicTitle: string;
  keywords: string[];
  examFocus: string;
  sampleBaytArabic: string;
  sampleBaytMeaning: string;
}

export interface OfflineExamBaytNote {
  id: string;
  part: 1 | 2 | 3 | 4;
  bookPage: number;
  chapter: string;
  baytArabic: string;
  lafziTarjama: string;
  bamuhawaraMeaning: string;
  aslQaidah: string;
  tarkibIrab: string;
  ikhtilafatAndShawahid: string;
  examQuestions: string[];
}

export const ALFIYYAH_VOLUMES: AlfiyyahVolumeMeta[] = [
  {
    part: 1,
    title: 'Jild 1 (Part 1)',
    arabicTitle: 'الجزء الأول — شرح ابن عقيل',
    subtitle: 'Khutbah, Kalam, Mu’rab/Mabni, Ma’rifah, Ibtida’, Kana & Inna',
    filename: 'shakeel1_d19910e3.pdf',
    pdfUrl: '/assets/aistudio/shakeel1_d19910e3.pdf',
    totalPdfPages: 400,
    pageOffsetHint: 0,
    summaryTopics:
      'Khutbat al-Nazim, Al-Kalam, Al-Mu’rab wal-Mabni, Nakirah & Ma’rifah (Damir, Alam, Isharah, Mawsul, Alif-Lam), Mubtada-Khabar, Kana, Ma/La/Lata/In, Af’al al-Muqarabah, Inna wa Akhawatuha',
  },
  {
    part: 2,
    title: 'Jild 2 (Part 2)',
    arabicTitle: 'الجزء الثاني — شرح ابن عقيل',
    subtitle: 'La li-Nafy al-Jins, Zanna, Fa’il, Na’ib, Ishtighal, Tanazu’, Mafa’il, Hal & Tamyiz',
    filename: 'shakeel2_c8904aa1.pdf',
    pdfUrl: '/assets/aistudio/shakeel2_c8904aa1.pdf',
    totalPdfPages: 302,
    pageOffsetHint: 0,
    summaryTopics:
      'La li-Nafy al-Jins, Zanna wa Akhawatuha, A’lama wa Ara, Al-Fa’il, Na’ib al-Fa’il, Ishtighal, Ta’addi wa Luzum, Tanazu’, Maf’ul Mutlaq/Lahu/Fihi/Ma’ahu, Istithna’, Hal, Tamyiz',
  },
  {
    part: 3,
    title: 'Jild 3 (Part 3)',
    arabicTitle: 'الجزء الثالث — شرح ابن عقيل',
    subtitle: 'Huruf al-Jarr, Idafah, I’mal, Ta’ajjub, Tawabi’, Nida’, Asma’ al-Af’al & Ma la Yansarif',
    filename: 'shakeel3_fb517441.pdf',
    pdfUrl: '/assets/aistudio/shakeel3_fb517441.pdf',
    totalPdfPages: 352,
    pageOffsetHint: 0,
    summaryTopics:
      'Huruf al-Jarr, Al-Idafah, I’mal al-Masdar/Ism al-Fa’il/Ism al-Maf’ul, Sifah Mushabbahah, Ta’ajjub, Ni’ma/Bi’sa, Af’al al-Tafdil, Na’t/Tawkid/Atf/Badal, Nida’, Istighathah/Nudbah/Tarkhim, Nuna al-Tawkid, Ma la Yansarif',
  },
  {
    part: 4,
    title: 'Jild 4 (Part 4)',
    arabicTitle: 'الجزء الرابع — شرح ابن عقيل والتكملة',
    subtitle: 'I’rab al-Fi’l, Adad, Ta’nith, Jam’ al-Taksir, Tasghir, Nasab, Waqf, Imalah, Tasrif & Shawahid',
    filename: 'shakeel4_5415b7ce.pdf',
    pdfUrl: '/assets/aistudio/shakeel4_5415b7ce.pdf',
    totalPdfPages: 344,
    pageOffsetHint: 0,
    summaryTopics:
      'Nawasib/Jawazim al-Mudari’, Law/Amma/Lawla, Ikhbar bi-Alladhi, Adad, Kam/Kadha, Hikayah, Ta’nith, Maqsur/Mamdud, Jam’ Taksir, Tasghir, Nasab, Waqf, Imalah, Tasrif, Hamzat al-Wasl, Ibdal, Idgham, Takmilah Tasrif al-Af’al, Fihris al-Shawahid',
  },
];

export const ALFIYYAH_CHAPTERS: AlfiyyahChapterEntry[] = [
  // PART 1
  {
    id: 'p1-khutbah',
    part: 1,
    bookPage: 10,
    endPage: 12,
    title: 'Khutbat al-Nazim (Preface & Praise)',
    arabicTitle: 'خطبة الناظم (أبيات ١–٧)',
    keywords: ['khutba', 'khutbah', 'qala muhammadun', 'ibn malik', 'ibn al-mu’ti', 'alfa', 'بداية', 'خطبة'],
    examFocus: 'Hamd, Salawat, comparing Alfiyyah with Ibn Mu’ti’s Alfiyyah, meaning of "Fa’iqatan Alfiyyat Ibn Mu’ti".',
    sampleBaytArabic: 'قَالَ مُحَمَّدٌ هُوَ ابْنُ مَالِكِ ... أَحْمَدُ رَبِّي اللَّهَ خَيْرَ مَالِكِ',
    sampleBaytMeaning: 'Muhammad Ibn Malik kehte hain: Main apne Rabb Allah ki hamd karta hu jo sabse behtareen Malik hai.',
  },
  {
    id: 'p1-kalam',
    part: 1,
    bookPage: 13,
    endPage: 27,
    title: 'Al-Kalam wa ma yata’allaf minhu',
    arabicTitle: 'الكلام وما يتألف منه',
    keywords: ['kalam', 'kalim', 'kalimah', 'qawl', 'lafz', 'mufid', 'ism', 'fi’l', 'harf', 'علامات الاسم', 'الكلام'],
    examFocus: 'Difference between Kalam, Kalim, Kalima, Qawl; 5 signs of Ism (Jarr, Tanwin, Nida, Al, Isnad); signs of Fi’l & Harf.',
    sampleBaytArabic: 'كَلاَمُنَا لَفْظٌ مُفِيدٌ كَاسْتَقِمْ ... وَاسْمٌ وَفِعْلٌ ثُمَّ حَرْفٌ الْكَلِمْ',
    sampleBaytMeaning: 'Nahwiyon ke nazdeek Kalam woh mufid lafz hai jo poora faida de (jaise Istaqim), aur Kalim teen chizon se banta hai: Ism, Fi’l, Harf.',
  },
  {
    id: 'p1-murab-mabni',
    part: 1,
    bookPage: 28,
    endPage: 85,
    title: 'Al-Mu’rab wal-Mabni',
    arabicTitle: 'المعرب والمبني',
    keywords: ['murab', 'mabni', 'shabah', 'asmal sitta', 'muthaanna', 'jam mudhakkar', 'salim', 'afal khamsah', 'maqsur', 'manqus', 'معرب', 'مبني'],
    examFocus: '4 reasons of Bina in Ism (Shabah Wad’i, Ma’nawi, Isti’mali, Iftiqari); Niyabat al-Harakat wal-Huruf; Asma’ Sittah, Muthanna, Jam’ Mudhakkar Salim, Af’al Khamsah.',
    sampleBaytArabic: 'وَالاِسْمُ مِنْهُ مُعْرَبٌ وَمَبْنِي ... لِشَبَهٍ مِنَ الْحُرُوفِ مُدْنِي',
    sampleBaytMeaning: 'Ism ki do qismein hain: Mu’rab aur Mabni; aur Mabni hone ki asli wajah Harf se qareebi mushabahat hai.',
  },
  {
    id: 'p1-nakirah-damir',
    part: 1,
    bookPage: 86,
    endPage: 117,
    title: 'Al-Nakirah wal-Ma’rifah & Al-Damir',
    arabicTitle: 'النكرة والمعرفة والضمير',
    keywords: ['nakirah', 'marifah', 'damir', 'zameer', 'muttasil', 'munfasil', 'mustatir', 'nun al-wiqayah', 'نكرة', 'معرفة', 'ضمير'],
    examFocus: 'Definition of Nakirah & 6 Ma’arif; when Munfasil is mandatory vs optional (Sallani, Kuntuhu); Nun al-Wiqayah rules (Laytani, La’alli).',
    sampleBaytArabic: 'نَكِرَةٌ قَابِلُ أَلْ مُؤَثِّرَا ... أَوْ وَاقِعٌ مَوْقِعَ مَا قَدْ ذُكِرَا',
    sampleBaytMeaning: 'Nakirah woh ism hai jo mu’assir Alif-Lam qubool kare ya aisi cheez ki jagah aaye jo Alif-Lam qubool karti ho (jaise Dhu).',
  },
  {
    id: 'p1-alam-isharah-mawsul',
    part: 1,
    bookPage: 118,
    endPage: 187,
    title: 'Al-Alam, Ism al-Isharah, Al-Mawsul & Adat al-Ta’rif',
    arabicTitle: 'العلم، اسم الإشارة، الموصول، المعرّف بأل',
    keywords: ['alam', 'kunyah', 'laqab', 'isharah', 'mawsul', 'silah', 'aid', 'alif lam', 'علم', 'إشارة', 'موصول'],
    examFocus: 'Order of Ism/Laqab/Kunyah; Alam Shakhsi vs Jinsi; Silah & A’id deletion conditions; Al-Mawsulah & Al-Jinsiyyah.',
    sampleBaytArabic: 'اسْمٌ يُعَيِّنُ الْمُسَمَّى مُطْلَقَا ... عَلَمُهُ كَجَعْفَرٍ وَخِرْنِقَا',
    sampleBaytMeaning: 'Alam woh ism hai jo baghair kisi qarine ke apne musamma ko bilkul muta’ayyan kar de, jaise Ja’far aur Khirniq.',
  },
  {
    id: 'p1-ibtida',
    part: 1,
    bookPage: 188,
    endPage: 260,
    title: 'Al-Ibtida’ (Mubtada & Khabar)',
    arabicTitle: 'الابتداء (المبتدأ والخبر)',
    keywords: ['ibtida', 'mubtada', 'khabar', 'sadd masadd', 'raf', 'taqdim', 'hadhf', 'مبتدأ', 'خبر', 'ابتداء'],
    examFocus: '2 types of Mubtada (lahu khabar vs lahu fa’il sadd masadd); Musawighat Ibtida’ bin-Nakirah; Wujub/Jawaz of Taqdim & Hadhf (Lawla Zaydun...).',
    sampleBaytArabic: 'مُبْتَدَأٌ زَيْدٌ وَعَاذِرٌ خَبَرْ ... إِنْ قُلْتَ زَيْدٌ عَاذِرٌ مَنِ اعْتَذَرْ',
    sampleBaytMeaning: '"Zaydun Adhirun" mein Zayd Mubtada hai aur Adhirun Khabar hai — yeh Mubtada ki pehli qism hai.',
  },
  {
    id: 'p1-kana',
    part: 1,
    bookPage: 261,
    endPage: 300,
    title: 'Kana wa Akhawatuha',
    arabicTitle: 'كان وأخواتها',
    keywords: ['kana', 'laysa', 'asbaha', 'ma zala', 'ma dama', 'taqdim khabar kana', 'wasl', 'كان', 'ليس'],
    examFocus: '13 Af’al Naqisah; Shurut of Zala/Bariha/Fati’a/Infakka & Dama; Ta’addud & Taqdim of Khabar; Kana Zayidah & Mahdhufah ("Amma anta...").',
    sampleBaytArabic: 'تَرْفَعُ كَانَ الْمُبْتَدَا اسْمًا وَالْخَبَرْ ... تَنْصِبُهُ كَكَانَ سَيِّدًا عُمَرْ',
    sampleBaytMeaning: 'Kana Mubtada ko Raf’ dekar apna Ism banati hai aur Khabar ko Nasb deti hai, jaise "Kana Sayyidan Umar".',
  },
  {
    id: 'p1-ma-la-lata-in',
    part: 1,
    bookPage: 301,
    endPage: 321,
    title: 'Ma, La, Lata wa In (Mushabbihat bi-Laysa)',
    arabicTitle: 'ما ولا ولات وإن المشبهات بليس',
    keywords: ['ma hijaziyah', 'la', 'lata', 'in nafiyah', 'laysa', 'ما الحجازية', 'لات'],
    examFocus: '4 conditions for Ma Hijaziyah (I’mal Ahli al-Hijaz vs Banu Tamim); Atf bi-Bal/Lakin; Lata restriction to Hina/time.',
    sampleBaytArabic: 'إِعْمَالَ لَيْسَ أُعْمِلَتْ مَا دُونَ إِنْ ... مَعَ بَقَا النَّفْيِ وَتَرْتِيبٍ زُكِنْ',
    sampleBaytMeaning: 'Ma ko Laysa jaisa amal diya jata hai jab "In" na ho, Nafi baqi rahe, aur Ism-Khabar ki tartib barqarar ho.',
  },
  {
    id: 'p1-muqarabah',
    part: 1,
    bookPage: 322,
    endPage: 344,
    title: 'Af’al al-Muqarabah (Kada, Asa, Awshaka...)',
    arabicTitle: 'أفعال المقاربة',
    keywords: ['muqarabah', 'kada', 'asa', 'awshaka', 'karaba', 'shuru', 'an masdariyah', 'كاد', 'عسى'],
    examFocus: '3 Categories (Muqarabah, Raja’, Shuru’); ruling of "An" before Mudari’ Khabar; Asa Tam vs Naqis.',
    sampleBaytArabic: 'كَكَانَ كَادَ وَعَسَى لَكِنْ نَدَرْ ... غَيْرُ مُضَارِعٍ لِهَذَيْنِ خَبَرْ',
    sampleBaytMeaning: 'Kada aur Asa bhi Kana ki tarah amal karte hain, magar inki khabar Fi’l Mudari’ hoti hai.',
  },
  {
    id: 'p1-inna',
    part: 1,
    bookPage: 345,
    endPage: 392,
    title: 'Inna wa Akhawatuha',
    arabicTitle: 'إن وأخواتها',
    keywords: ['inna', 'anna', 'kaanna', 'lakinna', 'layta', 'laalla', 'kasr hamzah inna', 'fath hamzah', 'lam al-ibtida', 'إن'],
    examFocus: '6 Huruf Mushabbahah bil-Fi’l; Kasr vs Fath of Hamzat Inna (6 mandatory kasr cases); Lam al-Ibtida’ (Lam al-Muzahlaqah); Ma al-Kaffah; Takhfif Inna/Anna/Ka’anna.',
    sampleBaytArabic: 'لِإِنَّ أَنَّ لَيْتَ لَكِنَّ لَعَلْ ... كَأَنَّ عَكْسُ مَا لِكَانَ مِنْ عَمَلْ',
    sampleBaytMeaning: 'Inna, Anna, Layta, Lakinna, La’alla, Ka’anna ka amal Kana ke bilkul ulta hai (Ism Mansub, Khabar Marfu’).',
  },

  // PART 2
  {
    id: 'p2-la-nafy-jins',
    part: 2,
    bookPage: 5,
    endPage: 27,
    title: 'La allati li-Nafy al-Jins',
    arabicTitle: 'لا التي لنفي الجنس',
    keywords: ['la nafy jins', 'la rajula', 'mufrad', 'mudaf', 'shabih bil-mudaf', 'la hawla', 'لا النافية للجنس'],
    examFocus: '3 states of Ism La (Mabni on what it gets Nasb with if Mufrad; Mu’rab Mansub if Mudaf/Shabih); La Hawla wa la Quwwata 5 faces.',
    sampleBaytArabic: 'عَمَلَ إِنَّ اجْعَلْ لِلاَ فِي نَكِرَهْ ... مُفْرَدَةً جَاءَتْكَ أَوْ مُكَرَّرَهْ',
    sampleBaytMeaning: 'La li-Nafy al-Jins ko Nakirah mein Inna jaisa amal do, chaahe mufrad aaye ya mukarrar.',
  },
  {
    id: 'p2-zanna',
    part: 2,
    bookPage: 28,
    endPage: 63,
    title: 'Zanna wa Akhawatuha (Af’al al-Qulub)',
    arabicTitle: 'ظن وأخواتها (أفعال القلوب والتحويل)',
    keywords: ['zanna', 'hasiba', 'khala', 'alima', 'ra’a', 'wajada', 'sayyara', 'ilgha', 'taliq', 'ظن'],
    examFocus: 'Af’al al-Yaqin, al-Rujhan, al-Tahwil; Ilgha’ vs Ta’liq rules (10 Mu’alliqat); exceptions.',
    sampleBaytArabic: 'انْصِبْ بِفِعْلِ الْقَلْبِ جُزْأَيِ ابْتِدَا ... أَعْنِي رَأَى خَالَ عَلِمْتُ وَجَدَا',
    sampleBaytMeaning: 'Af’al al-Qulub (Ra’a, Khala, Alima, Wajada...) ke zariye Mubtada aur Khabar dono ko Mansub karo.',
  },
  {
    id: 'p2-alama-ara',
    part: 2,
    bookPage: 64,
    endPage: 73,
    title: 'A’lama wa Ara (3 Maf’ul Verbs)',
    arabicTitle: 'أعلم وأرى',
    keywords: ['alama', 'ara', 'anbaa', 'nabbaa', 'akhbara', 'khabbara', 'haddatha', 'أعلم', 'أرى'],
    examFocus: '7 verbs taking 3 Maf’ul bih; difference between Alima (2) & A’lama (3); Ra’a Hulmiyah/Ilmiyah vs Basariyah.',
    sampleBaytArabic: 'إِلَى ثَلاَثَةٍ رَأَى وَعَلِمَا ... عَدَّوْا إِذَا صَارَا أَرَى وَأَعْلَمَا',
    sampleBaytMeaning: 'Ra’a aur Alima jab Hamza-e-Ta’diyah ke saath Ara aur A’lama ban jate hain to 3 maf’ulon ki taraf muta’addi hote hain.',
  },
  {
    id: 'p2-fail',
    part: 2,
    bookPage: 74,
    endPage: 110,
    title: 'Al-Fa’il (Subject Rules)',
    arabicTitle: 'الفاعل',
    keywords: ['fail', 'marfu', 'tanith al-fil', 'akaluni al-baraghith', 'taqdim al-maful', 'فاعل'],
    examFocus: 'Tajrid al-Fi’l from Tasniyah/Jam’ signs ("Akaluni al-Baraghith" lughat); Wujub vs Jawaz of Ta’nith al-Fi’l; Wujub of Taqdim/Ta’khir of Fa’il & Maf’ul.',
    sampleBaytArabic: 'الْفَاعِلُ الَّذِي كَمَرْفُوعَيْ أَتَى ... زَيْدٌ مُنِيرًا وَجْهُهُ نِعْمَ الْفَتَى',
    sampleBaytMeaning: 'Fa’il woh marfu’ ism hai jo "Ata Zaydun" ya "Muniran Wajhuhu" aur "Ni’ma al-Fata" ke Marfu’ ki tarah ho.',
  },
  {
    id: 'p2-naib-fail',
    part: 2,
    bookPage: 111,
    endPage: 127,
    title: 'Al-Na’ib ‘an al-Fa’il',
    arabicTitle: 'النائب عن الفاعل',
    keywords: ['naib fail', 'majhul', 'mabni lil-majhul', 'maful bih', 'zarf', 'masdar', 'نائب الفاعل'],
    examFocus: 'Changing Madi/Mudari’ to Majhul; priority order (Maf’ul bih > Zarf > Masdar > Jar-Majrur); double-Maf’ul rules.',
    sampleBaytArabic: 'يَنُوبُ مَفْعُولٌ بِهِ عَنْ فَاعِلِ ... فِيمَا لَهُ كَنِيلَ خَيْرُ نَائِلِ',
    sampleBaytMeaning: 'Fa’il ke hazf hone par Maf’ul bih uske tamam ahkam mein uska Na’ib banta hai, jaise "Nila Khayru Na’il".',
  },
  {
    id: 'p2-ishtighal-tanazu',
    part: 2,
    bookPage: 128,
    endPage: 168,
    title: 'Ishtighal, Ta’addi wa Luzum & Tanazu’',
    arabicTitle: 'الاشتغال، التعدي واللزوم، التنازع في العمل',
    keywords: ['ishtighal', 'tanazu', 'taaddi', 'luzum', 'zaydan darabtuhu', 'اشتغال', 'تنازع'],
    examFocus: '5 Ahkam of Mashghul anhu (Wajib Nasb, Wajib Raf’, Mukhtar Nasb, Mukhtar Raf’, Sawiyyah); Basri vs Kufi ikhtilaf in Tanazu’ (2nd vs 1st Amil).',
    sampleBaytArabic: 'إِنْ مُضْمَرُ اسْمٍ سَابِقٍ فِعْلاً شَغَلْ ... عَنْهُ بِنَصْبِ لَفْظِهِ أَوِ الْمَحَلْ',
    sampleBaytMeaning: 'Jab pehle aaye hue Ism ka Damir kisi Fi’l ko lafzan ya mahallan nasb dene mein mashghul kar le to woh Ishtighal kehlata hai.',
  },
  {
    id: 'p2-mafail',
    part: 2,
    bookPage: 169,
    endPage: 208,
    title: 'Al-Mafa’il al-Arba’ah (Mutlaq, Lahu, Fihi, Ma’ahu)',
    arabicTitle: 'المفاعيل (المطلق، له، فيه، معه)',
    keywords: ['maful mutlaq', 'maful lahu', 'maful fihi', 'zarf', 'maful maahu', 'waw al-maiyyah', 'مفعول مطلق', 'مفعول له', 'ظرف', 'مفعول معه'],
    examFocus: '3 functions of Maf’ul Mutlaq & Na’ib ‘anhu; 5 conditions of Maf’ul Lahu; Zarf Zaman/Makan (Mubham vs Mukhtass); Waw al-Ma’iyyah vs Atf.',
    sampleBaytArabic: 'الْمَصْدَرُ اسْمُ مَا سِوَى الزَّمَانِ مِنْ ... مَدْلُولَيِ الْفِعْلِ كَأَمْنٍ مِنْ أَمِنْ',
    sampleBaytMeaning: 'Masdar woh ism hai jo Fi’l ke do madlulon mein se Zaman ke ilawa Hadath par dalalat kare, jaise "Amina" se "Amn".',
  },
  {
    id: 'p2-istithna-hal-tamyiz',
    part: 2,
    bookPage: 209,
    endPage: 296,
    title: 'Al-Istithna’, Al-Hal & Al-Tamyiz',
    arabicTitle: 'الاستثناء، الحال، التمييز',
    keywords: ['istithna', 'illa', 'ghayr', 'siwa', 'khal', 'ada', 'hasha', 'hal', 'sahib al-hal', 'tamyiz', 'mumayyaz', 'استثناء', 'حال', 'تمييز'],
    examFocus: 'Muttasil vs Munqati’, Tam Mujab/Manfi, Mufarragh; Ghayr/Siwa, Khala/Ada/Hasha; Hal Mu’akkidah/Muntaqilah & Jumlat al-Hal; Tamyiz Dhat vs Nisbah.',
    sampleBaytArabic: 'الْحَالُ وَصْفٌ فَضْلَةٌ مُنْتَصِبُ ... مُفْهِمُ فِي حَالٍ كَفَرْدًا أَذْهَبُ',
    sampleBaytMeaning: 'Hal woh mansub fadlah wasf hai jo "Fi hal" ke ma’na ko zahir kare, jaise "Fardan Adhhabu".',
  },

  // PART 3
  {
    id: 'p3-huruf-jarr',
    part: 3,
    bookPage: 3,
    endPage: 41,
    title: 'Huruf al-Jarr',
    arabicTitle: 'حروف الجر',
    keywords: ['huruf al-jarr', 'min', 'ila', 'fi', 'rubba', 'mundhu', 'hatta', 'al-ba', 'حروف الجر', 'رب'],
    examFocus: '20 Huruf al-Jarr; Rubba (Mukhtass bin-Nakirah & Mahdhufah after Waw/Fa/Bal); Mundhu/Mudh (Ism vs Harf); Ma’ani of Min, Fi, Ba, Lam, Ala.',
    sampleBaytArabic: 'هَاكَ حُرُوفَ الْجَرِّ وَهْيَ مِنْ إِلَى ... حَتَّى خَلاَ حَاشَا عَدَا فِي عَنْ عَلَى',
    sampleBaytMeaning: 'Yeh Huruf al-Jarr hain: Min, Ila, Hatta, Khala, Hasha, Ada, Fi, An, Ala...',
  },
  {
    id: 'p3-idafah',
    part: 3,
    bookPage: 42,
    endPage: 92,
    title: 'Al-Idafah & Mudaf ila Ya’ al-Mutakallim',
    arabicTitle: 'الإضافة والمضاف إلى ياء المتكلم',
    keywords: ['idafah', 'mudaf', 'mahdah', 'ghayr mahdah', 'kalla', 'kilta', 'qablu', 'badu', 'إضافة'],
    examFocus: 'Idafah Mahdah (Ma’nawiyah: Lamiyah/Bayaniyah/Zarfiyah) vs Ghayr Mahdah (Lafziyah); Alif-Lam on Mudaf; Qablu/Ba’du 4 states; Mudaf ila Ya’ al-Mutakallim.',
    sampleBaytArabic: 'نُونًا تَلِي الإِعْرَابَ أَوْ تَنْوِينَا ... مِمَّا تُضِيفُ احْذِفْ كَطُورِ سِينَا',
    sampleBaytMeaning: 'Mudaf se uska Tanwin ya I’rab ke baad wala Nun (Tasniyah/Jam’ ka) hazf kar do, jaise "Turi Sina".',
  },
  {
    id: 'p3-imal-sifah',
    part: 3,
    bookPage: 93,
    endPage: 146,
    title: 'I’mal al-Masdar, Ism al-Fa’il, Ism al-Maf’ul & Sifah Mushabbahah',
    arabicTitle: 'إعمال المصدر، اسم الفاعل، اسم المفعول، الصفة المشبهة',
    keywords: ['imal', 'masdar', 'ism fail', 'ism maful', 'mubalaghah', 'sifah mushabbahah', 'إعمال', 'اسم الفاعل', 'الصفة المشبهة'],
    examFocus: 'Conditions for Ism al-Fa’il (Al vs Mujarrad -> Hal/Istiqbal + I’timad); 5 Siyagh al-Mubalaghah; 18 cases of Ma’mul of Sifah Mushabbahah.',
    sampleBaytArabic: 'كَفِعْلِهِ اسْمُ فَاعِلٍ فِي الْعَمَلِ ... إِنْ كَانَ عَنْ مُضِيِّهِ بِمَعْزِلِ',
    sampleBaytMeaning: 'Ism al-Fa’il apne Fi’l ki tarah amal karta hai basharteke Mazi ke ma’na se alag (Hal ya Istiqbal) ho.',
  },
  {
    id: 'p3-taajjub-nima-tafdil',
    part: 3,
    bookPage: 147,
    endPage: 189,
    title: 'Al-Ta’ajjub, Ni’ma wa Bi’sa & Af’al al-Tafdil',
    arabicTitle: 'التعجب، نعم وبئس، أفعل التفضيل',
    keywords: ['taajjub', 'ma afalahu', 'afil bihi', 'nima', 'bisa', 'habbadha', 'afal tafdil', 'تعجب', 'نعم', 'أفعل التفضيل'],
    examFocus: '2 Sighas of Ta’ajjub & 7 conditions for formation; Fa’il & Makhsus of Ni’ma/Bi’sa; 4 states of Af’al al-Tafdil; Mas’alat al-Kuhl.',
    sampleBaytArabic: 'بِأَفْعَلَ انْطِقْ بَعْدَ مَا تَعَجُّبَا ... أَوْ جِئْ بِأَفْعِلْ قَبْلَ مَجْرُورٍ بِبَا',
    sampleBaytMeaning: 'Ta’ajjub ke liye "Ma" ke baad "Af’ala" (Ma Ahsanahu) bolo ya Ba-e-Zayidah se pehle "Af’il" (Ahsin bihi) lao.',
  },
  {
    id: 'p3-tawabi',
    part: 3,
    bookPage: 190,
    endPage: 254,
    title: 'Al-Tawabi’ (Na’t, Tawkid, Atf al-Bayan, Atf al-Nasaq, Badal)',
    arabicTitle: 'التوابع (النعت، التوكيد، العطف، البدل)',
    keywords: ['tawabi', 'nat', 'sifah', 'tawkid', 'atf bayan', 'atf nasaq', 'badal', 'نعت', 'توكيد', 'عطف', 'بدل'],
    examFocus: 'Na’t Haqiqi vs Sababi; Tawkid Lafzi & Ma’nawi (Nafs/Ayn/Kull); Atf al-Bayan vs Badal al-Kull; 9 Huruf al-Atf (Lakin/Bal/La); 4 types of Badal.',
    sampleBaytArabic: 'يَتْبَعُ فِي الإِعْرَابِ الأَسْمَاءَ الأُوَلْ ... نَعْتٌ وَتَوْكِيدٌ وَعَطْفٌ وَبَدَلْ',
    sampleBaytMeaning: 'Pehle aaye hue Ism ke I’rab ki tabedari char chizein karti hain: Na’t, Tawkid, Atf aur Badal.',
  },
  {
    id: 'p3-nida-tarkhim',
    part: 3,
    bookPage: 255,
    endPage: 301,
    title: 'Al-Nida’, Istighathah, Nudbah, Tarkhim, Ikhtisas & Tahdhir',
    arabicTitle: 'النداء، الاستغاثة، الندبة، الترخيم، الاختصاص، التحذير',
    keywords: ['nida', 'munada', 'ya ayyuha', 'istighathah', 'nudbah', 'tarkhim', 'ikhtisas', 'tahdhir', 'ighra', 'نداء', 'ترخيم', 'تحذير'],
    examFocus: '5 types of Munada (Mufrad Ma’rifah/Nakirah Maqsudah Mabni vs Mansub); Ya Ibna Ummi/Ammi; Tarkhim conditions (Lughat man yantazir vs la yantazir); Ikhtisas vs Nida; Iyyaka.',
    sampleBaytArabic: 'وَابْنِ الْمُعَرَّفَ الْمُنَادَى الْمُفْرَدَا ... عَلَى الَّذِي فِي رَفْعِهِ قَدْ عُهِدَا',
    sampleBaytMeaning: 'Munada Mufrad Ma’rifah ko usi alamat par Mabni karo jo uski halat-e-raf’ mein hoti hai (jaise Ya Zaydu).',
  },
  {
    id: 'p3-asma-afal-nuna-mamnu',
    part: 3,
    bookPage: 302,
    endPage: 340,
    title: 'Asma’ al-Af’al, Nuna al-Tawkid & Ma la Yansarif',
    arabicTitle: 'أسماء الأفعال، نونا التوكيد، ما لا ينصرف',
    keywords: ['asma al-afal', 'nuna al-tawkid', 'mamnu min al-sarf', 'ma la yansarif', 'ghayr munsarif', 'أسماء الأفعال', 'ما لا ينصرف'],
    examFocus: 'Sah/Mah/Hayhata; Conditions for Nuna al-Tawkid; 9 Ilal of Mamnu’ min al-Sarf (2 causes vs 1 replacing 2: Muntaha al-Jumu’, Alif Ta’nith); Jarr bil-Fathah & exceptions.',
    sampleBaytArabic: 'الصَّرْفُ تَنْوِينٌ أَتَى مُبَيِّنَا ... مَعْنًى بِهِ يَكُونُ الاِسْمُ أَمْكَنَا',
    sampleBaytMeaning: 'Sarf woh Tanwin (e-Amkaniyyat) hai jo batata hai ki Ism apni asli Ismiyat mein poori tarah mazbut (Mutamakkin Amkan) hai.',
  },

  // PART 4
  {
    id: 'p4-irab-fil',
    part: 4,
    bookPage: 3,
    endPage: 66,
    title: 'I’rab al-Fi’l (Nawasib, Jawazim, Law, Amma/Lawla, Ikhbar)',
    arabicTitle: 'إعراب الفعل، فصل لو، أما ولولا، الإخبار بالذي',
    keywords: ['nawasib', 'jawazim', 'an', 'lan', 'kay', 'idhan', 'fa sababiyyah', 'shart', 'jaza', 'law', 'ikhbar', 'نواصب', 'جوازم'],
    examFocus: '4 Nawasib & 10 places of Idmar "An" (Wujuban vs Jawazan); 18 Jawazim (1 Fi’l vs 2 Fi’ls); Iqtiran al-Jawab bil-Fa’; Ahkam of Law, Lawla, Amma.',
    sampleBaytArabic: 'ارْفَعْ مُضَارِعًا إِذَا يُجَرَّدُ ... مِنْ نَاصِبٍ وَجَازِمٍ كَتَسْعَدُ',
    sampleBaytMeaning: 'Fi’l Mudari’ ko Raf’ do jab woh Nasib aur Jazim se khali ho, jaise "Tas’adu".',
  },
  {
    id: 'p4-adad-hikayah-tanith',
    part: 4,
    bookPage: 67,
    endPage: 98,
    title: 'Al-Adad, Kam/Ka’ayyin/Kadha, Al-Hikayah & Al-Ta’nith',
    arabicTitle: 'العدد، كم وكأيّن وكذا، الحكاية، التأنيث',
    keywords: ['adad', 'kam', 'khabariyyah', 'istifhamiyyah', 'hikayah', 'tanith', 'alif tanith', 'عدد', 'كم', 'تأنيث'],
    examFocus: 'Adad gender opposition (3-10), 11-19 Murakkab rules, Tamyiz of Adad; Kam Istifhamiyah vs Khabariyah; Hikayah of Man; Signs of Ta’nith.',
    sampleBaytArabic: 'ثَلاَثَةً بِالتَّاءِ قُلْ لِلْعَشَرَهْ ... فِي عَدِّ مَا آحَادُهُ مُذَكَّرَهْ',
    sampleBaytMeaning: '3 se 10 tak ke Adad mein agar Ma’dud ka Wahid Mudhakkar ho to Adad ko Ta-e-Ta’nith ke saath laao.',
  },
  {
    id: 'p4-taksir-tasghir-nasab',
    part: 4,
    bookPage: 99,
    endPage: 169,
    title: 'Maqsur/Mamdud, Jam’ al-Taksir, Al-Tasghir & Al-Nasab',
    arabicTitle: 'المقصور والممدود، جمع التكسير، التصغير، النسب',
    keywords: ['maqsur', 'mamdud', 'jam taksir', 'qillah', 'kathrah', 'tasghir', 'nasab', 'ya al-nisbah', 'تكسير', 'تصغير', 'نسب'],
    examFocus: '4 Awzan of Jam’ Qillah & major Awzan of Kathrah; 3 Abniyah of Tasghir (Fu’ayl, Fu’ay’il, Fu’ay’il); Ya’ al-Nisbah changes & anomalies.',
    sampleBaytArabic: 'أَفْعِلَةٌ أَفْعُلُ ثُمَّ فِعْلَهْ ... ثُمَّتَ أَفْعَالٌ جُمُوعُ قِلَّهْ',
    sampleBaytMeaning: 'Jam’ Qillah ke char mashhoor awzan hain: Af’ilah, Af’ul, Fi’lah aur Af’al.',
  },
  {
    id: 'p4-waqf-imalah-tasrif',
    part: 4,
    bookPage: 170,
    endPage: 256,
    title: 'Al-Waqf, Al-Imalah, Al-Tasrif, Hamzat al-Wasl, Ibdal & Idgham',
    arabicTitle: 'الوقف، الإمالة، التصريف، همزة الوصل، الإبدال، الإدغام',
    keywords: ['waqf', 'imalah', 'tasrif', 'mizan sarfi', 'hamzat al-wasl', 'ibdal', 'ilall', 'idgham', 'وقف', 'إمالة', 'تصريف', 'إبدال', 'إدغام'],
    examFocus: 'Waqf modes (Iskan, Rawm, Ishmam, Ha’ al-Sakt); 10 Huruf of Ziyadah ("Sa’altumuniha"); I’lal rules (Waw/Ya’ qalb to Alif/Hamzah); Idgham wajib vs mumtani’.',
    sampleBaytArabic: 'حَرْفٌ وَشِبْهُهُ مِنَ الصَّرْفِ بَرِي ... وَمَا سِوَاهُمَا بِتَصْرِيفٍ حَرِي',
    sampleBaytMeaning: 'Harf aur uske mushabeh (Mabni Asma’/Jamid Af’al) Tasrif se bari hain, aur unke ilawa sab Tasrif ke qabil hain.',
  },
  {
    id: 'p4-takmilah-shawahid',
    part: 4,
    bookPage: 257,
    endPage: 338,
    title: 'Takmilah Tasrif al-Af’al & Fihris al-Shawahid',
    arabicTitle: 'تكملة في تصريف الأفعال وفهرس الشواهد',
    keywords: ['takmilah', 'shawahid', 'shahid', 'fihris', 'muhyi al-din', 'شواهد', 'تكملة'],
    examFocus: 'Complete verb conjugation appendix by Muhammad Muhyi al-Din Abd al-Hamid (pp. 257-322) and alphabetical Shawahid index by Qafiyah (pp. 323-338).',
    sampleBaytArabic: 'أَلْفَاظُ شَوَاهِدِ شَرْحِ ابْنِ عَقِيلٍ مُرَتَّبَةٌ عَلَى الْقَوَافِي',
    sampleBaytMeaning: 'Jild 4 ke aakhir mein har she’r/shahid ki alphabetical fihris hai jisse kisi bhi shahid ka exact jild aur page turant mil jata hai.',
  },
];

export const OFFLINE_EXAM_BAYT_NOTES: OfflineExamBaytNote[] = [
  {
    id: 'off-kalam',
    part: 1,
    bookPage: 13,
    chapter: 'Al-Kalam wa ma yata’allaf minhu',
    baytArabic: 'كَلاَمُنَا لَفْظٌ مُفِيدٌ كَاسْتَقِمْ ... وَاسْمٌ وَفِعْلٌ ثُمَّ حَرْفٌ الْكَلِمْ',
    lafziTarjama:
      'كَلاَمُنَا = hamara (Nahwiyon ka) Kalam; لَفْظٌ = aisa lafz; مُفِيدٌ = jo poora faida de; كَاسْتَقِمْ = jaise "Istaqim" (Seedhe raho); وَاسْمٌ وَفِعْلٌ ثُمَّ حَرْفٌ الْكَلِمْ = aur Kalim (tarkib mein) Ism, Fi’l aur Harf hain.',
    bamuhawaraMeaning:
      'Nahw ke ulama ki istilah mein "Kalam" us mufid lafz ko kehte hain jis par mukhatab ko sukut (khamush hone) ka faida hasil ho, jaise "Istaqim" (isme "Istaqim" fi’l amr aur "Anta" zamir mustatir fa’il hai). Jabke "Kalim" us murakkab ko kehte hain jo teen ya usse zyada kalimaat se bane, chaahe mufid ho ya na ho.',
    aslQaidah:
      '1. Kalam ke liye 2 shartein zaroori hain: (a) Lafz hona (awaaz jis mein kuch huruf-e-hija hon), (b) Mufid hona (aisa murakkab jis par bolne wale ke chup hone ke baad sunne wale ko mazeed sawal ki zaroorat na rahe). 2. Kalim 3 ya zyada kalimon ka majmu’a hai (chaahe faida de jaise "Qad Qama Zaydun" ya na de jaise "In Qama Zaydun"). 3. Kalima mufrad lafz hai. 4. Qawl sabko shamil hai.',
    tarkibIrab:
      'كَلاَمُنَا: Mubtada marfu’ (Damah muqaddarah / zahirah par mabni-idafah), نَا Damir muttasil Mudaf ilayhi. لَفْظٌ: Khabar marfu’. مُفِيدٌ: Sifah/Na’t for Lafz. كَاسْتَقِمْ: Jar-Majrur (Kaf harf jarr, Istaqim murad al-lafz/mahki) muta’alliq bi-mahdhuf khabar li-mubtada mahdhuf ("wa dhalika ka’staqim"). وَاسْمٌ: Khabar muqaddam (ya Mubtada, aur الْكَلِمْ Khabar mu’akhkhar — "Al-Kalimu ismun wa fi’lun thumma harfun").',
    ikhtilafatAndShawahid:
      'Ibn Malik ne "Thumma" sirf nazm ki tartib ke liye laya hai, zamani ya martabi tafaawut ke liye nahi. Baaz ulama ke nazdeek Kalima aur Kalam mein umoom-o-khusoos mutlaq nahi balki min wajh hai (jaise "In qama Zaydun" Kalim hai Kalam nahi; "Zaydun Qaimun" Kalam hai Kalim nahi; "Qad qama Zaydun" dono hai).',
    examQuestions: [
      'Q: Kalam aur Kalim mein kya farq hai? Misal ke saath wazeh karein.',
      'Q: "Istaqim" ek kalima dikhne ke bawajood Kalam kaise hai? (Jawab: Iske andar Mustatir Fa’il "Anta" chhupa hai, isliye yeh do kalimon ka murakkab hai).',
      'Q: "Kalima", "Qawl" aur "Kalam" mein kya nisbat hai? (Minhat al-Jalil ke hawale se).',
    ],
  },
  {
    id: 'off-murab',
    part: 1,
    bookPage: 28,
    chapter: 'Al-Mu’rab wal-Mabni',
    baytArabic: 'وَالاِسْمُ مِنْهُ مُعْرَبٌ وَمَبْنِي ... لِشَبَهٍ مِنَ الْحُرُوفِ مُدْنِي',
    lafziTarjama:
      'وَالاِسْمُ = aur Ism; مِنْهُ = unmein se; مُعْرَبٌ = Mu’rab (badalne wala) hota hai; وَمَبْنِي = aur Mabni (ek haal par jamne wala); لِشَبَهٍ = mushabahat ki wajah se; مِنَ الْحُرُوفِ = Huruf se; مُدْنِي = qareeb kar dene wali.',
    bamuhawaraMeaning:
      'Asma’ ki do qismein hain: Mu’rab (asl yahi hai kyunki Amil badalne se Ism ke akhiri harf par aane wale ma’ani—Fa’iliyat, Maf’uliyat, Idafah—badalte hain) aur Mabni (jo asl ke khilaf sirf tab hota hai jab Ism Harf ke itna qareeb mushabeh ho jaye ki uska asar qubool kare).',
    aslQaidah:
      'Ism mein Bina ki 4 wujooh (Shurut-e-Shabah) Ibn Malik ne agli abyaat mein ginwai hain: (1) Shabah Wad’i (1 ya 2 harf par hona, jaise Ta’/Na’ in "Ji’tana"), (2) Shabah Ma’nawi (harf ka ma’na ada karna, chaahe maujood harf ho jaise "Mata" = Hamza/In, ya ghyr maujood harf jaise "Huna" = Isharah), (3) Shabah Isti’mali (Asma’ al-Af’al jaise "Hayhata" jo amil ban kar khud muta’assir nahi hote), (4) Shabah Iftiqari (Mawsulat jaise "Alladhi" jo hamesha Silah ke mohtaj hote hain).',
    tarkibIrab:
      'الاِسْمُ: Mubtada marfu’ bil-ibtida. مِنْهُ: Jar-Majrur hal ya khabar muqaddam. مُعْرَبٌ: Khabar marfu’. وَمَبْنِي: Ma’tuf ala Mu’rab (bila tanwin zarurat-e-she’r ki wajah se ya waqf ki niyyat se). لِشَبَهٍ: Jar-Majrur muta’alliq bi-Mabni. مِنَ الْحُرُوفِ: Sifah-e-Shabah. مُدْنِي: Sifah-e-Shabah (orig. mudnin, kasrah waqf/qafiyah ke liye).',
    ikhtilafatAndShawahid:
      'Basriyon ke nazdeek Asma’ mein asl I’rab hai aur Af’al mein asl Bina hai (Fi’l Mudari’ sirf Ism se mushabahat ki wajah se Mu’rab hota hai). Kufiyon ka ek qawl hai ki Af’al mein bhi I’rab asl hai, jisse Ibn Aqil ne radd kiya hai.',
    examQuestions: [
      'Q: Ism mabni kyun hota hai? Charon qismein (Wad’i, Ma’nawi, Isti’mali, Iftiqari) misalon ke saath likhein.',
      'Q: "Huna" aur "Alladhi" mein Harf se kis tarah ki mushabahat hai?',
      'Q: "Mabni" par Tanwin kyun nahi aaya aur "Mudni" ki Ya’ kyun sakin hui?',
    ],
  },
  {
    id: 'off-ibtida',
    part: 1,
    bookPage: 188,
    chapter: 'Al-Ibtida’ (Mubtada & Khabar)',
    baytArabic: 'مُبْتَدَأٌ زَيْدٌ وَعَاذِرٌ خَبَرْ ... إِنْ قُلْتَ زَيْدٌ عَاذِرٌ مَنِ اعْتَذَرْ',
    lafziTarjama:
      'مُبْتَدَأٌ زَيْدٌ = Zayd Mubtada hai; وَعَاذِرٌ خَبَرْ = aur Adhirun Khabar hai; إِنْ قُلْتَ = agar tum kaho; زَيْدٌ عَاذِرٌ مَنِ اعْتَذَرْ = Zayd uzr pesh karne wale ko ma’af karne wala hai.',
    bamuhawaraMeaning:
      'Ibn Malik Mubtada ki do qismon mein se pehli qism (woh Mubtada jiski Khabar hoti hai) ki misal dete hain ki agar aap kahen "Zaydun Adhirun man i’tadhara" to "Zayd" Mubtada hai aur "Adhirun" uski Khabar hai.',
    aslQaidah:
      'Mubtada ki 2 qismein hain: (1) Mubtada lahu Khabar ("Zaydun Adhirun"), (2) Mubtada lahu Fa’il / Na’ib Fa’il sadd masadd al-Khabar (yani Wasf — Ism Fa’il, Ism Maf’ul, Sifah Mushabbahah — jo Nafi ya Istifham par mu’tamad ho, jaise "A-qaimun al-Zaydani" ya "Ma mahmudun al-bukhlu").',
    tarkibIrab:
      'مُبْتَدَأٌ: Khabar muqaddam marfu’ (ya Mubtada, aur Zayd Khabar). زَيْدٌ: Mubtada mu’akhkhar (murad al-lafz). وَعَاذِرٌ خَبَرْ: Ma’tuf jumla. Misal mein: زَيْدٌ Mubtada, عَاذِرٌ Khabar (Ism Fa’il, iska fa’il Ana mustatir), مَنْ Ism Mawsul mahal-e-nasb mein Maf’ul bihi for Adhirun, اعْتَذَرَ Fi’l Madi + Huwa Fa’il = Silat al-Mawsul.',
    ikhtilafatAndShawahid:
      'Basriyon (jumhur) aur Akhfash/Kufiyon mein Wasf ke a’timad par ikhtilaf hai: Jumhur ke nazdeek Wasf ka Nafi ya Istifham par mu’tamad hona SHART hai; jabke Akhfash aur Kufiyon ke nazdeek baghair Nafi/Istifham ke bhi Wasf Mubtada ban sakta hai (jaise "Qaimun al-Zaydani"), aur Ibn Malik ne is par Akhfash ki taraf maylan dikhaya hai. Shahid: "Khayrun nahnu inda al-nasi minhum..." aur "Khalilaya ma wafin bi-ahdi...".',
    examQuestions: [
      'Q: Mubtada ki kitni qismein hain? Wasf ko Mubtada banane ke liye Basriyon aur Akhfash/Kufiyon mein kya ikhtilaf hai?',
      'Q: "A-qaimun al-Zaydani" aur "A-qaimani al-Zaydani" ke I’rab mein kya farq hai?',
    ],
  },
  {
    id: 'off-kana',
    part: 1,
    bookPage: 261,
    chapter: 'Kana wa Akhawatuha',
    baytArabic: 'تَرْفَعُ كَانَ الْمُبْتَدَا اسْمًا وَالْخَبَرْ ... تَنْصِبُهُ كَكَانَ سَيِّدًا عُمَرْ',
    lafziTarjama:
      'تَرْفَعُ كَانَ = Kana Raf’ deti hai; الْمُبْتَدَا = Mubtada ko; اسْمًا = apna Ism banakar; وَالْخَبَرْ تَنْصِبُهُ = aur Khabar ko Nasb deti hai; كَكَانَ سَيِّدًا عُمَرْ = jaise "Umar Sardar the".',
    bamuhawaraMeaning:
      'Af’al Naqisah (Kana aur uski 12 behnein) Jumla Ismiyah par dakhil hoti hain, Mubtada ko Raf’ dekar apna "Ism" aur Khabar ko Nasb dekar apni "Khabar" banati hain. Misal "Kana Sayyidan Umar" se yeh bhi dikha diya ki Khabar ka Ism par muqaddam hona jaiz hai.',
    aslQaidah:
      'Kana ki 13 behnein amal ke lihaz se 3 qismon mein banti hain: (1) Jo bila kisi shart ke amal karti hain (8: Kana, Amsa, Asbaha, Adha, Zalla, Bata, Sara, Laysa), (2) Jo Nafi / Nahi / Du’a ke baad amal karti hain (4: Zala, Bariha, Fati’a, Infakka), (3) Jo Ma Masdariyah Zarfiyah ke baad amal karti hai (1: Dama).',
    tarkibIrab:
      'تَرْفَعُ: Fi’l Mudari’ marfu’. كَانَ: Fa’il (murad al-lafz). الْمُبْتَدَا: Maf’ul bihi mansub (Alif qasr zarurat-e-she’r). اسْمًا: Hal (ya Maf’ul thani tadmin ki bina par). وَالْخَبَرْ: Mansub bi-Mahdhuf yufassiruhu ما ba’dahu (Ishtighal). تَنْصِبُهُ: Fi’l + Fa’il + Ha Damir Maf’ul. Misal: كَانَ Fi’l Madi Naqis, سَيِّدًا Khabar Kana muqaddam mansub, عُمَرْ Ism Kana mu’akhkhar marfu’ (Ghayr Munsarif: Alamiyyah + Udl).',
    ikhtilafatAndShawahid:
      '1. Kufiyon ke nazdeek Kana Ism ko Raf’ nahi deti balki Mubtada wala pehla Raf’ hi baqi rehta hai; Basriyon ke nazdeek Kana dono mein naya amal karti hai. 2. Khabar-e-Kana ko khud Kana par muqaddam karne mein ikhtilaf: Basri (Kana ke siwa baaz) jaiz maante hain, lekin Ibn Mu’ti aur Kufiyon ne "Kana" par Khabar muqaddam karne se mana kiya (halanki sahi mazhab mein "Aliman kana Zaydun" jaiz hai, albatta "Ma dama" aur "Laysa" par nahi).',
    examQuestions: [
      'Q: "Kana Sayyidan Umar" ki misal laane mein Ibn Malik ki kya hikmat hai? (2 fayde: Khabar muqaddam ka jawaz aur Umar ka ghayr munsarif hona).',
      'Q: Kya Khabar-e-Laysa ko Laysa par muqaddam karna jaiz hai? Ikhtilaf likhein.',
    ],
  },
  {
    id: 'off-inna',
    part: 1,
    bookPage: 345,
    chapter: 'Inna wa Akhawatuha',
    baytArabic: 'لِإِنَّ أَنَّ لَيْتَ لَكِنَّ لَعَلْ ... كَأَنَّ عَكْسُ مَا لِكَانَ مِنْ عَمَلْ',
    lafziTarjama:
      'لِإِنَّ أَنَّ لَيْتَ لَكِنَّ لَعَلْ كَأَنَّ = in 6 Huruf ke liye; عَكْسُ مَا لِكَانَ مِنْ عَمَلْ = Kana ke amal ka bilkul ulta amal hai.',
    bamuhawaraMeaning:
      'Inna aur uski paanch behnein (Anna, Layta, Lakinna, La’alla, Ka’anna) Jumla Ismiyah par dakhil hokar Mubtada ko Nasb (apna Ism) aur Khabar ko Raf’ (apni Khabar) deti hain — yaani Kana ka bilkul bar’aks amal karti hain.',
    aslQaidah:
      'In 6 Huruf ke ma’ani: Inna & Anna (Tawkid — nisbat ko mazbut karna), Ka’anna (Tashbih — jab Khabar jamid ho, aur Shakk/Zann — jab mushtaq/zarf ho), Lakinna (Istidrak), Layta (Tamanni — namumkin ya mushkil chiz ki aarzu), La’alla (Tarajji wa Ishfaq). Inmein Khabar Ism se pehle nahi aa sakti siwaye jab Khabar Zarf ya Jar-Majrur ho ("Inna ladayna ankalan").',
    tarkibIrab:
      'لِإِنَّ: Jar-Majrur Khabar muqaddam. أَنَّ... كَأَنَّ: Ma’tufat (bila harf atf, ya muqaddar). عَكْسُ: Mubtada mu’akhkhar marfu’, Mudaf. مَا: Ism Mawsul Mudaf ilayhi. لِكَانَ: Silah (muta’alliq bi-mahdhuf "thabata"). مِنْ عَمَلْ: Bayan li-"ma".',
    ikhtilafatAndShawahid:
      'Kufiyon ke nazdeek Inna aur uski behnein Khabar ko Raf’ nahi detin balki Mubtada ki asal Khabar wala Raf’ baqi rehta hai; Basriyon ke nazdeek Inna hi Ism ko Nasb aur Khabar ko Raf’ deti hai (kyunki Fi’l Muta’addi se mushabahat hai). Isika asar Tawabi’ bil-atf ala Ism Inna ("Inna Zaydan wa Amrun/Amran") par bhi padta hai.',
    examQuestions: [
      'Q: Hamzat-e-Inna ka Kasr kab wajib hota hai? Chhahon mawadi’ misalon ke saath likhein.',
      'Q: Basri aur Kufi ulama mein Ism Inna par Mahall ke lihaz se Raf’ ke atf mein kya ikhtilaf hai?',
    ],
  },
  {
    id: 'off-fail',
    part: 2,
    bookPage: 74,
    chapter: 'Al-Fa’il',
    baytArabic: 'الْفَاعِلُ الَّذِي كَمَرْفُوعَيْ أَتَى ... زَيْدٌ مُنِيرًا وَجْهُهُ نِعْمَ الْفَتَى',
    lafziTarjama:
      'الْفَاعِلُ = Fa’il woh ism hai; الَّذِي كَمَرْفُوعَيْ = jo un dono marfu’on ki tarah ho (jo aaye hain); أَتَى زَيْدٌ مُنِيرًا وَجْهُهُ نِعْمَ الْفَتَى = "Zayd aaya is haal mein ki uska chehra chamak raha tha, kya khoob jawan hai!".',
    bamuhawaraMeaning:
      'Ibn Malik ne ta’rif ko misal ke zariye pesh kiya: "Zaydun" (jo Fi’l Mutasarrif "Ata" ka Fa’il hai), "Wajhuhu" (jo Shabh-e-Fi’l "Muniran" ka Fa’il hai), aur "Al-Fata" (jo Fi’l Jamid "Ni’ma" ka Fa’il hai) — har woh marfu’ ism jiske aage Fi’l ya Shabh-e-Fi’l mabni lil-ma’lum ho, woh Fa’il hai.',
    aslQaidah:
      'Fa’il ke bunyadi ahkam: (1) Hamesha Marfu’ hota hai, (2) Fi’l se baad hi aata hai (muqaddam ho jaye to Mubtada ban jayega), (3) Jab Fa’il Ism Zahir Tasniyah ya Jam’ ho to Fi’l hamesha Wahid rehta hai (siwaye "Akaluni al-Baraghith" wali lughat ke).',
    tarkibIrab:
      'الْفَاعِلُ: Mubtada. الَّذِي: Khabar (ya Sifah) — Silah mahdhuf ("alladhi huwa ka-marfu’ay..."). Misal: أَتَى Fi’l Madi, زَيْدٌ Fa’il, مُنِيرًا Hal mansub (Ism Fa’il), وَجْهُهُ Fa’il for Muniran, نِعْمَ Fi’l Madi Jamid lil-Madh, الْفَتَى Fa’il marfu’ bi-Damah muqaddarah.',
    ikhtilafatAndShawahid:
      'Kufiyon ke nazdeek Fa’il ka Fi’l se pehle aana ("Zaydun qama" mein Zayd Fa’il muqaddam) jaiz hai; Basriyon ke nazdeek bilkul mana hai (woh Mubtada hoga aur Fi’l mein Damir mustatir Fa’il hogi — iska farq Tasniyah mein zahir hota hai: "Al-Zaydani qama" na ki "qama" wahid). Mashhoor Lughat "Akaluni al-Baraghith" (Ya’qub/Tayy) ka tazkirah aage ke bayt mein aata hai.',
    examQuestions: [
      'Q: Is bayt mein Ibn Malik ne ek sath 3 misalein (Ata Zaydun, Muniran Wajhuhu, Ni’ma al-Fata) kyun jama ki hain?',
      'Q: Basri aur Kufi ikhtilaf: Kya Fa’il apne Fi’l se pehle aa sakta hai? Dalail ke saath wazeh karein.',
    ],
  },
];

export function getVolumeByPart(part: number): AlfiyyahVolumeMeta {
  return ALFIYYAH_VOLUMES.find((v) => v.part === part) || ALFIYYAH_VOLUMES[0];
}

export function findMatchingChapters(query: string, partFilter?: number): AlfiyyahChapterEntry[] {
  const q = query.trim().toLowerCase();
  const pool = partFilter ? ALFIYYAH_CHAPTERS.filter((c) => c.part === partFilter) : ALFIYYAH_CHAPTERS;
  if (!q) return pool;

  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  return pool.filter((chap) => {
    const haystack = [
      chap.title,
      chap.arabicTitle,
      chap.examFocus,
      chap.sampleBaytArabic,
      chap.sampleBaytMeaning,
      ...chap.keywords,
    ]
      .join(' ')
      .toLowerCase();
    if (haystack.includes(q)) return true;
    return tokens.some((tok) => haystack.includes(tok));
  });
}
