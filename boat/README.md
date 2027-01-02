# Ватертаун: катера и порт

Открывать через любой веб-сервер: `python3 -m http.server`, затем `index.html`.

- `sea/`: океан (FFT), кильватер, физика, катера, материалы, брызги, звук, карта, трюки и прокачка, аэропорт с мостом и достопримечательности (`sights.js`), игра.
- `sea/life.js`, `sea/wild.js`, `sea/outer.js`: дальние острова; в `outer.js` вторая полоса, песчаная линия, таёжный остров и «2 Дальний». Форма берега записана дважды, для физики и для шейдера воды (`GLS`), менять нужно вместе.
- `sea/super.js`: остров «Супер Дальний» в 50 км от города: рельеф, голубые террасы, каменный великан, черепаха и место, подготовленное для экспедиции.
- `sea/foot.js`: прогулки по островам. Форма земли, стен и причалов читается из видеопамяти рядом с игроком; список ближних островов в `NEAR`, город в него не входит.
- `sea/party.js`: события из меню, салюты с дымом и отражением, снег, конфетти, дым самолётов, катера «Снегирь», «Сани» и «Юбилей». Включённое событие хранится в `P0.ev`.
- `sea/decor.js`: праздничное убранство города (ёлка, ярмарка, гирлянды; торт, сцена, флажки, парад катеров, самолёты). Строится при включении события и убирается вместе с ним.
- `sea/xmas.js`: Рождество (часовня, вертеп, карусель, каток, пряничный дом, сани, плавучие домики для подарков).
- `sea/glow.js`: шкала украшенности `P0.dl` от 1 до 10, огни и шары точками, дроны, северное сияние. 2 это обычное убранство, 10 в пять и более раз больше.
- `sea/dacha.js`, `sea/grass.js`: дачный остров (СНТ «Дача»: участки, дома, заборы, сараи) и высокая трава, которая стоит только вокруг камеры.
- `sea/trail.js`: дороги, пирсы, дома и достопримечательности островов; сетки строятся, только когда камера близко.
- `sea/bus.js`: рейсовый катер (сам катер в `sea/tour.js`): маршруты `LINES`, остановки, пассажиры, автоматическая швартовка, свободный рейс; павильоны на причалах ставит `sea/life.js`.
- Шкала длины туристических и рейсового: `size()` и `places()` в `sea/tour.js` (1 это 5 мест, 10 это 45), выбор хранится в `P0.len`. Самый длинный катер складывается: `sea/bend.js` режет готовую модель на две части и ставит между ними гармошку. У «Рейсового Экспресса» (100 мест, длина постоянная, `express()`) таких стыков два.
- `sea/deck2.js`: «Турист Двухэтажный»: салон, открытая палуба и лестница. Ходьба по двум этажам в `sea/deck.js`: у катера с `S.up` две карты высот, на лестнице одна сменяет другую.
- `sea/view.js`: кадр. Вид снаружи и марина закрывают катер тем, что стоит перед ним (`behind`: глубина мира кладётся первой); вырез воды внутри корпуса (`mask` в `sea/ocean.js`) при этом не считается предметом.
- `sea/port.js`: все речки города, их набережные и разводные мосты: Портовая, Восточная, Лазурная-Западная (цвет воды в `sea/ocean.js`), Верфяная с трубами (`tube` в `d/wtn.json`, кнопка «Проплыть под трубами» в `sea/game.js`) и Кленовый ручей; «Перекрёсток рек». Всё строится для речки вдоль z, речка с `h` поворачивается на 90°. Машины ждут, пока мост поднят (`gs` у линии в `js/cars.js`).
- `sea/isle.js`: материалы поверхностей (номера в текстурных координатах), земля и деревья островов.
- `sea/edges.js`: рёбра высоких зданий, снятые с модели города; пересобирается скриптом из `gen/`.
- `js/`, `d/`, `m/`: небо, облака, фасады домов и самолёт из игры AirRealistic. Город Ватертаун вымышленный.

Источники:
- three.js, MIT.
- `snd/eng, idle, jet1, jet2`: FlightGear, GPL v2.
- Остальные звуки: OpenGameArt, CC0.
- `gen/`: скрипты, которые построили город (Python: numpy, scipy, shapely, cv2). Пути в них заданы под рабочую папку сборки. `occ.py` и `lots.py` добавили дома (`lots.py` запускается один раз на исходных данных), `brook.py`: ручей в парке, `alive.py`: причалы старта, ТЦ, отели и реклама, `canal.py`: Центральный канал на месте улицы Дельфинов, `river.py`: Портовая речка (после `canal.py`), `river2.py`: Восточная речка (после `river.py`), `river3.py`: Лазурная-Западная и Верфяная речки, ручей (после `river2.py`, потом `edgemv.py -w`), `old_photo.py`: старые фото этой улицы и лужайки Гранд-отеля. Карта рисуется отдельно: `chart_geo.py` (контуры), `chart_things.py` (что стоит на карте), `chart_paint.py full | cut | isl` (общий вид, чёткие куски в `c/`, дальние острова; с `FLAT=1` те же картинки без домов, для объёмной карты), `chart_model.py`: дома, деревья, машины и катера карты числами (`d/chart.json`), их строит `sea/map3.js`.
- Супер-Лонг Экспресс (`busl`, `xl` в `sea/tour.js`): 300 мест, 100 метров, семь частей и шесть гармошек. Каждая часть идёт по своей волне (`sea/bend.js`), тень и отражение ложатся по дуге (`uBs` в `sea/ocean.js`), борта скользят вдоль пирса (`wall()` в `sea/phys.js`). Маршруты через канал ему не показываются.
- Маршруты: `LINES` в `sea/bus.js` (25), полки списка в `shelves`. Подсказка пути обходит тонкие пирсы и косы: `thin()`, `links()` и `wallBetween()` в `sea/game.js`.
- `sea/camp.js`, `sea/watch.js`, `sea/wise.js`, `sea/legend.js`: the expedition on «Супер Дальний», the Watchman, the island of the people who once lived there, and the legend (also in the menu). `sea/folk.js` holds people, tents and boats, `sea/palm.js` the palms, `sea/spots.js` the places.
- Супер-Лонг-Трейн Экспресс (`train`, `et` в `sea/tour.js`, кузов и салон в `sea/train.js`): электричка на корпусе `busl`. 300 мест на скамейках, вагон-ресторан, два туалета, спальный вагон с пятью купе. Виды из вагонов `cams`, дела для пешехода `spots` (кнопка `#bDo`), гости ресторана и спящие `X` в `sea/bus.js`. Дальние мелочи салона не рисуются: `thin()`.
- Поверхности островов: `round()` в `sea/isle.js` сглаживает свет на скалах и кустах, код 16 в `js/city.js` рисует лёд и снежные кирпичи, камень (код 14) ищет текстуру по той оси, куда смотрит. Материал с `_d` на конце (`sea/boats.js`): то же самое, но под крышей, без капель. Тень длинных катеров снимается узкой камерой вдоль корпуса.
- Ночные исправления, часть 2: материал крашеного металла и пластика `GEL = mat(12.7, 40)` (код 17 в `js/city.js`; `mat(12.7, 41)` — стекло зала, светится ночью), таблица `SKIN` в `sea/sights.js` задаёт материал каждой достопримечательности, новая опера из парусов; подробные машины вблизи (`fine()` в `js/cars.js`); лётное поле аэропорта выложено геометрией с огнями; деревья меняют породу, если крона слишком узкая (`TREE` в `js/ground.js`).
- Большие суда (`huge`): яхта «Левиафан 92» (`giga`, `sea/giga.js`) и баржа «Атлант 110» (`barge`, `sea/barge.js`). Свой причал `QUAY` и своя сетка путей в `sea/game.js`, палубы на нескольких этажах `fl` в `sea/deck.js` (закрытые комнаты `no`). Грузовые рейсы баржи `TRIPS` и плавучий кран в `sea/cargo.js`. Водное такси «Такси 800» (`taxi`, `sea/cab.js`), вызовы и чаевые в `sea/bus.js`.
- `sea/bush.js`: кусты, цветущие кусты и агавы вокруг глаза на островах (ячейки 6,5 м); `sea/grass.js`: луговые цветы, тень деревьев на траве (`vSh`), `uK` темнее под елями.
- `sea/deck.js`: `S.gap` открытые двери рубки, `S.wt` наименьшая площадь, где ставится пешеход. `near()` в `sea/game.js`: из открытого моря путь входит в карту через лучшую клетку края.
- Night check, part 4: no dark outline round distant things against the sky, clean mirror of the coast, no black drops on rails, windows in the end walls of the island hotels, roads of the islands on the map.
- Night check, part 5: broken ice cliffs and icebergs on the northern island, no dark line along ridges, grey light on the boats under storm clouds.
- Night check, part 6: the crocodile farm has real stands with benches and aisles, people with arms and legs, chairs in the cafe, round eggs, no grass on the boardwalk.
- Super long train: small things are hidden by the distance from the eye (the first and the last car were half empty), people sit the right way after a change of boat, mirrors, dry display case, end wall with a door, fins that carry the wing.
- Speed: people, passengers, boat parts and sea behind the camera are not drawn, far people are simple figures, wave FFT in 12 passes instead of 48, instruments and minimap redrawn only when needed, shadows of long boats less often.
- Taxi: 35 small stops on the bank without a pier (sea/cabs.js), yellow marks on the chart, plain clients (sea/fares.js).
- Long trains: soft suspension at every joint, the hull keeps the crests away from the windows, lining inside the bellows, mooring car after car round piers.
- Taxi and short buses come alongside in a curve; the way for a new call is counted in small pieces, no hitch at a stop.
- Microdistrict Parusny (sea/homes.js, gen/homes.py): land north of the city with an arch bridge, 64 houses, yards, school, pier, 3 bus lines; long trains follow one arc in a turn; the town is drawn from farther away.
