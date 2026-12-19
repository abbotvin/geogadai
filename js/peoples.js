// «Народы мира» — по мотивам игры EthnoGuessr. Названия и фото — из Википедии.
// id|название|статья английской Википедии|язык из LANGS (берём его зону)|уровень 0–3
window.PEOPLES = `japanese|Японцы|Japanese people|ja|0
chinese|Китайцы (хань)|Han Chinese|zh|0
koreans|Корейцы|Koreans|ko|0
inuit|Инуиты|Inuit|iu|0
maasai|Масаи|Maasai people|sw|0
russians|Русские|Russians|ru|0
greeks|Греки|Greeks|el|0
turks|Турки|Turkish people|tr|0
arabs|Арабы|Arabs|ar|0
hawaiians|Гавайцы|Native Hawaiians|haw|0
maori|Маори|Māori people|mi|0
scots|Шотландцы (гэлы)|Scottish Gaels|gd|0
ukrainians|Украинцы|Ukrainians|uk|1
poles|Поляки|Poles|pl|1
finns|Финны|Finns|fi|1
swedes|Шведы|Swedes|sv|1
georgians|Грузины|Georgians|ka|1
armenians|Армяне|Armenians|hy|1
kazakhs|Казахи|Kazakhs|kk|1
mongols|Монголы|Mongols|mn|1
tibetans|Тибетцы|Tibetan people|bo|1
thais|Тайцы|Thai people|th|1
vietnamese|Вьетнамцы|Vietnamese people|vi|1
persians|Персы|Persians|fa|1
bengalis|Бенгальцы|Bengalis|bn|1
filipinos|Филиппинцы|Filipinos|tl|1
hungarians|Венгры|Hungarians|hu|1
irish|Ирландцы|Irish people|ga|1
zulu|Зулусы|Zulu people|zu|1
somalis|Сомалийцы|Somalis|so|1
amhara|Амхара|Amhara people|am|1
tatars|Татары|Volga Tatars|tt|1
yakuts|Якуты|Yakuts|sah|1
chechens|Чеченцы|Chechens|ce|1
uyghurs|Уйгуры|Uyghurs|ug|1
pashtuns|Пуштуны|Pashtuns|ps|1
kurds|Курды|Kurds|ku|1
punjabis|Панджабцы|Punjabis|pa|1
basques|Баски|Basque people|eu|2
bretons|Бретонцы|Bretons|br|2
sami|Саамы|Sámi|se|2
bashkirs|Башкиры|Bashkirs|ba|2
chuvash|Чуваши|Chuvash people|cv|2
ossetians|Осетины|Ossetians|os|2
buryats|Буряты|Buryats|bua|2
quechua|Кечуа|Quechua people|qu|2
aymara|Аймара|Aymara people|ay|2
guarani|Гуарани|Guaraní people|gn|2
navajo|Навахо|Navajo|nv|2
cherokee|Чероки|Cherokee|chr|2
yoruba|Йоруба|Yoruba people|yo|2
igbo|Игбо|Igbo people|ig|2
hausa|Хауса|Hausa people|ha|2
wolof|Волоф|Wolof people|wo|2
xhosa|Коса|Xhosa people|xh|2
berbers|Берберы (амазиги)|Berbers|ber|2
malagasy|Малагасийцы|Malagasy people|mg|2
javanese|Яванцы|Javanese people|jv|2
samoans|Самоанцы|Samoans|sm|2
fijians|Фиджийцы|ITaukei|fj|2
tongans|Тонганцы|Tongans|to|2
tuvans|Тувинцы|Tuvans|tyv|2
kyrgyz|Киргизы|Kyrgyz people|ky|2
tajiks|Таджики|Tajiks|tg|2
turkmens|Туркмены|Turkmens|tk|2
uzbeks|Узбеки|Uzbeks|uz|2
azerbaijanis|Азербайджанцы|Azerbaijanis|az|2
sinhalese|Сингалы|Sinhalese people|si|2
tamils|Тамилы|Tamils|ta|2
bamar|Бирманцы (бамар)|Bamar people|my|2
khmer|Кхмеры|Khmer people|km|2
oromo|Оромо|Oromo people|om|2
fula|Фульбе|Fula people|ff|2
nenets|Ненцы|Nenets|nen|3
chukchi|Чукчи|Chukchi people|ckt|3
ainu|Айны|Ainu people|ain|3
greenlanders|Гренландцы|Greenlandic Inuit|kl|3
abkhaz|Абхазы|Abkhazians|ab|3
circassians|Адыги (черкесы)|Circassians|ady|3
avars|Аварцы|Avars (Caucasus)|av|3
udmurts|Удмурты|Udmurts|udm|3
komi|Коми|Komi peoples|kv|3
mari|Марийцы|Mari people|mhr|3
evenks|Эвенки|Evenks|evn|3
nivkh|Нивхи|Nivkh people|niv|3
kalmyks|Калмыки|Kalmyks|xal|3
lezgins|Лезгины|Lezgins|lez|3
karachays|Карачаевцы|Karachays|krc|3
altai|Алтайцы|Altai people|alt|3
hmong|Хмонги|Hmong people|hmn|3
sorbs|Лужичане (сорбы)|Sorbs|hsb|3
lakota|Лакота|Lakota people|lkt|3
ojibwe|Оджибве|Ojibwe|oj|3
cree|Кри|Cree|cr|3
maya|Майя|Maya peoples|yua|3
chamorro|Чаморро|Chamorro people|ch|3
tahitians|Таитяне|Tahitians|ty|3
gagauz|Гагаузы|Gagauz people|gag|3
crimeantatars|Крымские татары|Crimean Tatars|crh|3
karakalpaks|Каракалпаки|Karakalpaks|kaa|3`.split('\n').map(s => { const [id, name, wiki, lang, lvl] = s.split('|'); return { id, name, wiki, lang, lvl: +lvl }; });
// Английское прилагательное — для поиска современных фото мужчины и женщины на Wikimedia Commons
(() => {
  const A = `japanese Japanese|chinese Chinese|koreans Korean|inuit Inuit|maasai Maasai|russians Russian|greeks Greek|turks Turkish|arabs Arab|hawaiians Hawaiian|maori Maori|scots Scottish|ukrainians Ukrainian|poles Polish|finns Finnish|swedes Swedish|georgians Georgian|armenians Armenian|kazakhs Kazakh|mongols Mongolian|tibetans Tibetan|thais Thai|vietnamese Vietnamese|persians Iranian|bengalis Bengali|filipinos Filipino|hungarians Hungarian|irish Irish|zulu Zulu|somalis Somali|amhara Ethiopian|tatars Tatar|yakuts Yakut|chechens Chechen|uyghurs Uyghur|pashtuns Pashtun|kurds Kurdish|punjabis Punjabi|basques Basque|bretons Breton|sami Sami|bashkirs Bashkir|chuvash Chuvash|ossetians Ossetian|buryats Buryat|quechua Quechua|aymara Aymara|guarani Guarani|navajo Navajo|cherokee Cherokee|yoruba Yoruba|igbo Igbo|hausa Hausa|wolof Senegalese|xhosa Xhosa|berbers Berber|malagasy Malagasy|javanese Javanese|samoans Samoan|fijians Fijian|tongans Tongan|tuvans Tuvan|kyrgyz Kyrgyz|tajiks Tajik|turkmens Turkmen|uzbeks Uzbek|azerbaijanis Azerbaijani|sinhalese Sri Lankan|tamils Tamil|bamar Burmese|khmer Cambodian|oromo Oromo|fula Fulani|nenets Nenets|chukchi Chukchi|ainu Ainu|greenlanders Greenlandic|abkhaz Abkhaz|circassians Circassian|avars Avar|udmurts Udmurt|komi Komi|mari Mari|evenks Evenk|nivkh Nivkh|kalmyks Kalmyk|lezgins Lezgin|karachays Karachay|altai Altai|hmong Hmong|sorbs Sorbian|lakota Lakota|ojibwe Ojibwe|cree Cree|maya Maya|chamorro Chamorro|tahitians Tahitian|gagauz Gagauz|crimeantatars Crimean Tatar|karakalpaks Karakalpak`;
  const m = Object.fromEntries(A.split('|').map(s => { const i = s.indexOf(' '); return [s.slice(0, i), s.slice(i + 1)]; }));
  window.PEOPLES.forEach(p => { p.adj = m[p.id] || p.wiki.replace(/ people$/, ''); });
  // свои области для народов, у которых язык шире народа
  const PTS = { maasai: [[-2.5, 36.3, 300]], inuit: [[66, -95, 1400], [70, -150, 400]], scots: [[57.3, -5, 250]], hawaiians: [[20.5, -157, 350]] };
  window.PEOPLES.forEach(p => { if (PTS[p.id]) p.pts = PTS[p.id]; });
})();
