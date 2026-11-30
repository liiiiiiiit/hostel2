import React, { useState, useMemo, useRef, useEffect } from 'react';
import { AppLanguage, TravelPhrase } from '../types';
import { UI_TRANSLATIONS } from '../i18n/translations';
import {
  Languages,
  ArrowRightLeft,
  Copy,
  Check,
  Maximize2,
  X,
  Sparkles,
} from 'lucide-react';
import { translateText, getLanguageName } from '../services/translator';

interface Props {
  currentLang: AppLanguage;
  phrases: TravelPhrase[];
}

export const TranslatorView: React.FC<Props> = ({ currentLang, phrases }) => {
  const t = UI_TRANSLATIONS[currentLang];

  const [sourceLang, setSourceLang] = useState<AppLanguage | 'auto'>('fa');
  const [targetLang, setTargetLang] = useState<AppLanguage>('hy');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showLargeModal, setShowLargeModal] = useState(false);
  const largeDialog=useRef<HTMLDialogElement>(null), largeTrigger=useRef<HTMLButtonElement>(null);
  const swapLabel={fa:'جابه‌جایی زبان‌ها',en:'Swap languages',ru:'Поменять языки местами',hy:'Փոխել լեզուների տեղերը'}[currentLang];
  const [selectedPhraseCategory, setSelectedPhraseCategory] = useState('all');
  const [translationError,setTranslationError]=useState('');
  const [translatorNote, setTranslatorNote] = useState<string>('');
  const requestVersion = useRef(0);
  useEffect(()=>{if(!showLargeModal)return;const dialog=largeDialog.current,previous=largeTrigger.current,overflow=document.body.style.overflow;dialog?.showModal();document.body.style.overflow='hidden';return()=>{dialog?.close();document.body.style.overflow=overflow;previous?.focus();};},[showLargeModal]);
  const resetResult = () => { requestVersion.current += 1; setIsTranslating(false); setOutputText(''); setTranslatorNote(''); setTranslationError('');setCopied(false); };

  const categories = useMemo(() => [
    { id: 'all', label: t.allCategories },
    { id: 'taxi', label: t.catTaxi },
    { id: 'hostel', label: t.catHostel },
    { id: 'rent', label: t.catRent },
    { id: 'shopping', label: t.catShopping },
    { id: 'dining', label: t.catDining },
    { id: 'emergency', label: t.catEmergency },
  ], [t]);

  const handleSwap = () => {
    if (sourceLang === 'auto') return;
    requestVersion.current += 1; setIsTranslating(false);
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
    setInputText(outputText);
    setOutputText(inputText);
    setTranslatorNote('');setTranslationError('');setCopied(false);
  };

  const handleTranslate = async () => {
    if (!inputText.trim()) return;
    const version = ++requestVersion.current;
    setIsTranslating(true);
    setTranslatorNote('');setTranslationError('');setOutputText('');

    try {
      const res = await translateText(inputText, sourceLang, targetLang,currentLang);
      if (version !== requestVersion.current) return;
      setOutputText(res.text);
      if (res.notes) setTranslatorNote(res.notes);
    } catch(error) {
      if (version !== requestVersion.current) return;
      setTranslationError(error instanceof Error?error.message:{fa:'ترجمه انجام نشد.',en:'Translation failed.',ru:'Не удалось перевести.',hy:'Թարգմանությունը չհաջողվեց։'}[currentLang]);
    } finally {
      if (version === requestVersion.current) setIsTranslating(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {if(!navigator.clipboard)throw new Error();await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),2000);}
    catch {setTranslationError({fa:'کپی نشد؛ متن را دستی انتخاب کنید.',en:'Copy failed. Select the text manually.',ru:'Не удалось скопировать. Выделите текст вручную.',hy:'Չհաջողվեց պատճենել։ Ընտրեք տեքստը ձեռքով։'}[currentLang]);}
  };

  const handleSelectPhrase = (phrase: TravelPhrase) => {
    requestVersion.current += 1; setIsTranslating(false);
    const inputPhrase = phrase[currentLang];
    setInputText(inputPhrase);
    const destination=currentLang==='hy'?'fa':'hy';setOutputText(phrase[destination]);setTranslationError('');setTranslatorNote('');
    setSourceLang(currentLang);
    setTargetLang(destination);
  };

  const filteredPhrases = phrases.filter(
    p => selectedPhraseCategory === 'all' || p.category === selectedPhraseCategory
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-xs font-bold">
          <Languages className="w-4 h-4 text-indigo-600" />
          <span>YEREVANHUB</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
          {t.translatorPageTitle}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">
          {t.translatorSubtitle}
        </p>
      </div>

      {/* Main Translator Box */}
      <div className="w-full min-w-0 max-w-full bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden">
        {/* Language Selection Header */}
        <div className="bg-slate-50 border-b border-slate-200 p-3 sm:p-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
          {/* Source Lang */}
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-xs font-bold text-slate-600 hidden sm:inline">{t.translatorSourceLabel}</span>
            <select
              aria-label={t.translatorSourceLabel}
              value={sourceLang}
              onChange={e => { setSourceLang(e.target.value as any); resetResult(); }}
              className="w-full min-w-0 max-w-full bg-white border border-slate-200 rounded-xl px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
            >
              {(['auto','fa','en','ru','hy'] as const).map(lang=><option key={lang} value={lang}>{getLanguageName(lang,currentLang)}</option>)}
            </select>
          </div>

          {/* Swap Button */}
          <button
            type="button"
            disabled={sourceLang === 'auto'}
            onClick={handleSwap}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer transition-colors shadow-xs"
            title={swapLabel}
            aria-label={swapLabel}
          >
            <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
          </button>

          {/* Target Lang */}
          <div className="flex min-w-0 items-center gap-2 justify-end">
            <span className="text-xs font-bold text-slate-600 hidden sm:inline">{t.translatorTargetLabel}</span>
            <select
              aria-label={t.translatorTargetLabel}
              value={targetLang}
              onChange={e => { setTargetLang(e.target.value as any); resetResult(); }}
              className="w-full min-w-0 max-w-full bg-white border border-slate-200 rounded-xl px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
            >
              {(['hy','fa','en','ru'] as const).map(lang=><option key={lang} value={lang}>{getLanguageName(lang,currentLang)}</option>)}
            </select>
          </div>
        </div>

        {/* Text Areas Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200">
          {/* Input Area */}
          <div className="p-4 sm:p-6 flex flex-col justify-between space-y-4 min-h-[220px]">
            <textarea
              rows={6}
              placeholder={t.typeOrPasteText}
              value={inputText}
              dir={sourceLang === 'auto' ? 'auto' : sourceLang === 'fa' ? 'rtl' : 'ltr'}
              aria-label={t.typeOrPasteText}
              onChange={e => { setInputText(e.target.value); resetResult(); }}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (!isTranslating && inputText.trim()) void handleTranslate();
                }
              }}
              maxLength={2000}
              className="w-full bg-transparent resize-none text-sm sm:text-base text-slate-900 placeholder:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 leading-relaxed font-sans"
            />

            <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
              <span>{inputText.length} / 2000</span>
              {inputText && (
                <button
                  type="button"
                  onClick={() => { setInputText(''); resetResult(); }}
                  className="text-slate-600 hover:text-slate-600 cursor-pointer"
                >
                  {t.clearText}
                </button>
              )}
            </div>
          </div>

          {/* Output Area */}
          <div className="p-4 sm:p-6 bg-slate-50/50 flex flex-col justify-between space-y-4 min-h-[220px]">
            <div className="flex-1" data-testid="translator-result" aria-live="polite" aria-busy={isTranslating}>
              {isTranslating ? (
                <div className="flex items-center gap-2 text-indigo-600 text-sm py-4 animate-pulse">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>{t.translatingAction}</span>
                </div>
              ) : outputText ? (
                <p className={`min-w-0 break-words [overflow-wrap:anywhere] text-base sm:text-lg font-bold text-slate-900 leading-relaxed select-all ${targetLang === 'hy' ? 'armenian-text' : 'font-sans'}`} dir={targetLang === 'fa' ? 'rtl' : 'ltr'}>
                  {outputText}
                </p>
              ) : (
                <span className="text-slate-600 text-sm">{t.translationAppearsHere}</span>
              )}
            </div>

            {/* Actions for result */}
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200/80">
              <span className="min-w-0 text-[11px] text-slate-600 truncate max-w-[200px]">
                {translatorNote}
              </span>

              {translationError&&<p role="alert" className="basis-full min-w-0 break-words rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{translationError}</p>}
              {outputText && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    ref={largeTrigger}
                    onClick={() => setShowLargeModal(true)}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                    title={t.fullscreenDisplay}
                    aria-label={t.fullscreenDisplay}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.fullscreenDisplay}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(outputText)}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.copiedText : t.copyText}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Translate Action Bar */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="min-w-0 text-xs text-slate-600">
            {t.privacyTranslationNote}
          </span>

          <button
            type="button"
            disabled={isTranslating || !inputText.trim()}
            onClick={handleTranslate}
            className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 text-white font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.translateButton}</span>
          </button>
        </div>
      </div>

      {/* Practical Travel Phrasebook Section */}
      <div className="space-y-6 pt-6 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
              <span>{t.travelPhrasesTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {t.travelPhrasesSubtitle}
            </p>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-1.5 text-xs">
            {categories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedPhraseCategory(cat.id)}
                aria-pressed={selectedPhraseCategory===cat.id}
                className={`px-3 py-1 rounded-xl font-medium cursor-pointer ${
                  selectedPhraseCategory === cat.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Phrases List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPhrases.map(phrase => {
            const destination=currentLang==='hy'?'fa':'hy';

            return (
              <button
                key={phrase.id}
                data-testid="translator-phrase"
                type="button"
                onClick={() => handleSelectPhrase(phrase)}
                className="w-full min-w-0 text-start p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-500 shadow-xs hover:shadow-md transition-all cursor-pointer space-y-2.5 group"
              >
                <span className="flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                    {categories.find(c=>c.id===phrase.category)?.label??phrase.category}
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono" dir="ltr">
                    {phrase.phoneticHy}
                  </span>
                </span>

                <span className="block space-y-1">
                  <span className="block text-xs text-slate-700 font-medium" lang={currentLang} dir={currentLang==='fa'?'rtl':'ltr'}>{phrase[currentLang]}</span>
                  <span className="block text-base sm:text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors" lang={destination} dir={destination==='fa'?'rtl':'ltr'}>{phrase[destination]}</span>
                </span>

                {phrase.note && (
                  <span className="block text-[11px] text-amber-800 bg-amber-50 p-1.5 rounded-lg" dir="auto">
                    {phrase.note}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Large Text Presentation Modal for Showing to Driver / Local */}
      {showLargeModal && (
        <dialog ref={largeDialog} aria-labelledby="translator-large-title" onCancel={e=>{e.preventDefault();setShowLargeModal(false);}} onKeyDown={e=>{if(e.key!=='Tab')return;const buttons=e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])'),first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();if(e.target===e.currentTarget&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))setShowLargeModal(false);}} className="fixed inset-0 m-auto w-[calc(100%-2rem)] min-w-0 max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto bg-slate-900 text-white rounded-3xl p-5 sm:p-10 space-y-6 shadow-2xl border border-slate-700 backdrop:bg-black/80 backdrop:backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <span id="translator-large-title" className="text-xs text-amber-400 font-bold uppercase tracking-wider">
                {t.largeModalTitle}
              </span>
              <button
                type="button"
                onClick={() => setShowLargeModal(false)}
                aria-label={t.closeButton}
                autoFocus
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 py-4 text-center">
              <p className={`break-words [overflow-wrap:anywhere] text-2xl sm:text-4xl font-bold text-amber-300 tracking-wide leading-relaxed ${targetLang === 'hy' ? 'armenian-text' : 'font-sans'}`} dir={targetLang === 'fa' ? 'rtl' : 'ltr'}>
                {outputText}
              </p>
              <p className="break-words [overflow-wrap:anywhere] text-sm text-slate-400 border-t border-slate-800 pt-4" dir="auto">
                {inputText}
              </p>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowLargeModal(false)}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer shadow-md"
              >
                {t.closeButton}
              </button>
            </div>
        </dialog>
      )}
    </div>
  );
};
