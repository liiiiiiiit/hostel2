import type { AppLanguage } from "../types";
const copy = {
  en: {
    report: "Booking report",
    edit: "Edit",
    results: "Results",
    previous: "Previous",
    next: "Next",
    page: "Page",
    of: "of",
    manage: "Manage booking",
  },
  fa: {
    report: "گزارش رزروها",
    edit: "ویرایش",
    results: "نتایج",
    previous: "قبلی",
    next: "بعدی",
    page: "صفحه",
    of: "از",
    manage: "مدیریت رزرو",
  },
  ru: {
    report: "Отчёт о бронированиях",
    edit: "Изменить",
    results: "Результаты",
    previous: "Назад",
    next: "Далее",
    page: "Страница",
    of: "из",
    manage: "Управление бронью",
  },
  hy: {
    report: "Ամրագրումների հաշվետվություն",
    edit: "Խմբագրել",
    results: "Արդյունքներ",
    previous: "Նախորդ",
    next: "Հաջորդ",
    page: "Էջ",
    of: "/",
    manage: "Կառավարել ամրագրումը",
  },
};
export const adminText = (language: AppLanguage) => copy[language];
