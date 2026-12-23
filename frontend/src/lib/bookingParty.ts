import type { BookingParty } from "@/lib/api";

export const MAX_PARTY_EACH = 20;
export const MAX_PETS = 10;

export function emptyParty(): BookingParty {
  return { adults: 2, children: 0, infants: 0, pets: 0 };
}

export function partyTravelerTotal(party: BookingParty): number {
  const adults = Math.max(1, party.adults);
  return adults + Math.max(0, party.children) + Math.max(0, party.infants);
}

export function clampParty(party: BookingParty): BookingParty {
  return {
    adults: Math.min(MAX_PARTY_EACH, Math.max(1, Math.round(party.adults))),
    children: Math.min(MAX_PARTY_EACH, Math.max(0, Math.round(party.children))),
    infants: Math.min(MAX_PARTY_EACH, Math.max(0, Math.round(party.infants))),
    pets: Math.min(MAX_PETS, Math.max(0, Math.round(party.pets))),
  };
}

export function formatPartySummary(party: BookingParty): string {
  const parts = [`${party.adults} adult${party.adults === 1 ? "" : "s"}`];
  if (party.children) parts.push(`${party.children} child${party.children === 1 ? "" : "ren"}`);
  if (party.infants) parts.push(`${party.infants} infant${party.infants === 1 ? "" : "s"}`);
  if (party.pets) parts.push(`${party.pets} pet${party.pets === 1 ? "" : "s"}`);
  return parts.join(" · ");
}
