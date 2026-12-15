const descriptions = {
  "hostel-dorm": ["خوابگاه اشتراکی", "Shared dormitory", "Общая спальня", "Ընդհանուր ննջասենյակ"],
  "hostel-private": ["اتاق خصوصی", "Private room", "Отдельная комната", "Առանձին սենյակ"],
  "hostel-bunks": ["تخت‌های دوطبقه", "Bunk beds", "Двухъярусные кровати", "Երկհարկանի մահճակալներ"],
  "hostel-room": ["اتاق اقامت", "Guest room", "Гостевая комната", "Հյուրասենյակ"],
  "rental-studio": ["فضای استودیو", "Studio interior", "Интерьер студии", "Ստուդիայի ինտերիեր"],
  "rental-living": ["نشیمن آپارتمان", "Apartment living room", "Гостиная квартиры", "Բնակարանի հյուրասենյակ"],
  "rental-bedroom": ["اتاق خواب", "Bedroom", "Спальня", "Ննջասենյակ"],
  "rental-apartment": ["فضای داخلی آپارتمان", "Apartment interior", "Интерьер квартиры", "Բնակարանի ինտերիեր"],
  "service-dental": ["امکانات دندان‌پزشکی", "Dental equipment", "Стоматологическое оборудование", "Ատամնաբուժական սարքավորում"],
  "service-cafe": ["فضای کافه", "Café interior", "Интерьер кафе", "Սրճարանի ինտերիեր"],
  "service-office": ["دفتر خدمات", "Service office", "Офис услуг", "Ծառայությունների գրասենյակ"],
  "service-wellness": ["فضای خدمات سلامتی", "Wellness space", "Оздоровительное пространство", "Առողջության ծառայությունների տարածք"],
  "service-counter": ["امور مالی", "Financial services", "Финансовые услуги", "Ֆինանսական ծառայություններ"],
  "guide-transit": ["حمل‌ونقل شهری", "Public transport", "Общественный транспорт", "Հասարակական տրանսպորտ"],
  "guide-travel": ["برنامه‌ریزی سفر", "Travel planning", "Планирование поездки", "Ուղևորության պլանավորում"],
  "guide-yerevan": ["مجموعهٔ کاسکاد ایروان", "Yerevan Cascade", "Каскад в Ереване", "Երևանի Կասկադ"],
} as const;

type Photo = keyof typeof descriptions;
export type DemoPhotoAsset = { id: string; file: Photo };

const hostelPhotos: readonly Photo[] = ["hostel-dorm", "hostel-private", "hostel-bunks", "hostel-room"];
const rentalPhotos: readonly Photo[] = ["rental-studio", "rental-living", "rental-bedroom", "rental-apartment"];
const servicePhotos: readonly Photo[] = ["service-dental", "service-cafe", "service-office", "service-wellness", "service-counter", "service-office"];
const articlePhotos: readonly Photo[] = ["guide-yerevan", "guide-transit", "guide-travel"];

export function demoPhotoGallery(idFor: (file: Photo) => string) {
  const assets = new Map<Photo, DemoPhotoAsset>();
  const photo = (file: Photo) => {
    const id = idFor(file);
    assets.set(file, { id, file });
    const [fa, en, ru, hy] = descriptions[file];
    return { id, url: "/api/app?media=" + id, alt: { fa, en, ru, hy } };
  };
  const gallery = (files: readonly Photo[], start: number) =>
    [0, 1, 2].map((offset) => photo(files[(start + offset) % files.length]));

  return {
    assets,
    hostel: (index: number) => gallery(hostelPhotos, index),
    rental: (index: number) => gallery(rentalPhotos, index),
    service: (index: number) => photo(servicePhotos[index % servicePhotos.length]).url,
    article: (index: number) => photo(articlePhotos[index % articlePhotos.length]).url,
  };
}
