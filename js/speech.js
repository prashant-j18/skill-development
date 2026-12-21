/* ============================================================
   NumConvert - Web Speech API Voice Explanation Module
   Reads step-by-step conversion calculations aloud with graceful fallback.
   ============================================================ */
(function (global) {
  'use strict';

  let speaking = false;
  let onChangeCallback = null;

  function isSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  }

  function formatForSpeech(text) {
    return String(text || '')
      .replace(/÷/g, ' divided by ')
      .replace(/×/g, ' times ')
      .replace(/−/g, ' minus ')
      .replace(/→/g, ' to ')
      .replace(/₁₆/g, ' base 16 ')
      .replace(/₁₀/g, ' base 10 ')
      .replace(/₈/g, ' base 8 ')
      .replace(/₂/g, ' base 2 ')
      .replace(/\^(\d+)/g, ' to the power of $1')
      .replace(/=/g, ' equals ');
  }

  function setSpeaking(state) {
    speaking = state;
    if (typeof onChangeCallback === 'function') {
      onChangeCallback(speaking);
    }
  }

  function stop() {
    if (!isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setSpeaking(false);
  }

  function speakConversion(conversion, onChange) {
    onChangeCallback = onChange || null;
    if (!isSupported() || !conversion || !conversion.valid) {
      setSpeaking(false);
      return false;
    }

    if (speaking) {
      stop();
      return false;
    }

    stop();

    const scriptLines = (conversion.plainSteps || []).map(formatForSpeech);
    const utterance = new SpeechSynthesisUtterance(scriptLines.join('. '));
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    try {
      window.speechSynthesis.speak(utterance);
      setSpeaking(true);
      return true;
    } catch {
      setSpeaking(false);
      return false;
    }
  }

  function isSpeaking() {
    return speaking;
  }

  global.NumConvert = global.NumConvert || {};
  global.NumConvert.speech = {
    isSupported,
    speakConversion,
    stop,
    isSpeaking
  };
})(typeof window !== 'undefined' ? window : globalThis);
