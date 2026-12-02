import { ListingSlider } from '../_utils/listing-slider.js';
import '../event-filters/event-filters.js';

export class EventListing extends ListingSlider {
  get slidesPerPageDefaults() {
    return { all: 1, xs: 2, sm: 3, md: 4, lg: 3.5 };
  }
}

if (!customElements.get('event-listing')) {
  customElements.define('event-listing', EventListing);
}
