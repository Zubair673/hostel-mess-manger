export const WEEKLY_MENU = {
  Monday: {
    ur: 'سوموار',
    breakfast: { name: 'Anda Paratha Chai / Jam Malai', defaultUnits: 70 },
    lunch: {
      name: 'Chicken Karahi / Aloo Kofta',
      defaultUnits: 120,
      variants: [
        { label: 'Chicken Karahi', units: 120 },
        { label: 'Aloo Kofta', units: 120 },
      ],
    },
    dinner: { name: 'Sabzi', defaultUnits: 80 },
  },
  Tuesday: {
    ur: 'منگل',
    breakfast: { name: 'Aloo Paratha Dahi Chai', defaultUnits: 60 },
    lunch: {
      name: 'Kabab / Chana Pulao / Daal Chawal',
      defaultUnits: 120,
      variants: [
        { label: 'Kabab Pulao', units: 120 },
        { label: 'Chana Pulao', units: 110 },
        { label: 'Daal Chawal', units: 100 },
      ],
    },
    dinner: { name: 'Chicken Chanay', defaultUnits: 90 },
  },
  Wednesday: {
    ur: 'بدھ',
    breakfast: { name: 'Aloo Anda Bhujia + Chai', defaultUnits: 60 },
    lunch: { name: 'Daal Mash Chutney', defaultUnits: 90 },
    dinner: {
      name: 'Chicken Roast + Daal / Chicken Qorma',
      defaultUnits: 120,
      variants: [
        { label: 'Chicken Roast + Daal', units: 120 },
        { label: 'Chicken Qorma', units: 120 },
      ],
    },
  },
  Thursday: {
    ur: 'جمعرات',
    breakfast: { name: 'Naan Chanay + Chai', defaultUnits: 60 },
    lunch: { name: 'Haleem Salad', defaultUnits: 90 },
    dinner: { name: 'Surprise Dish', defaultUnits: 0, isSurprise: true },
  },
  Friday: {
    ur: 'جمعہ',
    breakfast: { name: 'French Toast', defaultUnits: 50 },
    lunch: { name: 'Qeema Biryani', defaultUnits: 120 },
    dinner: {
      name: 'Sabzi + Sweet',
      defaultUnits: 120,
      variants: [
        { label: 'Sabzi + Sweet (80+40)', units: 120 },
        { label: 'Sabzi Only', units: 80 },
      ],
    },
  },
  Saturday: {
    ur: 'ہفتہ',
    breakfast: { name: 'Naagha (Off)', defaultUnits: 0, isOff: true },
    lunch: { name: 'Aloo Qeema', defaultUnits: 120 },
    dinner: { name: 'Daal Chana + Achar', defaultUnits: 80 },
  },
  Sunday: {
    ur: 'اتوار',
    breakfast: { name: 'Naagha (Off)', defaultUnits: 0, isOff: true },
    lunch: { name: 'Chicken Biryani Raita', defaultUnits: 120 },
    dinner: { name: 'Lobia + Dahi', defaultUnits: 90 },
  },
};

export const EXTRA_ITEMS = [
  { id: 'paratha', name: 'Extra Paratha', units: 25 },
  { id: 'chai', name: 'Extra Chai', units: 25 },
  { id: 'jam', name: 'Jam / Malai', units: 25 },
  { id: 'naan', name: 'Extra Naan', units: 15 },
  { id: 'dahi', name: 'Dahi', units: 20 },
  { id: 'sweet', name: 'Extra Sweet', units: 40 },
  { id: 'roti', name: 'Extra Roti', units: 15 },
];
