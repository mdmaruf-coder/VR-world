// Easily customize your letters here — or click the pencil button inside the app
// to edit, save, and copy a shareable link with your personalized messages!

const DEFAULT_CONTENT = {
  letterbox: {
    badge: 'From the Old Letterbox',
    title: 'লক্ষ্মী আমার,',
    body: `Happy new year dear ❤️
আরো একটা নতুন বছরে আমরা একসাথে। দোয়া করি যেন তোমার সব মনের ইচ্ছা পূরণ হয়। এই বছর তোমাকে অনেক জ্বালাইছি। In sha Allah আগামী বছরও জ্বালাবো। Hehe. না জেনে অনেক কষ্ট দিয়ে ফেলছি তোমাকে। সেগুলোর জন্য অনেক অনেক sorry. ইচ্ছা করে করি নি এমন।
Ummahh
I love youu sooo much shupti ❤️
আমার প্রিয়তমা স্ত্রী 😌❤️
Again,`,
    signoff: 'Happy new year sweetheart 😘',
  },
  hummingbirds: [
    {
      badge: 'Hummingbird Note · 1',
      title: 'I’m Sorry',
      body: 'যেকোনো ভুল বা কষ্টের জন্য আমি সত্যিই আন্তরিকভাবে দুঃখিত। তোমার হাসিটা আমার কাছে সবথেকে মূল্যবান।',
      signoff: '— With all my heart',
    },
    {
      badge: 'Hummingbird Note · 2',
      title: 'My Safe Place',
      body: 'No matter how far we walk in this world, standing beneath this quiet tree with you will always feel like home.',
      signoff: '— Always yours',
    },
    {
      badge: 'Hummingbird Note · 3',
      title: 'Thank You',
      body: 'আমার প্রতিটি দিনকে এই টিউলিপ বাগানের মতো রঙিন করে তোলার জন্য তোমাকে অনেক অনেক ধন্যবাদ।',
      signoff: '— Forever grateful',
    },
    {
      badge: 'Hummingbird Note · 4',
      title: 'My Promise',
      body: 'In 2027 and every year after, I promise more patience, softer words, longer hugs, and endless care for your heart.',
      signoff: '— I promise',
    },
    {
      badge: 'Hummingbird Note · 5',
      title: 'Just Like Butterflies',
      body: 'এই প্রজাপতিগুলোর মতোই আমার সব ভালোলাগা আর স্বপ্ন সারাক্ষণ শুধু তোমার চারপাশেই ঘোরে।',
      signoff: '— Yours truly',
    },
    {
      badge: 'Hummingbird Note · 6',
      title: 'Happy New Year 2027',
      body: 'May our new year shine like the shooting stars across tonight’s sky. Open the old letterbox under the giant tree whenever you want to read my main letter. ♥',
      signoff: '— Happy 2027, my love',
    },
  ],
};

const STORAGE_KEY = 'tulip_garden_letters_v2';

function decodeBase64Unicode(str) {
  const binary = atob(str);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeBase64Unicode(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_CONTENT));
}

export function loadLetters() {
  // 1. Check URL hash (#letters=...) so shared personalized links open with his real words
  try {
    const hash = window.location.hash || '';
    const match = hash.match(/letters=([^&]+)/);
    if (match && match[1]) {
      const parsed = JSON.parse(decodeBase64Unicode(decodeURIComponent(match[1])));
      if (parsed && parsed.letterbox && Array.isArray(parsed.hummingbirds)) {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed hash
  }

  // 2. Check localStorage
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.letterbox && Array.isArray(parsed.hummingbirds) && parsed.hummingbirds.length === 6) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }

  return cloneDefault();
}

export function saveLetters(content) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildShareUrl(content) {
  const encoded = encodeURIComponent(encodeBase64Unicode(JSON.stringify(content)));
  const url = new URL(window.location.href);
  url.hash = `letters=${encoded}`;
  return url.toString();
}
