/* Відео на першому екрані головної сторінки.
   Як додати відео:
   1) з YouTube — вставте посилання в поле youtube (звичайне, youtu.be або Shorts);
   2) власний файл — покладіть .mp4 у папку assets/video/ і впишіть шлях у поле mp4
      (краще до 15–20 МБ, 1920×1080, без звуку — на фоні звук не грає).
   title — підпис на плитці; heading і text — свій великий заголовок і текст на першому екрані, поки грає це відео
   (не задано — лишається основний «Перевірені авто з прозорою історією»); poster — картинка плитки (для YouTube береться автоматично);
   full — необов'язково: посилання на повну версію (якщо не задано — відкривається те саме відео зі звуком).
   Порядок у списку = порядок показу. Поки список порожній — на фоні гортаються фото авто з наявності. */
window.HERO_VIDEOS = [
  { title: "Aston Martin Vantage S V12 · 2017", mp4: "assets/video/aston-martin-vantage-s-v12-2017.mp4", poster: "assets/video/aston-martin-vantage-s-v12-2017.jpg" },
  { title: "Mercedes-Benz G63 AMG G-Manufaktur · 2020", mp4: "assets/video/mercedes-g63-amg-2020.mp4", poster: "assets/video/mercedes-g63-amg-2020.jpg" },
  { title: "BMW M8 F92 · 2019", mp4: "assets/video/bmw-m8-f92-2019-a.mp4", poster: "assets/video/bmw-m8-f92-2019-a.jpg" },
  { title: "Chevrolet Corvette C6 Z06 · 2006", mp4: "assets/video/chevrolet-corvette-c6-z06-2006.mp4", poster: "assets/video/chevrolet-corvette-c6-z06-2006.jpg" },
  { title: "BMW M5 F90 · 2018", mp4: "assets/video/bmw-m5-f90-2018.mp4", poster: "assets/video/bmw-m5-f90-2018.jpg" },
  { title: "Tesla Model S 75D · 2017", mp4: "assets/video/tesla-model-s-75d-2017.mp4", poster: "assets/video/tesla-model-s-75d-2017.jpg" },
  { title: "BMW X3 M F97 · 2020", mp4: "assets/video/bmw-x3-m-f97-2020.mp4", poster: "assets/video/bmw-x3-m-f97-2020.jpg" },
  { title: "Dodge Challenger · 2017", mp4: "assets/video/dodge-challenger-2017.mp4", poster: "assets/video/dodge-challenger-2017.jpg" },
  { title: "BMW M5 Competition · 2019", mp4: "assets/video/bmw-m5-competition-2019.mp4", poster: "assets/video/bmw-m5-competition-2019.jpg" },
  { title: "Ford F-150 Lariat · 2017", mp4: "assets/video/ford-f150-lariat-2017.mp4", poster: "assets/video/ford-f150-lariat-2017.jpg" },
  { title: "BMW M3 · 2017", mp4: "assets/video/bmw-m3-2017.mp4", poster: "assets/video/bmw-m3-2017.jpg" },
  { title: "BMW M8 · 2019", mp4: "assets/video/bmw-m8-2019-b.mp4", poster: "assets/video/bmw-m8-2019-b.jpg" },
  { title: "BMW X5 M50d · 2016", mp4: "assets/video/bmw-x5-m50d-2016.mp4", poster: "assets/video/bmw-x5-m50d-2016.jpg" },
  { title: "BMW 6 Series Gran Coupe · 2016", mp4: "assets/video/bmw-6-gran-coupe-2016.mp4", poster: "assets/video/bmw-6-gran-coupe-2016.jpg" },
  { title: "BMW M8 F92 · 2019", mp4: "assets/video/bmw-m8-f92-2019-c.mp4", poster: "assets/video/bmw-m8-f92-2019-c.jpg" },
  { title: "Kawasaki Ninja Custom · 2015", mp4: "assets/video/kawasaki-ninja-custom-2015.mp4", poster: "assets/video/kawasaki-ninja-custom-2015.jpg" },
];
