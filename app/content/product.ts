/**
 * Editable public content for MotionClient.
 * Everything here is shown on public pages — keep it to owner-confirmed facts only.
 * Prices/plans are NOT here: they live in the database (Admin → Plans).
 */
import type { Locale } from "~/lib/prefs";

type L = Record<Locale, string>;

/** Confirmed by the owner on 2026-12-03. Add `description` once the owner provides it. */
export const features: { id: string; name: string; description?: L; icon: "spray" | "esp" | "macros" | "admin" }[] = [
  { id: "spray", name: "Spray method", icon: "spray" },
  { id: "esp", name: "ESP", icon: "esp" },
  { id: "macros", name: "Macros", icon: "macros" },
  { id: "fake-admin", name: "Fake admin", icon: "admin" },
];
/** Owner stated there are 7 more features; names/descriptions pending. Set to 0 once listed above. */
export const pendingFeatureCount = 7;

/** null = not confirmed yet → UI shows "To be confirmed". */
export const compatibility: L | null = null;

/** Only real, owner-provided links. Empty = section hidden. */
export const socials: { label: string; href: string }[] = [];

/**
 * Legal documents. `null` = owner has not provided the text → page renders a clearly marked draft.
 * Paste approved text (plain paragraphs separated by blank lines).
 */
export const legal: Record<"terms" | "privacy" | "refund", { ru: string; en: string } | null> = {
  terms: null,
  privacy: null,
  refund: null,
};

export type FaqItem = { q: L; a: L };
export type FaqGroup = { id: string; title: L; items: FaqItem[] };

/**
 * FAQ written from how the platform actually works (orders, manual FunPay confirmation,
 * renewals, downloads). No claims about detection, bans or guarantees.
 * OWNER: review before launch, especially "lifetime" and "refunds".
 */
export const faq: FaqGroup[] = [
  {
    id: "purchase",
    title: { ru: "Покупка и оплата", en: "Purchase & payment" },
    items: [
      {
        q: { ru: "Как купить подписку?", en: "How do I buy a subscription?" },
        a: {
          ru: "Создайте аккаунт, выберите срок на странице цен и оформите заказ. Сайт выдаст код заказа вида MC-XXXXXX. Оплатите лот на FunPay, укажите код в сообщении продавцу, затем введите номер заказа FunPay в личном кабинете.",
          en: "Create an account, pick a term on the pricing page and place an order. You'll get an order code like MC-XXXXXX. Pay for the lot on FunPay, include the code in your message to the seller, then enter the FunPay order number in your dashboard.",
        },
      },
      {
        q: { ru: "Когда активируется подписка?", en: "When is my subscription activated?" },
        a: {
          ru: "После того как администратор сверит оплату на FunPay. Статус заказа виден в кабинете: «Проверяется», затем «Оплачен». Срок подписки начинается с момента подтверждения.",
          en: "Once an administrator verifies the payment on FunPay. You can follow the order in your dashboard: “Under review”, then “Paid”. The term starts when the payment is confirmed.",
        },
      },
      {
        q: { ru: "Что будет, если продлить подписку заранее?", en: "What happens if I renew early?" },
        a: {
          ru: "Новый срок добавится к концу текущей подписки — оставшиеся дни не сгорают.",
          en: "The new term is added after your current one ends — remaining days are kept.",
        },
      },
      {
        q: { ru: "Есть ли автопродление?", en: "Is there auto-renewal?" },
        a: {
          ru: "Нет. Каждая покупка — разовый платёж, деньги не списываются автоматически.",
          en: "No. Every purchase is a one-time payment; nothing is charged automatically.",
        },
      },
      {
        q: { ru: "Можно ли оплатить криптовалютой?", en: "Can I pay with crypto?" },
        a: {
          ru: "Пока нет. Способ появится на странице оформления заказа после подключения платёжного провайдера.",
          en: "Not yet. It will appear at checkout once a payment provider is connected.",
        },
      },
      {
        q: { ru: "Что означает тариф «Навсегда»?", en: "What does “Lifetime” mean?" },
        a: {
          ru: "Подписка без даты окончания. Точные условия бессрочного тарифа описаны в Условиях использования.",
          en: "A subscription with no end date. The exact terms are described in the Terms of Service.",
        },
      },
      {
        q: { ru: "Оплатил, но подписка не активна. Что делать?", en: "I paid but the subscription isn't active." },
        a: {
          ru: "Убедитесь, что ввели номер заказа FunPay в кабинете. Если статус долго не меняется, создайте обращение в разделе «Поддержка» и укажите код заказа MC-XXXXXX. Условия возврата — в Политике возврата.",
          en: "Make sure you entered the FunPay order number in your dashboard. If the status doesn't change, open a ticket under “Support” with your MC-XXXXXX code. Refund terms are in the Refund Policy.",
        },
      },
    ],
  },
  {
    id: "account",
    title: { ru: "Аккаунт", en: "Account" },
    items: [
      {
        q: { ru: "Не пришло письмо подтверждения", en: "I didn't get the confirmation email" },
        a: {
          ru: "Проверьте папку «Спам». Если письма нет, зарегистрируйтесь ещё раз с тем же email — ссылка придёт повторно.",
          en: "Check your spam folder. If it's not there, sign up again with the same email and the link will be resent.",
        },
      },
      {
        q: { ru: "Как сменить пароль?", en: "How do I change my password?" },
        a: {
          ru: "В кабинете в разделе «Настройки» или через ссылку «Забыли пароль?» на странице входа.",
          en: "In your dashboard under “Settings”, or via “Forgot password?” on the login page.",
        },
      },
    ],
  },
  {
    id: "product",
    title: { ru: "Продукт", en: "Product" },
    items: [
      {
        q: { ru: "Как скачать MotionClient?", en: "How do I download MotionClient?" },
        a: {
          ru: "Файлы доступны в разделе «Загрузки» личного кабинета только при активной подписке. Ссылка создаётся лично для вас и действует несколько минут.",
          en: "Files are available under “Downloads” in your dashboard with an active subscription. Each link is generated for you and expires after a few minutes.",
        },
      },
      {
        q: { ru: "Это официальный продукт Rust?", en: "Is this an official Rust product?" },
        a: {
          ru: "Нет. MotionClient — независимый сторонний продукт, не связанный с Facepunch Studios.",
          en: "No. MotionClient is an independent third-party product, not affiliated with Facepunch Studios.",
        },
      },
      {
        q: { ru: "Где следить за работоспособностью?", en: "Where can I check service health?" },
        a: {
          ru: "На странице «Статус»: она проверяет компоненты платформы в реальном времени и показывает историю инцидентов.",
          en: "On the Status page: it checks platform components live and lists past incidents.",
        },
      },
      {
        q: { ru: "Как связаться с поддержкой?", en: "How do I contact support?" },
        a: {
          ru: "Войдите в кабинет и откройте раздел «Поддержка»: выберите категорию и опишите проблему. Ответы появятся там же.",
          en: "Log in and open “Support” in your dashboard: choose a category and describe the issue. Replies appear in the same thread.",
        },
      },
    ],
  },
];
