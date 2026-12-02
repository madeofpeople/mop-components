export const metadata = {
  fixtures: {
    default: 'content-listing.html',
    slider: 'content-listing/slider.html',
    'no-image': 'content-listing/no-image.html',
  },
  licenses: ['blaze-slider-LICENCE'],
};

/** @type {import('./content-listing.astro').ContentListingItem[]} */
export const items = [
  { kind: 'event', card: { href: '/events/example', title: 'Example event', startLabelDate: 'Jan 1, 2030',
    startLabelTime: '8:00 AM', startDateTime: '2030-01-01T08:00:00Z',
    featuredImage: { src: '/example.jpg', alt: 'Example image', width: 900, height: 1200 } } },
  { kind: 'content', card: { href: '/articles/example', title: 'Example article', dateLabel: 'Jan 1, 2030',
    dateTime: '2030-01-01', excerptHtml: '<p>Example excerpt.</p>',
    featuredImage: { src: '/example.jpg', alt: 'Example image', width: 900, height: 1200 } } },
];
