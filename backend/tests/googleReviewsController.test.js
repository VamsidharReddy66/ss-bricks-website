const assert = require('node:assert/strict');
const { test } = require('node:test');
const { listGoogleReviews } = require('../controllers/googleReviewsController');

function response() {
  return {
    statusCode: 200,
    set(_name, value) { this.cache = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('Google reviews are fetched only when configured and are not cached', async (t) => {
  const previous = [process.env.GOOGLE_PLACES_API_KEY, process.env.GOOGLE_PLACES_ID];
  t.after(() => {
    ['GOOGLE_PLACES_API_KEY', 'GOOGLE_PLACES_ID'].forEach((name, i) => {
      if (previous[i] === undefined) delete process.env[name];
      else process.env[name] = previous[i];
    });
  });
  delete process.env.GOOGLE_PLACES_API_KEY;
  process.env.GOOGLE_PLACES_ID = 'test-place';
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://places.googleapis.com/v1/places/test-place');
    assert.equal(options.headers['X-Goog-Api-Key'], 'test-key');
    return { ok: true, json: async () => ({
      displayName: { text: 'SS Bricks' },
      rating: 4.8,
      userRatingCount: 20,
      reviews: [{ rating: 5, text: { text: 'Test review' }, authorAttribution: { displayName: 'Test reviewer', uri: 'javascript:alert(1)' } }],
    }) };
  });
  const missing = response();
  await listGoogleReviews(null, missing);
  assert.equal(missing.statusCode, 503);
  assert.equal(mock.mock.callCount(), 0);

  process.env.GOOGLE_PLACES_API_KEY = 'test-key';
  const success = response();
  await listGoogleReviews(null, success);
  assert.equal(success.statusCode, 200);
  assert.equal(success.cache, 'no-store');
  assert.equal(success.body.data.name, 'SS Bricks');
  assert.equal(success.body.data.reviews[0].text, 'Test review');
  assert.equal(success.body.data.reviews[0].author.url, null);
  assert.ok(!JSON.stringify(success.body).includes('test-key'));

  mock.mock.mockImplementation(async () => ({ ok: false }));
  const failure = response();
  await listGoogleReviews(null, failure);
  assert.equal(failure.statusCode, 502);
});
