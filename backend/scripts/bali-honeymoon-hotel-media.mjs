/** Unsplash heroes for Bali honeymoon PDF hotels (package-only). */

const UBUD =
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&q=80&w=1200";
const GILI =
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200";
const PENIDA =
  "https://images.unsplash.com/photo-1559827260-dc66d52bef19?auto=format&fit=crop&q=80&w=1200";
const LEGIAN =
  "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&q=80&w=1200";

export const BALI_HONEYMOON_HOTEL_MEDIA = {
  "freddies-villas-ubud": { thumbnail: UBUD, heroes: [UBUD, LEGIAN, GILI] },
  "hotel-ombak-sunset-gili": { thumbnail: GILI, heroes: [GILI, UBUD, PENIDA] },
  "mahagiri-resort-nusa-penida": { thumbnail: PENIDA, heroes: [PENIDA, GILI, LEGIAN] },
  "the-one-legian-bali": { thumbnail: LEGIAN, heroes: [LEGIAN, PENIDA, UBUD] },
  "bumi-linggah-villas": { thumbnail: UBUD, heroes: [UBUD, LEGIAN] },
  "aston-sunset-beach-resort-gili": { thumbnail: GILI, heroes: [GILI, PENIDA] },
  "bliss-surfer-kuta": { thumbnail: LEGIAN, heroes: [LEGIAN, GILI] },
};
