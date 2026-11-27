// Ghana's 16 regions and their main towns, for the region/city pickers.
// The server only accepts places from this list, so leaderboards and
// inter-region competitions group players cleanly.

export const REGIONS = {
  'Greater Accra': ['Accra', 'Tema', 'Madina', 'Ashaiman', 'Teshie', 'Nungua', 'Adenta', 'Dodowa', 'Ada'],
  Ashanti: ['Kumasi', 'Obuasi', 'Ejisu', 'Konongo', 'Mampong', 'Bekwai', 'Offinso', 'Agogo'],
  Central: ['Cape Coast', 'Kasoa', 'Winneba', 'Swedru', 'Elmina', 'Saltpond', 'Dunkwa-on-Offin', 'Mankessim'],
  Western: ['Sekondi-Takoradi', 'Tarkwa', 'Prestea', 'Axim', 'Shama', 'Half Assini'],
  'Western North': ['Sefwi Wiawso', 'Bibiani', 'Enchi', 'Juaboso', 'Sefwi Bekwai'],
  Eastern: ['Koforidua', 'Nkawkaw', 'Akim Oda', 'Nsawam', 'Suhum', 'Somanya', 'Akropong', 'Kibi'],
  Volta: ['Ho', 'Hohoe', 'Keta', 'Aflao', 'Kpando', 'Sogakope', 'Anloga'],
  Oti: ['Dambai', 'Nkwanta', 'Kete-Krachi', 'Jasikan', 'Kadjebi'],
  Northern: ['Tamale', 'Yendi', 'Savelugu', 'Bimbilla', 'Tolon'],
  Savannah: ['Damongo', 'Bole', 'Salaga', 'Buipe', 'Sawla'],
  'North East': ['Nalerigu', 'Walewale', 'Gambaga', 'Chereponi'],
  'Upper East': ['Bolgatanga', 'Navrongo', 'Bawku', 'Zebilla', 'Paga'],
  'Upper West': ['Wa', 'Tumu', 'Lawra', 'Nandom', 'Jirapa'],
  Bono: ['Sunyani', 'Berekum', 'Dormaa Ahenkro', 'Wenchi', 'Sampa'],
  'Bono East': ['Techiman', 'Kintampo', 'Atebubu', 'Nkoranza', 'Yeji'],
  Ahafo: ['Goaso', 'Bechem', 'Duayaw Nkwanta', 'Kenyasi', 'Hwidiem'],
};

export const isPlace = (region, city) => Boolean(REGIONS[region]?.includes(city));
