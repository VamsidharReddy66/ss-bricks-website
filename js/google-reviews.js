(function () {
  'use strict';

  const widget = document.getElementById('google-reviews');
  const status = document.getElementById('review-status');
  const track = document.getElementById('review-track');
  const controls = document.getElementById('review-controls');
  if (!widget || !status || !track || !controls) return;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function sourceLink(label, url) {
    if (!url || !/^https:\/\//i.test(url)) return element('span', '', label);
    const link = element('a', '', label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function buildCard(review) {
    const card = element('article', 'testimonial-card');
    const stars = element('div', 'testimonial-stars', '\u2605'.repeat(review.rating) + '\u2606'.repeat(5 - review.rating));
    stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);
    card.append(stars, element('blockquote', '', review.text));
    const customer = element('div', 'testimonial-customer');
    if (review.author.photo) {
      const photo = element('img', 'testimonial-avatar');
      photo.src = review.author.photo;
      photo.alt = '';
      photo.loading = 'lazy';
      customer.append(photo);
    }
    const author = element('div');
    author.append(sourceLink(review.author.name, review.author.url), element('span', '', review.date));
    customer.append(author);
    card.append(customer);
    if (review.url || review.reportUrl) {
      const sources = element('p', 'review-links');
      if (review.url) sources.append(sourceLink('View on Google Maps', review.url));
      if (review.reportUrl) sources.append(sourceLink('Report review', review.reportUrl));
      card.append(sources);
    }
    return card;
  }

  function wirePagination(cards) {
    let stops = [];
    function markPage() {
      const active = stops.reduce((best, stop, i) =>
        Math.abs(stop - track.scrollLeft) < Math.abs(stops[best] - track.scrollLeft) ? i : best, 0);
      [...controls.children].forEach((button, i) => {
        if (i === active) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    }
    function layoutPages() {
      const limit = track.scrollWidth - track.clientWidth;
      const start = cards[0].offsetLeft;
      stops = [...new Set(cards.map(card => Math.min(limit, card.offsetLeft - start)))];
      controls.replaceChildren();
      if (stops.length < 2) return;
      stops.forEach((left, i) => {
        const button = element('button');
        button.type = 'button';
        button.setAttribute('aria-label', `Show review page ${i + 1}`);
        button.addEventListener('click', () => track.scrollTo({
          left,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        }));
        controls.append(button);
      });
      markPage();
    }
    track.addEventListener('scroll', markPage, { passive: true });
    new ResizeObserver(layoutPages).observe(track);
  }

  async function load() {
    try {
      const response = await fetch(`${window.SSB_API_BASE_URL || ''}/api/google-reviews`);
      if (!response.ok) throw new Error('Google reviews unavailable');
      const { data } = await response.json();
      if (!data) throw new Error('Missing Google reviews response');
      const cards = data.reviews.map(buildCard);
      track.replaceChildren(...cards);
      const summary = document.getElementById('review-summary');
      summary.textContent = data.name || 'Google reviews';
      if (Number.isFinite(data.rating) && Number.isInteger(data.count)) {
        summary.append(` \u00b7 ${data.rating.toFixed(1)} out of 5 (${data.count.toLocaleString('en-IN')} Google ratings)`);
      }
      document.getElementById('review-source').append(sourceLink('Google Maps', data.url));
      widget.hidden = false;
      status.hidden = true;
      if (cards.length) {
        wirePagination(cards);
      } else {
        track.hidden = true;
        controls.hidden = true;
        const notice = element('p', 'review-status');
        notice.append('Individual reviews are unavailable here. ', sourceLink('Read reviews on Google Maps', data.url));
        document.getElementById('review-source').replaceWith(notice);
      }
    } catch {
      status.textContent = 'Google reviews are temporarily unavailable.';
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: '200px' });
    observer.observe(document.getElementById('testimonials'));
  } else {
    load();
  }
})();
