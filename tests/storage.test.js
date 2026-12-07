import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPosed, togglePosed, prunePosed, saveForecastCache, loadForecastCache } from '../js/storage.js';

function fakeStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    _map: map
  };
}

test('togglePosed aller-retour', () => {
  const store = fakeStore();
  assert.deepEqual([...togglePosed('2026-12-09', store)], ['2026-12-09']);
  assert.deepEqual([...loadPosed(store)], ['2026-12-09']);
  assert.deepEqual([...togglePosed('2026-12-09', store)], []);
  assert.deepEqual([...loadPosed(store)], []);
});

test('togglePosed persiste un tableau JSON trié', () => {
  const store = fakeStore();
  togglePosed('2026-12-10', store);
  togglePosed('2026-12-08', store);
  assert.deepEqual(JSON.parse(store._map.get('tm.posed')), ['2026-12-08', '2026-12-10']);
});

test('prunePosed garde le lundi courant et retire la semaine précédente', () => {
  const store = fakeStore();
  togglePosed('2026-12-04', store);
  togglePosed('2026-12-07', store);
  prunePosed('2026-12-09', store);
  assert.deepEqual([...loadPosed(store)], ['2026-12-07']);
});

test('cache prévisions : aller-retour garde fetchedAt', () => {
  const store = fakeStore();
  const data = { days: [{ date: '2026-12-09', level: 2 }] };
  saveForecastCache(data, '2026-12-07T07:00:00+01:00', store);
  const cached = loadForecastCache(store);
  assert.equal(cached.fetchedAt, '2026-12-07T07:00:00+01:00');
  assert.deepEqual(cached.data, data);
});

test('loadForecastCache sans valeur renvoie null', () => {
  assert.equal(loadForecastCache(fakeStore()), null);
});

test('JSON corrompu : loadPosed renvoie un Set vide, loadForecastCache null', () => {
  const store = fakeStore();
  store.setItem('tm.posed', '{oops');
  store.setItem('tm.forecast', '{oops');
  const posed = loadPosed(store);
  assert.ok(posed instanceof Set);
  assert.equal(posed.size, 0);
  assert.equal(loadForecastCache(store), null);
});

test('loadPosed ne garde que les chaînes YYYY-MM-DD', () => {
  const store = fakeStore();
  store.setItem('tm.posed', JSON.stringify(['2026-12-09', 'n\'importe quoi', '2026-1-9', 42, null, '2026-12-10x']));
  assert.deepEqual([...loadPosed(store)], ['2026-12-09']);
});

test('loadForecastCache renvoie null si data n\'est pas un objet simple', () => {
  for (const data of [null, 'x', 3, [1, 2], undefined]) {
    const store = fakeStore();
    store.setItem('tm.forecast', JSON.stringify({ data, fetchedAt: '2026-12-07T07:00:00+01:00' }));
    assert.equal(loadForecastCache(store), null, JSON.stringify(data));
  }
});

test('loadForecastCache renvoie null si fetchedAt est illisible', () => {
  for (const fetchedAt of ['pas une date', 123, null, undefined]) {
    const store = fakeStore();
    store.setItem('tm.forecast', JSON.stringify({ data: {}, fetchedAt }));
    assert.equal(loadForecastCache(store), null, String(fetchedAt));
  }
});
