import type { AppLanguage, Article, Hostel, JobPosting, RentalProperty, Review, ServiceListing, Tour } from '../types/index.js';
import { stagingHostelPhotos } from './staging-hostel-photos.js';

const text = (fa: string, en: string, ru: string, hy: string) => ({ fa, en, ru, hy });
const stock = (name: string) => '/images/showcase/' + name + '.webp';

const fixtureNumber = (slug: string, type: string) =>
  Number(new RegExp('^demo-[a-f0-9]{8}-' + type + '-([1-9][0-9]*)$').exec(slug)?.[1] ?? 0);
const generated = (value = '') => /^(?:آزمایشی|رزمایش|این داده ساختگی|SYNTHETIC\b|Fictional\b|Test address|ТЕСТ\b|ՓՈՐՁՆԱԿԱՆ)/iu.test(value);
const placeholderMedia = (property: Hostel | RentalProperty) =>
  property.photos.length === 1 && property.media?.some(p => p.url === property.photos[0] && generated(p.alt.en));
const location = (district: string) => text(`ایروان، ${district}`, `${district}, Yerevan`, `Ереван, ${district}`, `Երևան, ${district}`);

const hostelNames = [
  text('هاستل انار و سنگ', 'Pomegranate & Stone Hostel', 'Хостел «Гранат и камень»', '«Նուռ և քար» հոսթել'),
  text('خانهٔ مسافران آفتاب', 'Sunroom Travelers’ House', 'Дом путешественников «Солнце»', '«Արև» ճանապարհորդների տուն'),
  text('هاستل کوچهٔ صورتی', 'Pink Lane Hostel', 'Хостел «Розовый переулок»', '«Վարդագույն նրբանցք» հոսթել'),
  text('هاستل کاشی آبی', 'Blue Tile Hostel', 'Хостел «Синяя плитка»', '«Կապույտ սալիկ» հոսթել'),
  text('مهمان‌خانهٔ چوب و توف', 'Timber & Tuff Guesthouse', 'Гостевой дом «Дерево и туф»', '«Փայտ և տուֆ» հյուրատուն'),
  text('هاستل حیاط زرد', 'Yellow Courtyard Hostel', 'Хостел «Жёлтый двор»', '«Դեղին բակ» հոսթել'),
  text('خانهٔ زردآلو', 'Apricot House', 'Дом «Абрикос»', '«Ծիրան» տուն'),
  text('هاستل پنجرهٔ سبز', 'Green Window Hostel', 'Хостел «Зелёное окно»', '«Կանաչ պատուհան» հոսթել'),
  text('مهمان‌خانهٔ سرو', 'Cypress Guesthouse', 'Гостевой дом «Кипарис»', '«Նոճի» հյուրատուն'),
  text('هاستل نسیم صبح', 'Morning Breeze Hostel', 'Хостел «Утренний ветер»', '«Առավոտյան զեփյուռ» հոսթել'),
];
const stayCopy = text(
  'اقامتگاهی کوچک با آشپزخانهٔ مشترک، کمد قفل‌دار و فضای نشیمن. برای دیدن انتخاب‌های موجود، تاریخ ورود و نوع اتاق را مشخص کنید.',
  'A small stay with a shared kitchen, lockers and a lounge. Choose your dates and room type to see what is available.',
  'Небольшой хостел с общей кухней, шкафчиками и лаунжем. Выберите даты и тип номера.',
  'Փոքր կացարան՝ ընդհանուր խոհանոցով, պահարաններով և հանգստի գոտիով։ Ընտրեք ամսաթվերն ու սենյակի տեսակը։',
);
const roomNames = {
  dorm_mixed: text('خوابگاه اشتراکی', 'Mixed dorm', 'Общая спальня', 'Ընդհանուր ննջասենյակ'),
  dorm_female: text('خوابگاه بانوان', 'Women’s dorm', 'Женская спальня', 'Կանանց ննջասենյակ'),
  dorm_male: text('خوابگاه آقایان', 'Men’s dorm', 'Мужская спальня', 'Տղամարդկանց ննջասենյակ'),
  private: text('اتاق خصوصی', 'Private room', 'Отдельный номер', 'Առանձին սենյակ'),
};
const roomCopy = text('ملحفه و دسترسی به فضای مشترک در قیمت اقامت لحاظ شده است.', 'Linen and access to common spaces are included.', 'Постельное бельё и общие зоны включены.', 'Անկողնային պարագաներն ու ընդհանուր տարածքները ներառված են։');
const arrival = text('برای هماهنگی ورود، از بخش پیگیری رزرو پیام بفرستید.', 'Use your reservation to coordinate arrival.', 'Согласуйте заезд через бронирование.', 'Ժամանումը համաձայնեցրեք ամրագրման միջոցով։');
const cancellation = text('لغو رایگان تا ۲۴ ساعت پیش از ورود.', 'Free cancellation up to 24 hours before arrival.', 'Бесплатная отмена за 24 часа до заезда.', 'Անվճար չեղարկում ժամանումից 24 ժամ առաջ։');

export function showcaseHostel(hostel: Hostel): Hostel {
  const number = fixtureNumber(hostel.slug, 'hostel');
  const gallery = stagingHostelPhotos(hostel);
  const displayed = number && hostel.phone === 'TEST-NO-PHONE' ? { ...gallery, phone: '' } : gallery;
  if (!number || !generated(hostel.name.en)) return displayed;
  const name = hostelNames[(number - 1) % hostelNames.length];
  const district = location(hostel.district);
  const area = ' · ' + hostel.district;
  return {
    ...displayed, name: text(name.fa + area, name.en + area, name.ru + area, name.hy + area),
    description: stayCopy, address: district, addressArmenianForTaxi: district.hy, phone: '',
    directionsFa: arrival.fa, directionsEn: arrival.en, directionsRu: arrival.ru, directionsHy: arrival.hy,
    rules: { ...hostel.rules, cancellationPolicy: cancellation.en, cancellationPolicyLocalized: cancellation },
    roomTypes: hostel.roomTypes.map(room => ({ ...room, name: roomNames[room.type], description: roomCopy })),
  };
}

const propertyNames = {
  apartment: text('آپارتمان مبله', 'Furnished apartment', 'Меблированная квартира', 'Կահավորված բնակարան'),
  studio: text('استودیوی روشن', 'Bright studio', 'Светлая студия', 'Լուսավոր ստուդիա'),
  house: text('خانهٔ حیاط‌دار', 'Courtyard house', 'Дом с двором', 'Բակով տուն'),
  villa: text('ویلای خانوادگی', 'Family villa', 'Семейная вилла', 'Ընտանեկան վիլլա'),
  room: text('اتاق مبله', 'Furnished room', 'Меблированная комната', 'Կահավորված սենյակ'),
};
const rentalCopy = text('ملک مبله برای اقامت در ایروان. قیمت، ظرفیت و شرایط اقامت در جزئیات آگهی آمده است. برای هماهنگی بازدید از فرم درخواست استفاده کنید.', 'A furnished stay in Yerevan. See the listing for rates, capacity and stay terms, and use the inquiry form to arrange a viewing.', 'Меблированное жильё в Ереване. Условия, цены и вместимость указаны в объявлении. Оставьте заявку на просмотр.', 'Կահավորված կացարան Երևանում։ Գինը, տարողությունն ու պայմանները նշված են հայտարարությունում։ Դիտման համար ուղարկեք հարցում։');
const rentalGallery = ['/images/hero/apartments.webp', stock('rental-living'), stock('rental-bedroom')];

export function showcaseRental(rental: RentalProperty): RentalProperty {
  const number = fixtureNumber(rental.slug, 'rental');
  if (!number || !generated(rental.title.en)) return rental;
  const label = propertyNames[rental.propertyType];
  const unit = ` · ${rental.areaSqm} m² · ${rental.neighborhood}`;
  return { ...rental, title: text(label.fa + unit, label.en + unit, label.ru + unit, label.hy + unit),
    description: rentalCopy, addressPublic: 'Yerevan, ' + rental.neighborhood, approximateLocationLabel: rental.neighborhood,
    depositTerms: 'Refundable deposit. Confirm terms before reserving.', photos: !rental.photos.length || placeholderMedia(rental) ? rentalGallery : rental.photos };
}

const jobTypes = [
  { title: text('همکار پذیرش اقامتگاه', 'Front desk associate', 'Администратор стойки регистрации', 'Ընդունարանի աշխատակից'), image: '/images/hero/hostels.webp',
    description: text('پاسخ‌گویی به مهمانان، ثبت ورود و خروج و هماهنگی رزروها. آشنایی با انگلیسی و دقت در ثبت اطلاعات اهمیت دارد.', 'Welcome guests, handle check-in and coordinate reservations. Conversational English and attention to detail are important.', 'Встречайте гостей, оформляйте заезд и координируйте бронирования. Важны разговорный английский и внимательность.', 'Դիմավորեք հյուրերին, գրանցեք ժամանումները և համակարգեք ամրագրումները։ Կարևոր են անգլերենը և ուշադրությունը։') },
  { title: text('کارشناس پشتیبانی نرم‌افزار', 'Software support specialist', 'Специалист поддержки ПО', 'Ծրագրային աջակցության մասնագետ'), image: '/images/hero/jobs.webp',
    description: text('رسیدگی به تیکت‌ها، ثبت مراحل حل مشکل و هماهنگی با تیم محصول. توانایی ارتباط روشن و اولویت‌بندی درخواست‌ها ضروری است.', 'Handle tickets, document resolutions and coordinate with the product team. Clear communication and prioritization are essential.', 'Обрабатывайте заявки, документируйте решения и взаимодействуйте с командой продукта.', 'Մշակեք հարցումները, գրանցեք լուծումները և համագործակցեք արտադրանքի թիմի հետ։') },
  { title: text('همکار کافه و سالن', 'Café floor assistant', 'Помощник в зале кафе', 'Սրճարանի սրահի աշխատակից'), image: stock('service-cafe'),
    description: text('آماده‌سازی سالن، ثبت سفارش و همکاری با تیم باریستا در شیفت‌های پرتردد.', 'Set up the floor, take orders and work with the barista team during busy shifts.', 'Подготовка зала, приём заказов и помощь бариста в загруженные смены.', 'Պատրաստեք սրահը, ընդունեք պատվերները և օգնեք բարիստաների թիմին։') },
];
const employers = ['Apricot Courtyard', 'Copper Loop Studio', 'Tuff & Bean', 'Cascade Desk', 'Fig Lane', 'Amber Switch', 'Green Window', 'Saffron Table', 'Ararat Studio', 'Cedar Corner', 'Stonework Lab', 'Quiet Lane', 'Sunroom Rooms', 'Riverpath Systems', 'Clover Coffee'];
const fullTime = text('تمام‌وقت', 'Full-time', 'Полная занятость', 'Լրիվ դրույք');
const partTime = text('پاره‌وقت', 'Part-time', 'Частичная занятость', 'Կես դրույք');
const generatedContact = (contact: string, role: string) =>
  new RegExp('^' + role + '\\.[0-9]+\\.[a-f0-9]{8}@example\\.test$').test(contact);

export function showcaseJob<T extends Pick<JobPosting, 'title'|'company'|'description'|'schedule'|'contact'>>(job: T, lang: AppLanguage): T & { coverImage?: string } {
  if (!generatedContact(job.contact, 'employer')) return job;
  const sample = generated(job.title)
    ? jobTypes[job.title.includes('Software') ? 1 : job.title.includes('Cafe') ? 2 : 0]
    : jobTypes.find(type => type.title.en === job.title);
  if (!sample) return job;
  const employer = Number(job.contact.split('.')[1]) - 1;
  return { ...job, title: sample.title[lang], company: employers[employer % employers.length], description: sample.description[lang],
    schedule: (job.schedule === 'Part-time' ? partTime : fullTime)[lang], contact: '', coverImage: sample.image };
}

const tourTypes = {
  Sevan: { name: text('کنار دریاچهٔ سوان', 'Lake Sevan shoreline', 'Берег озера Севан', 'Սևանի ափով'), image: stock('sevan'), stops: text('سواناوانک و توقف کنار دریاچه', 'Sevanavank and a lakeside stop', 'Севанаванк и остановка у озера', 'Սևանավանք և կանգառ լճի ափին') },
  Garni: { name: text('گارنی و درهٔ آزات', 'Garni and the Azat Gorge', 'Гарни и ущелье Азат', 'Գառնի և Ազատի կիրճ'), image: '/images/hero/tours.webp', stops: text('معبد گارنی و چشم‌انداز درهٔ آزات', 'Garni Temple and the Azat Gorge viewpoint', 'Храм Гарни и вид на ущелье Азат', 'Գառնիի տաճար և տեսարան Ազատի կիրճից') },
  Dilijan: { name: text('مسیر جنگلی دیلیجان', 'Dilijan forest route', 'Лесной маршрут Дилижана', 'Դիլիջանի անտառային երթուղի'), image: stock('dilijan'), stops: text('قدم‌زدن در دیلیجان و توقف در بخش قدیمی شهر', 'A walk in Dilijan and a stop in the old town', 'Прогулка по Дилижану и остановка в старом городе', 'Զբոսանք Դիլիջանում և կանգառ հին քաղաքում') },
  Geghard: { name: text('گغارد و مسیر صخره‌ای', 'Geghard monastery trail', 'Маршрут к монастырю Гегард', 'Գեղարդի վանական երթուղի'), image: stock('geghard'), stops: text('بازدید از صومعهٔ گغارد و مسیر کوهستانی کوتاه', 'Geghard Monastery and a short mountain walk', 'Монастырь Гегард и короткая горная прогулка', 'Գեղարդի վանք և կարճ լեռնային զբոսանք') },
};
const tourHours = text('۹:۰۰ تا ۱۷:۰۰', '09:00–17:00', '09:00–17:00', '09:00–17:00');
const meeting = text('مرکز ایروان، نزدیک میدان جمهوری', 'Central Yerevan, near Republic Square', 'Центр Еревана, рядом с площадью Республики', 'Երևանի կենտրոն, Հանրապետության հրապարակի մոտ');
const dayTrip = text('یک روز', 'One day', 'Один день', 'Մեկ օր');
const tourOperators = ['Apricot Trails', 'Amber Highlands', 'Stone Path Travel', 'Northwind Routes'];

export function showcaseTour<T extends Pick<Tour, 'title'|'organizer'|'description'|'destination'|'departure'|'schedule'|'duration'|'contact'>>(tour: T, lang: AppLanguage): T & { coverImage?: string } {
  if (!generatedContact(tour.contact, 'organizer')) return tour;
  const sample = tourTypes[tour.destination as keyof typeof tourTypes];
  if (!sample || (!generated(tour.title) && tour.title !== sample.name.en)) return tour;
  const organizer = Number(tour.contact.split('.')[1]) - 1;
  return { ...tour, title: sample.name[lang], description: sample.stops[lang], organizer: tourOperators[organizer % tourOperators.length],
    departure: meeting[lang], schedule: tourHours[lang], duration: dayTrip[lang], contact: '', coverImage: sample.image };
}

const serviceTypes = [
  { name: text('مرکز دندان‌پزشکی انار', 'Pomegranate Dental Studio', 'Стоматология «Гранат»', '«Նուռ» ատամնաբուժարան'), image: 'service-dental',
    intro: text('معاینه و مشاورهٔ اولیه با نوبت قبلی.', 'Initial dental consultations by appointment.', 'Первичная консультация по записи.', 'Նախնական խորհրդատվություն՝ գրանցմամբ։') },
  { name: text('کافهٔ حیاط روشن', 'Sunlit Courtyard Café', 'Кафе «Солнечный двор»', '«Արևոտ բակ» սրճարան'), image: 'service-cafe',
    intro: text('قهوه، شیرینی و میزهای مناسب کار یا دیدار دوستانه.', 'Coffee, pastries and tables for work or a catch-up.', 'Кофе, выпечка и столики для работы или встречи.', 'Սուրճ, խմորեղեն և սեղաններ աշխատանքի կամ հանդիպման համար։') },
  { name: text('دفتر ترجمهٔ پل زبان', 'Language Bridge Translation', 'Бюро переводов «Языковой мост»', '«Լեզվի կամուրջ» թարգմանություն'), image: 'service-office',
    intro: text('ترجمهٔ مدارک و هماهنگی کارهای زبانی با وقت قبلی.', 'Document translation and language support by appointment.', 'Перевод документов и языковая помощь по записи.', 'Փաստաթղթերի թարգմանություն և լեզվական աջակցություն՝ գրանցմամբ։') },
  { name: text('استودیوی تندرستی چوب و سنگ', 'Timber & Stone Wellness', 'Студия здоровья «Дерево и камень»', '«Փայտ և քար» առողջության ստուդիա'), image: 'service-wellness',
    intro: text('جلسه‌های تندرستی و ریلکسیشن با رزرو قبلی.', 'Wellness and relaxation sessions by appointment.', 'Оздоровительные сеансы по предварительной записи.', 'Առողջության և հանգստի պարապմունքներ՝ գրանցմամբ։') },
  { name: text('مرکز خدمات مالی کهربا', 'Amber Financial Services', 'Финансовый сервис «Янтарь»', '«Սաթ» ֆինանսական ծառայություններ'), image: 'service-counter',
    intro: text('برای اطلاع از خدمات و شرایط مراجعه، درخواست مشاوره ثبت کنید.', 'Request a consultation for service details and visit arrangements.', 'Оставьте заявку, чтобы узнать об услугах и условиях визита.', 'Ուղարկեք հարցում ծառայությունների և այցի պայմանների մասին։') },
  { name: text('دفتر خدمات شهری کوچهٔ توف', 'Tuff Lane City Desk', 'Городской сервис «Туф»', '«Տուֆ» քաղաքային սպասարկում'), image: 'service-office',
    intro: text('راهنمایی برای هماهنگی خدمات شهری و درخواست‌های روزمره.', 'Help arranging city services and everyday requests.', 'Помощь с городскими услугами и повседневными запросами.', 'Աջակցություն քաղաքային ծառայությունների և առօրյա հարցերի համար։') },
];

export function showcaseService<T extends { slug?: string; title: ServiceListing['title']; district: string }>(service: T): T {
  const number = fixtureNumber(service.slug ?? '', 'service');
  if (!number || !generated(service.title.en)) return service;
  const sample = serviceTypes[(number - 1) % serviceTypes.length];
  const cover = stock(sample.image);
  return { ...service, title: sample.name, description: sample.intro, shortDescription: sample.intro,
    address: location(service.district), coverImage: cover, gallery: [cover], highlights: [], priceRange: text('', '', '', '') };
}

const guideTypes = [
  { title: text('قدم‌زدن از میدان جمهوری تا کاسکاد', 'Republic Square to the Cascade on foot', 'Пешком от площади Республики до Каскада', 'Հանրապետության հրապարակից Կասկադ՝ ոտքով'),
    summary: text('از میدان جمهوری شروع کنید. خیابان شمالی و میدان اپرا را در مسیر بگذارید و در کاسکاد برای دیدن شهر توقف کنید.', 'Start from Republic Square, walk via Northern Avenue and Opera Square, and stop for the city view at the Cascade.', 'Начните с площади Республики, пройдите через Северный проспект и Оперную площадь, затем остановитесь у Каскада.', 'Սկսեք Հանրապետության հրապարակից, անցեք Հյուսիսային պողոտայով և Օպերայի հրապարակով՝ մինչև Կասկադ։') },
  { title: text('چک‌لیست قبل از رزرو اقامت در ایروان', 'A checklist before booking a stay in Yerevan', 'Чек-лист перед бронированием жилья в Ереване', 'Երևանում կացարան ամրագրելու հուշաթերթ'),
    summary: text('فاصله تا مترو، ساعت ورود، امکان نگهداری چمدان و شرایط لغو را پیش از رزرو بررسی کنید.', 'Before booking, check the distance to the metro, arrival hours, luggage storage and cancellation terms.', 'До бронирования проверьте расстояние до метро, часы заезда, хранение багажа и условия отмены.', 'Մինչ ամրագրելը ստուգեք մետրոյի հեռավորությունը, ժամանման ժամերը, ուղեբեռի պահպանումը և չեղարկման պայմանները։') },
  { title: text('برنامه‌ریزی یک روز بیرون از ایروان', 'Planning a day outside Yerevan', 'Как спланировать день за пределами Еревана', 'Ինչպես պլանավորել մեկ օր Երևանից դուրս'),
    summary: text('مسیر و زمان برگشت را از قبل بررسی کنید. برای مسیرهای کوهستانی لباس مناسب، آب و زمان کافی در نظر بگیرید.', 'Check the route and return time in advance. Bring layers and water, and allow extra time for mountain roads.', 'Заранее проверьте маршрут и время возвращения. Возьмите воду и тёплую одежду для горных маршрутов.', 'Նախապես ստուգեք երթուղին ու վերադարձի ժամը։ Լեռնային ճանապարհների համար վերցրեք ջուր և տաք հագուստ։') },
];

export function showcaseArticle<T extends Pick<Article, 'slug'|'title'|'language'>>(article: T): T {
  const number = fixtureNumber(article.slug, 'article');
  if (!number || !generated(article.title)) return article;
  const guide = guideTypes[(number - 1) % guideTypes.length];
  const localized = (lang: AppLanguage) => ({ title: guide.title[lang], summary: guide.summary[lang], content: guide.summary[lang] });
  return { ...article, ...localized(article.language), translations: { en: localized('en'), ru: localized('ru'), hy: localized('hy') },
    featuredImage: ['/images/hero/guide.webp', '/images/hero/hostels.webp', stock('sevan')][(number - 1) % guideTypes.length],
    author: 'YerevanHub', category: 'travel', tags: ['Yerevan', 'Armenia'] };
}

const reviewText = text('ورود آسان بود و فضای مشترک مرتب بود. دسترسی از مرکز شهر هم راحت بود.', 'Check-in was easy and the shared spaces were tidy. Getting here from the city center was straightforward.', 'Заселение прошло легко, общие зоны были аккуратными. Из центра было удобно добраться.', 'Գրանցումը հեշտ էր, իսկ ընդհանուր տարածքները՝ մաքուր։ Քաղաքի կենտրոնից հասնելը հարմար էր։');
export function showcaseReview(review: Review, lang: AppLanguage): Review {
  if (!generated(review.comment)) return review;
  return { ...review, guestName: generated(review.guestName) ? text('مسافر', 'Guest', 'Гость', 'Հյուր')[lang] : review.guestName, comment: reviewText[lang] };
}
