// Fixed FAQ answers. When the site facts behind one change, a test names the topic: re-read that answer,
// then run npm run faq:stamp.
export interface FaqItem { id: string; topic: string; lang: 'en' | 'bn'; q: string; a: string; url: string }

export const FAQ: FaqItem[] = [
  {
    "id": "who-en",
    "topic": "who",
    "lang": "en",
    "q": "Who is MD Hredoy Mesha?",
    "a": "MD Hredoy Mesha is a data and IT professional and independent researcher, based between Helsinki, Finland and Dhaka, Bangladesh. He led multiple fundraising field teams and built KPI and location-analysis tools at UNICEF Finland, supported Barclays staff through HCL Technologies' service desk, and assisted research at Åbo Akademi University. He holds a Master's in Governance of Digitalisation.",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "who-bn",
    "topic": "who",
    "lang": "bn",
    "q": "হৃদয় মিশা কে?",
    "a": "MD Hredoy Mesha (হৃদয় মিশা) একজন ডেটা ও আইটি পেশাজীবী এবং স্বাধীন গবেষক। তিনি হেলসিঙ্কি (ফিনল্যান্ড) ও ঢাকার মধ্যে অবস্থান করে কাজ করেন। ইউনিসেফ ফিনল্যান্ডে তিনি একাধিক মাঠপর্যায়ের ফান্ডরেইজিং টিমের নেতৃত্ব দিয়েছেন এবং KPI ও location অ্যানালিসিসের টুল বানিয়েছেন, HCL Technologies-এর সার্ভিস ডেস্কে Barclays-এর কর্মীদের আইটি সহায়তা দিয়েছেন, আর আবো আকাদেমি বিশ্ববিদ্যালয়ে গবেষণায় সহায়তা করেছেন। তাঁর Governance of Digitalisation বিষয়ে স্নাতকোত্তর ডিগ্রি আছে।",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "contact-en",
    "topic": "contact",
    "lang": "en",
    "q": "How can I contact him?",
    "a": "Use the contact form on the site, or e-mail md.hredoy.mesha@gmail.com. The same form also takes anonymous notes. His public profiles: LinkedIn https://www.linkedin.com/in/meshahredoy/, GitHub https://github.com/hredoymesha and ORCID https://orcid.org/0009-0007-6584-4617.",
    "url": "https://hredoymesha.com/#contact"
  },
  {
    "id": "contact-bn",
    "topic": "contact",
    "lang": "bn",
    "q": "ওনার সাথে কীভাবে যোগাযোগ করব?",
    "a": "সাইটের contact form দিয়ে, অথবা md.hredoy.mesha@gmail.com ঠিকানায় ইমেইল করে যোগাযোগ করতে পারেন। একই form দিয়ে নাম ছাড়া (anonymous) বার্তাও পাঠানো যায়। প্রোফাইল: LinkedIn https://www.linkedin.com/in/meshahredoy/, GitHub https://github.com/hredoymesha, ORCID https://orcid.org/0009-0007-6584-4617।",
    "url": "https://hredoymesha.com/#contact"
  },
  {
    "id": "cv-en",
    "topic": "cv",
    "lang": "en",
    "q": "Can I see his CV?",
    "a": "He has a Professional CV and an Academic CV. Both open in Google Drive; if you have no access, request access in Google Drive. You can also ask for a CV, with a short reason, using the \"Request a CV by form\" form on the home page.",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "cv-bn",
    "topic": "cv",
    "lang": "bn",
    "q": "ওনার সিভি কোথায় পাব?",
    "a": "তাঁর দুটো সিভি আছে: Professional CV আর Academic CV। দুটোই Google Drive-এ খোলে; access না থাকলে Google Drive-এই access চাইতে পারেন। হোম পেজের \"Request a CV by form\" ফর্মে ছোট একটা কারণ লিখেও সিভি চাওয়া যায়।",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "research-en",
    "topic": "research",
    "lang": "en",
    "q": "What does he research?",
    "a": "His research interests are AI and automation in European labour markets (job outcomes, task changes, worker adaptation); AI in local government (accountability, transparency, public-sector governance); international talent in Finland (attraction, retention, labour-market integration); and algorithmic management and responsible digital transformation.",
    "url": "https://hredoymesha.com/#about"
  },
  {
    "id": "research-bn",
    "topic": "research",
    "lang": "bn",
    "q": "উনি কী নিয়ে গবেষণা করেন?",
    "a": "তাঁর গবেষণার আগ্রহ: ইউরোপের শ্রমবাজারে কৃত্রিম বুদ্ধিমত্তা (AI) ও স্বয়ংক্রিয় প্রযুক্তির প্রভাব; স্থানীয় সরকারে AI-এর স্বচ্ছ ও জবাবদিহিমূলক ব্যবহার; ফিনল্যান্ডে আন্তর্জাতিক দক্ষ জনশক্তিকে আকৃষ্ট করা ও ধরে রাখা; আর algorithmic management ও দায়িত্বশীল ডিজিটাল রূপান্তর।",
    "url": "https://hredoymesha.com/#about"
  },
  {
    "id": "publications-en",
    "topic": "publications",
    "lang": "en",
    "q": "What has he published?",
    "a": "His published work is on public security in Bangladesh: GDN Working Paper No. 121, \"Crime and Public Security in Bangladesh: September 2024–June 2026\" (2026); a report on Zenodo, \"Deteriorating Public Security and Law and Order in Bangladesh\" (2026); a Bengali preprint on Zenodo, \"Perceptions at the Moment of Death — a Qualitative Analysis\" (2026); and an opinion piece in Dhaka Opinion Magazine, \"Dhaka knows exactly who is extorting it\" (2026). A working paper on extortion statistics and two scoping reviews are in progress.",
    "url": "https://hredoymesha.com/#research"
  },
  {
    "id": "publications-bn",
    "topic": "publications",
    "lang": "bn",
    "q": "ওনার কী কী প্রকাশনা আছে?",
    "a": "প্রকাশিত কাজগুলো মূলত বাংলাদেশের জননিরাপত্তা নিয়ে: GDN Working Paper No. 121 \"Crime and Public Security in Bangladesh: September 2024–June 2026\" (২০২৬); Zenodo-তে রিপোর্ট \"Deteriorating Public Security and Law and Order in Bangladesh\" (২০২৬); Zenodo-তে বাংলা preprint \"মৃত্যুর মুহূর্তের উপলব্ধি — বাংলাদেশের ধর্মীয় ও সামাজিক প্রেক্ষাপটে একটি গুণগত বিশ্লেষণ\" (২০২৬); আর Dhaka Opinion Magazine-এ মতামত লেখা \"Dhaka knows exactly who is extorting it\" (২০২৬)। চাঁদাবাজির পরিসংখ্যান নিয়ে একটা working paper আর দুটো scoping review এখন লেখা চলছে।",
    "url": "https://hredoymesha.com/#research"
  },
  {
    "id": "experience-en",
    "topic": "experience",
    "lang": "en",
    "q": "Where has he worked?",
    "a": "Independent Researcher (Helsinki, 2025 – now); Technical Consultant, project-based, at Hawk-Eye Innovations (Sony Group) at selected live UEFA matches (2025, event-based); F2F Team Leader at UNICEF Finland (Feb 2023 – Nov 2024); Research Assistant intern at Åbo Akademi University (Jul – Sep 2022); IT Analyst on the service desk at HCL Technologies, supporting Barclays staff (Vilnius, Jun – Sep 2021); and Assistant Supervisor at M/S Nafisha Enterprise (Dhaka, Jan 2014 – Apr 2016).",
    "url": "https://hredoymesha.com/#experience"
  },
  {
    "id": "experience-bn",
    "topic": "experience",
    "lang": "bn",
    "q": "উনি কোথায় কোথায় কাজ করেছেন?",
    "a": "স্বাধীন গবেষক (হেলসিঙ্কি, ২০২৫ থেকে এখন); Hawk-Eye Innovations (Sony Group)-এ প্রকল্পভিত্তিক Technical Consultant, নির্বাচিত কিছু লাইভ UEFA ম্যাচে (২০২৫, অনুষ্ঠানভিত্তিক); ইউনিসেফ ফিনল্যান্ডে F2F Team Leader (ফেব্রুয়ারি ২০২৩ – নভেম্বর ২০২৪); আবো আকাদেমি বিশ্ববিদ্যালয়ে Research Assistant ইন্টার্ন (জুলাই – সেপ্টেম্বর ২০২২); HCL Technologies-এ সার্ভিস ডেস্কের IT Analyst, Barclays-এর কর্মীদের সহায়তা (ভিলনিয়াস, জুন – সেপ্টেম্বর ২০২১); আর M/S Nafisha Enterprise-এ Assistant Supervisor (ঢাকা, জানুয়ারি ২০১৪ – এপ্রিল ২০১৬)।",
    "url": "https://hredoymesha.com/#experience"
  },
  {
    "id": "education-en",
    "topic": "education",
    "lang": "en",
    "q": "What did he study?",
    "a": "A Master's in Governance of Digitalisation at Åbo Akademi University, Turku, Finland (2021 – 2023). Before that, a Bachelor of Business Administration at Vytautas Magnus University, Vilnius, Lithuania (2016 – 2020).",
    "url": "https://hredoymesha.com/#education"
  },
  {
    "id": "education-bn",
    "topic": "education",
    "lang": "bn",
    "q": "উনি কী পড়াশোনা করেছেন?",
    "a": "আবো আকাদেমি বিশ্ববিদ্যালয়, তুর্কু, ফিনল্যান্ড থেকে Governance of Digitalisation বিষয়ে স্নাতকোত্তর (২০২১ – ২০২৩)। তার আগে ভিটাউটাস ম্যাগনাস বিশ্ববিদ্যালয়, ভিলনিয়াস, লিথুয়ানিয়া থেকে BBA (২০১৬ – ২০২০)।",
    "url": "https://hredoymesha.com/#education"
  },
  {
    "id": "skills-en",
    "topic": "skills",
    "lang": "en",
    "q": "What are his skills?",
    "a": "Programming and data: Python, Pandas, NumPy, Matplotlib, Seaborn, SQL, Power BI, Excel. Analytics: data cleaning, statistical analysis, visualisation, KPI development, performance reporting, location analysis. Research: systematic and scoping reviews, qualitative and thematic analysis, literature review, academic writing. IT: support, service desk, troubleshooting, ticketing, project management, team leadership, basic Linux. Web: HTML, CSS, JavaScript, Git and GitHub, Chrome extensions (Manifest V3). Languages: Bengali (native), English (fluent), Finnish (basic).",
    "url": "https://hredoymesha.com/#skills"
  },
  {
    "id": "skills-bn",
    "topic": "skills",
    "lang": "bn",
    "q": "ওনার দক্ষতা কী কী?",
    "a": "প্রোগ্রামিং ও ডেটা: Python, Pandas, NumPy, Matplotlib, Seaborn, SQL, Power BI, Excel। অ্যানালিটিক্স: ডেটা পরিষ্কার করা, পরিসংখ্যানিক বিশ্লেষণ, ভিজুয়ালাইজেশন, KPI তৈরি, পারফরম্যান্স রিপোর্টিং, location অ্যানালিসিস। গবেষণা: systematic ও scoping review, গুণগত ও thematic বিশ্লেষণ, literature review, একাডেমিক লেখা। আইটি: সাপোর্ট, সার্ভিস ডেস্ক, সমস্যা সমাধান, টিকেটিং, প্রজেক্ট ম্যানেজমেন্ট, টিম পরিচালনা, Linux-এ প্রাথমিক ধারণা। ওয়েব: HTML, CSS, JavaScript, Git ও GitHub, Chrome extension (Manifest V3)। ভাষা: বাংলা (মাতৃভাষা), ইংরেজি (সাবলীল), ফিনিশ (প্রাথমিক)।",
    "url": "https://hredoymesha.com/#skills"
  },
  {
    "id": "projects-en",
    "topic": "projects",
    "lang": "en",
    "q": "What projects has he built?",
    "a": "ERP BD, business software for shops, pharmacies, restaurants and wholesalers in Bangladesh (in development: website builder built, app builder in progress, AI assistant planned); DevForge, a privacy-first Chrome extension for inspecting and editing web interfaces; Personal Assistant, a local-first Android and web app for tasks, money, bills and shared mess accounts (testing preview); a Retail Operations Dashboard in Excel; and Fundraising KPI Analysis, a Python toolkit that turns fundraising activity logs into KPI reports (built and tested on sample data). All of them except Personal Assistant have case studies on the site.",
    "url": "https://hredoymesha.com/#work"
  },
  {
    "id": "projects-bn",
    "topic": "projects",
    "lang": "bn",
    "q": "উনি কী কী প্রজেক্ট বানিয়েছেন?",
    "a": "ERP BD: বাংলাদেশের দোকান, ফার্মেসি, রেস্টুরেন্ট ও পাইকারি ব্যবসার জন্য সফটওয়্যার (তৈরি চলছে; website builder তৈরি, app builder তৈরি হচ্ছে, AI সহকারী পরিকল্পনায়); DevForge: ওয়েব পেজ পরীক্ষা ও এডিট করার privacy-first Chrome extension; Personal Assistant: কাজ, টাকা, মাসিক বিল আর মেসের হিসাব রাখার local-first Android ও ওয়েব অ্যাপ (testing preview); Excel-এ Retail Operations Dashboard; আর Fundraising KPI Analysis: ফান্ডরেইজিং-এর কাজের তথ্য থেকে KPI রিপোর্ট বানানোর Python toolkit (নমুনা ডেটায় তৈরি ও পরীক্ষিত)। Personal Assistant ছাড়া বাকিগুলোর case study সাইটে আছে।",
    "url": "https://hredoymesha.com/#work"
  },
  {
    "id": "location-en",
    "topic": "location",
    "lang": "en",
    "q": "Where is he based?",
    "a": "He is based between Helsinki, Finland and Dhaka, Bangladesh.",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "location-bn",
    "topic": "location",
    "lang": "bn",
    "q": "উনি কোথায় থাকেন?",
    "a": "তিনি হেলসিঙ্কি (ফিনল্যান্ড) আর ঢাকা (বাংলাদেশ), এই দুই জায়গার মধ্যে অবস্থান করে কাজ করেন।",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "hiring-en",
    "topic": "hiring",
    "lang": "en",
    "q": "Is he open to job offers or a PhD?",
    "a": "Yes. He is open to data, IT and research roles, and to doctoral collaboration. He is preparing doctoral applications. The contact form on the site is the best way to reach him.",
    "url": "https://hredoymesha.com/#top"
  },
  {
    "id": "hiring-bn",
    "topic": "hiring",
    "lang": "bn",
    "q": "উনি কি চাকরি বা পিএইচডির জন্য আগ্রহী?",
    "a": "হ্যাঁ। তিনি ডেটা, আইটি ও গবেষণা বিষয়ক কাজ এবং ডক্টরাল (পিএইচডি) গবেষণার সুযোগ, দুটোর জন্যই আগ্রহী। এখন তিনি ডক্টরাল আবেদনের প্রস্তুতি নিচ্ছেন। যোগাযোগের জন্য সাইটের contact form ব্যবহার করুন।",
    "url": "https://hredoymesha.com/#top"
  }
];
