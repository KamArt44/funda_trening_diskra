import test from 'node:test';
import assert from 'node:assert/strict';
import {KEY} from '../dist/engine.js';

test('Кнопка проверки запускает или возобновляет тренировку без системного окна', async () => {
 const elements = new Map();
 const makeElement = () => Object.assign(new EventTarget(), {
  dataset: {}, setAttribute() {}, focus() {},
  showModal() { this.open = true; },
  choose(value) {
   this.open = false;
   this.returnValue = value;
   this.dispatchEvent(new Event('close'));
  }
 });
 const document = Object.assign(new EventTarget(), {
  querySelector(selector) {
   if (!elements.has(selector)) elements.set(selector, makeElement());
   return elements.get(selector);
  }
 });
 const window = Object.assign(new EventTarget(), {scrollTo() {}});
 const location = {
  value: '#lesson/generating',
  get hash() { return this.value; },
  set hash(value) {
   this.value = value.startsWith('#') ? value : '#'+value;
   window.dispatchEvent(new Event('hashchange'));
  }
 };
 const storage = new Map();
 const localStorage = {getItem: key=>storage.get(key), setItem: (key,value)=>storage.set(key,value)};
 Object.assign(globalThis, {document, window, location, localStorage});
 const state = () => JSON.parse(storage.get(KEY));
 function clickPractice(topic) {
  const button = Object.assign(new EventTarget(), {
   dataset: {action:'practice', topic}, closest() { return this; }
  });
  const click = new Event('click');
  Object.defineProperty(click, 'target', {value:button});
  document.dispatchEvent(click);
 }
 await import('../dist/app.js');
 const main = document.querySelector('#main');
 const dialog = document.querySelector('#attempt-dialog');

 assert.match(main.innerHTML, /Проверить себя/);
 assert.match(main.innerHTML, /href="materials\/r4\.pdf" download="[^"]+\.pdf"/);
 location.hash = 'sources';
 const downloads = [...main.innerHTML.matchAll(/href="(materials\/[^"]+\.pdf)" download="[^"]+\.pdf"/g)];
 assert.equal(new Set(downloads.map(([, path]) => path)).size, 8);
 location.hash = 'lesson/generating';
 clickPractice('generating');
 assert.equal(location.hash, '#quiz');
 assert.equal(state().session.topicId, 'generating');
 assert.match(main.innerHTML, /Вопрос 1 из 4/);
 const firstSession = state().session;

 location.hash = 'lesson/generating';
 clickPractice('generating');
 assert.equal(location.hash, '#quiz');
 assert.deepEqual(state().session, firstSession);

 location.hash = 'lesson/logic';
 clickPractice('logic');
 assert.equal(dialog.open, true);
 dialog.choose('cancel');
 assert.equal(location.hash, '#lesson/logic');
 assert.deepEqual(state().session, firstSession);

 clickPractice('logic');
 dialog.choose('resume');
 assert.equal(location.hash, '#quiz');
 assert.deepEqual(state().session, firstSession);

 location.hash = 'lesson/logic';
 clickPractice('logic');
 dialog.choose('new');
 assert.equal(location.hash, '#quiz');
 assert.equal(state().session.topicId, 'logic');
 assert.match(main.innerHTML, /Вопрос 1 из 4/);
});
