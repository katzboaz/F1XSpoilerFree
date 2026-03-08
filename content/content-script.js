// F1X Spoiler Free - Content Script
// Scans tweets on x.com for F1 content and hides them with fun fact placeholders.

// ---- F1 Fun Facts ----

const F1_FUN_FACTS = [
  "The first ever F1 race was held at Silverstone on May 13, 1950.",
  "F1 cars generate enough downforce to theoretically drive upside down on a ceiling at ~130 mph.",
  "An F1 steering wheel costs around $50,000-$100,000 and has over 20 buttons.",
  "F1 brakes can reach temperatures of 1,000\u00B0C (1,832\u00B0F) during heavy braking.",
  "The longest F1 race ever was the 2011 Canadian GP, lasting 4 hours and 4 minutes.",
  "Michael Schumacher holds the record for most consecutive race wins: 7 in a row.",
  "An F1 car can go from 0 to 100 mph and back to 0 in under 5 seconds.",
  "F1 drivers lose about 3-4 kg of body weight during a single race due to sweating.",
  "The average F1 pit stop takes less than 2 seconds - faster than a sneeze.",
  "F1 engines rev up to 15,000 RPM - about 5x more than a typical road car.",
  "A set of F1 tires costs around $2,700 and teams use up to 13 sets per weekend.",
  "The monocoque survival cell of an F1 car is made of carbon fiber 10x stronger than steel.",
  "F1 cars produce about 1,000 horsepower from a 1.6-liter V6 turbo-hybrid engine.",
  "During a race, F1 drivers experience up to 6G of lateral force in high-speed corners.",
  "The DRS (Drag Reduction System) can increase top speed by about 10-12 km/h.",
  "Fangio won 5 World Championships in the 1950s and his record stood for 46 years.",
  "The Monaco Grand Prix has been held since 1929, making it one of the oldest motorsport events.",
  "F1 cars have about 80,000 components - if assembled 99.9% correctly, 80 parts would be wrong.",
  "The fuel used in F1 is not regular gasoline - it must be at least 10% sustainable fuel.",
  "F1 drivers' necks must withstand forces of about 25 kg under braking.",
  "The cheapest part of an F1 car is the wooden plank under the floor, worth about $50.",
  "Ayrton Senna won 6 Monaco Grand Prix races - more than any other driver.",
  "An F1 exhaust reaches temperatures of about 950\u00B0C - hot enough to melt aluminum.",
  "F1 teams use about 1,500 people to design, build, and race just two cars.",
  "The HANS device, mandatory since 2003, has prevented numerous neck injuries in crashes.",
  "Lewis Hamilton and Michael Schumacher share the record for most World Championships at 7.",
  "F1 race suits can withstand direct flames for 11 seconds before the driver feels heat.",
  "The first night race in F1 was the 2008 Singapore Grand Prix.",
  "F1 cars can brake from 200 mph to a complete stop in about 4 seconds.",
  "Rain tires in F1 can disperse 65 liters of water per second at full speed.",
];

// ---- Keyword Configuration ----

// High-precision terms - always matched
const KEYWORDS_ALWAYS = [
  // Core F1 terms
  'F1', 'Formula\\s*1', 'Formula\\s*One', 'FormulaOne', 'Grand\\s*Prix',
  // F1-specific session terms
  'FP1', 'FP2', 'FP3', 'FIA',
  // Hashtag patterns
  '#F1', '#\\w+GP',
  // Unambiguous driver names (2025 grid)
  'Verstappen', 'Hadjar', 'Leclerc', 'Piastri', 'Antonelli',
  'Tsunoda', 'Hulkenberg', 'Bortoleto', 'Bearman', 'Doohan',
  'Norris', 'Gasly', 'Lawson', 'Ocon',
  // Unambiguous team names
  'Ferrari', 'McLaren', 'Haas\\b', 'Sauber', 'VCARB', 'Kick Sauber',
  // Race-specific terms
  'pole\\s*position', 'pit\\s*stop', 'pitstop',
  'safety\\s*car', 'checkered\\s*flag', 'chequered\\s*flag',
  'fastest\\s*lap', 'grid\\s*penalty',
  // Circuits
  'Monza', 'Silverstone', 'Spa-Francorchamps',
  'Suzuka', 'Zandvoort', 'Imola', 'Hungaroring',
  'Interlagos', 'Yas\\s*Marina', 'COTA',
  'Jeddah', 'Bahrain International Circuit',
  'Circuit de Monaco', 'Albert Park',
  'Circuit Gilles Villeneuve',
];

// Ambiguous terms - only matched during active session windows
const KEYWORDS_SESSION_ONLY = [
  // Ambiguous driver names
  'Hamilton', 'Russell', 'Alonso', 'Stroll', 'Sainz', 'Albon',
  // Ambiguous team names
  'Red\\s*Bull\\s*Racing', 'Mercedes\\s*AMG', 'Alpine\\s*F1',
  'Williams\\s*Racing', 'Aston\\s*Martin\\s*F1',
  // Generic race terms
  'podium', 'DRS', 'championship', 'world\\s*champion',
  'race\\s*winner', 'sprint\\s*race', 'qualifying',
  // Short team refs (more specific variants)
  'Red\\s*Bull', 'Aston\\s*Martin',
  // Shorter location names that could be ambiguous
  'Monaco', 'Baku', 'Bahrain', 'Spa\\b',
];

// ---- State ----

let filteringActive = false;
let sessionActive = false;
let currentRegex = null;
let observer = null;

// ---- Regex Building ----

function buildRegex(includeSessionKeywords) {
  const terms = [...KEYWORDS_ALWAYS];
  if (includeSessionKeywords) {
    terms.push(...KEYWORDS_SESSION_ONLY);
  }
  const pattern = terms
    .map(t => {
      // Hashtag terms: don't add word boundary before #
      if (t.startsWith('#')) return t;
      return `\\b${t}\\b`;
    })
    .join('|');
  return new RegExp(pattern, 'i');
}

// ---- Fun Fact Picker ----

function getRandomFact() {
  return F1_FUN_FACTS[Math.floor(Math.random() * F1_FUN_FACTS.length)];
}

// ---- DOM Filtering ----

function getTweetText(article) {
  const textEl = article.querySelector('[data-testid="tweetText"]');
  return textEl ? textEl.innerText : '';
}

function isAlreadyProcessed(container) {
  return container.dataset.f1xProcessed === 'true';
}

function hideTweet(container) {
  if (isAlreadyProcessed(container)) return;

  container.dataset.f1xProcessed = 'true';
  container.dataset.f1xHidden = 'true';

  // Store original HTML for reveal
  container.dataset.f1xOriginalHtml = container.innerHTML;

  // Create fun fact placeholder
  const placeholder = document.createElement('div');
  placeholder.className = 'f1x-placeholder';

  const factIcon = document.createElement('span');
  factIcon.className = 'f1x-icon';
  factIcon.textContent = '\uD83C\uDFCE\uFE0F'; // racing car emoji

  const factText = document.createElement('span');
  factText.className = 'f1x-fact';
  factText.textContent = getRandomFact();

  const revealLink = document.createElement('button');
  revealLink.className = 'f1x-reveal';
  revealLink.textContent = 'Click to reveal post';
  revealLink.addEventListener('click', (e) => {
    e.stopPropagation();
    revealTweet(container);
  });

  placeholder.appendChild(factIcon);
  placeholder.appendChild(factText);
  placeholder.appendChild(revealLink);

  container.innerHTML = '';
  container.appendChild(placeholder);
}

function revealTweet(container) {
  const originalHtml = container.dataset.f1xOriginalHtml;
  if (!originalHtml) return;

  container.innerHTML = originalHtml;
  container.dataset.f1xHidden = 'false';
  // Keep f1xProcessed=true so we don't re-hide on next scan
}

function revealAllTweets() {
  const hidden = document.querySelectorAll('[data-f1x-hidden="true"]');
  hidden.forEach(revealTweet);
  // Also clear all processed markers so fresh scan can work after re-enable
  const processed = document.querySelectorAll('[data-f1x-processed="true"]');
  processed.forEach(el => {
    el.dataset.f1xProcessed = 'false';
    el.dataset.f1xHidden = 'false';
  });
}

function scanAndHide(root = document) {
  if (!filteringActive || !currentRegex) return;

  const articles = root.querySelectorAll('article[data-testid="tweet"]');
  for (const article of articles) {
    const container = article.closest('div[data-testid="cellInnerDiv"]');
    if (!container || isAlreadyProcessed(container)) continue;

    const text = getTweetText(article);
    if (text && currentRegex.test(text)) {
      hideTweet(container);
    } else {
      // Mark as processed so we don't re-check
      container.dataset.f1xProcessed = 'true';
    }
  }
}

// ---- MutationObserver ----

function startObserver() {
  if (observer) return;

  observer = new MutationObserver((mutations) => {
    if (!filteringActive) return;

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        // Check if the added node is a tweet article
        if (node.matches?.('article[data-testid="tweet"]')) {
          const container = node.closest('div[data-testid="cellInnerDiv"]');
          if (container && !isAlreadyProcessed(container)) {
            const text = getTweetText(node);
            if (text && currentRegex?.test(text)) {
              hideTweet(container);
            } else {
              container.dataset.f1xProcessed = 'true';
            }
          }
        } else if (node.querySelectorAll) {
          // Scan subtree for tweets
          scanAndHide(node);
        }
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

// ---- State Management ----

function applyState(state) {
  const wasActive = filteringActive;
  filteringActive = state.filteringActive ?? false;
  sessionActive = state.sessionWindowEnd ? Date.now() < state.sessionWindowEnd : false;

  // Rebuild regex
  currentRegex = buildRegex(sessionActive);

  if (filteringActive && !wasActive) {
    // Just activated - clear old processed markers and scan
    const processed = document.querySelectorAll('[data-f1x-processed="true"]');
    processed.forEach(el => { el.dataset.f1xProcessed = 'false'; });
    scanAndHide();
  } else if (!filteringActive && wasActive) {
    // Just deactivated - reveal all hidden tweets
    revealAllTweets();
  }
}

// ---- SPA Navigation Handler ----

let lastUrl = location.href;
const urlObserver = new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    // React needs time to render new route content
    setTimeout(() => scanAndHide(), 500);
    setTimeout(() => scanAndHide(), 1500);
  }
});

// ---- Initialization ----

async function init() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
    if (response?.state) {
      applyState(response.state);
    }
  } catch (e) {
    console.warn('F1X: could not get initial state', e);
  }

  startObserver();
  urlObserver.observe(document, { subtree: true, childList: true });
}

// Listen for state updates from service worker
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'STATE_UPDATE') {
    applyState(message.state);
  }
});

init();
