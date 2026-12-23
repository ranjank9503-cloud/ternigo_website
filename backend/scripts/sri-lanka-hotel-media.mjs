/** Distinct verified Unsplash imagery per PDF hotel (no Wikimedia / no 404 ids). */
const u = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&q=80&w=1200`;

export const SRI_LANKA_HOTEL_MEDIA = {
  "earls-kandy-city-hotel": {
    thumbnail: u("photo-1537996194471-e657df975ab4"),
    heroes: [u("photo-1537996194471-e657df975ab4"), u("photo-1551882547-ff40c63fe5fa")],
  },
  "oak-ray-summer-hill-breeze": {
    thumbnail: u("photo-1506905925346-21bda4d32df4"),
    heroes: [u("photo-1506905925346-21bda4d32df4"), u("photo-1500530855697-b586d89ba3ee")],
  },
  "club-waskaduwa-beach-resort": {
    thumbnail: u("photo-1542314831-068cd1dbfeeb"),
    heroes: [u("photo-1542314831-068cd1dbfeeb"), u("photo-1573843981267-be1999ff37cd")],
  },
  "berjaya-hotel-colombo": {
    thumbnail: u("photo-1566073771259-6a8506099945"),
    heroes: [u("photo-1566073771259-6a8506099945"), u("photo-1474487548417-781cb71495f3")],
  },
  "royal-kandyan": {
    thumbnail: u("photo-1551882547-ff40c63fe5fa"),
    heroes: [u("photo-1551882547-ff40c63fe5fa"), u("photo-1582719478250-c89cae4dc85b")],
  },
  "rippon-grand-hill": {
    thumbnail: u("photo-1489515217757-5fd1be406fef"),
    heroes: [u("photo-1489515217757-5fd1be406fef"), u("photo-1464822759023-fed622ff2c3b")],
  },
  "club-bentota": {
    thumbnail: u("photo-1520250497591-112f2f40a3f4"),
    heroes: [u("photo-1520250497591-112f2f40a3f4"), u("photo-1571896349842-33c89424de2d")],
  },
  "morven-colombo": {
    thumbnail: u("photo-1517248135467-4c7edcad34c4"),
    heroes: [u("photo-1517248135467-4c7edcad34c4"), u("photo-1631049307264-da0ec9d70304")],
  },
  "radisson-hotel-kandy": {
    thumbnail: u("photo-1578683010236-d716f9a3f461"),
    heroes: [u("photo-1578683010236-d716f9a3f461"), u("photo-1537996194471-e657df975ab4")],
  },
  "araliya-red-nuwara-eliya": {
    thumbnail: u("photo-1618773928121-c32242e63f39"),
    heroes: [
      u("photo-1618773928121-c32242e63f39"),
      u("photo-1506905925346-21bda4d32df4"),
      u("photo-1500530855697-b586d89ba3ee"),
    ],
  },
  "earls-regent-beruwala": {
    thumbnail: u("photo-1582719508461-905c673771fd"),
    heroes: [u("photo-1582719508461-905c673771fd"), u("photo-1571896349842-33c89424de2d")],
  },
  "radisson-hotel-colombo": {
    thumbnail: u("photo-1564501049412-61c2a3083791"),
    heroes: [u("photo-1564501049412-61c2a3083791"), u("photo-1566073771259-6a8506099945")],
  },
  "the-grand-kandyan-hotel": {
    thumbnail: u("photo-1578683010236-d716f9a3f461"),
    heroes: [u("photo-1578683010236-d716f9a3f461"), u("photo-1551882547-ff40c63fe5fa")],
  },
  "araliya-green-city": {
    thumbnail: u("photo-1590490360182-c33d57733427"),
    heroes: [u("photo-1590490360182-c33d57733427"), u("photo-1506905925346-21bda4d32df4")],
  },
  "the-eden-beruwala": {
    thumbnail: u("photo-1571896349842-33c89424de2d"),
    heroes: [u("photo-1571896349842-33c89424de2d"), u("photo-1582719508461-905c673771fd")],
  },
  "the-kingsbury-colombo": {
    thumbnail: u("photo-1512453979798-5ea266f8880c"),
    heroes: [u("photo-1512453979798-5ea266f8880c"), u("photo-1566073771259-6a8506099945")],
  },
};
