/**
 * Verified Unsplash URLs only (HEAD-checked against images.unsplash.com).
 * Do not use Wikimedia — many commons paths 404; several ad-hoc Unsplash ids 404 too.
 */
const u = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&q=80&w=1200`;

export const AMAZING_SL_ACTIVITY_IMAGES = {
  "sri-lanka-amazing-act-airport-greet": u("photo-1436491865332-7a61a109cc05"),
  "sri-lanka-amazing-act-transfer-kandy-via-pinnawala": u("photo-1469854523086-cc02fe5d8800"),
  "sri-lanka-amazing-act-pinnawala": u("photo-1516426122078-c23e76319801"),
  "sri-lanka-amazing-act-cultural-dance": u("photo-1548013146-72479768bada"),
  "sri-lanka-amazing-act-temple-tooth": u("photo-1582719478250-c89cae4dc85b"),
  "sri-lanka-amazing-act-kandy-city": u("photo-1537996194471-e657df975ab4"),
  "sri-lanka-amazing-act-transfer-nuwara-eliya": u("photo-1464822759023-fed622ff2c3b"),
  "sri-lanka-amazing-act-ramboda-falls": u("photo-1551632811-561732d1e306"),
  "sri-lanka-amazing-act-tea-factory": u("photo-1500530855697-b586d89ba3ee"),
  "sri-lanka-amazing-act-gregory-lake": u("photo-1506905925346-21bda4d32df4"),
  "sri-lanka-amazing-act-transfer-ella": u("photo-1551882547-ff40c63fe5fa"),
  "sri-lanka-amazing-act-nine-arch": u("photo-1477587458883-47145ed94245"),
  "sri-lanka-amazing-act-little-adams-peak": u("photo-1590490360182-c33d57733427"),
  "sri-lanka-amazing-act-ravana-zipline": u("photo-1514282401047-d79a71a590e8"),
  "sri-lanka-amazing-act-ravana-falls": u("photo-1559827260-dc66d52bef19"),
  "sri-lanka-amazing-act-return-nuwara-eliya": u("photo-1489515217757-5fd1be406fef"),
  "sri-lanka-amazing-act-hakgala": u("photo-1414235077428-338989a2e8c0"),
  "sri-lanka-amazing-act-transfer-bentota": u("photo-1507525428034-b723cf961d3e"),
  "sri-lanka-amazing-act-spice-garden": u("photo-1504674900247-0877df9cc836"),
  "sri-lanka-amazing-act-bentota-leisure": u("photo-1542314831-068cd1dbfeeb"),
  "sri-lanka-amazing-act-water-sports": u("photo-1573843981267-be1999ff37cd"),
  "sri-lanka-amazing-act-turtle-hatchery": u("photo-1467269204594-9661b134dd2b"),
  "sri-lanka-amazing-act-madu-river": u("photo-1544551763-46a013bb70d5"),
  "sri-lanka-amazing-act-galle-fort": u("photo-1520250497591-112f2f40a3f4"),
  "sri-lanka-amazing-act-transfer-colombo": u("photo-1474487548417-781cb71495f3"),
  "sri-lanka-amazing-act-colombo-city": u("photo-1566073771259-6a8506099945"),
  "sri-lanka-amazing-act-gangaramaya": u("photo-1587330979470-3595ac045ab0"),
  "sri-lanka-amazing-act-departure-free-time": u("photo-1631049307264-da0ec9d70304"),
  "sri-lanka-amazing-act-departure": u("photo-1508057198894-247b23fe5ade"),
};
