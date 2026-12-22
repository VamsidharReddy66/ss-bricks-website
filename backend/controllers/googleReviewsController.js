const { errorResponse } = require('../utils/apiResponse');

function httpsUrl(value, hostname) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (!hostname || url.hostname === hostname) ? url.href : null;
  } catch {
    return null;
  }
}

async function listGoogleReviews(_req, res) {
  res.set('Cache-Control', 'no-store');
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const placeId = process.env.GOOGLE_PLACES_ID?.trim();
  if (!key || !placeId || !/^[\w-]+$/.test(placeId)) {
    return errorResponse(res, 503, 'Google reviews are unavailable.');
  }

  try {
    const response = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'displayName,rating,userRatingCount,googleMapsUri,reviews',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return errorResponse(res, 502, 'Google reviews are unavailable.');

    const place = await response.json();
    const sourceReviews = Array.isArray(place.reviews) ? place.reviews : [];
    const reviews = sourceReviews.slice(0, 5).map(review => ({
      text: review.text?.text || review.originalText?.text || '',
      rating: review.rating,
      date: review.relativePublishTimeDescription,
      url: httpsUrl(review.googleMapsUri),
      reportUrl: httpsUrl(review.flagContentUri),
      author: {
        name: review.authorAttribution?.displayName,
        url: httpsUrl(review.authorAttribution?.uri),
        photo: httpsUrl(review.authorAttribution?.photoUri),
      },
    })).filter(review => review.author.name && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5);

    return res.json({ success: true, data: {
      name: place.displayName?.text,
      rating: place.rating,
      count: place.userRatingCount,
      returnedReviewCount: sourceReviews.length,
      url: httpsUrl(place.googleMapsUri),
      reviews,
    } });
  } catch {
    return errorResponse(res, 502, 'Google reviews are unavailable.');
  }
}

module.exports = { listGoogleReviews };
