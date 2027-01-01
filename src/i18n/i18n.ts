import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { pageTranslations } from "./pages";

const getInitialLang = (): "en" | "hi" | "bn" => {
  const hash = window.location.hash.toLowerCase();
  if (hash.startsWith("#hi")) return "hi";
  if (hash.startsWith("#bn")) return "bn";
  if (hash.startsWith("#en")) return "en";
  try {
    const saved = localStorage.getItem("agronomy_lang");
    if (saved === "hi" || saved === "bn" || saved === "en") return saved;
  } catch {
    // ignore storage errors
  }
  return "en";
};

void i18n.use(initReactI18next).init({
  lng: getInitialLang(),
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
  resources: {
    en: {
      ...pageTranslations.en,
      navbar: {
        agronomy: "Agronomy",
        dashboard: "Dashboard",
        cropAdvisor: "Crop Advisor",
        cropDoctor: "Crop Doctor",
        smartIrrigation: "Smart Irrigation",
        markets: "Markets",
        pestAndWeed: "Pest & Weed",
        calendar: "Calendar",
        farmLog: "Farm Log",
        smartFarming: "SMART FARMING",
        useGps: "Use Live GPS",
        live: "Live",
        offline: "Offline",
        liveTooltip: "Live connection active",
        offlineTooltip: "Offline — using cached data",
      },
      weatherAlert: {
        title: "Weather Alert:",
        temperature: "Temperature",
        unknownLocation: "Unknown Location",
        heavyRain:
          "Heavy rainfall (45mm+) expected within 24 hrs. Pause irrigation and secure field drainage channels.",
        moderateRain: "Moderate rainfall expected within 24 hrs. Plan field work carefully.",
        lightRain: "Light rainfall expected this week. Adjust irrigation accordingly.",
        veryLightRain: "Very light rainfall expected.",
        noRain: "No significant rainfall expected. Normal irrigation schedule applies.",
        loadingWeather: "Loading weather...",
        viewForecast: "View Forecast",
        dismiss: "Dismiss",
      },
      highlights: {
        mandihighlight: "Today's Mandi Highlight",
        highdemand: "High demand",
        moisture: "Soil Moisture Status",
        planting: "Let's start planting!",
        activeAlerts: "Active Alerts",
        rainAlert: "1 Rain Alert",
        heavyRainAlert: "Heavy Rain Alert",
        heatAlert: "Heat Stress Alert",
        dryAlert: "Dry Soil Alert",
        normalAlert: "Conditions Stable",
        loadingAlert: "Checking Weather",
        heavyRainCare: "Pause irrigation and check field drainage.",
        rainCare: "SMS alerts enabled · Adjust watering",
        heatCare: "Avoid midday field work · Hydrate crops",
        dryCare: "Check soil moisture and irrigate soon.",
        normalCare: "Continue normal crop monitoring.",
        loadingCare: "Weather data is loading.",
        nextCycleScheduled: "Next irrigation: {{crop}} on {{date}}",
        nextCycleNone: "No upcoming irrigation scheduled",
      },
      dashboard: {
        eyebrow: "ONE PLATFORM · FROM SOWING TO SELLING",
        heroTitle: "From soil to mandi rates, all in one place",
        heroDesc:
          "Agronomy helps farmers detect leaf diseases early, pick the most profitable crops for their soil and climate, automate irrigation, and track real-time market prices—in English, हिंदी, and বাংলা.",
        scanLeaf: "Scan a Leaf",
        checkMandi: "Check Mandi Prices",
        sectionTitle: "DIAGNOSE, PLAN AND SELL",
        sectionHint: "Click any card to open",
        farmCalendar: "Farm Calendar",
        farmCalendarDesc:
          "Pick your crops, schedule sowing, irrigation, spraying & harvesting dates, and export CSV/JSON.",
        openCalendar: "Open Calendar →",
        demoNotice: "Prototype data shown for demonstration",
        cards: {
          diseaseTitle: "Leaf Disease Detection",
          diseaseDesc:
            "Upload or snap a leaf photo for instant diagnosis, confidence score, and remedies.",
          advisorTitle: "Soil & Climate Crop Advisor",
          advisorDesc:
            "Adjust NPK & pH values to get top 3 crops ranked by suitability and profit.",
          weatherTitle: "Weather Alerts",
          weatherDesc:
            "5-day local forecast with heavy rain warnings and SMS alert toggle.",
          marketsTitle: "Market Price Analysis",
          marketsDesc:
            "Compare mandi price trends, profit margins, and best selling windows.",
          irrigationTitle: "Smart Irrigation",
          irrigationDesc:
            "Automated watering schedule based on soil moisture and crop growth stage.",
          pestTitle: "Pest & Weed Management",
          pestDesc:
            "Search threats and compare organic vs. chemical treatment steps safely.",
        },
      },
    },
    hi: {
      ...pageTranslations.hi,
      navbar: {
        agronomy: "एग्रोनॉमी",
        dashboard: "डैशबोर्ड",
        cropAdvisor: "फसल सलाहकार",
        cropDoctor: "फसल डॉक्टर",
        smartIrrigation: "स्मार्ट सिंचाई",
        markets: "बाजार",
        pestAndWeed: "कीट एवं खरपतवार",
        calendar: "कैलेंडर",
        farmLog: "फार्म लॉग",
        smartFarming: "स्मार्ट फार्मिंग",
        useGps: "लाइव GPS उपयोग करें",
        live: "लाइव",
        offline: "ऑफलाइन",
        liveTooltip: "लाइव कनेक्शन सक्रिय",
        offlineTooltip: "ऑफलाइन — सहेजा गया डेटा उपयोग में",
      },
      weatherAlert: {
        title: "मौसम चेतावनी:",
        temperature: "तापमान",
        unknownLocation: "अज्ञात स्थान",
        heavyRain:
          "अगले 24 घंटों में भारी वर्षा (45 मिमी+) की संभावना। सिंचाई रोकें और खेत की जल निकासी सुरक्षित करें।",
        moderateRain: "अगले 24 घंटों में मध्यम वर्षा की संभावना।",
        lightRain: "इस सप्ताह हल्की वर्षा की संभावना। सिंचाई समायोजित करें।",
        veryLightRain: "बहुत हल्की वर्षा की संभावना।",
        noRain: "कोई महत्वपूर्ण वर्षा नहीं। सामान्य सिंचाई जारी रखें।",
        loadingWeather: "मौसम लोड हो रहा है...",
        viewForecast: "पूर्वानुमान देखें",
        dismiss: "बंद करें",
      },
      highlights: {
        mandihighlight: "आज की मंडी के टॉप भाव",
        highdemand: "उच्च मांग",
        moisture: "मृदा नमी स्थिति",
        planting: "आओ पौधे लगाएँ!",
        activeAlerts: "सक्रिय अलर्ट",
        rainAlert: "1 वर्षा अलर्ट",
        heavyRainAlert: "भारी वर्षा चेतावनी",
        heatAlert: "गर्मी तनाव चेतावनी",
        dryAlert: "सूखी मिट्टी चेतावनी",
        normalAlert: "स्थिति सामान्य है",
        loadingAlert: "मौसम जाँच रहे हैं",
        heavyRainCare: "सिंचाई रोकें और जल निकासी जाँचें।",
        rainCare: "SMS अलर्ट चालू · सिंचाई समायोजित करें",
        heatCare: "दोपहर में काम टालें · फसलों में नमी रखें",
        dryCare: "मिट्टी की नमी जाँचें और सिंचाई करें।",
        normalCare: "फसलों की नियमित निगरानी जारी रखें।",
        loadingCare: "मौसम का डेटा लोड हो रहा है।",
        nextCycleScheduled: "अगली सिंचाई: {{crop}} ({{date}})",
        nextCycleNone: "कोई आगामी सिंचाई निर्धारित नहीं है",
      },
      dashboard: {
        eyebrow: "एक मंच · बुआई से बिक्री तक",
        heroTitle: "मिट्टी से मंडी भाव तक, सब एक जगह",
        heroDesc:
          "एग्रोनॉमी किसानों को पत्तियों के रोग जल्दी पहचानने, सबसे लाभकारी फसल चुनने, स्मार्ट सिंचाई और लाइव मंडी भाव देखने में मदद करता है—English, हिंदी और বাংলা में।",
        scanLeaf: "पत्ती स्कैन करें",
        checkMandi: "मंडी भाव देखें",
        sectionTitle: "निदान, योजना और बिक्री",
        sectionHint: "खोलने के लिए किसी भी कार्ड पर क्लिक करें",
        farmCalendar: "फार्म कैलेंडर",
        farmCalendarDesc:
          "अपनी फसलें चुनें, बुआई, सिंचाई, छिड़काव और कटाई का समय तय करें और CSV/JSON निर्यात करें।",
        openCalendar: "कैलेंडर खोलें →",
        demoNotice: "प्रदर्शन के लिए प्रोटोटाइप डेटा दिखाया गया है",
        cards: {
          diseaseTitle: "पत्ती रोग पहचान",
          diseaseDesc:
            "तुरंत निदान, सटीकता स्कोर और उपचार के लिए पत्ती की फोटो अपलोड करें।",
          advisorTitle: "मिट्टी एवं जलवायु फसल सलाहकार",
          advisorDesc:
            "NPK और pH मान समायोजित कर लाभ के अनुसार शीर्ष 3 फसलें जानें।",
          weatherTitle: "मौसम अलर्ट",
          weatherDesc:
            "भारी बारिश की चेतावनी और SMS अलर्ट के साथ 5-दिन का पूर्वानुमान।",
          marketsTitle: "मंडी भाव विश्लेषण",
          marketsDesc:
            "मंडी मूल्य रुझान, लाभ मार्जिन और बेचने के सही समय की तुलना करें।",
          irrigationTitle: "स्मार्ट सिंचाई",
          irrigationDesc:
            "मिट्टी की नमी और फसल अवस्था के आधार पर स्वचालित सिंचाई योजना।",
          pestTitle: "कीट एवं खरपतवार प्रबंधन",
          pestDesc:
            "समस्या खोजें और जैविक बनाम रासायनिक उपचार की सुरक्षित तुलना करें।",
        },
      },
    },
    bn: {
      ...pageTranslations.bn,
      navbar: {
        agronomy: "এগ্রোনমি",
        dashboard: "ড্যাশবোর্ড",
        cropAdvisor: "ফসল পরামর্শদাতা",
        cropDoctor: "ফসল ডাক্তার",
        smartIrrigation: "স্মার্ট সেচ",
        markets: "বাজার",
        pestAndWeed: "কীট ও আগাছা",
        calendar: "ক্যালেন্ডার",
        farmLog: "ফার্ম লগ",
        smartFarming: "স্মার্ট ফার্মিং",
        useGps: "লাইভ GPS ব্যবহার করুন",
        live: "লাইভ",
        offline: "অফলাইন",
        liveTooltip: "লাইভ সংযোগ সক্রিয়",
        offlineTooltip: "অফলাইন — সংরক্ষিত ডেটা ব্যবহার হচ্ছে",
      },
      weatherAlert: {
        title: "আবহাওয়া সতর্কতা:",
        temperature: "তাপমাত্রা",
        unknownLocation: "অজানা অবস্থান",
        heavyRain:
          "আগামী ২৪ ঘন্টায় ভারী বৃষ্টির (৪৫ মিমি+) সম্ভাবনা। সেচ বন্ধ রাখুন এবং জমির নিকাশি ব্যবস্থা পরিষ্কার রাখুন।",
        moderateRain: "আগামী ২৪ ঘন্টায় মাঝারি বৃষ্টির সম্ভাবনা।",
        lightRain: "এই সপ্তাহে হালকা বৃষ্টির সম্ভাবনা। সেচ সমন্বয় করুন।",
        veryLightRain: "খুব হালকা বৃষ্টির সম্ভাবনা।",
        noRain: "উল্লেখযোগ্য বৃষ্টির সম্ভাবনা নেই। স্বাভাবিক সেচ চালিয়ে যান।",
        loadingWeather: "আবহাওয়া লোড হচ্ছে...",
        viewForecast: "পূর্বাভাস দেখুন",
        dismiss: "বন্ধ করুন",
      },
      highlights: {
        mandihighlight: "আজকের মান্ডি হাইলাইট",
        highdemand: "উচ্চ চাহিদা",
        moisture: "মাটির আর্দ্রতা",
        planting: "চলো চাষ শুরু করি!",
        activeAlerts: "সক্রিয় সতর্কতা",
        rainAlert: "১টি বৃষ্টির সতর্কতা",
        heavyRainAlert: "ভারী বৃষ্টির সতর্কতা",
        heatAlert: "তাপপ্রবাহ সতর্কতা",
        dryAlert: "শুষ্ক মাটির সতর্কতা",
        normalAlert: "পরিস্থিতি স্বাভাবিক",
        loadingAlert: "আবহাওয়া যাচাই হচ্ছে",
        heavyRainCare: "সেচ বন্ধ করুন এবং জল নিকাশি পরীক্ষা করুন।",
        rainCare: "SMS সতর্কতা চালু · সেচ সমন্বয় করুন",
        heatCare: "দুপুরে কাজ এড়িয়ে চলুন · ফসলে আর্দ্রতা রাখুন",
        dryCare: "মাটির আর্দ্রতা দেখে শীঘ্রই সেচ দিন।",
        normalCare: "ফসলের স্বাভাবিক পর্যবেক্ষণ চালিয়ে যান।",
        loadingCare: "আবহাওয়ার তথ্য লোড হচ্ছে।",
        nextCycleScheduled: "পরবর্তী সেচ: {{crop}} ({{date}})",
        nextCycleNone: "কোনো আসন্ন সেচ নির্ধারিত নেই",
      },
      dashboard: {
        eyebrow: "একটি প্ল্যাটফর্ম · বীজ বপন থেকে বিক্রি পর্যন্ত",
        heroTitle: "মাটির স্বাস্থ্য থেকে মান্ডি দর, সব এক জায়গায়",
        heroDesc:
          "এগ্রোনমি কৃষকদের পাতার রোগ দ্রুত শনাক্ত করতে, মাটি ও আবহাওয়া অনুযায়ী লাভজনক ফসল বেছে নিতে, স্মার্ট সেচ ও বাজার দর জানতে সাহায্য করে—English, हिंदी ও বাংলা ভাষায়।",
        scanLeaf: "পাতা স্ক্যান করুন",
        checkMandi: "মান্ডি দর দেখুন",
        sectionTitle: "রোগ নির্ণয়, পরিকল্পনা ও বিক্রি",
        sectionHint: "খোলার জন্য যেকোনো কার্ডে ক্লিক করুন",
        farmCalendar: "ফার্ম ক্যালেন্ডার",
        farmCalendarDesc:
          "ফসল নির্বাচন করুন, বপন, সেচ, স্প্রে ও কাটার তারিখ সাজিয়ে CSV/JSON রপ্তানি করুন।",
        openCalendar: "ক্যালেন্ডার খুলুন →",
        demoNotice: "প্রদর্শনের জন্য প্রোটোটাইপ তথ্য দেখানো হয়েছে",
        cards: {
          diseaseTitle: "পাতার রোগ শনাক্তকরণ",
          diseaseDesc:
            "তাৎক্ষণিক রোগ নির্ণয়, নির্ভুলতা স্কোর ও প্রতিকারের জন্য পাতার ছবি আপলোড করুন।",
          advisorTitle: "মাটি ও জলবায়ু ফসল পরামর্শদাতা",
          advisorDesc:
            "NPK ও pH মান পরিবর্তন করে লাভ অনুযায়ী সেরা ৩টি ফসল দেখুন।",
          weatherTitle: "আবহাওয়া সতর্কতা",
          weatherDesc:
            "ভারী বৃষ্টির সতর্কতা ও SMS টগল সহ ৫ দিনের স্থানীয় পূর্বাভাস।",
          marketsTitle: "বাজার দর বিশ্লেষণ",
          marketsDesc:
            "মান্ডির দামের প্রবণতা, লাভের মার্জিন ও বিক্রির সেরা সময় তুলনা করুন।",
          irrigationTitle: "স্মার্ট সেচ",
          irrigationDesc:
            "মাটির আর্দ্রতা ও ফসলের পর্যায় অনুযায়ী স্বয়ংক্রিয় সেচ সূচি।",
          pestTitle: "কীট ও আগাছা ব্যবস্থাপনা",
          pestDesc:
            "কীট বা আগাছা খুঁজুন এবং জৈব বনাম রাসায়নিক প্রতিকার নিরাপদে তুলনা করুন।",
        },
      },
    },
  },
});

i18n.on("languageChanged", (lng) => {
  try {
    if (lng === "en" || lng === "hi" || lng === "bn") {
      localStorage.setItem("agronomy_lang", lng);
    }
  } catch {
    // ignore storage errors
  }
});

export default i18n;
