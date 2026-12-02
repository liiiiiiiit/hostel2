import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../App';
import { LanguageProvider } from '../context/LanguageContext';
import { SavedPlacesProvider } from '../context/SavedPlacesContext';
import { loadingText, type StartupStatus } from '../i18n/loading';
import { publicSiteText } from '../i18n/publicSite';
import type { AppLanguage } from '../types';
import {appStore} from '../services/store';

function initialPage(language: AppLanguage, status: StartupStatus, pathname = `/${language}/`, hash = '') {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { pathname, search: '', hash, origin: 'https://local.invalid' } } });
  try {
    return renderToStaticMarkup(React.createElement(LanguageProvider, null,
      React.createElement(SavedPlacesProvider, null, React.createElement(App, { startupStatus: status, onStartupRetry: () => {} }))));
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}

test('all four languages show the header, homepage and search while initial data is still loading', () => {
  for (const language of ['fa', 'en', 'ru', 'hy'] as const) {
    const html = initialPage(language, 'loading');
    assert.match(html, /<header[ >]/);
    assert.match(html, /aria-roledescription="carousel"/);
    assert.match(html, /<h1>[^<]+<\/h1>/);
    assert.match(html, /id="home-checkin"/);
    assert.match(html, /id="home-checkout"/);
    assert.match(html, /aria-busy="true"/);
    assert.ok(html.includes(loadingText(language).listings));
    assert.ok(!html.includes(publicSiteText(language).noStays));
    assert.doesNotMatch(html, /YEREVANHUB…/);
  }
});
test('QA24 guest account fallback retains the same available jobs and tours as home',()=>{
  const state=appStore.getState(),old={jobs:state.jobs,tours:state.tours,currentUser:state.currentUser};
  try{
    state.currentUser=null;
    state.jobs=[{id:'qa24-job',version:1,manageable:false,title:'SYNTHETIC QA24 job',company:'Fixture',location:'Yerevan',schedule:'Day',description:'Fixture',contact:'fixture@example.test',salary:10000,period:'day',status:'open',approved:true,acceptingApplications:true}];
    state.tours=[{id:'qa24-tour',version:1,owned:false,published:true,hidden:false,approved:true,title:'SYNTHETIC QA24 tour',organizer:'Fixture',destination:'Yerevan',departure:'Yerevan',schedule:'Day',duration:'Day',description:'Fixture',contact:'fixture@example.test',price:10000}];
    for(const path of ['', '#/account']){const html=initialPage('en','ready','/en/',path);assert.ok(html.includes('SYNTHETIC QA24 job'));assert.ok(html.includes('SYNTHETIC QA24 tour'));}
  }finally{Object.assign(state,old);}
});
test('QA24 skip link uses all four supported languages',()=>{
 const labels={fa:'رفتن به محتوا',en:'Skip to content',ru:'Перейти к содержимому',hy:'Անցնել բովանդակությանը'};
 for(const lang of ['fa','en','ru','hy'] as const)assert.ok(initialPage(lang,'ready').includes('>'+labels[lang]+'</a>'),lang);
});

test('failed initial loading keeps the homepage and retry available with an offline phrasebook', () => {
  const html = initialPage('en', 'error');
  assert.match(html, /<header[ >]/);
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /id="home-checkin"/);
  assert.match(html, /role="alert"/);
  assert.match(html, />Retry<\/button>/);
  assert.ok(html.includes('Please take me to Republic Square.'));
  assert.ok(!html.includes(publicSiteText('en').noStays));
});

test('direct detail URLs show a loading placeholder instead of a premature missing-property error', () => {
  const html = initialPage('en', 'loading', '/en/hostels/example-hostel');
  assert.match(html, /<header[ >]/);
  assert.match(html, /data-testid="content-loading"/);
  assert.doesNotMatch(html, /Page not found|access unavailable/);
});
