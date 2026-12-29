// The English Snowball stemmer (Porter2). It gives related words the same stem: "scraping" and "scraped" give "scrape".
// The steps follow https://github.com/snowballstem/snowball/blob/master/algorithms/english.sbl
// The input is one word in lowercase. The steps for apostrophes are not here, because the index has none.
window.stem = (function () {
  const EXCEPTIONS = new Map(Object.entries({
    skis: 'ski', skies: 'sky', idly: 'idl', gently: 'gentl', ugly: 'ugli', early: 'earli', only: 'onli', singly: 'singl',
    sky: 'sky', news: 'news', howe: 'howe', atlas: 'atlas', cosmos: 'cosmos', bias: 'bias', andes: 'andes',
  }));

  // The step replaces the longest suffix that the word has.
  const STEP_2 = {
    tional: 'tion', enci: 'ence', anci: 'ance', abli: 'able', entli: 'ent', izer: 'ize', ization: 'ize',
    ational: 'ate', ation: 'ate', ator: 'ate', alism: 'al', aliti: 'al', alli: 'al', fulness: 'ful',
    ousli: 'ous', ousness: 'ous', iveness: 'ive', iviti: 'ive', biliti: 'ble', bli: 'ble',
    ogist: 'og', ogi: 'og', fulli: 'ful', lessli: 'less', li: '',
  };
  const STEP_3 = {
    tional: 'tion', ational: 'ate', alize: 'al', icate: 'ic', iciti: 'ic', ical: 'ic', ful: '', ness: '', ative: '',
  };
  const STEP_4 = Object.fromEntries(['al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant', 'ement', 'ment', 'ent',
    'ism', 'ate', 'iti', 'ous', 'ive', 'ize', 'ion'].map((suffix) => [suffix, '']));

  // A regular expression finds the first position that matches, and thus the longest suffix.
  const suffixPattern = (step) => new RegExp(`(?:${Object.keys(step).join('|')})$`);
  const STEP_2_PATTERN = suffixPattern(STEP_2);
  const STEP_3_PATTERN = suffixPattern(STEP_3);
  const STEP_4_PATTERN = suffixPattern(STEP_4);

  // "Y" is a consonant and "y" is a vowel.
  const VOWEL = /[aeiouy]/;
  const SHORT_SYLLABLE = /[^aeiouy][aeiouy][^aeiouywxY]$|^[aeiouy][^aeiouy]$|past$/;
  const REGION_1_EXCEPTION = /^(?:gener|commun|arsen|past|univers|later|emerg|organ|inter)/;

  // The position after the first consonant that follows a vowel.
  function regionStart(word, from) {
    const match = /[aeiouy][^aeiouy]/.exec(word.slice(from));
    return match ? from + match.index + 2 : word.length;
  }

  function step1a(word) {
    if (word.endsWith('sses')) return word.slice(0, -2);
    if (/ie[ds]$/.test(word)) return word.slice(0, word.length > 4 ? -2 : -1);
    // Remove the "s" only if there is a vowel before the previous letter. "gas" keeps it, and "gaps" does not.
    const isPlural = /[^us]s$/.test(word) && VOWEL.test(word.slice(0, -2));
    return isPlural ? word.slice(0, -1) : word;
  }

  function step1b(word, region1) {
    const [suffix] = /(?:eed|ed|ing)(?:ly)?$/.exec(word) ?? [];
    if (!suffix) return word;
    const start = word.slice(0, -suffix.length);
    if (suffix.startsWith('eed')) {
      return start.length < region1 || /^(?:proc|exc|succ)$/.test(start) ? word : `${start}ee`;
    }
    if (suffix === 'ing') {
      if (/^[^aeiouy]y$/.test(start)) return `${start[0]}ie`;
      if (/^(?:inn|out|cann|herr|earr|even)$/.test(start)) return word;
    }
    if (!VOWEL.test(start)) return word;
    if (/(?:at|bl|iz)$/.test(start)) return `${start}e`;
    if (/(?:bb|dd|ff|gg|mm|nn|pp|rr|tt)$/.test(start)) return /^[aeo]..$/.test(start) ? start : start.slice(0, -1);
    return start.length === region1 && SHORT_SYLLABLE.test(start) ? `${start}e` : start;
  }

  // Replace the longest suffix, if it is in the region and its extra condition is true.
  function replaceSuffix(word, pattern, step, region, condition = () => true) {
    const [suffix] = pattern.exec(word) ?? [];
    if (!suffix) return word;
    const start = word.slice(0, -suffix.length);
    return start.length >= region && condition(suffix, start) ? start + step[suffix] : word;
  }

  function step5(word, region1, region2) {
    const start = word.slice(0, -1);
    if (word.endsWith('e')) {
      return start.length >= region2 || (start.length >= region1 && !SHORT_SYLLABLE.test(start)) ? start : word;
    }
    return word.endsWith('ll') && start.length >= region2 ? start : word;
  }

  return function stem(input) {
    if (EXCEPTIONS.has(input)) return EXCEPTIONS.get(input);
    if (input.length < 3) return input;

    let word = input.replace(/^y/, 'Y').replace(/([aeiouy])y/g, '$1Y');
    const region1 = REGION_1_EXCEPTION.exec(word)?.[0].length ?? regionStart(word, 0);
    const region2 = regionStart(word, region1);

    word = step1a(word);
    word = step1b(word, region1);
    word = word.replace(/(.[^aeiouy])[yY]$/, '$1i');
    word = replaceSuffix(word, STEP_2_PATTERN, STEP_2, region1, (suffix, start) => (
      suffix === 'li' ? /[cdeghkmnrt]$/.test(start) : suffix !== 'ogi' || start.endsWith('l')));
    word = replaceSuffix(word, STEP_3_PATTERN, STEP_3, region1, (suffix, start) => (
      suffix !== 'ative' || start.length >= region2));
    word = replaceSuffix(word, STEP_4_PATTERN, STEP_4, region2, (suffix, start) => (
      suffix !== 'ion' || /[st]$/.test(start)));
    word = step5(word, region1, region2);
    return word.replaceAll('Y', 'y');
  };
})();
