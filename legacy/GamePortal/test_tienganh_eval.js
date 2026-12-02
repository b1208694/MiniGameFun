
try {

const window = global;
window.speechSynthesis = { speak: () => {}, getVoices: () => [] };
window.AudioContext = function() {
    return {
        createOscillator: () => ({ connect: () => {}, start: () => {}, stop: () => {}, type: '', frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } }),
        createGain: () => ({ connect: () => {}, gain: { setValueAtTime: () => {}, linearRampToValueAtTime: () => {} } }),
        destination: {},
        currentTime: 0
    };
};
let themesCount = 0;
let flashcardsCount = 0;
const document = {
    readyState: 'complete',
    getElementById: (id) => ({
        id,
        innerHTML: '',
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {} },
        appendChild: (child) => {
            if (id === 'theme-list') themesCount++;
            if (id === 'flashcard-grid') flashcardsCount++;
        }
    }),
    createElement: (tag) => ({
        className: '',
        innerHTML: '',
        dataset: {},
        addEventListener: () => {},
        querySelector: () => ({ addEventListener: () => {} }),
        appendChild: () => {}
    }),
    querySelectorAll: () => [],
    addEventListener: () => {}
};
(adsbygoogle = window.adsbygoogle || []).push({});
console.log('Themes rendered into theme-list:', themesCount);
console.log('Flashcards rendered into flashcard-grid:', flashcardsCount);

} catch(e) {
    console.error('CAUGHT ERROR:', e);
}
