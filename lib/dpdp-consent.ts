"use client";

export interface ScheduledLanguageEntry {
  code: string;
  nativeName: string;
  englishName: string;
  bannerTitle: string;
  noticeBody: string;
  acceptLabel: string;
  rejectLabel: string;
  manageLabel: string;
  withdrawLabel: string;
}

export const INDIAN_SCHEDULED_LANGUAGES: ScheduledLanguageEntry[] = [
  {
    code: "en",
    nativeName: "English",
    englishName: "English",
    bannerTitle: "Cookie Consent & DPDP Manager",
    noticeBody:
      "We use cookies & essential session storage (zero third-party ad trackers) per India's DPDP Act 2023 (S.5, S.6, S.9) & DPDP Rules 2025 (Rule 3). Explicit 18+ consent is required before saving preferences or collecting Name, Phone & Email (retained max 12 months).",
    acceptLabel: "Accept Cookies",
    rejectLabel: "Reject Cookies",
    manageLabel: "Manage Cookies",
    withdrawLabel: "Withdraw Consent",
  },
  {
    code: "as",
    nativeName: "অসমীয়া",
    englishName: "Assamese",
    bannerTitle: "কুকি সন্মতি আৰু DPDP ব্যৱস্থাপক",
    noticeBody:
      "আমি ভাৰতৰ DPDP আইন ২০২৩ (S.6) আৰু নিয়ম ২০২৫ (Rule 3) অনুসৰি কেৱল অত্যাৱশ্যকীয় সুৰক্ষা সংৰক্ষণ ব্যৱহাৰ কৰোঁ। ১৮+ বয়স নিশ্চিত কৰি স্পষ্ট সন্মতি দিয়ক।",
    acceptLabel: "সন্মতি দিয়ক",
    rejectLabel: "প্ৰত্যাখ্যান কৰক",
    manageLabel: "পছন্দ পৰিচালনা",
    withdrawLabel: "সন্মতি প্ৰত্যাহাৰ",
  },
  {
    code: "hi",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    bannerTitle: "कुकी सहमति एवं DPDP प्रबंधक",
    noticeBody:
      "हम भारत के DPDP अधिनियम 2023 (S.6) और नियम 2025 (Rule 3) के तहत केवल आवश्यक सुरक्षा स्टोरेज का उपयोग करते हैं। कृपया 18+ आयु की पुष्टि और स्पष्ट सहमति दें।",
    acceptLabel: "सभी स्वीकारें",
    rejectLabel: "अनावश्यक अस्वीकारें",
    manageLabel: "प्राथमिकताएं प्रबंधित करें",
    withdrawLabel: "सहमति वापस लें",
  },
  {
    code: "bn",
    nativeName: "বাংলা",
    englishName: "Bengali",
    bannerTitle: "কুকি সম্মতি ও DPDP ম্যানেজার",
    noticeBody:
      "ভারতের DPDP আইন ২০২৩ (S.6) ও বিধি ২০২৫ (Rule 3) অনুযায়ী আমরা কেবল প্রয়োজনীয় নিরাপত্তা স্টোরেজ ব্যবহার করি। অনুগ্রহ করে ১৮+ বয়স ও স্পষ্ট সম্মতি নিশ্চিত করুন।",
    acceptLabel: "সব গ্রহণ করুন",
    rejectLabel: "অপ্রয়োজনীয় প্রত্যাখ্যান",
    manageLabel: "পছন্দ পরিচালনা",
    withdrawLabel: "সম্মতি প্রত্যাহার",
  },
  { code: "brx", nativeName: "बड़ो", englishName: "Bodo", bannerTitle: "Cookie Consent · बड़ो", noticeBody: "DPDP Act 2023 & Rules 2025 बाहायनाय मोजां खाबु आरो सानस्रि होनाय (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "doi", nativeName: "डोगरी", englishName: "Dogri", bannerTitle: "Cookie Consent · डोगरी", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9, Rule 3) — सिर्फ ज़रूरी सुरक्षा स्टोरेज (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", bannerTitle: "કૂકી સંમતિ · Gujarati", noticeBody: "ભારતના DPDP એક્ટ 2023 (S.6, S.9) અને નિયમ 2025 મુજબ ફક્ત આવશ્યક સુરક્ષા સ્ટોરેજ વપરાય છે (18+).", acceptLabel: "સ્વીકારો", rejectLabel: "નકારો", manageLabel: "પસંદગીઓ", withdrawLabel: "સંમતિ પાછી ખેંચો" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", bannerTitle: "ಕುಕೀ ಸಮ್ಮತಿ · Kannada", noticeBody: "ಭಾರತದ DPDP ಕಾಯಿದೆ 2023 (S.6, S.9) ಮತ್ತು ನಿಯಮ 2025 ಅಡಿಯಲ್ಲಿ ಅಗತ್ಯ ಭದ್ರತಾ ಸಂಗ್ರಹ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ (18+).", acceptLabel: "ಒಪ್ಪಿಕೊಳ್ಳಿ", rejectLabel: "ತಿರಸ್ಕರಿಸಿ", manageLabel: "ನಿರ್ವಹಿಸಿ", withdrawLabel: "ಸಮ್ಮತಿ ಹಿಂಪಡೆಯಿರಿ" },
  { code: "ks", nativeName: "कॉशुर / کٲشُر", englishName: "Kashmiri", bannerTitle: "Cookie Consent · Kashmiri", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9) — صرف ضروری سکیورٹی اسٹوریج۔", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "kok", nativeName: "कोंकणी", englishName: "Konkani", bannerTitle: "Cookie Consent · कोंकणी", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9) प्रमाणे फक्त गरजेचे सुरक्षा स्टोरेज वापरले जाते (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "mai", nativeName: "मैथिली", englishName: "Maithili", bannerTitle: "Cookie Consent · मैथिली", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9) केर अनुसार केवल आवश्यक सुरक्षा स्टोरेज के उपयोग होइत अछि (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", bannerTitle: "കുക്കി സമ്മതം · Malayalam", noticeBody: "ഇന്ത്യയുടെ DPDP നിയമം 2023 (S.6, S.9) അനുസരിച്ച് സുരക്ഷാ സ്റ്റോറേജ് മാത്രം ഉപയോഗിക്കുന്നു (18+).", acceptLabel: "അംഗീകരിക്കുക", rejectLabel: "നിരസിക്കുക", manageLabel: "ക്രമീകരിക്കുക", withdrawLabel: "സമ്മതം പിൻവലിക്കുക" },
  { code: "mni", nativeName: "মৈতৈলোন্", englishName: "Manipuri", bannerTitle: "Cookie Consent · মৈতৈলোন্", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9) মখাদা তঙাইফদবা সিক্যুরিতি স্তোরেজ খক্তমক শিজিন্নৈ (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", bannerTitle: "कुकी संमती · Marathi", noticeBody: "भारताच्या DPDP कायदा 2023 (S.6, S.9) व नियम 2025 नुसार केवळ आवश्यक सुरक्षा स्टोरेज वापरले जाते (18+).", acceptLabel: "स्वीकारा", rejectLabel: "नाकारा", manageLabel: "व्यवस्थापित करा", withdrawLabel: "संमती मागे घ्या" },
  { code: "ne", nativeName: "नेपाली", englishName: "Nepali", bannerTitle: "कुकी सहमति · नेपाली", noticeBody: "भारतको DPDP ऐन 2023 (S.6, S.9) र नियम 2025 अनुसार आवश्यक सुरक्षा स्टोरेज मात्र प्रयोग गरिन्छ (18+).", acceptLabel: "स्वीकार गर्नुहोस्", rejectLabel: "अस्वीकार गर्नुहोस्", manageLabel: "व्यवस्थापन गर्नुहोस्", withdrawLabel: "सहमति फिर्ता" },
  { code: "or", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", bannerTitle: "କୁକି ସମ୍ମତି · Odia", noticeBody: "ଭାରତର DPDP ଆଇନ 2023 (S.6, S.9) ଏବଂ ନିୟମ 2025 ଅନୁଯାୟୀ କେବଳ ଆବଶ୍ୟକ ସୁରକ୍ଷା ଷ୍ଟୋରେଜ୍ ବ୍ୟବହୃତ ହୁଏ (18+).", acceptLabel: "ଗ୍ରହଣ କରନ୍ତୁ", rejectLabel: "ପ୍ରତ୍ୟାଖ୍ୟାନ", manageLabel: "ପରିଚାଳନା", withdrawLabel: "ସମ୍ମତି ପ୍ରତ୍ୟାହାର" },
  { code: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", bannerTitle: "ਕੂਕੀ ਸਹਿਮਤੀ · Punjabi", noticeBody: "ਭਾਰਤ ਦੇ DPDP ਐਕਟ 2023 (S.6, S.9) ਅਤੇ ਨਿਯਮ 2025 ਅਨੁਸਾਰ ਕੇਵਲ ਜ਼ਰੂਰੀ ਸੁਰੱਖਿਆ ਸਟੋਰੇਜ ਵਰਤੀ ਜਾਂਦੀ ਹੈ (18+).", acceptLabel: "ਸਵੀਕਾਰ ਕਰੋ", rejectLabel: "ਅਸਵੀਕਾਰ ਕਰੋ", manageLabel: "ਪ੍ਰਬੰਧਨ ਕਰੋ", withdrawLabel: "ਸਹਿਮਤੀ ਵਾਪਸ" },
  { code: "sa", nativeName: "संस्कृतम्", englishName: "Sanskrit", bannerTitle: "सहमतिप्रबन्धकः · संस्कृतम्", noticeBody: "भारतस्य DPDP विधानम् २०२३ (S.6, S.9) अनुसारं केवलम् आवश्यकः सुरक्षा-सञ्चयः प्रयुज्यते (18+).", acceptLabel: "स्वीकुरु", rejectLabel: "निराकरु", manageLabel: "प्रबन्धनम्", withdrawLabel: "सहमतिप्रत्याहारः" },
  { code: "sat", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", englishName: "Santali", bannerTitle: "Cookie Consent · Santali", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9) ᱞᱮᱠᱟᱛᱮ ᱠᱷᱟᱹᱞᱤ ᱞᱟᱹᱠᱛᱤᱭᱟᱱ ᱥᱩᱨᱚᱠᱷᱟ ᱥᱴᱚᱨᱮᱡᱽ ᱵᱮᱵᱷᱟᱨᱚᱜ ᱠᱟᱱᱟ (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "sd", nativeName: "سنڌي / सिन्धी", englishName: "Sindhi", bannerTitle: "Cookie Consent · सिन्धी", noticeBody: "DPDP Act 2023 & Rules 2025 (S.6, S.9) مطابق صرف ضروري سيڪيورٽي اسٽوريج استعمال ٿئي ٿي (18+).", acceptLabel: "Accept Cookies", rejectLabel: "Reject Cookies", manageLabel: "Manage Cookies", withdrawLabel: "Withdraw Consent" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", bannerTitle: "குக்கீ ஒப்புதல் · Tamil", noticeBody: "இந்திய DPDP சட்டம் 2023 (S.6, S.9) மற்றும் விதி 2025-ன் படி அத்தியாவசிய பாதுகாப்பு சேமிப்பகம் மட்டுமே பயன்படுத்தப்படுகிறது (18+).", acceptLabel: "ஏற்றுக்கொள்", rejectLabel: "நிராகரி", manageLabel: "நிர்வகி", withdrawLabel: "ஒப்புதலைத் திரும்பப் பெறு" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", bannerTitle: "కుకీ సమ్మతి · Telugu", noticeBody: "భారత DPDP చట్టం 2023 (S.6, S.9) మరియు నియమం 2025 ప్రకారం అవసరమైన భద్రతా నిల్వ మాత్రమే ఉపయోగించబడుతుంది (18+).", acceptLabel: "అంగీకరించు", rejectLabel: "తిరస్కరించు", manageLabel: "నిర్వహించు", withdrawLabel: "సమ్మతి ఉపసంహరించు" },
  { code: "ur", nativeName: "اردو", englishName: "Urdu", bannerTitle: "کوکی رضامندی · Urdu", noticeBody: "ہندوستان کے DPDP ایکٹ 2023 (S.6, S.9) اور رول 2025 کے تحت صرف ضروری سیکیورٹی اسٹوریج استعمال ہوتا ہے (18+).", acceptLabel: "قبول کریں", rejectLabel: "مسترد کریں", manageLabel: "ترتیبات دیکھیں", withdrawLabel: "رضامندی واپس لیں" },
];

export interface DpdpConsentState {
  version: "dpdp-2023-rules-2025-r3";
  receiptId: string;
  decidedAt: string;
  language: string;
  ageGroup: "18+" | "under-18";
  strictlyNecessary: true;
  functional3dAndOffline: boolean;
  buyerCommunications: boolean;
  withdrawn: boolean;
  parentalConsentVerified?: boolean;
  parentalContactEmail?: string;
}

export const DPDP_CMP_STORAGE_KEY = "rashi_dpdp_consent_v2";
export const DPDP_LEGACY_STORAGE_KEY = "rashi_dpdp_notice_ack_v1";
export const DPDP_OPEN_CMP_EVENT = "rashi:open-cmp";
export const DPDP_CMP_UPDATED_EVENT = "rashi:cmp-updated";

function generateReceiptId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8).toUpperCase()
      : Math.random().toString(36).slice(2, 10).toUpperCase();
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `RSH-CMP-${ymd}-${rand}`;
}

export function readDpdpConsent(): DpdpConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DPDP_CMP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DpdpConsentState>;
      if (parsed && typeof parsed === "object" && parsed.receiptId) {
        return {
          version: "dpdp-2023-rules-2025-r3",
          receiptId: String(parsed.receiptId),
          decidedAt: String(parsed.decidedAt || new Date().toISOString()),
          language: String(parsed.language || "en"),
          ageGroup: parsed.ageGroup === "under-18" ? "under-18" : "18+",
          strictlyNecessary: true,
          functional3dAndOffline: Boolean(parsed.functional3dAndOffline),
          buyerCommunications: Boolean(parsed.buyerCommunications),
          withdrawn: Boolean(parsed.withdrawn),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDpdpConsent(prefs: {
  language?: string;
  ageGroup?: "18+" | "under-18";
  functional3dAndOffline: boolean;
  buyerCommunications: boolean;
  withdrawn?: boolean;
  parentalContactEmail?: string;
}): DpdpConsentState {
  const isMinor = prefs.ageGroup === "under-18";
  const next: DpdpConsentState = {
    version: "dpdp-2023-rules-2025-r3",
    receiptId: generateReceiptId(),
    decidedAt: new Date().toISOString(),
    language: prefs.language || "en",
    ageGroup: isMinor ? "under-18" : "18+",
    strictlyNecessary: true,
    // DPDP Section 9: Zero behavioral/optional tracking for minors without verifiable parental consent
    functional3dAndOffline: isMinor ? false : prefs.functional3dAndOffline,
    buyerCommunications: isMinor ? false : prefs.buyerCommunications,
    withdrawn: Boolean(prefs.withdrawn),
    parentalContactEmail: isMinor ? prefs.parentalContactEmail : undefined,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DPDP_CMP_STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem(DPDP_LEGACY_STORAGE_KEY, next.withdrawn ? "withdrawn" : "1");
      if (typeof document !== "undefined") {
        const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
        const cookieVal = encodeURIComponent(
          `${next.receiptId}|${next.language}|${next.ageGroup}|${next.withdrawn ? "withdrawn" : "active"}`
        );
        document.cookie = `${DPDP_CMP_STORAGE_KEY}=${cookieVal}; Path=/; Max-Age=31536000; SameSite=Lax${secureAttr}`;
      }
      window.dispatchEvent(new CustomEvent(DPDP_CMP_UPDATED_EVENT, { detail: next }));
    } catch {
      // ignore quota/private mode errors
    }
  }
  return next;
}

export function withdrawDpdpConsent(): DpdpConsentState {
  return saveDpdpConsent({
    functional3dAndOffline: false,
    buyerCommunications: false,
    withdrawn: true,
  });
}

export function openDpdpConsentManager() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DPDP_OPEN_CMP_EVENT));
  }
}
