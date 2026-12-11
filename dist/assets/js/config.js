/*
 * Налаштування сайту автошколи «Автодрайвер Плюс».
 *
 * leadEndpoint — URL, куди надсилаються заявки з форм (POST, JSON у тілі запиту).
 *   Підійде Google Apps Script (див. integrations/google-apps-script.gs та README),
 *   Formspree, Make/Zapier webhook або власний обробник на хостингу.
 *   Якщо залишити порожнім, після заповнення форми відвідувачу запропонують
 *   надіслати заявку у Viber (текст скопіюється автоматично) або зателефонувати.
 */
window.ADP_CONFIG = {
  leadEndpoint: '',
  viberNumber: '+380681490057',
  phone: '+380681490057',
  phoneLabel: '068 149 00 57'
};
