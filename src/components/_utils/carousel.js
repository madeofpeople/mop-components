/**
 * Carousel configuration and initialization helpers
 */

/**
 * Normalize fractional slidesToShow values for proper carousel alignment.
 * For fractional slides-per-page, sets slidesToScroll to floor(slidesToShow)
 * so partial items become the first full item on next page, not additional fractional scrolls.
 */
export function normalizeFractionalSlides(config) {
  Object.keys(config).forEach(key => {
    if (config[key] && typeof config[key] === 'object') {
      const slidesToShow = config[key].slidesToShow;
      if (slidesToShow !== Math.floor(slidesToShow)) {
        config[key].slidesToScroll = Math.floor(slidesToShow);
      }
    }
  });
}


